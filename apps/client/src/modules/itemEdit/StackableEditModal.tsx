import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Autocomplete, FormField, Input, Modal } from '@em-app/ui';
import { FormButtonsSection } from '@em-app/form-rhf';
import {
  getApiV1LotsItemItemIdStock,
  getGetApiV1LotsItemItemIdStockQueryKey,
} from '@/api/generated/miningManagerAPI';
import { customInstance } from '@/api/mutator/customInstance';
import { useTranslations } from '@/i18n/useTranslations';
import { getItemImageUrl } from '@/config/images';
import { EntropiaImage } from '@/shared/components/entropiaImage';
import type {
  OwnedStackable,
  StackableEditModalProps,
  StockAdjustmentRequest,
} from './types';
import styles from './tool-edit-modal.module.scss';

/** Adjust an owned stackable's total while preserving reserved quantities. */
export function StackableEditModal({
  onClose,
}: StackableEditModalProps): import('react').JSX.Element {
  const { t } = useTranslations();
  const queryClient = useQueryClient();

  const itemFieldId = useId();

  const quantityFieldId = useId();

  const [itemId, setItemId] = useState('');

  const [quantity, setQuantity] = useState('');

  const [error, setError] = useState(false);

  const items = useQuery({
    queryKey: ['stock-adjustment-items'],
    queryFn: () =>
      customInstance<OwnedStackable[]>({
        url: '/api/v1/transaction/adjustment/items',
        method: 'GET',
      }),
  });

  const stock = useQuery({
    queryKey: getGetApiV1LotsItemItemIdStockQueryKey(itemId),
    queryFn: () => getApiV1LotsItemItemIdStock(itemId),
    enabled: Boolean(items.data?.some((item) => item.id === itemId)),
  });

  const mutation = useMutation({
    mutationFn: (data: StockAdjustmentRequest) =>
      customInstance<void>({
        url: '/api/v1/transaction/adjustment',
        method: 'POST',
        data,
      }),
  });

  const value = Number(quantity);
  const valid =
    quantity !== '' &&
    Number.isSafeInteger(value) &&
    value >= (stock.data?.reservedQuantity ?? 0);

  const submit = async (): Promise<void> => {
    if (!stock.data || !valid || mutation.isPending) return;
    setError(false);
    try {
      await mutation.mutateAsync({
        item_id: itemId,
        quantity: value,
        expected_quantity: stock.data.totalQuantity,
      });
      await queryClient.invalidateQueries();
      onClose();
    } catch {
      setError(true);
      await stock.refetch();
    }
  };

  return (
    <Modal
      open
      onOpenChange={(open): void => {
        if (!open && !mutation.isPending) onClose();
      }}
      title={t('APP.ADJUST_STOCK')}
    >
      <form
        className={styles.form}
        onSubmit={(event): void => {
          event.preventDefault();
          void submit();
        }}
      >
        <FormField
          id={itemFieldId}
          label={t('STOCK_ADJUSTMENT.ITEM')}
          labelClassName={styles.mutedLabel}
        >
          <Autocomplete
            id={itemFieldId}
            label={t('STOCK_ADJUSTMENT.ITEM')}
            placeholder={t('STOCK_ADJUSTMENT.PLACEHOLDER')}
            showAllOnFocus
            options={(items.data ?? []).map((item) => ({
              id: item.id,
              label: (
                <span className={styles.itemOption}>
                  <EntropiaImage
                    url={getItemImageUrl(item.imgId)}
                    alt=""
                    size="small"
                  />
                  <span>{item.name}</span>
                </span>
              ),
              searchText: item.name,
            }))}
            value={itemId || null}
            onValueChange={(id): void => {
              setItemId(id ?? '');
              setQuantity('');
              setError(false);
            }}
            disabled={mutation.isPending}
          />
        </FormField>
        {items.data?.length === 0 ? <p>{t('STOCK_ADJUSTMENT.EMPTY')}</p> : null}
        {stock.data ? (
          <>
            <p>
              <span className={styles.mutedLabel}>
                {t('STOCK_ADJUSTMENT.TOTAL')}:
              </span>{' '}
              {stock.data.totalQuantity}
            </p>
            <p>
              <span className={styles.mutedLabel}>
                {t('STOCK_ADJUSTMENT.RESERVED')}:
              </span>{' '}
              {stock.data.reservedQuantity}
            </p>
            <FormField
              id={quantityFieldId}
              label={t('STOCK_ADJUSTMENT.NEW_QUANTITY')}
              labelClassName={styles.mutedLabel}
            >
              <Input
                id={quantityFieldId}
                type="number"
                min={stock.data.reservedQuantity}
                step={1}
                value={quantity}
                onChange={(event): void => setQuantity(event.target.value)}
                disabled={mutation.isPending}
              />
            </FormField>
          </>
        ) : null}
        {error || items.isError || stock.isError ? (
          <p role="alert">{t('STOCK_ADJUSTMENT.ERROR')}</p>
        ) : null}
        <FormButtonsSection
          align="right"
          onCancel={onClose}
          cancelLabel={t('TOOL_EDIT_MODAL.CANCEL')}
          submitLabel={t('TOOL_EDIT_MODAL.SAVE')}
          cancelDisabled={mutation.isPending}
          submitDisabled={!stock.data || !valid || mutation.isPending}
        />
      </form>
    </Modal>
  );
}
