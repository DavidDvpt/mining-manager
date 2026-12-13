import { useEffect, useMemo } from 'react';
import { z } from 'zod';
import { toast } from 'sonner';
import { useQueryClient, useQueries } from '@tanstack/react-query';
import { Label } from '@em-app/ui';
import { ModalForm, RadioRHF, RadioRHFItem } from '@em-app/form-rhf';
import { SubSection } from '@/shared/components';
import { EntropiaImage } from '@/shared/components/entropiaImage';
import { getItemImageUrl } from '@/config/images';
import { useTranslations } from '@/i18n/useTranslations';
import {
  getGetApiV1LotsItemIdQueryKey,
  getGetApiV1RefinersStockQueryKey,
  getGetApiV1StorageMaterialStockQueryKey,
  getGetApiV1StorageMaterialMaterialIdStockQueryKey,
  getGetApiV1LotsUnstackableItemItemIdQueryKey,
  getGetApiV1LotsUnstackableItemItemIdQueryOptions,
  getGetApiV1MiningCurrentQueryKey,
  getGetApiV1MiningSessionIdLinesQueryKey,
  getGetApiV1MiningSessionsQueryKey,
  getGetApiV1ValuationsMiningSessionIdLotsQueryKey,
  useGetApiV1Refiners,
  usePostApiV1RefinageRefine,
} from '@/api/generated/miningManagerAPI';
import type { GetApiV1LotsUnstackableItemItemIdQueryResult } from '@/api/generated/miningManagerAPI';
import { useRefinageAvailability } from './useRefinageAvailability';
import styles from './refinage-modal.module.scss';
import choiceStyles from '@/shared/components/modal/itemChoiceModal/item-choice-modal.module.scss';
import { RefinageDependentFields } from './RefinageDependentFields';
import type {
  RefinageProps,
  RefinageRefinerChoice,
  RefinageValues,
} from '@/shared/types/refinage';

/** Combine refiner lots while preserving React Query's structural sharing. */
function combineRefiners(
  queries: { data?: GetApiV1LotsUnstackableItemItemIdQueryResult }[],
): RefinageRefinerChoice[] {
  return queries.flatMap((query) =>
    (query.data ?? []).map((lot) => ({ id: lot.id, item: lot.item })),
  );
}

/** Prepare and submit the same recipe form against stock or the open session's loot. */
export function RefinageModal({
  source,
  onCancel,
}: RefinageProps): import('react').JSX.Element | null {
  const { t } = useTranslations();
  const queryClient = useQueryClient();
  const { originId, sessionId, recipes, max, isError } =
    useRefinageAvailability(source);

  useEffect(() => {
    if (isError)
      toast.error(t('MINING.REFINAGE_ERROR'), {
        id: 'refinage-availability-error',
      });
  }, [isError, t]);

  const refinerCatalogue = useGetApiV1Refiners();
  const catalogue = refinerCatalogue.data ?? [];
  const refiners = useQueries({
    queries: catalogue.map((item) =>
      getGetApiV1LotsUnstackableItemItemIdQueryOptions(item.id),
    ),
    combine: combineRefiners,
  });
  const refine = usePostApiV1RefinageRefine();

  const schema = useMemo(
    () =>
      z
        .object({
          recipeId: z.string().min(1),
          refinerId: z
            .string()
            .refine((id) => refiners.some((refiner) => refiner.id === id)),
          quantity: z.number().int().positive(),
        })
        .superRefine((values, ctx) => {
          if (values.quantity > max(values.recipeId))
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['quantity'],
              message: t('TRANSACTIONS.QUANTITY_EXCEEDS_STOCK'),
            });
        }),
    [refiners, max, t],
  );

  /** Commit the validated refinement and invalidate the affected queries. */
  async function submit(values: RefinageValues): Promise<void> {
    if (!source) return;

    const selectedRefiner = refiners.find(
      (refiner) => refiner.id === values.refinerId,
    );
    if (!selectedRefiner) {
      toast.error(t('MINING.REFINAGE_ERROR'));
      return;
    }

    const common = { recipe_id: values.recipeId, quantity: values.quantity };
    try {
      if (source.scope === 'mining') {
        await refine.mutateAsync({
          data: {
            ...common,
            scope: 'mining',
            mining_session_id: sessionId,
            source_line_id: source.sessionLine.id,
            refiner_lot_id: selectedRefiner.id,
          },
        });
        await Promise.all(
          [
            getGetApiV1MiningSessionIdLinesQueryKey(sessionId),
            getGetApiV1ValuationsMiningSessionIdLotsQueryKey(sessionId),
            getGetApiV1MiningCurrentQueryKey(),
            getGetApiV1MiningSessionsQueryKey(),
            getGetApiV1RefinersStockQueryKey(),
            getGetApiV1LotsUnstackableItemItemIdQueryKey(selectedRefiner.item.id),
          ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
        );
      } else {
        await refine.mutateAsync({
          data: { ...common, scope: 'stock', refiner_lot_id: values.refinerId },
        });
        const recipe = recipes.find((entry) => entry.id === values.recipeId);
        const itemIds = new Set([
          originId,
          ...(recipe?.requirements ?? []).map((entry) => entry.itemId),
          ...(recipe ? [recipe.result] : []),
        ]);
        const refinerItemId = refiners.find(
          (refiner) => refiner.id === values.refinerId,
        )?.item.id;
        await Promise.all(
          [
            getGetApiV1StorageMaterialStockQueryKey(),
            ...Array.from(itemIds).flatMap((itemId) => [
              getGetApiV1LotsItemIdQueryKey(itemId),
              getGetApiV1StorageMaterialMaterialIdStockQueryKey(itemId),
            ]),
            getGetApiV1RefinersStockQueryKey(),
            ...(refinerItemId
              ? [getGetApiV1LotsUnstackableItemItemIdQueryKey(refinerItemId)]
              : []),
          ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
        );
      }
      onCancel();
    } catch (error) {
      toast.error(
        String(
          (error as { response?: { data?: { message?: string } } }).response
            ?.data?.message ?? t('MINING.REFINAGE_ERROR'),
        ),
      );
    }
  }

  if (!source) return null;

  return (
    <ModalForm<RefinageValues>
      open
      onOpenChange={(nextOpen): void => {
        if (!nextOpen) onCancel();
      }}
      title={t('MINING.LOOT_REFINE')}
      schema={schema}
      defaultValues={{ recipeId: '', refinerId: '', quantity: 0 }}
      pending={refine.isPending}
      onCancel={onCancel}
      cancelLabel={t('TOOL_EDIT_MODAL.CANCEL')}
      submitLabel={t('TRANSACTION_MODAL.CONFIRM')}
      align="right"
      actionsClassName={styles.actions}
      onSubmit={submit}
    >
      <SubSection aria-labelledby="refinage-result-title">
        <Label id="refinage-result-title">{t('MINING.REFINAGE_RESULT')}</Label>
        <RadioRHF
          name="recipeId"
          aria-label={t('MINING.REFINAGE_RESULT')}
          className={choiceStyles.list}
        >
          {recipes.map((recipe) => (
            <RadioRHFItem
              key={recipe.id}
              value={recipe.id}
              card
              className={`${choiceStyles.row} ${styles.recipe}`}
              disabled={max(recipe.id) < 1}
            >
              <EntropiaImage
                url={getItemImageUrl(recipe.resultItem.imgId)}
                alt={recipe.resultItem.name}
                size="small"
              />
              <span>{recipe.resultItem.name}</span>
              <span>Max: {max(recipe.id)}</span>
            </RadioRHFItem>
          ))}
        </RadioRHF>
      </SubSection>
      {source?.scope === 'mining' && (
        <p>{t('MINING.REFINAGE_ESTIMATED_DECAY')}</p>
      )}
      <RefinageDependentFields
        refiners={refiners}
        max={max}
        catalogue={catalogue}
      />
    </ModalForm>
  );
}

export default RefinageModal;
