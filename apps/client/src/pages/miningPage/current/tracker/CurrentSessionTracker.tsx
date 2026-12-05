import { useCallback, useState } from 'react';
import type { ChatEvent } from '@em-app/workers';
import { useTranslations } from '@/i18n/useTranslations';
import type { MiningOutletContext } from '@/shared/types/mining';
import { TrackerSettingsModal } from './TrackerSettingsModal';

const categoryLabels = {
  claims: 'TRACKER.CLAIMS',
  receivedItems: 'TRACKER.RECEIVED_ITEMS',
  globals: 'TRACKER.GLOBALS',
} as const;

/** Consume parsed events for one session and keep activity renders local to its tracker. */
export function CurrentSessionTracker({
  settings,
}: {
  settings: MiningOutletContext | null;
}) {
  const { t } = useTranslations();
  const [activity, setActivity] = useState<{
    count: number;
    latest: ChatEvent;
  }>();
  /** Count a parsed event and retain only the latest payload for the current session. */
  const receiveEvent = useCallback((event: ChatEvent) => {
    setActivity((previous) => ({
      count: (previous?.count ?? 0) + 1,
      latest: event,
    }));
  }, []);
  const category = activity?.latest.category;
  const latest =
    category === 'claims' ||
    category === 'receivedItems' ||
    category === 'globals'
      ? t(categoryLabels[category])
      : undefined;

  return (
    <TrackerSettingsModal
      requested={settings?.trackerRequested ?? false}
      onRequestHandled={settings?.onTrackerRequestHandled}
      onRunningChange={settings?.onTrackerRunningChange}
      toggleRequested={settings?.trackerToggleRequested ?? false}
      onToggleHandled={settings?.onTrackerToggleHandled}
      onEvent={receiveEvent}
      activity={t('TRACKER.RUNNING').replace(
        '{count}',
        String(activity?.count ?? 0),
      )}
      latest={latest}
    />
  );
}
