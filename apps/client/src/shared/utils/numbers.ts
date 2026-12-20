export type EditableNumber = number | undefined;

/** Format a decimal with a comma, preserving significant digits and at least two decimals. */
export function formatDecimalValue(value: unknown, decimalCount = 2): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  const [integerPart, rawFraction = ''] = String(value)
    .replace(',', '.')
    .split('.');
  const fraction = rawFraction.replace(/0+$/, '');
  const paddedFraction = fraction.padEnd(decimalCount, '0');

  return `${integerPart},${paddedFraction}`;
}

/** Round to a configurable number of places and remove trailing zeroes. */
export function formatRoundedDecimalValue(
  value: number,
  decimalPlaces = 2,
): string {
  return Number(value.toFixed(decimalPlaces)).toString().replace('.', ',');
}

/** Round a numeric value and display at least the requested number of decimal places. */
export function formatFixedDecimalValue(
  value: string | number,
  decimalPlaces = 2,
): string {
  return formatDecimalValue(
    formatRoundedDecimalValue(Number(value), decimalPlaces),
    decimalPlaces,
  );
}

/** Format a finite percentage value with a configurable number of decimal places. */
export function formatPercentageValue(
  value: number,
  decimalPlaces = 2,
): string {
  const safeDecimalPlaces = Math.min(
    100,
    Math.max(0, Math.trunc(decimalPlaces)),
  );
  return (Number.isFinite(value) ? value : 0).toFixed(safeDecimalPlaces);
}

/** Convert an API numeric value into a finite number while preserving null. */
export function parseNumber(
  value: string | number | null | undefined,
): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Convert a possibly-null numeric value into a finite number with a zero fallback. */
export function numericValue(
  value: string | number | null | undefined,
): number {
  return parseNumber(value) ?? 0;
}

/** Preserve an empty numeric input while the user replaces it. */
export function parseInputValue(value: string): EditableNumber {
  if (value.trim() === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : undefined;
}

/** Add nonnegative decimal strings exactly, preserving their largest decimal scale. */
export function addDecimal(left: string, right: string): string {
  const [wholeLeft, fractionLeft = ''] = left.split('.');
  const [wholeRight, fractionRight = ''] = right.split('.');
  const scale = Math.max(fractionLeft.length, fractionRight.length);
  const a = BigInt(wholeLeft + fractionLeft.padEnd(scale, '0'));
  const b = BigInt(wholeRight + fractionRight.padEnd(scale, '0'));
  const result = (a + b).toString().padStart(scale + 1, '0');
  return scale ? `${result.slice(0, -scale)}.${result.slice(-scale)}` : result;
}
