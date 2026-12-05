import type { TranslationKey } from '@/i18n/types';
import type { SidebarButtonType } from '@/shared/types/layout';
import { chatTrackerMenu } from '@/shared/chat-tracker';

type Translate = (key: TranslationKey) => string;

type MiningNavigationOptions = {
  hasCurrentSession: boolean;
  currentSessionId?: string;
  openCurrentSession: () => void;
  openTrackerSettings: () => void;
  trackerRunning: boolean;
  toggleTracker: () => void;
  openTrackerHelp: () => void;
};

/** Build mining navigation and disable actions that do not match session state. */
export const miningButtons = (
  t: Translate,
  {
    hasCurrentSession,
    currentSessionId,
    openCurrentSession,
    openTrackerSettings,
    trackerRunning,
    toggleTracker,
    openTrackerHelp,
  }: MiningNavigationOptions,
): SidebarButtonType[] => [
  {
    id: 'create-session',
    linkTo: '/mining/create',
    label: t('MINING.CREATE_SESSION'),
    separatorAfter: true,
    highlighted: true,
    disabled: hasCurrentSession,
  },
  {
    id: 'current-session',
    expandOnActive: true,
    linkTo: currentSessionId
      ? `/mining/${currentSessionId}/current`
      : undefined,
    onClick: openCurrentSession,
    label: t('MINING.CURRENT_SESSION'),
    disabled: !hasCurrentSession,
    children: currentSessionId
      ? [
          {
            id: 'close',
            linkTo: `/mining/${currentSessionId}/close`,
            label: t('MINING.CLOSE'),
            disabled: !currentSessionId,
          },
        ]
      : [],
  },
  chatTrackerMenu(t, {
    running: trackerRunning,
    onSettings: openTrackerSettings,
    onTroubleshooting: openTrackerHelp,
    onToggle: toggleTracker,
    disabled: !currentSessionId,
  }),
  {
    id: 'sessions-sessions',
    linkTo: '/mining/sessions',
    label: t('MINING.SESSIONS_LIST'),
  },
];
