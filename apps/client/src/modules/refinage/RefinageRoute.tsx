import { useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useTranslations } from '@/i18n/useTranslations';
import type { RefinageRouteState } from '@/shared/types/refinage';
import { RefinageModal } from './RefinageModal';

/** Resolve the route state and render the refinement form independently of its parent page. */
export function RefinageRoute(): import('react').JSX.Element | null {
  const { id, sessionId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslations();
  const state = location.state as RefinageRouteState | null;
  const returnPath =
    location.pathname.replace(/\/[^/]+\/refinage\/?$/, '') || '/';

  const isStock =
    state?.scope === 'stock' &&
    state.itemRow?.kind === 'material' &&
    state.itemRow.id === id &&
    !state.sessionLine &&
    !sessionId;

  const isMining =
    state?.scope === 'mining' &&
    state.sessionLine?.itemId === id &&
    state.sessionLine.sessionId === sessionId &&
    state.sessionLine.type === 'PRODUCED' &&
    !state.itemRow;

  const isValid = isStock || isMining;

  useEffect(() => {
    if (!isValid) {
      toast.error(t('MINING.REFINAGE_ERROR'), {
        id: 'refinage-invalid-context',
      });
      navigate(returnPath, { replace: true });
    }
  }, [isValid, navigate, returnPath, t]);

  const close = (): void => navigate(returnPath, { replace: true });

  if (isValid && state) {
    return <RefinageModal source={state} onCancel={close} />;
  }

  return null;
}
