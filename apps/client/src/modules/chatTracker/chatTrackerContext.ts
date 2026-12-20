import { createContext, useContext } from 'react';
import type { ChatTrackerValue } from './chatTracker.types';

export const ChatTrackerContext = createContext<ChatTrackerValue | null>(null);

/** Read the tracker state and commands provided by the nearest ChatTrackerProvider. */
export function useChatTracker(): ChatTrackerValue {
  const context = useContext(ChatTrackerContext);
  if (!context) throw new Error('useChatTracker requires ChatTrackerProvider');
  return context;
}
