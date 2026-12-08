import { useEffect } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { toast } from 'sonner';
import { useQueryClient, useQueries } from '@tanstack/react-query';
import { Label } from '@em-app/ui';
import {
  InputRHF,
  ModalForm,
  RadioRHF,
  RadioRHFItem,
  SelectRHF,
} from '@em-app/form-rhf';
import { SubSection } from '@/shared/components';
import { EntropiaImage } from '@/shared/components/entropiaImage';
import { getItemImageUrl } from '@/config/images';
import { useTranslations } from '@/i18n/useTranslations';
import type {
  ItemSummaryResponse,
  MiningProducedLineResponse,
} from '@/api/generated/model';
import {
  getGetApiV1LotsItemIdQueryKey,
  getGetApiV1LotsItemIdQueryOptions,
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
  useGetApiV1RefinageRecipeOriginId,
  usePostApiV1RefinageRefine,
} from '@/api/generated/miningManagerAPI';
import {
  getMiningLootQuantities,
  getRefinageMaximum,
} from './refinageAvailability';
import styles from './refinage-modal.module.scss';
import choiceStyles from '../itemChoiceModal/item-choice-modal.module.scss';

type Values = { recipeId: string; refinerId: string; quantity: number };
type Scope =
  | { kind: 'stock' }
  | {
      kind: 'mining';
      sessionId: string;
      sourceLineId: string;
      lines: MiningProducedLineResponse[];
    };
type Props = { originId: string; scope: Scope; onCancel: () => void };
type RefinerChoice = {
  id: string;
  item: Pick<ItemSummaryResponse, 'id' | 'imgId' | 'name'>;
};

/** Keep the requested quantity synchronized with the selected recipe maximum. */
function RefinageQuantity({
  max,
}: {
  max: (recipeId: string) => number;
}): import('react').JSX.Element {
  const { t } = useTranslations();
  const { setValue } = useFormContext<Values>();

  const recipeId = useWatch<Values>({ name: 'recipeId' });

  const maximum = max(String(recipeId ?? ''));

  useEffect(() => {
    if (maximum > 0) setValue('quantity', maximum);
  }, [maximum, setValue]);

  return (
    <InputRHF
      name="quantity"
      label={t('MINING.REFINAGE_QUANTITY')}
      type="number"
      min={1}
      max={maximum || undefined}
    />
  );
}

/** Render the dependent refiner and quantity fields after a result is selected. */
function RefinageDependentFields({
  refiners,
  max,
  catalogue,
}: {
  refiners: RefinerChoice[];
  max: (recipeId: string) => number;
  catalogue: Array<{ id: string; economy: { decay: string | null } }>;
}): import('react').JSX.Element | null {
  const { t } = useTranslations();
  const recipeId = useWatch<Values>({ name: 'recipeId' });
  const refinerId = useWatch<Values>({ name: 'refinerId' });
  const quantity = useWatch<Values>({ name: 'quantity' });

  const selected = refiners.find((refiner) => refiner.id === refinerId);
  const clicks =
    selected && typeof quantity === 'number'
      ? quantity
      : max(String(recipeId ?? ''));
  const options = refiners.map((refiner) => {
    const decay = catalogue.find((item) => item.id === refiner.item.id)?.economy
      .decay;
    const cost =
      decay == null
        ? '—'
        : (Number(decay) * Math.max(0, clicks)).toLocaleString(undefined, {
            maximumFractionDigits: 8,
          });
    return {
      value: refiner.id,
      label: `${refiner.item.name} · ${cost}`,
      content: (
        <span className={styles.refinerOption}>
          <span className={styles.card}>
            <EntropiaImage
              url={getItemImageUrl(refiner.item.imgId)}
              alt={refiner.item.name}
              size="small"
            />
            {refiner.item.name}
          </span>
          <span className={styles.refinerCost}>{cost}</span>
        </span>
      ),
    };
  });
  if (!recipeId) return null;

  return (
    <section aria-labelledby="refiner-selection-title">
      <Label id="refiner-selection-title">{t('MINING.REFINAGE_REFINER')}</Label>
      <SelectRHF
        name="refinerId"
        label={t('MINING.REFINAGE_REFINER')}
        labelHidden
        trigger={selected?.item.name ?? t('MINING.REFINAGE_CHOOSE_REFINER')}
        options={options}
      />
      {selected && <RefinageQuantity max={max} />}
    </section>
  );
}

/** Prepare and submit the same recipe form against stock or the open session's loot. */
export function RefinageModal({
  originId,
  scope,
  onCancel,
}: Props): import('react').JSX.Element {
  const { t } = useTranslations();
  const queryClient = useQueryClient();
  const recipes = useGetApiV1RefinageRecipeOriginId(originId);
  const refinerCatalogue = useGetApiV1Refiners();
  const catalogue = refinerCatalogue.data ?? [];
  const refinerQueries = useQueries({
    queries: catalogue.map((item) =>
      getGetApiV1LotsUnstackableItemItemIdQueryOptions(item.id),
    ),
  });
  const requirementIds = new Set(
    (recipes.data ?? []).flatMap((recipe) =>
      (recipe.requirements ?? []).map((requirement) => requirement.itemId),
    ),
  );
  const stockItemIds = scope.kind === 'stock' ? [...requirementIds] : [];
  const requirementQueries = useQueries({
    queries: stockItemIds.map((itemId) =>
      getGetApiV1LotsItemIdQueryOptions(itemId),
    ),
  });
  const refine = usePostApiV1RefinageRefine();

  const quantities =
    scope.kind === 'mining'
      ? getMiningLootQuantities(scope.lines, scope.sessionId)
      : new Map(
          stockItemIds.map((itemId, index) => [
            itemId,
            requirementQueries[index].data?.totalQuantity ?? 0,
          ]),
        );
  const sourceAvailable =
    scope.kind === 'stock' ||
    scope.lines.some(
      (line) =>
        line.id === scope.sourceLineId &&
        line.itemId === originId &&
        line.sessionId === scope.sessionId &&
        line.session?.endedAt === null &&
        (line.qty ?? 0) > 0,
    );

  const maxByRecipe = new Map(
    (recipes.data ?? []).map((recipe) => [
      recipe.id,
      sourceAvailable ? getRefinageMaximum(recipe, quantities) : 0,
    ]),
  );

  /** Return the supported click count for the selected recipe in this scope. */
  const max = (recipeId: string): number => maxByRecipe.get(recipeId) ?? 0;

  const refiners: RefinerChoice[] =
    refinerQueries.flatMap((query) =>
      (query.data ?? []).map((lot) => ({
        id: lot.id,
        item: lot.item,
      })),
    );

  const schema = z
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
    });

  /** Commit the validated refinement and invalidate the affected queries. */
  async function submit(values: Values): Promise<void> {
    const selectedRefiner = refiners.find(
      (refiner) => refiner.id === values.refinerId,
    );
    if (!selectedRefiner) {
      toast.error(t('MINING.REFINAGE_ERROR'));
      return;
    }

    const common = { recipe_id: values.recipeId, quantity: values.quantity };
    try {
      if (scope.kind === 'mining') {
        await refine.mutateAsync({
          data: {
            ...common,
            scope: 'mining',
            mining_session_id: scope.sessionId,
            source_line_id: scope.sourceLineId,
            refiner_item_id: selectedRefiner.item.id,
          },
        });
        await Promise.all(
          [
            getGetApiV1MiningSessionIdLinesQueryKey(scope.sessionId),
            getGetApiV1ValuationsMiningSessionIdLotsQueryKey(scope.sessionId),
            getGetApiV1MiningCurrentQueryKey(),
            getGetApiV1MiningSessionsQueryKey(),
          ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
        );
      } else {
        await refine.mutateAsync({
          data: { ...common, scope: 'stock', refiner_lot_id: values.refinerId },
        });
        const recipe = recipes.data?.find(
          (entry) => entry.id === values.recipeId,
        );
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

  return (
    <ModalForm<Values>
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
          {(recipes.data ?? []).map((recipe) => (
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
      {scope.kind === 'mining' && <p>{t('MINING.REFINAGE_ESTIMATED_DECAY')}</p>}
      <RefinageDependentFields
        refiners={refiners}
        max={max}
        catalogue={catalogue}
      />
    </ModalForm>
  );
}

export default RefinageModal;
