import { Button } from '@em-app/ui';
import { useTranslations } from '@/i18n/useTranslations';
import { useChatTracker } from './chatTrackerContext';

/** Show the tracker state and the recovery action when the browser asks again for access. */
export function ChatTrackerStatus() {
  const { t } = useTranslations();
  const { status, message, pending, resume, openSettings } = useChatTracker();
  const alert = status === 'permission-required' || status === 'read-error';

  return (
    <div>
      <p role={alert ? 'alert' : 'status'}>{t(message)}</p>
      {status === 'permission-required' && (
        <Button
          type="button"
          variant="ternary"
          disabled={pending}
          onClick={resume}
        >
          {t('TRACKER.RESUME')}
        </Button>
      )}
      {status === 'read-error' && (
        <Button
          type="button"
          variant="ternary"
          disabled={pending}
          onClick={openSettings}
        >
          {t('TRACKER.SETTINGS_MENU')}
        </Button>
      )}
    </div>
  );
}
