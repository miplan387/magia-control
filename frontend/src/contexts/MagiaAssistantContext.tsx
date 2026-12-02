import React, { createContext, useCallback, useContext, useMemo, useReducer } from 'react';
import { useLocation } from 'react-router-dom';
import type { MagiaLessonContext } from '../lib/ai/magiaClient';
import {
  INITIAL_MAGIA_ASSISTANT_STATE,
  magiaAssistantReducer,
  resolveEffectiveMagiaRegistration,
} from './magiaAssistantState';
import type { ActiveLessonRegistration } from './magiaAssistantState';

export {
  INITIAL_MAGIA_ASSISTANT_STATE,
  magiaAssistantReducer,
  resolveEffectiveMagiaRegistration,
  resolveRouteMagiaContext,
} from './magiaAssistantState';
export type { ActiveLessonRegistration } from './magiaAssistantState';

export interface MagiaAssistantContextValue {
  isOpen: boolean;
  isExpanded: boolean;
  lessonContext: MagiaLessonContext;
  lessonKey: string;
  hasExplicitLessonContext: boolean;
  externalPrompt: { id: number; prompt: string } | null;
  openWidget: () => void;
  openExpanded: () => void;
  closeWidget: () => void;
  toggleExpanded: () => void;
  setOpen: (value: boolean) => void;
  setLessonContext: (registration: ActiveLessonRegistration | null) => void;
  startVirtualWorkshopGuide: (registration: ActiveLessonRegistration, initialPrompt?: string) => void;
  clearVirtualWorkshopGuide: () => void;
  sendExternalPrompt: (prompt: string) => void;
}

const MagiaAssistantContext = createContext<MagiaAssistantContextValue | null>(null);

export const MagiaAssistantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const [state, dispatch] = useReducer(magiaAssistantReducer, INITIAL_MAGIA_ASSISTANT_STATE);

  const openWidget = useCallback(() => dispatch({ type: 'OPEN_WIDGET' }), []);
  const openExpanded = useCallback(() => dispatch({ type: 'OPEN_EXPANDED' }), []);
  const closeWidget = useCallback(() => dispatch({ type: 'CLOSE_WIDGET' }), []);
  const toggleExpanded = useCallback(() => dispatch({ type: 'TOGGLE_EXPANDED' }), []);
  const setOpen = useCallback((value: boolean) => dispatch({ type: 'SET_OPEN', value }), []);
  const setLessonContext = useCallback(
    (payload: ActiveLessonRegistration | null) =>
      dispatch({ type: 'SET_LESSON_CONTEXT', payload }),
    [],
  );
  const startVirtualWorkshopGuide = useCallback(
    (registration: ActiveLessonRegistration, initialPrompt?: string) => {
      dispatch({
        type: 'START_WORKSHOP_GUIDE',
        registration,
        initialPrompt: initialPrompt?.trim() || undefined,
        id: Date.now(),
      });
    },
    [],
  );
  const clearVirtualWorkshopGuide = useCallback(
    () => dispatch({ type: 'CLEAR_WORKSHOP_GUIDE' }),
    [],
  );
  const sendExternalPrompt = useCallback((prompt: string) => {
    const clean = prompt.trim();
    if (!clean) return;
    dispatch({ type: 'SEND_EXTERNAL_PROMPT', id: Date.now(), prompt: clean });
  }, []);

  const effective = useMemo(
    () =>
      resolveEffectiveMagiaRegistration(
        state.lessonRegistration,
        location.pathname,
        state.workshopGuide,
      ),
    [state.lessonRegistration, state.workshopGuide, location.pathname],
  );

  const value = useMemo<MagiaAssistantContextValue>(
    () => ({
      isOpen: state.isOpen,
      isExpanded: state.isExpanded,
      lessonContext: effective.context,
      lessonKey: effective.lessonKey,
      hasExplicitLessonContext: Boolean(state.lessonRegistration || state.workshopGuide),
      externalPrompt: state.externalPrompt,
      openWidget,
      openExpanded,
      closeWidget,
      toggleExpanded,
      setOpen,
      setLessonContext,
      startVirtualWorkshopGuide,
      clearVirtualWorkshopGuide,
      sendExternalPrompt,
    }),
    [
      state.isOpen,
      state.isExpanded,
      state.lessonRegistration,
      state.workshopGuide,
      state.externalPrompt,
      effective,
      openWidget,
      openExpanded,
      closeWidget,
      toggleExpanded,
      setOpen,
      setLessonContext,
      startVirtualWorkshopGuide,
      clearVirtualWorkshopGuide,
      sendExternalPrompt,
    ],
  );

  return (
    <MagiaAssistantContext.Provider value={value}>
      {children}
    </MagiaAssistantContext.Provider>
  );
};

export function useMagiaAssistant(): MagiaAssistantContextValue {
  const ctx = useContext(MagiaAssistantContext);
  if (!ctx) {
    throw new Error('useMagiaAssistant debe usarse dentro de <MagiaAssistantProvider>');
  }
  return ctx;
}
