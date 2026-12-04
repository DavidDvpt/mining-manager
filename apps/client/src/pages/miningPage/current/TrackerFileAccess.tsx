import { Button } from '@em-app/ui';
import {
  canPickBrowserChatLog,
  type BrowserChatLogHandle,
} from '@em-app/workers';
import { useTranslations } from '@/i18n/useTranslations';

export type TrackerFile = BrowserChatLogHandle & { readonly name: string };

type TrackerWindow = Window & {
  showOpenFilePicker?: (options: { multiple: false }) => Promise<TrackerFile[]>;
};

/** Identify the Windows prerequisite and detect the local picker without prompting. */
export function getTrackerFileAvailability() {
  if (!/^Win/.test(window.navigator.platform)) return 'windows-required';
  if (!window.isSecureContext) return 'secure-context-required';
  return canPickBrowserChatLog() ? 'available' : 'picker-unavailable';
}

/** Open the native picker during a user gesture and return the selected handle. */
export async function pickTrackerFile(): Promise<TrackerFile | undefined> {
  const files = await (window as TrackerWindow).showOpenFilePicker?.({
    multiple: false,
  });
  return files?.[0];
}

export const trackerAvailabilityMessage = {
  'windows-required': 'TRACKER.WINDOWS_REQUIRED',
  'secure-context-required': 'TRACKER.SECURE_CONTEXT_REQUIRED',
  'picker-unavailable': 'TRACKER.PICKER_UNAVAILABLE',
} as const;

/** Explain the local prerequisites and offer selection once the user checks consent. */
export function TrackerFileAccess({
  availability,
  file,
  consent,
  pending,
  onPick,
}: {
  availability: ReturnType<typeof getTrackerFileAvailability>;
  file?: TrackerFile;
  consent: boolean;
  pending: boolean;
  onPick: () => void;
}) {
  const { t } = useTranslations();
  if (availability !== 'available')
    return <p>{t(trackerAvailabilityMessage[availability])}</p>;
  return (
    <>
      {/* Render the game settings tutorial here when verified instructions are available. */}
      <p>{t('TRACKER.PREREQUISITES')}</p>
      {consent && (
        <>
          <Button
            type="button"
            variant="ternary"
            disabled={pending}
            onClick={onPick}
          >
            {t('TRACKER.FILE')}
          </Button>
          {file && <p role="status">{t('TRACKER.FILE_SELECTED')}</p>}
        </>
      )}
    </>
  );
}
