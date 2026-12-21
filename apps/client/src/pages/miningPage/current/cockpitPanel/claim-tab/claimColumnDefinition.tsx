import { ClaimResponse } from '@/api/generated/model';
import { TranslationKey } from '@/i18n/types';
import { AppIcon, AppIconName, EntropiaImage } from '@/shared';
import type { DataListColumnDefinition } from '@/shared/types';

import styles from '../mining-session-cockpit.module.scss';
import { cn } from '@/lib/utils/styles';

/** Build claim columns with the resource name, the Roman deposit size, or a dash when unavailable, and edit actions. */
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
      key: 'name',
      label: '',
      flex: '1 1 0',
      render: (claim) => <span title={claim.item.name}>{claim.item.name}</span>,
    },
    {
      key: 'size',
      label: '',
      align: 'right',
      flex: '0 0 4rem',
      render: (claim) => claim.depositSize?.romanSize ?? '-',
    },
    {
      key: 'depth',
      label: t('MINING.CLAIMS_DEPTH'),
      align: 'right',
      flex: '0 0 4.5rem',
      render: (claim) =>
        claim.depth != null ? Math.round(Number(claim.depth)) : '—',
    },
    {
      key: 'set-depth',
      label: '',
      kind: 'icon',
      // The button width plus a 2px gap before the edit button.
      flex: '0 0 calc(2.25rem + 2px)',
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
      flex: '0 0 2.25rem',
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
