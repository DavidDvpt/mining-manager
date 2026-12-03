import { useMemo } from 'react';
import { useEffect } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { toast } from 'sonner';
import { useQueryClient, useQueries } from '@tanstack/react-query';
import { Modal } from '@/shared/components/modal';
import { Label } from '@em-app/ui';
import {
  FormButtonsSection,
  GenericForm,
  InputRHF,
  RadioRHF,
  RadioRHFItem,
  SelectRHF,
} from '@em-app/form-rhf';
import { SubSection } from '@/shared/components';
import { EntropiaImage } from '@/shared/components/entropiaImage';
import { getItemImageUrl } from '@/config/images';
import { useTranslations } from '@/i18n/useTranslations';
import type { ItemRow } from '@/shared/types/listItem';
import {
  getGetApiV1LotsItemIdQueryKey,
  getGetApiV1LotsItemIdQueryOptions,
  getGetApiV1RefinersStockQueryKey,
  getGetApiV1StorageMaterialStockQueryKey,
  getGetApiV1StorageMaterialMaterialIdStockQueryKey,
  getGetApiV1LotsUnstackableItemItemIdQueryKey,
  getGetApiV1LotsUnstackableItemItemIdQueryOptions,
  useGetApiV1LotsItemId,
  useGetApiV1Refiners,
  useGetApiV1RefinageRecipeOriginId,
  usePostApiV1RefinageRefine,
} from '@/api/generated/miningManagerAPI';
import styles from './refinage-modal.module.scss';
import choiceStyles from '../itemChoiceModal/item-choice-modal.module.scss';

type Values = { recipeId: string; refinerLotId: string; quantity: number };
type Props = { origin: ItemRow; onCancel: () => void };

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
  lots,
  max,
  catalogue,
}: {
  lots: Array<{
    id: string;
    item: { id: string; imgId: number | null; name: string };
  }>;
  max: (recipeId: string) => number;
  catalogue: Array<{ id: string; economy: { decay: string | null } }>;
}): import('react').JSX.Element | null {
  const { t } = useTranslations();
  const recipeId = useWatch<Values>({ name: 'recipeId' });
  const refinerId = useWatch<Values>({ name: 'refinerLotId' });
  const quantity = useWatch<Values>({ name: 'quantity' });
  const selected = lots.find((lot) => lot.id === refinerId);
  const clicks =
    selected && typeof quantity === 'number'
      ? quantity
      : max(String(recipeId ?? ''));
  const options = lots.map((lot) => {
    const decay = catalogue.find((item) => item.id === lot.item.id)?.economy
      .decay;
    const cost =
      decay == null
        ? '—'
        : (Number(decay) * Math.max(0, clicks)).toLocaleString(undefined, {
            maximumFractionDigits: 8,
          });
    return {
      value: lot.id,
      label: `${lot.item.name} · ${cost}`,
      content: (
        <span className={styles.refinerOption}>
          <span className={styles.card}>
            <EntropiaImage
              url={getItemImageUrl(lot.item.imgId)}
              alt={lot.item.name}
              size="small"
            />
            {lot.item.name}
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
        name="refinerLotId"
        label={t('MINING.REFINAGE_REFINER')}
        labelHidden
        trigger={selected?.item.name ?? t('MINING.REFINAGE_CHOOSE_REFINER')}
        options={options}
      />
      {selected && <RefinageQuantity max={max} />}
    </section>
  );
}

/** Render recipe and refiner selection, then submit a validated stock refinement. */
export function RefinageModal({
  origin,
  onCancel,
}: Props): import('react').JSX.Element {
  const { t } = useTranslations();
  const queryClient = useQueryClient();
  const recipes = useGetApiV1RefinageRecipeOriginId(origin.id);
  const stock = useGetApiV1LotsItemId(origin.id);
  const refinerCatalogue = useGetApiV1Refiners();
  const refinerQueries = useQueries({
    queries: (refinerCatalogue.data ?? []).map((item) =>
      getGetApiV1LotsUnstackableItemItemIdQueryOptions(item.id),
    ),
  });
  const requirementQueries = useQueries({
    queries: Array.from(
      new Set(
        (recipes.data ?? []).flatMap((recipe) =>
          (recipe.requirements ?? []).map((requirement) => requirement.itemId),
        ),
      ),
    ).map((itemId) => getGetApiV1LotsItemIdQueryOptions(itemId)),
  });
  const refine = usePostApiV1RefinageRefine();

  const quantities = useMemo(
    () =>
      new Map<string, number>([[origin.id, stock.data?.totalQuantity ?? 0]]),
    [origin.id, stock.data?.totalQuantity],
  );

  requirementQueries.forEach((query, index) => {
    const itemId = Array.from(
      new Set(
        (recipes.data ?? []).flatMap((recipe) =>
          (recipe.requirements ?? []).map((requirement) => requirement.itemId),
        ),
      ),
    )[index];
    if (itemId) quantities.set(itemId, query.data?.totalQuantity ?? 0);
  });
  const maxByRecipe = useMemo(
    () =>
      Object.fromEntries(
        (recipes.data ?? []).map((recipe) => [
          recipe.id,
          recipe.requirements?.length
            ? Math.min(
                ...recipe.requirements.map((requirement) =>
                  Math.floor(
                    (quantities.get(requirement.itemId) ?? 0) /
                      requirement.quantity,
                  ),
                ),
              )
            : 0,
        ]),
      ),
    [recipes.data, quantities],
  );
  const max = (recipeId: string): number => maxByRecipe[recipeId] ?? 0;
  const schema = z
    .object({
      recipeId: z.string().min(1),
      refinerLotId: z.string().min(1),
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
  const lots = refinerQueries.flatMap((query) => query.data ?? []);
  return (
    <Modal
      open
      onOpenChange={(open): void => {
        if (!open) onCancel();
      }}
      title={t('MINING.LOOT_REFINE')}
    >
      <GenericForm<Values>
        schema={schema}
        defaultValues={{ recipeId: '', refinerLotId: '', quantity: 0 }}
        onSubmit={async (values): Promise<void> => {
          try {
            await refine.mutateAsync({
              data: {
                recipe_id: values.recipeId,
                refiner_lot_id: values.refinerLotId,
                quantity: values.quantity,
              },
            });
            const recipe = recipes.data?.find(
              (entry) => entry.id === values.recipeId,
            );
            const itemIds = new Set([
              origin.id,
              ...(recipe?.requirements ?? []).map((entry) => entry.itemId),
              ...(recipe ? [recipe.result] : []),
            ]);
            const refinerItemId = lots.find(
              (lot) => lot.id === values.refinerLotId,
            )?.item.id;
            await Promise.all([
              queryClient.invalidateQueries({
                queryKey: getGetApiV1StorageMaterialStockQueryKey(),
              }),
              ...Array.from(itemIds).flatMap((itemId) => [
                queryClient.invalidateQueries({
                  queryKey: getGetApiV1LotsItemIdQueryKey(itemId),
                }),
                queryClient.invalidateQueries({
                  queryKey:
                    getGetApiV1StorageMaterialMaterialIdStockQueryKey(itemId),
                }),
              ]),
              queryClient.invalidateQueries({
                queryKey: getGetApiV1RefinersStockQueryKey(),
              }),
              ...(refinerItemId
                ? [
                    queryClient.invalidateQueries({
                      queryKey:
                        getGetApiV1LotsUnstackableItemItemIdQueryKey(
                          refinerItemId,
                        ),
                    }),
                  ]
                : []),
            ]);
            onCancel();
          } catch (error) {
            toast.error(
              String(
                (error as { response?: { data?: { message?: string } } })
                  .response?.data?.message ?? t('MINING.REFINAGE_ERROR'),
              ),
            );
          }
        }}
      >
        <SubSection aria-labelledby="refinage-result-title">
          <Label id="refinage-result-title">
            {t('MINING.REFINAGE_RESULT')}
          </Label>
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
        <RefinageDependentFields
          lots={lots}
          max={max}
          catalogue={refinerCatalogue.data ?? []}
        />
        <FormButtonsSection
          className={styles.actions}
          align="right"
          onCancel={onCancel}
          cancelLabel={t('TOOL_EDIT_MODAL.CANCEL')}
          submitLabel={t('TRANSACTION_MODAL.CONFIRM')}
          submitDisabled={refine.isPending}
        />
      </GenericForm>
    </Modal>
  );
}

export default RefinageModal;
