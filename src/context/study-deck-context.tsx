import React, { createContext, useContext } from 'react';
import { useStudyDeck } from '@/hooks/use-study-deck';

type StudyDeckContextValue = ReturnType<typeof useStudyDeck>;

const StudyDeckContext = createContext<StudyDeckContextValue | null>(null);

export function StudyDeckProvider({
  focusedHanziId,
  children,
}: {
  focusedHanziId?: string;
  children: React.ReactNode;
}) {
  const value = useStudyDeck(focusedHanziId);
  return <StudyDeckContext.Provider value={value}>{children}</StudyDeckContext.Provider>;
}

export function useStudyDeckContext(): StudyDeckContextValue {
  const ctx = useContext(StudyDeckContext);
  if (!ctx) {
    throw new Error('useStudyDeckContext must be used inside StudyDeckProvider');
  }
  return ctx;
}
