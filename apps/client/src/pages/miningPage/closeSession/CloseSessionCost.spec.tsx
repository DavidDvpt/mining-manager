import { GenericForm } from '@em-app/form-rhf';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { CurrentMiningSessionResponse } from '@/api/generated/model';
import { closeSessionSchema } from './closeSessionSchema';
import { CostSection } from './CostSection';
import { CostTotals } from './CostTotals';

/** Render the cost lines and totals for one excavator and one enhancer. */
function renderCosts(purchaseMarkupPercent: string | null) {
  const session = {
    cost: { tt: '10', ttc: '12' },
    excavators: [
      {
        id: 'lot',
        item: { id: 'exc', name: 'Extractor', imgId: 1 },
        purchaseMarkupPercent,
      },
    ],
    excavatorLineIds: { lot: 'line' },
    finderEnhancers: [
      {
        socket: 1,
        item: { id: 'enh', name: 'Depth', imgId: 2 },
        quantity: 3,
        stock: 5,
        unitTt: '0.5',
        unitTtc: '1',
      },
    ],
    excavatorEnhancers: [],
  } as unknown as CurrentMiningSessionResponse;
  render(
    <GenericForm
      schema={closeSessionSchema}
      defaultValues={{
        decays: { line: 0 },
        enhancers: { enh: 3 },
        produced: {},
      }}
      onSubmit={() => undefined}
    >
      <CostSection session={session} />
      <CostTotals session={session} />
    </GenericForm>,
  );
}

/** Read the TT and TTC totals as numbers, whatever the locale separator. */
const totals = () =>
  screen
    .getAllByRole('definition')
    .map((node) => Number(node.textContent?.replace(',', '.')));

const type = (name: string, value: string) =>
  fireEvent.change(screen.getByRole('spinbutton', { name }), {
    target: { value },
  });

it('applies the markup of a limited excavator and ignores an empty field', () => {
  renderCosts('150');
  expect(totals()).toEqual([10, 12]);
  type('Extractor', '2');
  expect(totals()).toEqual([12, 15]);
  type('Extractor', '');
  expect(totals()).toEqual([10, 12]);
});

it('adds an unlimited excavator decay to both totals', () => {
  renderCosts(null);
  type('Extractor', '2');
  expect(totals()).toEqual([12, 14]);
});

it('types the excavator decay as its value, without any quantity', () => {
  renderCosts(null);
  const [, line] = within(
    screen.getByRole('table', { name: 'Excavator' }),
  ).getAllByRole('row');
  const [, , quantity, value] = within(line).getAllByRole('cell');
  expect(quantity.textContent).toBe('');
  expect(quantity.querySelector('input')).toBeNull();
  expect(value.querySelector('input')).not.toBeNull();
});

it('corrects the enhancer consumption up to the available stock', () => {
  renderCosts(null);
  const input = screen.getByRole('spinbutton', { name: 'Depth' });
  expect(input.getAttribute('max')).toBe('5');
  type('Depth', '1');
  expect(totals()).toEqual([9, 10]);
});
