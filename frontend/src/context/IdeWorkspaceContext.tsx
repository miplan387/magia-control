import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { projectsApi, systemSettingsApi } from '../lib/api';
import type { Project } from '../lib/api';
import {
  getBoardProfile,
  isValidBoardProfileId,
} from '../lib/boardProfiles';
import type { BoardProfile, BoardProfileId } from '../lib/boardProfiles';
import { HARDWARE_MODULES, mergeHardwareModules } from '../lib/hardwareModules';
import type { HardwareModuleSpec } from '../lib/hardwareModules';
import type { CodeLanguage } from '../blockly/generators';
import type { IdeDiagnostic, IdeValidationReport, PinUsage } from '../lib/ideValidator';
import {
  readProjectIdeMeta,
  reconcileBlocksToSchematic,
} from '../lib/projectSync';
import type { SchematicPayload } from '../lib/projectSync';
import { useAuth } from './AuthContext';

export const IDE_ASSISTANT_MODE_STORAGE_KEY = 'magia_ide_assistant_mode';

export interface IdeWorkspaceContextValue {
  projects: Project[];
  loadingProjects: boolean;
  projectsError: string | null;
  activeProjectId: string;
  activeProject: Project | null;
  adminDefaultBoardProfile: BoardProfileId;
  hardwareModules: HardwareModuleSpec[];

  assistantMode: boolean;
  setAssistantMode: (enabled: boolean) => void;

  boardProfileId: BoardProfileId;
  boardProfile: BoardProfile;
  language: CodeLanguage;
  generatedCode: string;
  blocksData: unknown;
  schematicData: SchematicPayload | null;

  usedPins: PinUsage[];
  activeModuleTypes: string[];
  diagnostics: IdeDiagnostic[];
  validationReport: IdeValidationReport;
  pinoutInspected: boolean;
  schematicSynced: boolean;

  refreshProjects: () => Promise<Project[]>;
  selectProject: (projectId: string) => void;
  upsertProjectLocal: (project: Project) => void;
  setBoardProfileId: (id: BoardProfileId) => void;
  setLanguage: (lang: CodeLanguage) => void;
  setGeneratedCode: (code: string) => void;
  setBlocksDataLive: (data: unknown) => void;
  setSchematicDataLive: (data: SchematicPayload | null) => void;
  setValidationReport: (report: IdeValidationReport) => void;
  markPinoutInspected: () => void;
  syncBlocksToSchematicNow: (
    overrideUsages?: PinUsage[],
    overrideModules?: string[],
    overrideProfile?: BoardProfile,
  ) => SchematicPayload;
}

const EMPTY_REPORT: IdeValidationReport = {
  usages: [],
  diagnostics: [],
  activeModuleTypes: [],
  errorCount: 0,
  warningCount: 0,
  hasSetupLoop: false,
  blockCount: 0,
};

const IdeWorkspaceContext = createContext<IdeWorkspaceContextValue | undefined>(undefined);

export const IdeWorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();

  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState<boolean>(false);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [adminDefaultBoardProfile, setAdminDefaultBoardProfile] =
    useState<BoardProfileId>('esp32_devkit_v1');
  const [hardwareModules, setHardwareModules] = useState<HardwareModuleSpec[]>(HARDWARE_MODULES);

  const [assistantMode, setAssistantModeState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(IDE_ASSISTANT_MODE_STORAGE_KEY);
      if (saved === 'false') return false;
      return true;
    } catch {
      return true;
    }
  });

  const [boardProfileId, setBoardProfileIdState] = useState<BoardProfileId>('esp32_devkit_v1');
  const [language, setLanguageState] = useState<CodeLanguage>('arduino');
  const [generatedCode, setGeneratedCode] = useState<string>('');
  const [blocksData, setBlocksDataLive] = useState<unknown>(null);
  const [schematicData, setSchematicDataLive] = useState<SchematicPayload | null>(null);
  const [validationReport, setValidationReportState] = useState<IdeValidationReport>(EMPTY_REPORT);
  const [pinoutInspected, setPinoutInspected] = useState<boolean>(false);
  const [schematicSynced, setSchematicSynced] = useState<boolean>(false);

  const setAssistantMode = useCallback((enabled: boolean) => {
    setAssistantModeState(enabled);
    try {
      localStorage.setItem(IDE_ASSISTANT_MODE_STORAGE_KEY, enabled ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
  }, []);

  // Cargar configuración pública ide.defaultBoardProfile e ide.customHardwareModules
  useEffect(() => {
    let mounted = true;
    systemSettingsApi
      .getPublic()
      .then((res) => {
        if (!mounted) return;
        const val = res?.values?.['ide.defaultBoardProfile'];
        if (isValidBoardProfileId(val)) {
          setAdminDefaultBoardProfile(val);
          setBoardProfileIdState((prev) => (activeProjectId ? prev : val));
        }
        const customRaw = res?.values?.['ide.customHardwareModules'];
        if (customRaw !== undefined) {
          setHardwareModules(mergeHardwareModules(customRaw));
        }
      })
      .catch(() => {
        // Fallback silencioso a valores base
      });
    return () => {
      mounted = false;
    };
  }, [activeProjectId]);

  const refreshProjects = useCallback(async (): Promise<Project[]> => {
    if (!isAuthenticated) {
      setProjects([]);
      return [];
    }
    setLoadingProjects(true);
    setProjectsError(null);
    try {
      const list = await projectsApi.list();
      setProjects(list);
      setActiveProjectId((prev) => {
        if (prev && list.some((p) => p.id === prev)) return prev;
        return list[0]?.id || '';
      });
      return list;
    } catch (err: unknown) {
      setProjectsError(
        err instanceof Error ? err.message : 'No se pudieron cargar los proyectos.',
      );
      return [];
    } finally {
      setLoadingProjects(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      void refreshProjects();
    } else {
      setProjects([]);
      setActiveProjectId('');
    }
  }, [isAuthenticated, refreshProjects]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId],
  );

  // Al cambiar el proyecto activo, sincronizar boardProfileId, language, blocksData, codeData y schematicData
  useEffect(() => {
    if (!activeProject) return;
    const meta = readProjectIdeMeta(
      activeProject.blocksData,
      activeProject.schematicData,
      activeProject.boardType,
      adminDefaultBoardProfile,
    );
    setBoardProfileIdState(meta.boardProfileId);
    setLanguageState(meta.language);
    setBlocksDataLive(activeProject.blocksData ?? null);
    setGeneratedCode(activeProject.codeData || '');
    setSchematicDataLive(
      activeProject.schematicData && typeof activeProject.schematicData === 'object'
        ? (activeProject.schematicData as SchematicPayload)
        : null,
    );
    setSchematicSynced(false);
  }, [activeProject?.id, adminDefaultBoardProfile]);

  const boardProfile = useMemo<BoardProfile>(
    () => getBoardProfile(boardProfileId, activeProject?.boardType, adminDefaultBoardProfile),
    [boardProfileId, activeProject?.boardType, adminDefaultBoardProfile],
  );

  const selectProject = useCallback((projectId: string) => {
    setActiveProjectId(projectId);
  }, []);

  const upsertProjectLocal = useCallback((updated: Project) => {
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === updated.id);
      if (exists) return prev.map((p) => (p.id === updated.id ? updated : p));
      return [updated, ...prev];
    });
  }, []);

  // Sincronización permanente al cambiar de placa (actualiza boardProfileId y esquemático en memoria)
  const setBoardProfileId = useCallback((id: BoardProfileId) => {
    setBoardProfileIdState(id);
    const nextProfile = getBoardProfile(id);
    setSchematicDataLive((prev) => {
      if (!prev) return prev;
      return reconcileBlocksToSchematic(
        validationReport.usages,
        validationReport.activeModuleTypes,
        nextProfile,
        prev,
      );
    });
  }, [validationReport.usages, validationReport.activeModuleTypes]);

  const setLanguage = useCallback((lang: CodeLanguage) => {
    setLanguageState(lang);
  }, []);

  const markPinoutInspected = useCallback(() => {
    setPinoutInspected(true);
  }, []);

  // Sincronización permanente de reporte ERC + actualización silenciosa del esquemático en memoria
  const setValidationReport = useCallback(
    (report: IdeValidationReport) => {
      setValidationReportState(report);
      if (report.blockCount > 0) {
        setSchematicDataLive((prev) =>
          reconcileBlocksToSchematic(
            report.usages,
            report.activeModuleTypes,
            boardProfile,
            prev,
          ),
        );
        setSchematicSynced(true);
      }
    },
    [boardProfile],
  );

  const syncBlocksToSchematicNow = useCallback(
    (
      overrideUsages?: PinUsage[],
      overrideModules?: string[],
      overrideProfile?: BoardProfile,
    ): SchematicPayload => {
      const next = reconcileBlocksToSchematic(
        overrideUsages ?? validationReport.usages,
        overrideModules ?? validationReport.activeModuleTypes,
        overrideProfile ?? boardProfile,
        schematicData,
      );
      setSchematicDataLive(next);
      setSchematicSynced(true);
      return next;
    },
    [validationReport.usages, validationReport.activeModuleTypes, boardProfile, schematicData],
  );

  const value = useMemo<IdeWorkspaceContextValue>(
    () => ({
      projects,
      loadingProjects,
      projectsError,
      activeProjectId,
      activeProject,
      adminDefaultBoardProfile,
      hardwareModules,
      assistantMode,
      setAssistantMode,
      boardProfileId,
      boardProfile,
      language,
      generatedCode,
      blocksData,
      schematicData,
      usedPins: validationReport.usages,
      activeModuleTypes: validationReport.activeModuleTypes,
      diagnostics: validationReport.diagnostics,
      validationReport,
      pinoutInspected,
      schematicSynced,
      refreshProjects,
      selectProject,
      upsertProjectLocal,
      setBoardProfileId,
      setLanguage,
      setGeneratedCode,
      setBlocksDataLive,
      setSchematicDataLive,
      setValidationReport,
      markPinoutInspected,
      syncBlocksToSchematicNow,
    }),
    [
      projects,
      loadingProjects,
      projectsError,
      activeProjectId,
      activeProject,
      adminDefaultBoardProfile,
      hardwareModules,
      assistantMode,
      setAssistantMode,
      boardProfileId,
      boardProfile,
      language,
      generatedCode,
      blocksData,
      schematicData,
      validationReport,
      pinoutInspected,
      schematicSynced,
      refreshProjects,
      selectProject,
      upsertProjectLocal,
      setBoardProfileId,
      setLanguage,
      setValidationReport,
      markPinoutInspected,
      syncBlocksToSchematicNow,
    ],
  );

  return (
    <IdeWorkspaceContext.Provider value={value}>
      {children}
    </IdeWorkspaceContext.Provider>
  );
};

export function useIdeWorkspace(): IdeWorkspaceContextValue {
  const ctx = useContext(IdeWorkspaceContext);
  if (!ctx) {
    throw new Error('useIdeWorkspace debe usarse dentro de IdeWorkspaceProvider');
  }
  return ctx;
}

export function useOptionalIdeWorkspace(): IdeWorkspaceContextValue | null {
  return useContext(IdeWorkspaceContext) ?? null;
}
