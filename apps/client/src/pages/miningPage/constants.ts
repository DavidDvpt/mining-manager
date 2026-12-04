import type { TranslationKey } from '@/i18n/types';
import type { SidebarButtonType } from '@/shared/types/layout';

type Translate = (key: TranslationKey) => string;

export type MiningButtonId =
  'create-session' | 'current-session' | 'tracker-settings' | 'close' | 'sessions-sessions';

type MiningNavigationOptions = {
  hasCurrentSession: boolean;
  currentSessionId?: string;
  openCurrentSession: () => void;
  openTrackerSettings: () => void;
};

/** Build mining navigation and disable actions that do not match session state. */
export const miningButtons = (
  t: Translate,
  {
    hasCurrentSession,
    currentSessionId,
    openCurrentSession,
    openTrackerSettings,
  }: MiningNavigationOptions,
): SidebarButtonType<MiningButtonId>[] => [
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
            id: 'tracker-settings',
            label: t('TRACKER.SETTINGS'),
            onClick: openTrackerSettings,
          },
          {
            id: 'close',
            linkTo: `/mining/${currentSessionId}/close`,
            label: t('MINING.CLOSE'),
            disabled: !currentSessionId,
          },
        ]
      : [],
  },
  {
    id: 'sessions-sessions',
    linkTo: '/mining/sessions',
    label: t('MINING.SESSIONS_LIST'),
  },
];
