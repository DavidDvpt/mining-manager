import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useTranslations } from '@/i18n/useTranslations';
import {
  getGetApiV1MiningCurrentQueryKey,
  useGetApiV1MiningSessionIdLines,
  usePatchApiV1MiningSessionIdClose,
} from '@/api/generated/miningManagerAPI';
import type { CurrentMiningSessionResponse } from '@/api/generated/model';
import { ModalForm } from '@em-app/form-rhf';
import { Modal } from '@em-app/ui';
import { CostSection } from './CostSection';
import { GainSection } from './GainSection';
import {
  closeSessionSchema,
  type CloseSessionValues,
} from './closeSessionSchema';
import styles from './close-session.module.scss';

/** Confirm the current session's final quantities and submit them atomically. */
export function CloseSessionModal({
  session,
  onCancel,
}: {
  session: CurrentMiningSessionResponse;
  onCancel: () => void;
}) {
  const { t } = useTranslations();
  const lines = useGetApiV1MiningSessionIdLines(session.id);
  const mutation = usePatchApiV1MiningSessionIdClose();
  const client = useQueryClient();
  const navigate = useNavigate();
  const enhancers = [...session.finderEnhancers, ...session.excavatorEnhancers];
  /** Persist final values, keeping the modal open and displaying the error on failure. */
  async function submit(values: CloseSessionValues) {
    try {
      await mutation.mutateAsync({
        sessionId: session.id,
        data: {
          excavators: Object.entries(values.decays).map(([lineId, decay]) => ({
            lineId,
            decay,
          })),
          enhancers: values.enhancers,
          produced: Object.entries(values.produced).map(
            ([lineId, quantity]) => ({ lineId, quantity }),
          ),
        },
      });
      await client.invalidateQueries({
        queryKey: getGetApiV1MiningCurrentQueryKey(),
      });
      toast.success(t('MINING.CLOSE_SUCCESS'));
      navigate('/mining/list');
    } catch {
      toast.error(t('MINING.CLOSE_ERROR'));
    }
  }
  const missingLines = session.excavators.some(
    (lot) => !session.excavatorLineIds?.[lot.id],
  );
  if (
    lines.isPending ||
    lines.isError ||
    missingLines ||
    session.enhancerRecoveryRequired
  ) {
    return (
      <Modal
        open
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) onCancel();
        }}
        noClose={mutation.isPending}
        title={t('MINING.CLOSE_SESSION')}
      >
        {lines.isPending ? (
          <p>{t('MINING.CLOSE_LOADING')}</p>
        ) : lines.isError ? (
          <p role="alert">{t('MINING.CLOSE_LOOT_ERROR')}</p>
        ) : missingLines ? (
          <p role="alert">{t('MINING.CLOSE_TOOLS_ERROR')}</p>
        ) : (
          <p role="alert">{t('MINING.CLOSE_RECOVERY_REQUIRED')}</p>
        )}
      </Modal>
    );
  }
  return (
    <ModalForm
      open
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) onCancel();
      }}
      noClose={mutation.isPending}
      title={t('MINING.CLOSE_SESSION')}
      formClassName={styles.form}
      schema={closeSessionSchema}
      defaultValues={{
        decays: Object.fromEntries(
          session.excavators.map((lot) => [
            session.excavatorLineIds?.[lot.id] ?? '',
            0,
          ]),
        ),
        enhancers: Object.fromEntries(
          enhancers.map((entry) => [entry.item.id, entry.quantity]),
        ),
        produced: Object.fromEntries(
          lines.data.map((line) => [line.id, line.qty ?? 0]),
        ),
      }}
      onSubmit={submit}
      pending={mutation.isPending}
      onCancel={onCancel}
      cancelLabel={t('MINING.LOOT_CANCEL')}
      submitLabel={t('MINING.CLOSE_SESSION')}
    >
      <CostSection session={session} />
      <GainSection lines={lines.data} />
      {mutation.error && (
        <p role="alert">
          {mutation.error.message === 'Tool decay exceeds the available TT'
            ? t('MINING.CLOSE_DECAY_EXCEEDS_TT')
            : mutation.error.message ===
                'Insufficient enhancer quantity available'
              ? t('MINING.CLOSE_ENHANCER_INSUFFICIENT')
              : t('MINING.CLOSE_ERROR')}
        </p>
      )}
    </ModalForm>
  );
}
