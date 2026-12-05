import { useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { useGetApiV1LootMining } from '@/api/generated/miningManagerAPI';
import { ClaimTracker } from './claim-tracker';
import { ClaimToastImage } from './ClaimToastImage';
import type { ChatEvent } from '@em-app/workers';
import { useTranslations } from '@/i18n/useTranslations';
import type { MiningOutletContext } from '@/shared/types/mining';
import { TrackerSettingsModal } from './TrackerSettingsModal';

/** Consume parsed events for one session and keep activity renders local to its tracker. */
export function CurrentSessionTracker({
  settings,
}: {
  settings: MiningOutletContext | null;
}) {
  const { t } = useTranslations();
  useGetApiV1LootMining({ search_type: 'OE' });
  const localTracker = useRef(new ClaimTracker());
  const claimTracker = settings?.claimTracker ?? localTracker.current;
  const trackerRef = useRef(claimTracker);
  trackerRef.current = claimTracker;
  const translate = useRef(t);
  translate.current = t;
  /** Apply each event once and notify the user of claim transitions. */
  const receiveEvent = useCallback((event: ChatEvent) => {
    const result = trackerRef.current.process(event);
    if (result?.kind === 'found') {
      toast(
        translate
          .current('TRACKER.CLAIM_FOUND')
          .replace('{resource}', result.claim.resource)
          .replace('{type}', result.claim.type),
        {
          className: 'app-toast-claim app-toast-resource',
          icon: <ClaimToastImage resource={result.claim.resource} />,
        },
      );
    } else if (result?.kind === 'depleted') {
      toast.success(
        translate
          .current('TRACKER.CLAIM_DEPLETED')
          .replace('{resource}', result.claim.resource)
          .replace('{quantity}', result.claim.quantity)
          .replace('{tt}', result.claim.tt),
        {
          className: 'app-toast-resource',
          icon: <ClaimToastImage resource={result.claim.resource} />,
        },
      );
    }
  }, []);

  return (
    <TrackerSettingsModal
      requested={settings?.trackerRequested ?? false}
      onRequestHandled={settings?.onTrackerRequestHandled}
      onRunningChange={settings?.onTrackerRunningChange}
      toggleRequested={settings?.trackerToggleRequested ?? false}
      onToggleHandled={settings?.onTrackerToggleHandled}
      onEvent={receiveEvent}
      activity={t('TRACKER.ACTIVE')}
    />
  );
}
