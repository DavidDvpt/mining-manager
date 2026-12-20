import { useState, type ReactNode } from 'react';
import { RunningTransactionsContext } from './runningTransactionsContext';
import { RunningTransactionsModal } from './RunningTransactionsModal';

export function RunningTransactionsProvider({
  children,
}: {
  children: ReactNode;
}): import('react').JSX.Element {
  const [open, setOpen] = useState(false);

  return (
    <RunningTransactionsContext.Provider
      value={{ openRunningTransactions: () => setOpen(true) }}
    >
      {children}
      <RunningTransactionsModal open={open} onOpenChange={setOpen} />
    </RunningTransactionsContext.Provider>
  );
}
