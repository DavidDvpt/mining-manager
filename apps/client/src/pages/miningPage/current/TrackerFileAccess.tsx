import { Button } from '@em-app/ui';
import { useTranslations } from '@/i18n/useTranslations';
import type { TrackerFile } from '@/shared/types/tracker';
import { getTrackerFileAvailability, trackerAvailabilityMessage } from '@/shared/utils/tracker';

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
