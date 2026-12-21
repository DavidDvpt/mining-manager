import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useTranslations } from '@/i18n/useTranslations';
import {
  getGetApiV1MiningCurrentQueryKey,
  getGetApiV1MiningSessionsQueryKey,
  useGetApiV1MiningSessionIdLines,
  usePatchApiV1MiningSessionIdClose,
} from '@/api/generated/miningManagerAPI';
import type { CurrentMiningSessionResponse } from '@/api/generated/model';
import { ModalForm } from '@em-app/form-rhf';
import { Modal } from '@em-app/ui';
import { CostSection } from './CostSection';
import { CostTotals } from './CostTotals';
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
  const [initialEnhancers] = useState(() =>
    Object.fromEntries(
      [...session.finderEnhancers, ...session.excavatorEnhancers].map(
        (entry) => [entry.item.id, entry.quantity],
      ),
    ),
  );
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
          produced: Object.entries(values.produced).map(
            ([lineId, quantity]) => ({ lineId, quantity }),
          ),
          // Only corrected counters are sent, so later tracker updates are kept.
          enhancers: Object.entries(values.enhancers)
            .filter(
              ([itemId, quantity]) => quantity !== initialEnhancers[itemId],
            )
            .map(([itemId, quantity]) => ({ itemId, quantity })),
        },
      });
      await Promise.all(
        [
          getGetApiV1MiningCurrentQueryKey(),
          getGetApiV1MiningSessionsQueryKey(),
        ].map((queryKey) => client.invalidateQueries({ queryKey })),
      );
      toast.success(t('MINING.CLOSE_SUCCESS'));
      navigate('/mining/sessions');
    } catch {
      toast.error(t('MINING.CLOSE_ERROR'));
    }
  }
  const missingLines = session.excavators.some(
    (lot) => !session.excavatorLineIds?.[lot.id],
  );
  if (lines.isPending || lines.isError || missingLines) {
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
        ) : (
          <p role="alert">{t('MINING.CLOSE_TOOLS_ERROR')}</p>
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
        enhancers: initialEnhancers,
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
            : [
                  'Insufficient reserved quantity',
                  'Insufficient enhancer quantity available',
                  'Invalid enhancer quantity',
                ].includes(mutation.error.message)
              ? t('MINING.CLOSE_ENHANCER_INSUFFICIENT')
              : t('MINING.CLOSE_ERROR')}
        </p>
      )}
      <CostTotals session={session} />
    </ModalForm>
  );
}
