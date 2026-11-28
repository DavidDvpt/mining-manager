import { Outlet, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { SidebarLayout } from '@/layouts/sidebarLayout';
import { useTranslations } from '@/i18n/useTranslations';
import { useGetApiV1MiningCurrent } from '@/api/generated/miningManagerAPI';
import { miningButtons } from './constants';

/** Render mining navigation, disabling creation while a session is open or unknown. */
export function MiningPage(): import('react').JSX.Element {
  const { t } = useTranslations();
  const current = useGetApiV1MiningCurrent();
  const navigate = useNavigate();
  const [navigationError, setNavigationError] = useState(false);

  /** Fetch the latest open session and navigate to its current page when available. */
  async function openCurrentSession() {
    setNavigationError(false);
    const result = await current.refetch();
    if (result.isError) {
      setNavigationError(true);
    } else if (result.data) {
      navigate(`/mining/${result.data.id}/current`, {
        state: { session: result.data },
      });
    }
  }
  return (
    <SidebarLayout
      buttons={miningButtons(t, {
        currentSessionId: current.data?.id,
        openCurrentSession,
        hasCurrentSession:
          Boolean(current.data) || current.isPending || current.isError,
      })}
      sidebarLabel={t('MINING.SIDEBAR_LABEL')}
    >
      {navigationError && <p role="alert">{t('MINING.CURRENT_LOAD_ERROR')}</p>}
      <Outlet />
    </SidebarLayout>
  );
}
export default MiningPage;
