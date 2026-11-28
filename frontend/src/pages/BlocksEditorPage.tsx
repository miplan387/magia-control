import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Blockly from 'blockly';
import * as EsLocale from 'blockly/msg/es';
import {
  Alert,
  Badge,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  Menu,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import CodeRoundedIcon from '@mui/icons-material/CodeRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import UploadRoundedIcon from '@mui/icons-material/UploadRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import DeleteSweepRoundedIcon from '@mui/icons-material/DeleteSweepRounded';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import PushPinRoundedIcon from '@mui/icons-material/PushPinRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import SyncRoundedIcon from '@mui/icons-material/SyncRounded';
import AccountTreeRoundedIcon from '@mui/icons-material/AccountTreeRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import WidgetsRoundedIcon from '@mui/icons-material/WidgetsRounded';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { ProjectModal } from '../components/ProjectModal';
import { WorkflowStepperBar } from '../components/ide/WorkflowStepperBar';
import type { WorkflowStepId } from '../components/ide/WorkflowStepperBar';
import {
  BLOCKS_TUTORIAL_STORAGE_KEY,
  BlocksQuickTutorialModal,
} from '../components/ide/BlocksQuickTutorialModal';
import { BoardPinoutPanel } from '../components/ide/BoardPinoutPanel';
import { ModulesCatalogPanel } from '../components/ide/ModulesCatalogPanel';
import { ModuleDatasheetCardModal } from '../components/ide/ModuleDatasheetCardModal';
import { BlockLessonMissionCard } from '../components/ide/BlockLessonMissionCard';
import { useIdeWorkspace } from '../context/IdeWorkspaceContext';
import { useAuth } from '../context/AuthContext';
import { academyApi, projectsApi } from '../lib/api';
import type { CourseLesson, CreateProjectPayload } from '../lib/api';
import { BOARD_PROFILE_LIST, getBoardProfile, isValidBoardProfileId } from '../lib/boardProfiles';
import type { BoardProfileId } from '../lib/boardProfiles';
import type { HardwareModuleSpec } from '../lib/hardwareModules';
import {
  refreshWorkspacePinDropdowns,
  registerCustomBlocks,
  setActiveBlocklyBoardProfile,
} from '../blockly/customBlocks';
import { BLOCK_TEMPLATES, getToolboxForBoard } from '../blockly/toolbox';
import {
  CONTROL_MAGIA_DARK_THEME,
  CONTROL_MAGIA_LIGHT_THEME,
} from '../blockly/theme';
import { generateCodeFromWorkspace } from '../blockly/generators';
import type { CodeLanguage } from '../blockly/generators';
import { validateWorkspaceERC } from '../lib/ideValidator';
import {
  applySchematicPinsToBlocklyState,
  attachMetaToBlocksData,
  buildSchematicSummary,
  extractSchematicConnections,
  findUnmappedSchematicModules,
  generateStarterBlocksFromSchematic,
  stripMetaFromBlocksData,
} from '../lib/projectSync';
import '../blockly/blockly.css';

// Configurar idioma español y bloques personalizados una sola vez
Blockly.setLocale(EsLocale as unknown as { [key: string]: string });
registerCustomBlocks();

type RightPanelMode = 'code' | 'pinout' | 'modules';

export const BlocksEditorPage: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();

  const {
    projects,
    loadingProjects,
    projectsError,
    activeProjectId,
    activeProject,
    hardwareModules,
    assistantMode,
    setAssistantMode,
    boardProfileId,
    boardProfile,
    language,
    blocksCode,
    manualCode,
    activeCodeSource,
    schematicData,
    validationReport,
    pinoutInspected,
    schematicSynced,
    selectProject,
    upsertProjectLocal,
    setBoardProfileId,
    setLanguage,
    setBlocksCode,
    setActiveCodeSource,
    syncFromBlocks,
    setBlocksDataLive,
    setValidationReport,
    markPinoutInspected,
    syncBlocksToSchematicNow,
  } = useIdeWorkspace();

  const blocklyDivRef = useRef<HTMLDivElement | null>(null);
  const workspaceRef = useRef<Blockly.WorkspaceSvg | null>(null);
  const isHydratingRef = useRef<boolean>(false);
  const ercTimerRef = useRef<number | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [rightPanelMode, setRightPanelMode] = useState<RightPanelMode>('code');
  const [showRightPanel, setShowRightPanel] = useState<boolean>(true);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  const [templateAnchorEl, setTemplateAnchorEl] = useState<null | HTMLElement>(null);
  const [projectModalOpen, setProjectModalOpen] = useState<boolean>(false);
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(false);
  const [datasheetModule, setDatasheetModule] = useState<HardwareModuleSpec | null>(null);
  const [activeMissionLesson, setActiveMissionLesson] = useState<CourseLesson | null>(null);
  const [missionCourseId, setMissionCourseId] = useState<string>('electronica-basica');
  const [workspaceBlockTypes, setWorkspaceBlockTypes] = useState<Set<string>>(() => new Set());
  const [completingMission, setCompletingMission] = useState<boolean>(false);
  const [missionCompleted, setMissionCompleted] = useState<boolean>(false);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string }>({
    open: false,
    message: '',
  });

  // Mostrar tutorial visual rápido automáticamente solo en primera visita y con Asistente ON
  useEffect(() => {
    if (!assistantMode) return;
    try {
      const dismissed = localStorage.getItem(BLOCKS_TUTORIAL_STORAGE_KEY);
      if (dismissed !== 'true') {
        setTutorialOpen(true);
      }
    } catch {
      // ignore storage issues
    }
  }, [assistantMode]);

  // Sincronizar query param ?projectId= con el contexto compartido del IDE
  useEffect(() => {
    const queryId = searchParams.get('projectId');
    if (queryId && projects.some((p) => p.id === queryId) && queryId !== activeProjectId) {
      selectProject(queryId);
    }
  }, [searchParams, projects, activeProjectId, selectProject]);

  // Cargar Misión de Lección si se abrió desde /cursos con ?lessonId=...
  useEffect(() => {
    const qLessonId = searchParams.get('lessonId');
    const qCourseId = searchParams.get('courseId') || 'electronica-basica';
    if (!qLessonId) {
      setActiveMissionLesson(null);
      return;
    }
    let mounted = true;
    setMissionCourseId(qCourseId);
    setMissionCompleted(false);
    academyApi
      .getCourse(qCourseId)
      .then((course) => {
        if (!mounted) return;
        const found = course.lessons.find((l) => l.id === qLessonId) || null;
        setActiveMissionLesson(found);
        const recBoard = found?.labTool?.blockMission?.recommendedBoardProfile;
        if (recBoard && isValidBoardProfileId(recBoard)) {
          setBoardProfileId(recBoard);
          setActiveBlocklyBoardProfile(recBoard);
        }
      })
      .catch(() => {
        if (mounted) setActiveMissionLesson(null);
      });
    return () => {
      mounted = false;
    };
  }, [searchParams, setBoardProfileId]);

  const detectedPins = useMemo(
    () => extractSchematicConnections(schematicData || activeProject?.schematicData),
    [schematicData, activeProject?.schematicData],
  );
  const unmappedSchematicConns = useMemo(
    () =>
      findUnmappedSchematicModules(
        schematicData || activeProject?.schematicData,
        validationReport.activeModuleTypes,
      ),
    [schematicData, activeProject?.schematicData, validationReport.activeModuleTypes],
  );

  const activeProfileRef = useRef<BoardProfileId>(boardProfileId);
  const languageRef = useRef<CodeLanguage>(language);
  const schematicRef = useRef(schematicData);

  useEffect(() => {
    activeProfileRef.current = boardProfileId;
    setActiveBlocklyBoardProfile(boardProfileId);
    if (workspaceRef.current) {
      workspaceRef.current.updateToolbox(getToolboxForBoard(boardProfileId));
      refreshWorkspacePinDropdowns(workspaceRef.current);
    }
  }, [boardProfileId]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    schematicRef.current = schematicData;
  }, [schematicData]);

  // Sincronizar contexto activo del IDE para MagIA IA
  useEffect(() => {
    try {
      sessionStorage.setItem(
        'magia_active_context',
        JSON.stringify({
          source: 'blocks-ide',
          projectId: activeProject?.id,
          boardType: boardProfile.backendBoardType,
          boardProfileId: boardProfile.id,
          boardName: boardProfile.name,
          codeData: blocksCode.slice(0, 1600),
          schematicSummary: buildSchematicSummary(schematicData || activeProject?.schematicData),
          ercErrors: validationReport.errorCount,
          ercWarnings: validationReport.warningCount,
        }),
      );
    } catch {
      // ignore
    }
  }, [
    activeProject?.id,
    activeProject?.schematicData,
    schematicData,
    boardProfile,
    blocksCode,
    validationReport.errorCount,
    validationReport.warningCount,
  ]);

  const applyWarningsToWorkspace = useCallback(
    (ws: Blockly.WorkspaceSvg, report: ReturnType<typeof validateWorkspaceERC>) => {
      const warningByBlock = new Map<string, string[]>();
      for (const diag of report.diagnostics) {
        if (!diag.blockId) continue;
        if (!warningByBlock.has(diag.blockId)) warningByBlock.set(diag.blockId, []);
        const prefix = diag.severity === 'error' ? '❌ [ERC] ' : '⚠️ [ERC] ';
        warningByBlock.get(diag.blockId)!.push(`${prefix}${diag.title}: ${diag.message}`);
      }
      for (const block of ws.getAllBlocks(false)) {
        const msgs = warningByBlock.get(block.id);
        block.setWarningText(msgs && msgs.length > 0 ? msgs.join('\n') : null);
      }
    },
    [],
  );

  const runValidationNow = useCallback(() => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const profile = getBoardProfile(activeProfileRef.current);
    const report = validateWorkspaceERC(ws, profile, schematicRef.current);
    setValidationReport(report);
    setWorkspaceBlockTypes(new Set(ws.getAllBlocks(false).map((b) => b.type)));
    applyWarningsToWorkspace(ws, report);
  }, [applyWarningsToWorkspace, setValidationReport]);

  const scheduleValidation = useCallback(() => {
    if (ercTimerRef.current) {
      window.clearTimeout(ercTimerRef.current);
    }
    ercTimerRef.current = window.setTimeout(() => {
      runValidationNow();
    }, 150);
  }, [runValidationNow]);

  const recomputeCode = useCallback(
    (activateBlocksSource = false) => {
      const ws = workspaceRef.current;
      if (!ws) return '';
      try {
        const code = generateCodeFromWorkspace(
          ws,
          languageRef.current,
          activeProfileRef.current,
        );
        setBlocksCode(code, activateBlocksSource);
        return code;
      } catch (err) {
        console.error('Error al generar código:', err);
        return '';
      }
    },
    [setBlocksCode],
  );

  // Inicializar workspace de Blockly
  useEffect(() => {
    const container = blocklyDivRef.current;
    if (!container) return;

    setActiveBlocklyBoardProfile(activeProfileRef.current);

    const workspace = Blockly.inject(container, {
      toolbox: getToolboxForBoard(activeProfileRef.current),
      theme: isDark ? CONTROL_MAGIA_DARK_THEME : CONTROL_MAGIA_LIGHT_THEME,
      renderer: 'zelos',
      grid: {
        spacing: 24,
        length: 3,
        colour: isDark ? 'rgba(0, 245, 212, 0.16)' : 'rgba(13, 148, 136, 0.16)',
        snap: true,
      },
      zoom: {
        controls: true,
        wheel: true,
        startScale: 0.92,
        maxScale: 2,
        minScale: 0.4,
        scaleSpeed: 1.15,
      },
      trashcan: true,
      move: {
        scrollbars: true,
        drag: true,
        wheel: true,
      },
    });

    workspaceRef.current = workspace;

    const handleChange = (event: Blockly.Events.Abstract) => {
      if (event.isUiEvent) return;
      const isUserBlockMutation =
        !isHydratingRef.current &&
        (event.type === Blockly.Events.BLOCK_CHANGE ||
          event.type === Blockly.Events.BLOCK_CREATE ||
          event.type === Blockly.Events.BLOCK_DELETE ||
          event.type === Blockly.Events.BLOCK_MOVE);
      recomputeCode(isUserBlockMutation);
      scheduleValidation();
      if (!isHydratingRef.current) {
        setHasUnsavedChanges(true);
        try {
          setBlocksDataLive(Blockly.serialization.workspaces.save(workspace));
        } catch {
          // ignore live snapshot errors during transient block drags
        }
      }
    };

    workspace.addChangeListener(handleChange);

    const resizeObserver = new ResizeObserver(() => {
      Blockly.svgResize(workspace);
    });
    resizeObserver.observe(container);

    return () => {
      if (ercTimerRef.current) window.clearTimeout(ercTimerRef.current);
      resizeObserver.disconnect();
      workspace.removeChangeListener(handleChange);
      workspace.dispose();
      workspaceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Actualizar tema Blockly al alternar modo oscuro / claro
  useEffect(() => {
    const ws = workspaceRef.current;
    if (!ws) return;
    ws.setTheme(isDark ? CONTROL_MAGIA_DARK_THEME : CONTROL_MAGIA_LIGHT_THEME);
  }, [isDark]);

  // Recalcular código y ERC al cambiar lenguaje o placa
  useEffect(() => {
    recomputeCode();
    scheduleValidation();
  }, [language, boardProfileId, recomputeCode, scheduleValidation]);

  // Restaurar blocksData desde BD cuando cambia el proyecto activo
  useEffect(() => {
    const ws = workspaceRef.current;
    if (!ws) return;

    isHydratingRef.current = true;
    ws.clear();
    setActiveBlocklyBoardProfile(activeProfileRef.current);

    const saved = activeProject?.blocksData;
    try {
      const pureBlocks = stripMetaFromBlocksData(saved);
      if (pureBlocks) {
        Blockly.serialization.workspaces.load(pureBlocks, ws);
      } else if (typeof saved === 'string' && saved.trim().startsWith('<')) {
        const dom = Blockly.utils.xml.textToDom(saved);
        Blockly.Xml.domToWorkspace(dom, ws);
      } else {
        // Cargar plantilla inicial OLED si la placa es ESP8266 OLED, sino Blink
        const initialTpl =
          activeProfileRef.current === 'esp8266_oled_096'
            ? BLOCK_TEMPLATES[1]
            : BLOCK_TEMPLATES[0];
        Blockly.serialization.workspaces.load(initialTpl.state, ws);
      }
    } catch (err) {
      console.warn('Error al restaurar blocksData, cargando plantilla base:', err);
      Blockly.serialization.workspaces.load(BLOCK_TEMPLATES[0].state, ws);
    }

    refreshWorkspacePinDropdowns(ws);
    setBlocksDataLive(Blockly.serialization.workspaces.save(ws));
    recomputeCode();
    runValidationNow();
    setHasUnsavedChanges(false);

    setTimeout(() => {
      isHydratingRef.current = false;
    }, 120);
  }, [activeProject?.id, recomputeCode, runValidationNow]);

  const handleProjectSelect = (e: SelectChangeEvent<string>) => {
    const id = e.target.value;
    selectProject(id);
    setSearchParams(id ? { projectId: id } : {});
  };

  const handleBoardProfileChange = (e: SelectChangeEvent<string>) => {
    const nextId = e.target.value as BoardProfileId;
    setBoardProfileId(nextId);
    setActiveBlocklyBoardProfile(nextId);
    refreshWorkspacePinDropdowns(workspaceRef.current);
    setHasUnsavedChanges(true);
    const nextProfile = getBoardProfile(nextId);
    setSnackbar({
      open: true,
      message: `Placa cambiada a ${nextProfile.name}. Pines y validador ERC actualizados.`,
    });
  };

  const handleOpenPinoutPanel = () => {
    markPinoutInspected();
    if (showRightPanel && rightPanelMode === 'pinout') {
      setRightPanelMode('code');
    } else {
      setRightPanelMode('pinout');
      setShowRightPanel(true);
    }
  };

  const handleOpenModulesCatalog = () => {
    if (showRightPanel && rightPanelMode === 'modules') {
      setRightPanelMode('code');
    } else {
      setRightPanelMode('modules');
      setShowRightPanel(true);
    }
  };

  const handleInsertBlockFromCatalog = (blockType: string, mod: HardwareModuleSpec) => {
    const ws = workspaceRef.current;
    if (!ws) return;
    try {
      const blk = ws.newBlock(blockType);
      blk.initSvg();
      blk.render();
      blk.moveBy(80 + Math.round(Math.random() * 60), 80 + Math.round(Math.random() * 60));
      ws.centerOnBlock(blk.id);
      blk.select();
      recomputeCode();
      runValidationNow();
      setHasUnsavedChanges(true);
      setSnackbar({
        open: true,
        message: `Bloque de "${mod.shortLabel}" insertado en el workspace.`,
      });
    } catch (err) {
      console.warn('No se pudo insertar bloque desde catálogo:', err);
    }
  };

  const handleFocusBlock = (blockId: string) => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const block = ws.getBlockById(blockId);
    if (block) {
      ws.centerOnBlock(blockId);
      block.select();
    }
  };

  const handleSave = async (silent = false, includeSyncedSchematic = false): Promise<boolean> => {
    const ws = workspaceRef.current;
    if (!ws) return false;

    if (!activeProject) {
      setProjectModalOpen(true);
      setSnackbar({
        open: true,
        message: 'Crea o selecciona un proyecto para guardar tus bloques en la base de datos.',
      });
      return false;
    }

    setSaving(true);
    setError(null);
    try {
      const rawBlocks = Blockly.serialization.workspaces.save(ws);
      const blocksWithMeta = attachMetaToBlocksData(rawBlocks, {
        boardProfileId,
        language,
      });
      const code = recomputeCode();

      const nextSchematic = includeSyncedSchematic ? syncBlocksToSchematicNow() : schematicData;

      const updated = await projectsApi.update(activeProject.id, {
        boardType: boardProfile.backendBoardType,
        blocksData: blocksWithMeta,
        codeData: code,
        ...(nextSchematic ? { schematicData: nextSchematic } : {}),
      });

      upsertProjectLocal(updated);
      setHasUnsavedChanges(false);
      if (!silent) {
        setSnackbar({
          open: true,
          message: `Proyecto "${updated.name}" guardado (${boardProfile.shortName} · ${language === 'arduino' ? 'C++' : 'MicroPython'}).`,
        });
      }
      return true;
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Error al guardar el estado de bloques.',
      );
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSyncAndOpenSchematics = async () => {
    syncBlocksToSchematicNow();
    if (activeProject) {
      await handleSave(true, true);
    }
    navigate(activeProject ? `/schematics?projectId=${activeProject.id}` : '/schematics');
  };

  const handleGenerateCodeClick = () => {
    const code = recomputeCode();
    setRightPanelMode('code');
    setShowRightPanel(true);
    setSnackbar({
      open: true,
      message: `Código ${language === 'arduino' ? 'Arduino C++' : 'MicroPython'} generado (${code.split('\n').length} líneas).`,
    });
  };

  const handleSimulateClick = async () => {
    if (activeProject && hasUnsavedChanges) {
      await handleSave(true, true);
    }
    navigate(
      activeProject ? `/simulator?projectId=${activeProject.id}` : '/simulator',
    );
  };

  const handleUploadHardwareClick = async () => {
    if (activeProject && hasUnsavedChanges) {
      await handleSave(true, false);
    }
    navigate(
      activeProject ? `/hardware?projectId=${activeProject.id}` : '/hardware',
    );
  };

  const handleWorkflowStepClick = (step: WorkflowStepId) => {
    switch (step) {
      case 'board':
        markPinoutInspected();
        setRightPanelMode('pinout');
        setShowRightPanel(true);
        break;
      case 'logic':
        setSnackbar({
          open: true,
          message: 'Explora la categoría "Módulos Arduino" en el panel izquierdo de bloques.',
        });
        break;
      case 'erc':
        if (validationReport.errorCount > 0 || validationReport.warningCount > 0) {
          markPinoutInspected();
          setRightPanelMode('pinout');
          setShowRightPanel(true);
        } else {
          void handleSyncAndOpenSchematics();
        }
        break;
      case 'simulate':
        void handleSimulateClick();
        break;
      case 'hardware':
        void handleUploadHardwareClick();
        break;
    }
  };

  const handleGenerateBlocksFromSchematic = () => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const starterState = generateStarterBlocksFromSchematic(
      schematicData || activeProject?.schematicData,
      boardProfile,
    );
    ws.clear();
    Blockly.serialization.workspaces.load(starterState, ws);
    refreshWorkspacePinDropdowns(ws);
    setBlocksDataLive(Blockly.serialization.workspaces.save(ws));
    recomputeCode(true);
    runValidationNow();
    setHasUnsavedChanges(true);
    setSnackbar({
      open: true,
      message: `Bloques base generados automáticamente desde tu Esquemático (${boardProfile.shortName}).`,
    });
  };

  const handleApplyTemplate = (state: Record<string, unknown>, label: string) => {
    const ws = workspaceRef.current;
    if (!ws) return;
    const syncedState = applySchematicPinsToBlocklyState(state, detectedPins);
    ws.clear();
    Blockly.serialization.workspaces.load(syncedState, ws);
    refreshWorkspacePinDropdowns(ws);
    recomputeCode(true);
    runValidationNow();
    setHasUnsavedChanges(true);
    setTemplateAnchorEl(null);
    setSnackbar({
      open: true,
      message:
        detectedPins.length > 0
          ? `Plantilla "${label}" cargada con los pines reales de tu Esquemático.`
          : `Plantilla "${label}" cargada en el editor.`,
    });
  };

  const handleClearWorkspace = () => {
    const ws = workspaceRef.current;
    if (!ws) return;
    ws.clear();
    recomputeCode(true);
    runValidationNow();
    setHasUnsavedChanges(true);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(blocksCode);
      setSnackbar({ open: true, message: 'Código copiado al portapapeles.' });
    } catch {
      setSnackbar({ open: true, message: 'No se pudo copiar al portapapeles.' });
    }
  };

  const handleDownloadCode = () => {
    const ext = language === 'arduino' ? 'ino' : 'py';
    const baseName = (activeProject?.name || 'control_magia_sketch')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_');
    const blob = new Blob([blocksCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${baseName}.${ext}`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateQuickProject = async (payload: CreateProjectPayload) => {
    const ws = workspaceRef.current;
    const created = await projectsApi.create({
      ...payload,
      boardType: boardProfile.backendBoardType,
    });

    let finalProject = created;
    if (ws) {
      const rawBlocks = Blockly.serialization.workspaces.save(ws);
      const blocksWithMeta = attachMetaToBlocksData(rawBlocks, {
        boardProfileId,
        language,
      });
      const code = generateCodeFromWorkspace(ws, language, boardProfileId);
      const syncedSch = syncBlocksToSchematicNow();
      finalProject = await projectsApi.update(created.id, {
        blocksData: blocksWithMeta,
        codeData: code,
        schematicData: syncedSch,
      });
    }

    upsertProjectLocal(finalProject);
    selectProject(finalProject.id);
    setSearchParams({ projectId: finalProject.id });
    setHasUnsavedChanges(false);
    setSnackbar({
      open: true,
      message: `Proyecto "${finalProject.name}" creado y guardado.`,
    });
  };

  const handleCompleteLessonMission = async () => {
    if (!activeMissionLesson) return;
    setCompletingMission(true);
    try {
      if (isAuthenticated) {
        const res = await academyApi.completeLesson({
          courseId: missionCourseId,
          lessonId: activeMissionLesson.id,
          score: 100,
        });
        setMissionCompleted(true);
        setSnackbar({
          open: true,
          message:
            res.praiseMessage ||
            `¡Práctica "${activeMissionLesson.title}" verificada y completada (+${res.xpAwarded} XP)!`,
        });
      } else {
        setMissionCompleted(true);
        setSnackbar({
          open: true,
          message: `¡Práctica verificada con 0 errores ERC! Inicia sesión para guardar +${activeMissionLesson.xpReward} XP en tu perfil.`,
        });
      }
    } catch (err: unknown) {
      setSnackbar({
        open: true,
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo registrar el avance. Asegúrate de haber completado la lección anterior.',
      });
    } finally {
      setCompletingMission(false);
    }
  };

  const codeLines = blocksCode.split('\n');
  const hasManualCodeDivergence =
    activeCodeSource === 'code' &&
    manualCode.trim().length > 0 &&
    manualCode.trim() !== blocksCode.trim();
  const totalErcAlerts = validationReport.errorCount + validationReport.warningCount;

  return (
    <DashboardLayout
      title="Editor de Bloques"
      onNewProjectClick={() => setProjectModalOpen(true)}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {(error || projectsError) && <Alert severity="error">{error || projectsError}</Alert>}

        {/* Tarjeta de Misión de Lección Guiada (si el alumno llegó con ?lessonId=...) */}
        {activeMissionLesson?.labTool?.blockMission && (
          <BlockLessonMissionCard
            courseId={missionCourseId}
            lesson={activeMissionLesson}
            workspaceBlockTypes={workspaceBlockTypes}
            ercErrorCount={validationReport.errorCount}
            completing={completingMission}
            completed={missionCompleted}
            onCompleteMission={handleCompleteLessonMission}
            onBackToLesson={() =>
              navigate(`/cursos/${encodeURIComponent(missionCourseId)}/leccion/${encodeURIComponent(activeMissionLesson.id)}`)
            }
          />
        )}

        {/* Diagrama Gráfico Interactivo de Flujo de Trabajo (5 Etapas) + Interruptor Asistente ON/OFF */}
        <WorkflowStepperBar
          boardShortName={boardProfile.shortName}
          pinoutInspected={pinoutInspected}
          blockCount={validationReport.blockCount}
          activeModulesCount={validationReport.activeModuleTypes.length}
          hasSetupLoop={validationReport.hasSetupLoop}
          errorCount={validationReport.errorCount}
          warningCount={validationReport.warningCount}
          schematicSynced={schematicSynced}
          assistantMode={assistantMode}
          onToggleAssistantMode={setAssistantMode}
          onStepClick={handleWorkflowStepClick}
        />

        {/* Sugerencia proactiva del Asistente: Esquemático -> Bloques */}
        {assistantMode && unmappedSchematicConns.length > 0 && (
          <Alert
            severity="info"
            icon={<AutoFixHighRoundedIcon />}
            sx={{
              borderRadius: 2.5,
              border: '1px solid rgba(0, 245, 212, 0.45)',
              alignItems: 'center',
            }}
            action={
              <Button
                size="small"
                variant="contained"
                color="primary"
                onClick={handleGenerateBlocksFromSchematic}
                sx={{ fontWeight: 800, whiteSpace: 'nowrap' }}
              >
                ✨ Generar Bloques Base desde mi Esquemático
              </Button>
            }
          >
            Tu Esquemático tiene conexiones ({unmappedSchematicConns.map((c) => `${c.mcuPinLabel}→${c.targetLabel}`).join(', ')}) que aún no están en tus bloques.
          </Alert>
        )}

        {/* Barra de control superior del Editor */}
        <Paper
          sx={{
            p: 1.75,
            borderRadius: 3,
            border: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
          }}
        >
          {/* Izquierda: Proyecto + Selector de 8 Placas + Pines del Módulo + Guía + Plantillas */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
            {loadingProjects ? (
              <CircularProgress size={22} color="primary" />
            ) : projects.length > 0 ? (
              <FormControl size="small" sx={{ minWidth: 195 }}>
                <InputLabel id="blocks-project-label">Proyecto Activo</InputLabel>
                <Select
                  labelId="blocks-project-label"
                  value={activeProjectId}
                  label="Proyecto Activo"
                  onChange={handleProjectSelect}
                >
                  {projects.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            ) : (
              <Button
                size="small"
                variant="outlined"
                color="primary"
                startIcon={<AddRoundedIcon />}
                onClick={() => setProjectModalOpen(true)}
              >
                Crear Proyecto
              </Button>
            )}

            {/* Selector dinámico de las 8 placas (ESP32, ESP8266 OLED 0.96", Arduino, STM32) */}
            <FormControl size="small" sx={{ minWidth: 235 }}>
              <InputLabel id="blocks-board-profile-label">Placa / Módulo MCU</InputLabel>
              <Select
                labelId="blocks-board-profile-label"
                value={boardProfileId}
                label="Placa / Módulo MCU"
                onChange={handleBoardProfileChange}
              >
                {BOARD_PROFILE_LIST.map((bp) => (
                  <MenuItem key={bp.id} value={bp.id}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box
                        sx={{
                          width: 9,
                          height: 9,
                          borderRadius: '50%',
                          bgcolor: bp.accentColor,
                          flexShrink: 0,
                        }}
                      />
                      <Typography variant="body2" fontWeight={bp.hasIntegratedOled ? 800 : 600}>
                        {bp.name}
                      </Typography>
                    </Box>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Badge
              badgeContent={totalErcAlerts}
              color={validationReport.errorCount > 0 ? 'error' : 'warning'}
              invisible={totalErcAlerts === 0}
            >
              <Button
                size="small"
                variant={rightPanelMode === 'pinout' && showRightPanel ? 'contained' : 'outlined'}
                color={validationReport.errorCount > 0 ? 'error' : 'primary'}
                startIcon={<PushPinRoundedIcon />}
                onClick={handleOpenPinoutPanel}
                sx={{ fontWeight: 700 }}
              >
                Pines del Módulo
              </Button>
            </Badge>

            <Button
              size="small"
              variant={rightPanelMode === 'modules' && showRightPanel ? 'contained' : 'outlined'}
              color="secondary"
              startIcon={<WidgetsRoundedIcon />}
              onClick={handleOpenModulesCatalog}
              sx={{ fontWeight: 700 }}
            >
              Módulos ({hardwareModules.length})
            </Button>

            <Button
              size="small"
              variant="outlined"
              color="info"
              startIcon={<SchoolRoundedIcon />}
              onClick={() => setTutorialOpen(true)}
              sx={{ fontWeight: 700 }}
            >
              Guía Rápida
            </Button>

            <Button
              size="small"
              variant="outlined"
              color="secondary"
              startIcon={<AutoFixHighRoundedIcon />}
              onClick={(e) => setTemplateAnchorEl(e.currentTarget)}
            >
              Plantillas
            </Button>

            <Menu
              anchorEl={templateAnchorEl}
              open={Boolean(templateAnchorEl)}
              onClose={() => setTemplateAnchorEl(null)}
            >
              {BLOCK_TEMPLATES.map((tpl) => (
                <MenuItem
                  key={tpl.id}
                  onClick={() => handleApplyTemplate(tpl.state, tpl.label)}
                  sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', py: 1 }}
                >
                  <Typography variant="body2" fontWeight={700}>
                    {tpl.label}
                  </Typography>
                  {tpl.description && (
                    <Typography variant="caption" color="text.secondary">
                      {tpl.description}
                    </Typography>
                  )}
                </MenuItem>
              ))}
            </Menu>

            <Chip
              icon={
                hasUnsavedChanges ? undefined : (
                  <CheckCircleOutlineRoundedIcon sx={{ fontSize: 16 }} />
                )
              }
              label={hasUnsavedChanges ? 'Sin guardar' : 'Guardado'}
              size="small"
              color={hasUnsavedChanges ? 'warning' : 'success'}
              variant="outlined"
              sx={{ fontWeight: 600 }}
            />

            {/* Indicadores dinámicos de capacidades MakeCode de la placa activa */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
              <Chip
                size="small"
                variant="outlined"
                color={boardProfile.capabilities.wifi ? 'info' : 'default'}
                label={boardProfile.capabilities.wifi ? '📶 Wi-Fi' : 'Sin Wi-Fi'}
                sx={{ height: 22, fontSize: '0.7rem', fontWeight: 700, opacity: boardProfile.capabilities.wifi ? 1 : 0.55 }}
              />
              <Chip
                size="small"
                variant="outlined"
                color={boardProfile.capabilities.bluetooth !== 'none' ? 'primary' : 'default'}
                label={
                  boardProfile.capabilities.bluetooth === 'classic_and_ble'
                    ? '🔵 BT + BLE'
                    : boardProfile.capabilities.bluetooth === 'ble_only'
                      ? '🔵 BLE'
                      : 'Sin BT'
                }
                sx={{
                  height: 22,
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  opacity: boardProfile.capabilities.bluetooth !== 'none' ? 1 : 0.55,
                }}
              />
              <Chip
                size="small"
                variant="outlined"
                color="success"
                label={`📊 ADC ${boardProfile.capabilities.adcResolutionBits}b (${boardProfile.capabilities.adcPins.length})`}
                sx={{ height: 22, fontSize: '0.7rem', fontWeight: 700 }}
              />
              <Chip
                size="small"
                variant="outlined"
                color="secondary"
                label={`🎚️ PWM 0–${boardProfile.capabilities.pwmMaxDuty}`}
                sx={{ height: 22, fontSize: '0.7rem', fontWeight: 700 }}
              />
              {boardProfile.capabilities.dacPins.length > 0 && (
                <Chip
                  size="small"
                  variant="outlined"
                  color="secondary"
                  label={`DAC (${boardProfile.capabilities.dacPins.length})`}
                  sx={{ height: 22, fontSize: '0.7rem', fontWeight: 700 }}
                />
              )}
              {boardProfile.capabilities.touchPins.length > 0 && (
                <Chip
                  size="small"
                  variant="outlined"
                  color="info"
                  label={`Touch (${boardProfile.capabilities.touchPins.length})`}
                  sx={{ height: 22, fontSize: '0.7rem', fontWeight: 700 }}
                />
              )}
            </Box>
          </Box>

          {/* Derecha: Lenguaje + Guardar + Código + Esquemáticos + Simular + Cargar */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={language}
              onChange={(_, val: CodeLanguage | null) => {
                if (val) {
                  setLanguage(val);
                  setHasUnsavedChanges(true);
                }
              }}
              color="primary"
            >
              <ToggleButton value="arduino" sx={{ fontWeight: 700, px: 1.25 }}>
                Arduino C++
              </ToggleButton>
              <ToggleButton value="micropython" sx={{ fontWeight: 700, px: 1.25 }}>
                MicroPython
              </ToggleButton>
            </ToggleButtonGroup>

            <Divider orientation="vertical" flexItem sx={{ mx: 0.25, display: { xs: 'none', sm: 'block' } }} />

            <Button
              size="small"
              variant="contained"
              color="success"
              startIcon={saving ? <CircularProgress size={14} color="inherit" /> : <SaveRoundedIcon />}
              disabled={saving}
              onClick={() => handleSave(false, true)}
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </Button>

            <Button
              size="small"
              variant={rightPanelMode === 'code' && showRightPanel ? 'contained' : 'outlined'}
              color="primary"
              startIcon={<CodeRoundedIcon />}
              onClick={handleGenerateCodeClick}
            >
              Código
            </Button>

            <Tooltip title="Sincronizar placa y módulos usados hacia el Editor de Esquemáticos">
              <Button
                size="small"
                variant="outlined"
                color="primary"
                startIcon={<SyncRoundedIcon />}
                onClick={handleSyncAndOpenSchematics}
              >
                Esquemático
              </Button>
            </Tooltip>

            <Button
              size="small"
              variant="contained"
              color="secondary"
              startIcon={<PlayArrowRoundedIcon />}
              onClick={handleSimulateClick}
            >
              Simular
            </Button>

            <Button
              size="small"
              variant="outlined"
              color="success"
              startIcon={<UploadRoundedIcon />}
              onClick={handleUploadHardwareClick}
            >
              Cargar
            </Button>

            <Tooltip title="Limpiar lienzo de bloques">
              <IconButton size="small" color="error" onClick={handleClearWorkspace}>
                <DeleteSweepRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        </Paper>

        {/* Banner compacto de alertas ERC y/o pines sincronizados con Esquemáticos */}
        {(totalErcAlerts > 0 || detectedPins.length > 0 || boardProfile.hasIntegratedOled) && (
          <Paper
            variant="outlined"
            sx={{
              px: 2,
              py: 0.9,
              borderRadius: 2.5,
              borderColor:
                validationReport.errorCount > 0
                  ? 'rgba(239, 68, 68, 0.5)'
                  : 'rgba(0, 245, 212, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 1,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              {boardProfile.hasIntegratedOled && boardProfile.oledConfig && (
                <Chip
                  size="small"
                  label={`OLED 0.96" integrada · SDA=${boardProfile.oledConfig.sdaLabel} · SCL=${boardProfile.oledConfig.sclLabel}`}
                  sx={{
                    fontWeight: 700,
                    bgcolor: 'rgba(168, 85, 247, 0.16)',
                    color: isDark ? '#E9D5FF' : '#6B21A8',
                    border: '1px solid rgba(168, 85, 247, 0.45)',
                  }}
                />
              )}

              {validationReport.errorCount > 0 && (
                <Chip
                  size="small"
                  icon={<ErrorOutlineRoundedIcon />}
                  color="error"
                  label={`${validationReport.errorCount} error(es) ERC detectado(s)`}
                  onClick={() => {
                    markPinoutInspected();
                    setRightPanelMode('pinout');
                    setShowRightPanel(true);
                  }}
                  sx={{ fontWeight: 700, cursor: 'pointer' }}
                />
              )}

              {validationReport.warningCount > 0 && (
                <Chip
                  size="small"
                  icon={<WarningAmberRoundedIcon />}
                  color="warning"
                  variant="outlined"
                  label={`${validationReport.warningCount} advertencia(s) ERC`}
                  onClick={() => {
                    markPinoutInspected();
                    setRightPanelMode('pinout');
                    setShowRightPanel(true);
                  }}
                  sx={{ fontWeight: 700, cursor: 'pointer' }}
                />
              )}

              {detectedPins.length > 0 && (
                <>
                  <Typography variant="caption" fontWeight={800} color="primary">
                    🔗 Esquemático:
                  </Typography>
                  {detectedPins.slice(0, 5).map((conn) => (
                    <Chip
                      key={`${conn.mcuPinId}-${conn.targetCompId}`}
                      size="small"
                      label={`${conn.mcuPinLabel} → ${conn.targetLabel}`}
                      sx={{
                        fontWeight: 700,
                        borderColor: conn.wireColor,
                        color: 'text.primary',
                      }}
                      variant="outlined"
                    />
                  ))}
                </>
              )}
            </Box>

            <Button
              size="small"
              startIcon={<AccountTreeRoundedIcon />}
              onClick={handleSyncAndOpenSchematics}
            >
              Sincronizar y Abrir Esquemático
            </Button>
          </Paper>
        )}

        {/* Área Principal: Split Blockly + (Código Generado | Pines del Módulo & ERC) */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: showRightPanel
              ? { xs: '1fr', lg: 'minmax(0, 1.75fr) minmax(360px, 1fr)' }
              : '1fr',
            gap: 2,
            height: { xs: 'auto', lg: 'calc(100vh - 270px)' },
            minHeight: 540,
          }}
        >
          {/* Contenedor Blockly */}
          <Paper
            className="control-magia-blockly"
            sx={{
              borderRadius: 3,
              overflow: 'hidden',
              border: '1px solid',
              borderColor: isDark ? 'rgba(0, 245, 212, 0.25)' : 'divider',
              position: 'relative',
              minHeight: { xs: 500, lg: '100%' },
              backgroundColor: isDark ? '#042525' : '#F0FDFA',
            }}
          >
            <Box
              ref={blocklyDivRef}
              sx={{
                width: '100%',
                height: '100%',
                minHeight: 500,
              }}
            />
          </Paper>

          {/* Panel Derecho: Alterna entre Código Generado, Pines del Módulo & ERC y Catálogo Comercial */}
          {showRightPanel &&
            (rightPanelMode === 'pinout' ? (
              <BoardPinoutPanel
                profile={boardProfile}
                usedPins={validationReport.usages}
                diagnostics={validationReport.diagnostics}
                onClose={() => setRightPanelMode('code')}
                onFocusBlock={handleFocusBlock}
              />
            ) : rightPanelMode === 'modules' ? (
              <ModulesCatalogPanel
                modules={hardwareModules}
                onInspectDatasheet={(mod) => setDatasheetModule(mod)}
                onInsertBlock={handleInsertBlockFromCatalog}
                onClose={() => setRightPanelMode('code')}
              />
            ) : (
              <Paper
                sx={{
                  borderRadius: 3,
                  border: '1px solid',
                  borderColor: isDark ? 'rgba(255, 0, 229, 0.25)' : 'divider',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  minHeight: { xs: 360, lg: '100%' },
                  backgroundColor: isDark ? '#070D20' : '#0F172A',
                  color: '#E2E8F0',
                }}
              >
                <Box
                  sx={{
                    px: 2,
                    py: 1.35,
                    borderBottom: '1px solid rgba(0, 212, 255, 0.18)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                    <CodeRoundedIcon sx={{ color: '#00D4FF', fontSize: 20 }} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle2" fontWeight={700} color="#FFFFFF" noWrap>
                        {language === 'arduino' ? 'sketch.ino (Arduino C++)' : 'main.py (MicroPython)'}
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#94A3B8', display: 'block' }} noWrap>
                        {boardProfile.shortName} · {codeLines.length} líneas
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Tooltip title="Enviar este código de Bloques al Editor de Código y marcarlo como fuente activa">
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<SyncRoundedIcon sx={{ fontSize: 15 }} />}
                        onClick={() => {
                          const fresh = recomputeCode(true);
                          if (fresh) {
                            syncFromBlocks();
                          }
                          setSnackbar({
                            open: true,
                            message: '🔄 Bloques sincronizados al Editor de Código como fuente activa.',
                          });
                        }}
                        sx={{
                          py: 0.25,
                          px: 1,
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: '#00F5D4',
                          borderColor: 'rgba(0, 245, 212, 0.4)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        🔄 Sincronizar a Código
                      </Button>
                    </Tooltip>
                    <Tooltip title="Ver Pines del Módulo y Diagnóstico ERC">
                      <IconButton
                        size="small"
                        onClick={handleOpenPinoutPanel}
                        sx={{ color: '#00F5D4' }}
                      >
                        <PushPinRoundedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Copiar código">
                      <IconButton size="small" onClick={handleCopyCode} sx={{ color: '#00D4FF' }}>
                        <ContentCopyRoundedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Descargar archivo">
                      <IconButton size="small" onClick={handleDownloadCode} sx={{ color: '#FF00E5' }}>
                        <DownloadRoundedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Box>
                </Box>

                {hasManualCodeDivergence && (
                  <Alert
                    severity="warning"
                    sx={{
                      borderRadius: 0,
                      py: 0.5,
                      bgcolor: 'rgba(245, 158, 11, 0.16)',
                      color: '#FDE68A',
                      borderBottom: '1px solid rgba(251, 191, 36, 0.45)',
                      '& .MuiAlert-icon': { color: '#FBBF24' },
                    }}
                  >
                    <Typography variant="caption" sx={{ display: 'block', fontWeight: 700, mb: 0.5 }}>
                      El Editor de Código tiene ediciones manuales distintas a estos bloques.
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      <Button
                        size="small"
                        variant="contained"
                        color="warning"
                        onClick={() => {
                          setActiveCodeSource('blocks');
                          setSnackbar({
                            open: true,
                            message: '🧩 Bloques activados como fuente principal para Simulador y Hardware.',
                          });
                        }}
                        sx={{ py: 0.2, fontSize: '0.7rem', fontWeight: 800, color: '#020617' }}
                      >
                        Usar Bloques como fuente activa
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() =>
                          navigate(
                            activeProjectId
                              ? `/code?projectId=${encodeURIComponent(activeProjectId)}`
                              : '/code',
                          )
                        }
                        sx={{ py: 0.2, fontSize: '0.7rem', color: '#FDE68A', borderColor: 'rgba(251, 191, 36, 0.55)' }}
                      >
                        Ir al Editor de Código
                      </Button>
                    </Box>
                  </Alert>
                )}

                <Box
                  component="pre"
                  sx={{
                    flexGrow: 1,
                    m: 0,
                    p: 2,
                    overflow: 'auto',
                    fontFamily: '"JetBrains Mono", "Fira Code", monospace',
                    fontSize: '0.82rem',
                    lineHeight: 1.65,
                    color: '#E2E8F0',
                  }}
                >
                  {codeLines.map((line, index) => (
                    <Box
                      key={index}
                      sx={{
                        display: 'flex',
                        gap: 2,
                        '&:hover': { backgroundColor: 'rgba(0, 212, 255, 0.06)' },
                      }}
                    >
                      <Box
                        component="span"
                        sx={{
                          minWidth: 28,
                          textAlign: 'right',
                          userSelect: 'none',
                          color: '#475569',
                        }}
                      >
                        {index + 1}
                      </Box>
                      <Box
                        component="span"
                        sx={{
                          color:
                            line.trim().startsWith('//') || line.trim().startsWith('#')
                              ? '#64748B'
                              : line.includes('void ') ||
                                  line.includes('def ') ||
                                  line.includes('while ')
                                ? '#00D4FF'
                                : line.includes('digitalWrite') ||
                                    line.includes('pinMode') ||
                                    line.includes('Serial') ||
                                    line.includes('display.') ||
                                    line.includes('oled.')
                                  ? '#FF66EE'
                                  : '#E2E8F0',
                        }}
                      >
                        {line || ' '}
                      </Box>
                    </Box>
                  ))}
                </Box>
              </Paper>
            ))}
        </Box>
      </Box>

      <BlocksQuickTutorialModal
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
      />

      <ModuleDatasheetCardModal
        module={datasheetModule}
        open={Boolean(datasheetModule)}
        onClose={() => setDatasheetModule(null)}
        onInsertBlock={handleInsertBlockFromCatalog}
        onInsertToSchematic={() => {
          void handleSyncAndOpenSchematics();
        }}
      />

      <ProjectModal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        onSubmit={handleCreateQuickProject}
      />

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3400}
        onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
        message={snackbar.message}
      />
    </DashboardLayout>
  );
};
