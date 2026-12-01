import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FormField } from './FormField';

describe('FormField', () => {
  it('links the label and the error to the rendered control', () => {
    render(
      <FormField id="email" label="Email" error="Email is required">
        <input id="email" />
      </FormField>,
    );

    expect(screen.getByLabelText('Email').getAttribute('id')).toBe('email');

    const error = screen.getByRole('alert');
    expect(error.getAttribute('id')).toBe('email-error');
    expect(error.textContent).toBe('Email is required');
  });

  it('does not render an error message when there is no error', () => {
    render(
      <FormField id="email" label="Email">
        <input id="email" />
      </FormField>,
    );

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('forwards the label slots to the themed label', () => {
    render(
      <FormField
        id="email"
        label="Email"
        labelStart={<span>start</span>}
        labelEnd={<span>end</span>}
        required
      >
        <input id="email" />
      </FormField>,
    );

    expect(screen.getByText('start')).toBeTruthy();
    expect(screen.getByText('end')).toBeTruthy();
    expect(screen.getByText('*')).toBeTruthy();
  });
});
