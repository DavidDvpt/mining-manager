import { useTranslations } from '@/i18n/useTranslations';

/** Explain optional setup, browser requirements and recovery without requesting file access. */
export function TrackerHelp() {
  const { t } = useTranslations();
  return (
    <details>
      <summary>{t('TRACKER.HELP_TITLE')}</summary>
      <p>{t('TRACKER.HELP_OPTIONAL')}</p>
      <p>{t('TRACKER.HELP_SETUP')}</p>
      <p>{t('TRACKER.HELP_PERMISSION')}</p>
      <p>{t('TRACKER.HELP_STATUS')}</p>
      <p>{t('TRACKER.HELP_RECOVERY')}</p>
      <p>{t('TRACKER.HELP_BROWSERS')}</p>
      <p>{t('TRACKER.HELP_DISABLE')}</p>
    </details>
  );
}
