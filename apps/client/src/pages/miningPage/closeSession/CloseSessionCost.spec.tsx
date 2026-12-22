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
    consumedLines: [
      {
        id: 'finder-line',
        category: 'FINDER',
        item: { id: 'finder', name: 'Finder F-105', imgId: 3 },
        decayTt: '18.20800',
      },
      {
        id: 'amplifier-line',
        category: 'AMPLIFIER',
        item: { id: 'amplifier', name: 'Level 2 Amplifier', imgId: 4 },
        decayTt: '4',
      },
      {
        id: 'line',
        category: 'EXCAVATOR',
        item: { id: 'exc', name: 'Extractor', imgId: 1 },
        decayTt: '0',
      },
    ],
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

it('lists the planned finder and amplifier decay read-only, outside the entered total', () => {
  renderCosts(null);
  const planned = screen.getByRole('table', { name: 'Planned decay' });
  expect(
    within(planned)
      .getAllByRole('row')
      .slice(1)
      .map((row) =>
        within(row)
          .getAllByRole('cell')
          .slice(1)
          .map((cell) => cell.textContent),
      ),
  ).toEqual([
    ['Finder F-105', '', '18,21'],
    ['Level 2 Amplifier', '', '4,00'],
  ]);
  expect(within(planned).queryByRole('spinbutton')).toBeNull();
  expect(totals()).toEqual([10, 12]);
});

it('totals a complete current session with a limited excavator', () => {
  const summary = {
    imgId: 1,
    nexusId: null,
    weight: null,
    isUntradeable: null,
    isRare: null,
    isActive: true,
    nexusUrl: null,
    description: null,
    createdAt: null,
    updatedAt: null,
  };
  const item = { ...summary, id: 'exc', name: 'Extractor (L)' };
  const session: CurrentMiningSessionResponse = {
    id: 'open',
    userId: 'owner',
    startedAt: '2026-12-21T15:29:45Z',
    endedAt: null,
    clics: 200,
    probeCostTt: '300.00000',
    searchType: 'EO',
    finder: [],
    finderTier: null,
    excavators: [
      {
        id: 'lot',
        userId: 'owner',
        type: 'TRANSACTION',
        item,
        qty: 1,
        finalValuation: '0',
        reserved: 0,
        tier: 1,
        tt: '50',
        purchaseTt: '100',
        purchaseTtc: '150',
        purchaseMarkupPercent: '150',
        purchaseMarkupPed: null,
        isDefault: false,
        createdAt: '2026-11-01T00:00:00Z',
        updatedAt: null,
        isActive: true,
      },
    ],
    excavatorLineIds: { lot: 'line' },
    finderAmplifiers: [],
    finderEnhancers: [],
    excavatorEnhancers: [],
    consumedLines: [
      {
        id: 'line',
        lotId: 'lot',
        item,
        category: 'EXCAVATOR',
        quantity: null,
        decayTt: '0.00000',
        costTt: '0.00000',
        costTtc: '0.00000',
      },
    ],
    cost: { tt: '300.00000', ttc: '300.00000' },
  };
  render(
    <GenericForm
      schema={closeSessionSchema}
      defaultValues={{ decays: { line: 0 }, enhancers: {}, produced: {} }}
      onSubmit={() => undefined}
    >
      <CostSection session={session} />
      <CostTotals session={session} />
    </GenericForm>,
  );
  expect(totals()).toEqual([300, 300]);
  type('Extractor (L)', '10');
  expect(totals()).toEqual([310, 315]);
});
