import { InputRHF } from '@em-app/form-rhf';
import type { TranslationKey } from '@/i18n/types';
import { EntropiaImage } from '@/shared/components/entropiaImage';
import type { DataListColumnDefinition } from '@/shared/types';
import { CloseSessionValue } from './CloseSessionValue';
import styles from './close-session.module.scss';

/**
 * One editable line of the close-session window; its value is quantity × unit TT,
 * unless the list edits the value directly.
 */
export type CloseSessionLine = {
  id: string;
  name: string;
  label: string;
  imageId: number | null;
  field: string;
  step: number | 'any';
  max?: number;
  unitTt: number | null;
};

/**
 * Define the image, label, quantity and value columns shared by every line.
 * With `editsValue`, the line has no quantity and its value is typed directly.
 */
export function createCloseSessionColumns(
  t: (key: TranslationKey) => string,
  editsValue = false,
): DataListColumnDefinition<CloseSessionLine>[] {
  const renderInput = (line: CloseSessionLine) => (
    <InputRHF
      name={line.field}
      label={line.name}
      labelHidden
      type="number"
      min={0}
      max={line.max}
      step={line.step}
      style={{ textAlign: 'right', width: '100%' }}
    />
  );

  return [
    {
      key: 'image',
      label: '',
      flex: '0 0 4rem',
      render: (line) => (
        <EntropiaImage
          imageId={line.imageId}
          alt=""
          size="small"
          className={styles.itemImage}
        />
      ),
    },
    {
      key: 'label',
      label: t('MINING.CLOSE_COL_LABEL'),
      flex: '1 1 8rem',
      cellClassName: styles.labelCell,
      render: (line) => line.label,
    },
    {
      key: 'quantity',
      label: editsValue ? '' : t('MINING.CLOSE_COL_QUANTITY'),
      flex: '0 0 7rem',
      align: 'right',
      render: (line) => (editsValue ? null : renderInput(line)),
    },
    {
      key: 'value',
      label: t('MINING.CLOSE_COL_VALUE'),
      flex: '0 0 8rem',
      align: 'right',
      render: (line) =>
        editsValue ? (
          renderInput(line)
        ) : (
          <CloseSessionValue field={line.field} unitTt={line.unitTt} />
        ),
    },
  ];
}
