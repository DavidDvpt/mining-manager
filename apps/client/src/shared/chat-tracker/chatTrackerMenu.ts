import type { TranslationKey } from '@/i18n/types';
import type { SidebarButtonType } from '@/shared/types/layout';

type Translate = (key: TranslationKey) => string;

type ChatTrackerMenuOptions = {
  running: boolean;
  onSettings: () => void;
  onTroubleshooting: () => void;
  onToggle: () => void;
  disabled?: boolean;
};

/** Build the reusable Chat tracker sidebar group for settings, help, and tracking control. */
export function chatTrackerMenu(
  t: Translate,
  { running, onSettings, onTroubleshooting, onToggle, disabled = false }: ChatTrackerMenuOptions,
): SidebarButtonType<string> {
  return {
    id: 'chat-tracker',
    label: t('TRACKER.MENU_TITLE'),
    disabled,
    children: [
      {
        id: 'chat-tracker-settings',
        label: t('TRACKER.SETTINGS_MENU'),
        onClick: onSettings,
        disabled,
      },
      {
        id: 'chat-tracker-troubleshooting',
        label: t('TRACKER.TROUBLESHOOTING'),
        onClick: onTroubleshooting,
      },
      {
        id: 'chat-tracker-toggle',
        label: t(running ? 'TRACKER.STOP' : 'TRACKER.START'),
        onClick: onToggle,
        disabled,
      },
    ],
  };
}
