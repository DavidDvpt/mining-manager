import { Modal } from '@em-app/ui';
import { useTranslations } from '@/i18n/useTranslations';

/** Show tracker setup and troubleshooting information in a controlled modal. */
export function ChatTrackerHelp({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslations();
  return (
    <Modal
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      title={t('TRACKER.HELP_TITLE')}
    >
      <p>{t('TRACKER.HELP_OPTIONAL')}</p>
      <p>{t('TRACKER.HELP_SETUP')}</p>
      <p>{t('TRACKER.HELP_PERMISSION')}</p>
      <p>{t('TRACKER.HELP_STATUS')}</p>
      <p>{t('TRACKER.HELP_RECOVERY')}</p>
      <p>{t('TRACKER.HELP_BROWSERS')}</p>
      <p>{t('TRACKER.HELP_DISABLE')}</p>
    </Modal>
  );
}
