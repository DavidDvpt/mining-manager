import { formatDecimalValue } from '@/shared/utils';
import type { TransactionItem } from '@/shared/types/modal';
import styles from './transaction-modal.module.scss';
import { EntropiaImage } from '../../entropiaImage';

type TransactionModalInfoProps = {
  item: TransactionItem;
  tier?: number | null;
  stock?: number;
};

/** Render the selected item information displayed in the transaction modal. */
export function TransactionModalInfo({
  item,
  tier,
  stock,
}: TransactionModalInfoProps): import('react').JSX.Element {
  const name = item?.name ?? 'Item';
  const imageUrl = item?.imageUrl ?? null;
  const tt = item?.ttRemaining ?? item?.tt ?? null;

  return (
    <div className={styles.itemInfo}>
      <EntropiaImage url={imageUrl} alt={name} size="small" />

      <div className={styles.itemDetails}>
        <strong>
          {name}
          {tier !== undefined && tier !== null ? ` · T${tier}` : ''}
        </strong>
        <span>TT : {formatDecimalValue(tt)}</span>
        {stock !== undefined || item.details.isStackable ? (
          <span>Stock : {stock ?? item.stock ?? '—'}</span>
        ) : null}
      </div>
    </div>
  );
}

export default TransactionModalInfo;
