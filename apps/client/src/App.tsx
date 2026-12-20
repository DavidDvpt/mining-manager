import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';

import { queryClient } from '@/lib/react-query/queryClient';
import { AppRouter } from '@/router/AppRouter';
import { RunningTransactionsProvider } from '@/modules/runningTransactions';

/** Render application-wide providers and the browser router. */
export function App(): import('react').JSX.Element {
  return (
    <QueryClientProvider client={queryClient}>
      <Toaster
        className="toast-container"
        position="bottom-right"
        expand
        visibleToasts={10}
        duration={4000}
        toastOptions={{
          classNames: {
            toast: 'app-toast',
            success: 'app-toast-success',
            error: 'app-toast-error',
            info: 'app-toast-info',
          },
        }}
      />
      <RunningTransactionsProvider>
        <BrowserRouter>
          <AppRouter />
        </BrowserRouter>
      </RunningTransactionsProvider>
    </QueryClientProvider>
  );
}

export default App;
