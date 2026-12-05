import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { SidebarLayout } from '@/layouts/sidebarLayout';
import { useTranslations } from '@/i18n/useTranslations';
import { useGetApiV1MiningCurrent } from '@/api/generated/miningManagerAPI';
import { miningButtons } from './constants';
import { ClaimTracker } from './current/tracker/claim-tracker';
import { TrackerHelp } from './current/tracker/TrackerHelp';

import type { MiningOutletContext } from '@/shared/types/mining';

/** Render mining navigation and forward tracker settings requests to the matching session route. */
export function MiningPage(): import('react').JSX.Element {
  const { t } = useTranslations();
  const current = useGetApiV1MiningCurrent();
  const claimsBySession = useRef<{ id: string; tracker: ClaimTracker } | undefined>(undefined);
  if (current.data?.id && claimsBySession.current?.id !== current.data.id) {
    claimsBySession.current = {
      id: current.data.id,
      tracker: new ClaimTracker(),
    };
  }
  if (!current.isPending && !current.isError && !current.data) {
    claimsBySession.current = undefined;
  }
  const navigate = useNavigate();
  const location = useLocation();
  const locationRef = useRef(location);
  locationRef.current = location;
  const [trackerSessionId, setTrackerSessionId] = useState<string>();
  const [trackerRunning, setTrackerRunning] = useState(false);
  const [trackerToggleRequested, setTrackerToggleRequested] = useState(false);
  const [trackerHelpRequested, setTrackerHelpRequested] = useState(false);
  const isCurrentRoute = Boolean(
    current.data?.id &&
    location.pathname === `/mining/${current.data.id}/current`,
  );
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
        /** Open tracker settings for the current session, navigating to it when needed. */
        openTrackerSettings: () => {
          if (!current.data) return;
          setTrackerSessionId(current.data.id);
          if (!isCurrentRoute)
            navigate(`/mining/${current.data.id}/current`, {
              state: { session: current.data },
            });
        },
        trackerRunning,
        toggleTracker: () => {
          if (isCurrentRoute) setTrackerToggleRequested(true);
        },
        openTrackerHelp: () => setTrackerHelpRequested(true),
        hasCurrentSession:
          Boolean(current.data) || current.isPending || current.isError,
      })}
      sidebarLabel={t('MINING.SIDEBAR_LABEL')}
    >
      <TrackerHelp
        open={trackerHelpRequested}
        onClose={() => setTrackerHelpRequested(false)}
      />
      {navigationError && <p role="alert">{t('MINING.CURRENT_LOAD_ERROR')}</p>}
      <Outlet
        context={
          {
            claimTracker: claimsBySession.current?.tracker,
            trackerRequested:
              isCurrentRoute && trackerSessionId === current.data?.id,
            /** Clear the sidebar request after the session handles it. */
            onTrackerRequestHandled: () => setTrackerSessionId(undefined),
            trackerRunning,
            onTrackerRunningChange: setTrackerRunning,
            trackerToggleRequested,
            onTrackerToggleHandled: () => setTrackerToggleRequested(false),
            trackerHelpRequested,
            onTrackerHelpHandled: () => setTrackerHelpRequested(false),
          } satisfies MiningOutletContext
        }
      />
    </SidebarLayout>
  );
}
export default MiningPage;
