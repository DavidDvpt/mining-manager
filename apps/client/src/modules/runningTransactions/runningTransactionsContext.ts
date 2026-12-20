import { createContext, useContext } from 'react';

export const RunningTransactionsContext = createContext<{
  openRunningTransactions: () => void;
} | null>(null);

export function useRunningTransactions() {
  const context = useContext(RunningTransactionsContext);

  if (!context) {
    throw new Error(
      'useRunningTransactions requires RunningTransactionsProvider',
    );
  }

  return context;
}
