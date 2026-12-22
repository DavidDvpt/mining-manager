import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { SidebarLayout } from '@/layouts/sidebarLayout';
import { useTranslations } from '@/i18n/useTranslations';
import type { getApiV1MiningCurrent } from '@/api/generated/miningManagerAPI';
import type { UseQueryResult } from '@tanstack/react-query';
import { chatTrackerMenu, useChatTracker } from '@/modules/chatTracker';
import { miningButtons } from './constants';

type MiningLayoutProps = {
  current: UseQueryResult<
    Awaited<ReturnType<typeof getApiV1MiningCurrent>>,
    unknown
  >;
};

/** Render mining navigation, including the chat tracker commands, around the mining routes. */
export function MiningLayout({
  current,
}: MiningLayoutProps): import('react').JSX.Element {
  const { t } = useTranslations();
  const tracker = useChatTracker();
  const navigate = useNavigate();
  const location = useLocation();
  const locationRef = useRef(location);
  locationRef.current = location;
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

  /** Open the loaded session, or fetch it first and navigate if the user has not moved away. */
  async function openCurrentSession() {
    setNavigationError(false);
    if (current.data && !current.isError) {
      navigate(`/mining/${current.data.id}/current`);
      return;
    }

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
      navigate(`/mining/${result.data.id}/current`);
    }
  }

  return (
    <SidebarLayout
      buttons={miningButtons(t, {
        currentSessionId: current.data?.id,
        openCurrentSession,
        trackerMenu: chatTrackerMenu(t, tracker, !current.data?.id),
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
