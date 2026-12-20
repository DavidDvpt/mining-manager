import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { MiningProducedLineResponse } from '@/api/generated/model';
import { GenericForm } from '@em-app/form-rhf';
import { GainSection } from './GainSection';
import { closeSessionSchema } from './closeSessionSchema';

it('groups produced items by refinement and material type', () => {
  const lines = [
    {
      id: 'ore',
      item: { name: 'Ore', imgId: 1 },
      materialType: 'Ore',
      qty: 2,
      unitTt: '0.5',
    },
    {
      id: 'refined',
      item: { name: 'Ingot', imgId: 1 },
      materialType: 'Refined Ore',
      qty: 1,
      unitTt: '1',
    },
    {
      id: 'matter',
      item: { name: 'Oil', imgId: 1 },
      materialType: 'Enmatter',
      qty: 3,
      unitTt: '0.1',
    },
  ] as MiningProducedLineResponse[];
  render(
    <GenericForm
      schema={closeSessionSchema}
      defaultValues={{
        decays: {},
        enhancers: {},
        produced: { ore: 2, refined: 1, matter: 3 },
      }}
      onSubmit={() => undefined}
    >
      <GainSection lines={lines} />
    </GenericForm>,
  );
  expect(
    screen
      .getAllByRole('spinbutton')
      .map((input) => input.getAttribute('name')),
  ).toEqual(['produced.ore', 'produced.matter', 'produced.refined']);
  expect(screen.getAllByRole('heading')).toHaveLength(1);
  expect(screen.getAllByRole('table')).toHaveLength(2);
  const oreRow = screen.getByRole('row', { name: /Ore/ });
  expect(within(oreRow).getAllByRole('cell')).toHaveLength(4);
  const ore = screen.getByRole('spinbutton', { name: 'Ore' });
  ore.focus();
  fireEvent.change(ore, { target: { value: '4' } });
  expect(within(oreRow).getAllByRole('cell')[3]?.textContent).toMatch(/^2/);
  expect(document.activeElement).toBe(ore);
  expect(
    getComputedStyle(screen.getByRole('spinbutton', { name: 'Ore' })).textAlign,
  ).toBe('right');
});
