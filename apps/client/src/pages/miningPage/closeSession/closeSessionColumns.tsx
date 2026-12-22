import { InputRHF } from '@em-app/form-rhf';
import type { TranslationKey } from '@/i18n/types';
import { EntropiaImage } from '@/shared/components/entropiaImage';
import type { DataListColumnDefinition } from '@/shared/types';
import { formatFixedDecimalValue } from '@/shared/utils/numbers';
import { CloseSessionValue } from './CloseSessionValue';
import styles from './close-session.module.scss';

type CloseSessionItem = {
  id: string;
  name: string;
  label: string;
  imageId: number | null;
};

/** An editable line; its value is quantity × unit TT, unless the list edits the value directly. */
type EditableLine = CloseSessionItem & {
  field: string;
  step: number | 'any';
  max?: number;
  unitTt: number | null;
  plannedTt?: undefined;
};

/** A read-only line whose TT value was fixed when the session was created. */
type PlannedLine = CloseSessionItem & { plannedTt: number };

export type CloseSessionLine = EditableLine | PlannedLine;

/**
 * Define the image, label, quantity and value columns shared by every line.
 * With `editsValue`, the line has no quantity and its value is typed directly.
 * A planned line has neither quantity nor input.
 */
export function createCloseSessionColumns(
  t: (key: TranslationKey) => string,
  editsValue = false,
): DataListColumnDefinition<CloseSessionLine>[] {
  const renderInput = (line: EditableLine) => (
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
      render: (line) =>
        editsValue || line.plannedTt !== undefined ? null : renderInput(line),
    },
    {
      key: 'value',
      label: t('MINING.CLOSE_COL_VALUE'),
      flex: '0 0 8rem',
      align: 'right',
      render: (line) => {
        if (line.plannedTt !== undefined)
          return formatFixedDecimalValue(line.plannedTt);

        return editsValue ? (
          renderInput(line)
        ) : (
          <CloseSessionValue field={line.field} unitTt={line.unitTt} />
        );
      },
    },
  ];
}
