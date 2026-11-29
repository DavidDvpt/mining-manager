import type { ReactNode } from 'react';
import { InputRHF } from '@/shared/components/form/InputRHF';
import { EntropiaImage } from '@/shared/components/entropiaImage';
import styles from './close-session.module.scss';
import { formatRoundedDecimalValue } from '@/shared';

type CloseSessionRowProps = {
  name: string;
  itemName: string;
  imageId: number | null;
  step: number | 'any';
  max?: number;
  prefix?: ReactNode;
  detail?: ReactNode;
  tt?: ReactNode;
};

/** Render a labelled item quantity or decay field and its optional TT value. */
export function CloseSessionRow({
  name,
  itemName,
  imageId,
  step,
  max,
  prefix,
  detail,
  tt,
}: CloseSessionRowProps) {
  return (
    <div className={styles.row}>
      <InputRHF
        containerClassName={styles.field}
        style={{ textAlign: 'right' }}
        type="number"
        min={0}
        max={max}
        step={step}
        name={name}
        label={
          <span className={styles.itemLabel}>
            {prefix}
            <EntropiaImage
              imageId={imageId}
              alt=""
              size="small"
              className={styles.itemImage}
            />
            <span>{itemName}</span>
            {detail && <span className={styles.stock}>{detail}</span>}
          </span>
        }
      />
      {tt != null && <span className={styles.value}>{tt}</span>}
    </div>
  );
}
