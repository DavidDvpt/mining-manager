import { ClaimResponse } from '@/api/generated/model';
import { TranslationKey } from '@/i18n/types';
import {
  AppIcon,
  AppIconName,
  EntropiaImage,
  formatDecimalValue,
} from '@/shared';
import type { DataListColumnDefinition } from '@/shared/types';

import styles from '../mining-session-cockpit.module.scss';
import { cn } from '@/lib/utils/styles';

/** Build claim columns with the Roman deposit size, or a dash when unavailable, and edit actions. */
export const claimColumns = (
  t: (value: TranslationKey) => string,
  edit: (claim: ClaimResponse | 'new', depthOnly: boolean) => void,
): DataListColumnDefinition<ClaimResponse>[] => {
  return [
    {
      key: 'image',
      label: '',
      flex: '0 0 2.5rem',
      cellClassName: `${styles.imageCell}`,
      render: (claim) => (
        <EntropiaImage
          imageId={claim.item.imgId}
          alt={claim.item.name}
          size="small"
          className={styles.claimImage}
        />
      ),
    },
    {
      key: 'size',
      label: '',
      align: 'right',
      flex: '0 1 6rem',
      render: (claim) => claim.depositSize?.romanSize ?? '-',
    },
    {
      key: 'value',
      label: 'TT',
      align: 'right',
      flex: '0 1 6rem',
      render: (claim) => formatDecimalValue(claim.value),
    },
    {
      key: 'depth',
      label: t('MINING.CLAIMS_DEPTH'),
      align: 'right',
      flex: '0 1 8rem',
      render: (claim) =>
        claim.depth != null ? `${formatDecimalValue(claim.depth, 1)}` : '—',
    },
    {
      key: 'set-depth',
      label: '',
      kind: 'icon',
      flex: '0 0 2.75rem',
      align: 'center',
      icon: <AppIcon name={AppIconName.Target} />,
      iconVariant: 'primary',
      iconAriaLabel: t('MINING.CLAIMS_SET_DEPTH'),
      iconTooltip: t('MINING.CLAIMS_SET_DEPTH'),
      cellClassName: `${cn(styles.iconCell, styles.bgPrimary)}`,
      onCellClick: (claim) => edit(claim, true),
    },
    {
      key: 'edit',
      label: '',
      kind: 'icon',
      flex: '0 0 2.75rem',
      align: 'center',
      icon: <AppIcon name={AppIconName.Pencil} />,
      iconVariant: 'ternary',
      cellClassName: `${styles.iconCell}`,
      iconAriaLabel: (claim) =>
        t('MINING.CLAIMS_EDIT').replace('{resource}', claim.item.name),
      iconTooltip: (claim) =>
        t('MINING.CLAIMS_EDIT').replace('{resource}', claim.item.name),
      onCellClick: (claim) => edit(claim, false),
    },
  ];
};
