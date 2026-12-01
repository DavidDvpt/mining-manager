import type { ReactNode } from 'react';

/** Props accepted by the shared form field wrapper. */
export type FormFieldProps = {
  id: string;
  label: ReactNode;
  error?: ReactNode;
  required?: boolean;
  inline?: boolean;
  className?: string;
  labelClassName?: string;
  labelStart?: ReactNode;
  labelEnd?: ReactNode;
  labelTop?: ReactNode;
  labelBottom?: ReactNode;
  children: ReactNode;
};
