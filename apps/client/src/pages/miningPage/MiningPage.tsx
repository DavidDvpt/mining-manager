import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { SidebarLayout } from '@/layouts/sidebarLayout';
import { useTranslations } from '@/i18n/useTranslations';
import { useGetApiV1MiningCurrent } from '@/api/generated/miningManagerAPI';
import { TrackerSettingsModal } from './current/TrackerSettingsModal';
import { miningButtons } from './constants';

/** Render mining navigation, disabling creation while a session is open or unknown. */
export function MiningPage(): import('react').JSX.Element {
  const { t } = useTranslations();
  const current = useGetApiV1MiningCurrent();
  const navigate = useNavigate();
  const location = useLocation();
  const locationRef = useRef(location);
  locationRef.current = location;
  const [trackerRequested, setTrackerRequested] = useState(false);
  const isCurrentRoute = Boolean(current.data?.id && location.pathname === `/mining/${current.data.id}/current`);
  const [navigationError, setNavigationError] = useState(false);
  const manualRequest = useRef(false);
  const initialErrorNotified = useRef(false);

  // Notify background loading failures once; manual attempts report their own errors.
  useEffect(() => {
    if (!current.isError) {
      initialErrorNotified.current = false;
      return;
    }
    if (!manualRequest.current && !initialErrorNotified.current) {
      initialErrorNotified.current = true;
      toast.error(t('MINING.CURRENT_LOAD_ERROR'));
    }
  }, [current.isError, t]);

  /** Fetch the open session and navigate with its data if the user has not navigated away. */
  async function openCurrentSession() {
    setNavigationError(false);
    const origin = locationRef.current;
    manualRequest.current = true;
    const result = await current.refetch();
    if (locationRef.current !== origin) return;
    if (result.isError) {
      setNavigationError(true);
      toast.error(t('MINING.CURRENT_LOAD_ERROR'));
    } else {
      manualRequest.current = false;
      if (!result.data) return;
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
        openTrackerSettings: () => {
          if (!current.data) return;
          setTrackerRequested(true);
          if (!isCurrentRoute) navigate(`/mining/${current.data.id}/current`, { state: { session: current.data } });
        },
        hasCurrentSession:
          Boolean(current.data) || current.isPending || current.isError,
      })}
      sidebarLabel={t('MINING.SIDEBAR_LABEL')}
    >
      {navigationError && <p role="alert">{t('MINING.CURRENT_LOAD_ERROR')}</p>}
      {isCurrentRoute && <TrackerSettingsModal key={current.data?.id} requested={trackerRequested} onRequestHandled={() => setTrackerRequested(false)} />}
      <Outlet />
    </SidebarLayout>
  );
}
export default MiningPage;
