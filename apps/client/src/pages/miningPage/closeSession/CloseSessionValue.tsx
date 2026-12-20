import { useFormContext, useWatch } from 'react-hook-form';
import { formatRoundedDecimalValue } from '@/shared';

/** Render the live TT value of one quantity field, or a dash when unpriced. */
export function CloseSessionValue({
  field,
  unitTt,
}: {
  field: string;
  unitTt: number | null;
}) {
  const { control } = useFormContext();
  const quantity = useWatch({ control, name: field });

  return unitTt == null
    ? '—'
    : formatRoundedDecimalValue(unitTt * (Number(quantity) || 0), 5);
}
