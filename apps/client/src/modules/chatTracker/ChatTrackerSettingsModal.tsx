import { ModalForm } from '@em-app/form-rhf';
import { Button } from '@em-app/ui';
import { z } from 'zod';
import { useTranslations } from '@/i18n/useTranslations';
import type { TranslationKey } from '@/i18n/types';
import type { TrackerAvailability } from './chatTracker.types';
import { availabilityMessage } from './chatTrackerFile';

const schema = z.object({});

type ChatTrackerSettingsModalProps = {
  open: boolean;
  availability: TrackerAvailability;
  /** A chat.log is selected or remembered, so tracking can be activated. */
  fileReady: boolean;
  canForget: boolean;
  pending: boolean;
  error?: TranslationKey;
  onOpenChange: (open: boolean) => void;
  onPick: () => void;
  onActivate: () => void;
  onForget: () => void;
};

/** Let the user choose chat.log, activate tracking or forget the remembered file. */
export function ChatTrackerSettingsModal({
  open,
  availability,
  fileReady,
  canForget,
  pending,
  error,
  onOpenChange,
  onPick,
  onActivate,
  onForget,
}: ChatTrackerSettingsModalProps) {
  const { t } = useTranslations();
  const available = availability === 'available';

  return (
    <ModalForm
      open={open}
      onOpenChange={onOpenChange}
      title={t('TRACKER.TITLE')}
      description={t('TRACKER.DESCRIPTION')}
      schema={schema}
      defaultValues={{}}
      onSubmit={onActivate}
      pending={pending}
      submitLabel={t('TRACKER.ACTIVATE')}
      cancelLabel={t('TRACKER.CLOSE')}
      submitDisabled={!available || !fileReady}
    >
      {available ? (
        <>
          <p>{t('TRACKER.PREREQUISITES')}</p>
          <Button
            type="button"
            variant="ternary"
            disabled={pending}
            onClick={onPick}
          >
            {t('TRACKER.FILE')}
          </Button>
          {fileReady && <p role="status">{t('TRACKER.FILE_SELECTED')}</p>}
          {canForget && (
            <Button
              type="button"
              variant="ternary"
              disabled={pending}
              onClick={onForget}
            >
              {t('TRACKER.FORGET')}
            </Button>
          )}
        </>
      ) : (
        <p>{t(availabilityMessage[availability])}</p>
      )}
      {error && <p role="alert">{t(error)}</p>}
    </ModalForm>
  );
}
