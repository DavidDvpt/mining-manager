import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import {
  getGetApiV1MiningCurrentQueryKey,
  usePutApiV1MiningSessionIdEnhancersRecover,
} from '@/api/generated/miningManagerAPI';
import type { MiningEnhancerUsageResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import {
  FormButtonsSection,
  GenericForm,
  InputRHF,
  SelectRHF,
} from '@/shared/components';
import { useMiningEnhancerInventory } from '../../../shared/hooks/useMiningEnhancerInventory';

type RecoverySocket = {
  id: string;
  label: string;
  options: { value: string; label: string }[];
};

type RecoveryValues = {
  sockets: Record<string, { itemId: string; used: number }>;
};

/** Render the shared fields for one tool's equipped enhancer sockets and counters. */
function RecoverySockets({
  label,
  sockets,
}: {
  label: string;
  sockets: RecoverySocket[];
}) {
  const { t } = useTranslations();
  if (!sockets.length) return null;

  return (
    <fieldset>
      <legend>{label}</legend>
      {sockets.map(({ id, label, options }) => (
        <div key={id}>
          <SelectRHF
            name={`sockets.${id}.itemId`}
            label={label}
            options={[
              { value: '', label: t('MINING.NO_ENHANCER') },
              ...options,
            ]}
          />
          <InputRHF
            name={`sockets.${id}.used`}
            label={`${label} · ${t('MINING.ENHANCER_USED')}`}
            type="number"
            min={0}
            step={1}
          />
        </div>
      ))}
    </fieldset>
  );
}

/** Let the owner reconstruct a lost draft from eligible selections and absolute usage. */
export function MiningEnhancerRecovery({
  sessionId,
  finderTier,
  excavatorTier,
  finderEnhancers,
  excavatorEnhancers,
}: {
  sessionId: string;
  finderTier: number;
  excavatorTier: number;
  finderEnhancers: MiningEnhancerUsageResponse[];
  excavatorEnhancers: MiningEnhancerUsageResponse[];
}) {
  const { t } = useTranslations();
  const inventory = useMiningEnhancerInventory();
  const client = useQueryClient();
  const recover = usePutApiV1MiningSessionIdEnhancersRecover({
    mutation: {
      onSuccess: () =>
        client.invalidateQueries({
          queryKey: getGetApiV1MiningCurrentQueryKey(),
        }),
    },
  });

  const groups = (
    [
      ['FINDER', finderTier, t('MINING.FINDER'), finderEnhancers],
      [
        'EXCAVATOR',
        excavatorTier,
        t('MINING.SETUP.EXCAVATORS'),
        excavatorEnhancers,
      ],
    ] as const
  ).map(([tool, tier, label, previous]) => ({
    tool,
    label,
    sockets: Array.from({ length: tier }, (_, index) => {
      const socket = index + 1;
      return {
        id: `${tool}_${socket}`,
        label: `${t('MINING.SOCKET')} ${socket}`,
        previous: previous.find((entry) => entry.socket === socket),
        options: inventory.enhancers
          .filter(
            ({ id, details }) =>
              details.tool === tool &&
              details.socket === socket &&
              inventory.stock[id] > 0,
          )
          .map(({ id, name }) => ({
            value: id,
            label: `${name} · ${inventory.stock[id]}`,
          })),
      };
    }).filter(({ options }) => options.length > 0),
  }));
  const sockets = groups.flatMap((group) => group.sockets);

  const schema = z
    .object({
      sockets: z.record(
        z.string(),
        z.object({
          itemId: z.string(),
          used: z.number().int().nonnegative(),
        }),
      ),
    })
    .superRefine(({ sockets: selections }, context) => {
      for (const socket of sockets) {
        const { itemId, used } = selections[socket.id];
        const selected = socket.options.some(({ value }) => value === itemId);
        if (
          (!selected && (itemId || used > 0)) ||
          (selected && used > inventory.stock[itemId])
        ) {
          context.addIssue({
            code: 'custom',
            path: ['sockets', socket.id, 'used'],
            message: t('MINING.ENHANCER_RECOVERY_QUANTITY'),
          });
        }
      }
    });

  /** Submit explicitly confirmed counters, including an empty draft when none were used. */
  function submit({ sockets: selections }: RecoveryValues) {
    const quantities = Object.fromEntries(
      Object.values(selections)
        .filter(({ itemId }) => itemId)
        .map(({ itemId, used }) => [itemId, used]),
    );
    recover.mutate({ sessionId, data: { quantities } });
  }

  return (
    <section>
      <p role="status">{t('MINING.ENHANCER_RECOVERY_NOTICE')}</p>
      {inventory.isError ? (
        <p role="alert">{t('MINING.ENHANCER_SAVE_ERROR')}</p>
      ) : inventory.isPending ? (
        <p role="status">{t('MINING.CURRENT_LOADING')}</p>
      ) : (
        <GenericForm
          schema={schema}
          defaultValues={{
            sockets: Object.fromEntries(
              sockets.map(({ id, previous, options }) => [
                id,
                previous &&
                options.some(({ value }) => value === previous.item.id)
                  ? { itemId: previous.item.id, used: previous.quantity }
                  : { itemId: '', used: 0 },
              ]),
            ),
          }}
          onSubmit={submit}
        >
          {groups.map(({ tool, label, sockets }) => (
            <RecoverySockets key={tool} label={label} sockets={sockets} />
          ))}
          {recover.isError && (
            <p role="alert">{t('MINING.ENHANCER_SAVE_ERROR')}</p>
          )}
          <FormButtonsSection
            cancelVisible={false}
            submitDisabled={recover.isPending}
            submitLabel={t('MINING.ENHANCER_RECOVERY_CONFIRM')}
          />
        </GenericForm>
      )}
    </section>
  );
}
