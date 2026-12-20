import { EntropiaImage } from '@/shared/components/entropiaImage';
import { AppIcon, AppIconName } from '@/shared/components/icon';
import type { ItemRow } from '@/shared/types/listItem';
import { formatDecimalValue } from '@/shared/utils';
import { valueOrDash } from '@em-app/utils';
import type { TranslationKey } from '@/i18n/types';
import styles from './item-list.module.scss';
import type { DataListColumnDefinition } from '@/shared/types';
import { JSX } from 'react/jsx-runtime';

type Translate = (key: TranslationKey) => string;

/** Shared layout settings for every icon action column. */
const iconColumnBase = {
  kind: 'icon',
  label: '',
  flex: '0 0 2.75rem',
  align: 'center',
  cellClassName: styles.actionCell,
} satisfies Partial<DataListColumnDefinition<ItemRow>>;

/** Create common store columns and optionally include the decay column. */
export const createCommonItemColumns = (
  t: Translate,
  options: { includeDecay?: boolean } = {},
): DataListColumnDefinition<ItemRow>[] => {
  const columns: DataListColumnDefinition<ItemRow>[] = [
    {
      key: 'image',
      label: '',
      flex: '0 0 4rem',
      cellClassName: styles.imageColumn,
      render: (row): JSX.Element => (
        <EntropiaImage
          url={row.imageUrl}
          alt={row.name}
          size="small"
          className="item-store-image"
        />
      ),
    },
    {
      key: 'name',
      label: t('ITEM_STORE.NAME'),
      flex: '1 1 14rem',
      render: (row): string => row.name,
    },
    {
      key: 'tt',
      label: t('ITEM_STORE.TT'),
      flex: '0 1 6rem',
      align: 'right',
      render: (row): string => formatDecimalValue(row.tt),
    },
  ];

  if (options.includeDecay !== false) {
    columns.push({
      key: 'decay',
      label: t('ITEM_STORE.DECAY'),
      flex: '0 1 6rem',
      align: 'right',
      render: (row): string => formatDecimalValue(row.decay),
    });
  }

  return columns;
};

/** Create the stock column shared by every catalogue row. */
export const createStockColumn = (
  t: Translate,
): DataListColumnDefinition<ItemRow> => ({
  key: 'stock',
  label: t('ITEM_STORE.STOCK'),
  flex: '0 1 6rem',
  align: 'right',
  render: (row): number | '—' => row.stock ?? '—',
});

/** Format a normalized item detail for a compact catalogue cell. */
export const itemDetail =
  (key: string): ((row: ItemRow) => string) =>
  (row: ItemRow): string =>
    valueOrDash(row.details[key]);

/** Create the trailing buy action column shared by every item-store list. */
export const createBuyColumn = (
  t: Translate,
  onBuy?: (row: ItemRow) => void,
): DataListColumnDefinition<ItemRow> => ({
  ...iconColumnBase,
  key: 'buy',
  icon: <AppIcon name={AppIconName.ShoppingCart} />,
  iconVariant: 'primary',
  iconAriaLabel: t('ITEM_STORE.BUY'),
  iconTooltip: t('ITEM_STORE.BUY'),
  onCellClick: onBuy,
});

/** Create the sell action column, hiding the action when stock is empty. */
export const createSellColumn = (
  t: Translate,
  onSell?: (row: ItemRow) => void,
): DataListColumnDefinition<ItemRow> => ({
  ...iconColumnBase,
  key: 'sell',
  icon: <AppIcon name={AppIconName.HandCoins} />,
  iconVariant: 'ternary',
  iconAriaLabel: t('ITEM_STORE.SELL'),
  iconTooltip: t('ITEM_STORE.SELL'),
  iconClassName: styles.sellButton,
  isIconVisible: (row): boolean => (row.stock ?? 0) > 0,
  onCellClick: onSell,
});

/** Create the primary edit action for owned editable tool rows. */
export const createEditColumn = (
  t: Translate,
  onEdit?: (row: ItemRow) => void,
): DataListColumnDefinition<ItemRow> => ({
  ...iconColumnBase,
  key: 'edit',
  icon: <AppIcon name={AppIconName.Pencil} />,
  iconVariant: 'primary',
  iconAriaLabel: t('ITEM_STORE.EDIT'),
  iconTooltip: t('ITEM_STORE.EDIT'),
  isIconVisible: (row): boolean => {
    const isEditableTool =
      row.kind === 'finder' ||
      row.kind === 'excavator' ||
      (!row.details.isLimited &&
        (row.kind === 'refiner' || row.kind === 'finder-amplifier'));
    return isEditableTool && (row.stock ?? 0) > 0;
  },
  onCellClick: onEdit,
});

/** Create the item financial-summary column shared by every item-store list. */
export const createSummaryColumn = (
  t: Translate,
): DataListColumnDefinition<ItemRow> => ({
  ...iconColumnBase,
  key: 'summary',
  icon: <AppIcon name={AppIconName.ChartNoAxesCombined} />,
  iconVariant: 'ternary',
  iconAriaLabel: t('ITEM_STORE.FINANCIAL_SUMMARY'),
  iconTooltip: t('ITEM_STORE.FINANCIAL_SUMMARY'),
});

/** Create the refining action for material rows with a known recipe. */
export const createRefineColumn = (
  t: Translate,
  onRefine?: (row: ItemRow) => void,
): DataListColumnDefinition<ItemRow> => ({
  ...iconColumnBase,
  key: 'refine',
  icon: <AppIcon name={AppIconName.FlaskConical} />,
  iconVariant: 'ternary',
  iconAriaLabel: t('MINING.LOOT_REFINE'),
  iconTooltip: t('MINING.LOOT_REFINE'),
  iconClassName: styles.refineButton,
  disabled: (row): boolean =>
    row.kind !== 'material' || !row.refinable || (row.stock ?? 0) <= 0,
  onCellClick: onRefine,
});

/** Return columns specific to finder catalogue rows. */
export const createFinderColumns = (
  t: Translate,
): DataListColumnDefinition<ItemRow>[] => [
  ...createCommonItemColumns(t),
  {
    key: 'depth',
    label: t('ITEM_STORE.DEPTH'),
    flex: '0 1 7rem',
    align: 'right',
    render: itemDetail('depth'),
  },
  {
    key: 'range',
    label: t('ITEM_STORE.RANGE'),
    flex: '0 1 7rem',
    align: 'right',
    render: itemDetail('range'),
  },
  {
    key: 'ammoBurn',
    label: t('ITEM_STORE.AMMO_BURN'),
    flex: '0 0 5rem',
    align: 'right',
    render: itemDetail('ammoBurn'),
  },
];

/** Return columns specific to excavator catalogue rows. */
export const createExcavatorColumns = (
  t: Translate,
): DataListColumnDefinition<ItemRow>[] => [
  ...createCommonItemColumns(t),
  {
    key: 'efficiency',
    label: t('ITEM_STORE.EFFICIENCY'),
    flex: '0 1 8rem',
    align: 'right',
    render: itemDetail('efficiency'),
  },
];

/** Return columns specific to refiner catalogue rows. */
export const createRefinerColumns = (
  t: Translate,
): DataListColumnDefinition<ItemRow>[] => [
  ...createCommonItemColumns(t),
  {
    key: 'usePerMinute',
    label: t('ITEM_STORE.USE_PER_MINUTE'),
    flex: '0 1 7rem',
    align: 'right',
    render: itemDetail('usePerMinute'),
  },
];

/** Return columns specific to finder-amplifier catalogue rows. */
export const createFinderAmplifierColumns = (
  t: Translate,
): DataListColumnDefinition<ItemRow>[] => [
  ...createCommonItemColumns(t),
  {
    key: 'efficiency',
    label: t('ITEM_STORE.EFFICIENCY'),
    flex: '0 1 8rem',
    align: 'right',
    render: itemDetail('efficiency'),
  },
  {
    key: 'professionLevel',
    label: t('ITEM_STORE.LEVEL_MIN'),
    flex: '0 1 8rem',
    align: 'right',
    render: itemDetail('professionLevelMin'),
  },
];

/** Return columns specific to enhancer catalogue rows. */
export const createEnhancerColumns = (
  t: Translate,
): DataListColumnDefinition<ItemRow>[] => [
  ...createCommonItemColumns(t, { includeDecay: false }),
  {
    key: 'type',
    label: t('ITEM_STORE.TYPE'),
    flex: '0 1 8rem',
    render: itemDetail('type'),
  },
  {
    key: 'bonus',
    label: t('ITEM_STORE.BONUS'),
    flex: '0 1 7rem',
    align: 'right',
    render: itemDetail('bonus'),
  },
];

/** Return columns specific to material catalogue rows. */
export const createMaterialColumns = (
  t: Translate,
  options: { includeType?: boolean } = {},
): DataListColumnDefinition<ItemRow>[] => {
  const columns = createCommonItemColumns(t, { includeDecay: false });

  if (options.includeType) {
    columns.splice(2, 0, {
      key: 'type',
      label: t('ITEM_STORE.TYPE'),
      flex: '0 1 10rem',
      render: (row): string =>
        row.kind === 'material' ? valueOrDash(row.details.type?.name) : '—',
    });
  }

  return columns;
};
