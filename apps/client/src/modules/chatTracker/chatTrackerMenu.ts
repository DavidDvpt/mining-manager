import type { TranslationKey } from '@/i18n/types';
import type { SidebarButtonType } from '@/shared/types/layout';
import type { ChatTrackerValue } from './chatTracker.types';

type Translate = (key: TranslationKey) => string;

/**
 * Build the sidebar group for tracker settings, help and start/stop.
 * `disabled` blocks settings and start, never stopping a running tracker.
 */
export function chatTrackerMenu(
  t: Translate,
  tracker: ChatTrackerValue,
  disabled = false,
): SidebarButtonType {
  const running = tracker.status === 'running' || tracker.status === 'starting';
  return {
    id: 'chat-tracker',
    label: t('TRACKER.MENU_TITLE'),
    children: [
      {
        id: 'chat-tracker-settings',
        label: t('TRACKER.SETTINGS_MENU'),
        onClick: tracker.openSettings,
        disabled,
      },
      {
        id: 'chat-tracker-troubleshooting',
        label: t('TRACKER.TROUBLESHOOTING'),
        onClick: tracker.openHelp,
      },
      {
        id: 'chat-tracker-toggle',
        label: t(running ? 'TRACKER.STOP' : 'TRACKER.START'),
        onClick: running ? tracker.stop : tracker.start,
        disabled:
          tracker.pending ||
          (!running && (disabled || tracker.availability !== 'available')),
      },
    ],
  };
}
