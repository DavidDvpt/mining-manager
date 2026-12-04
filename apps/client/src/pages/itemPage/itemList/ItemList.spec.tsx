import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ItemList } from './ItemList';
import type { ItemRow, ItemRowFor } from '@/shared/types/listItem';

/** Build a material row for action-column tests. */
const createRow = (stock: number): ItemRowFor<'material'> => ({
  id: `material-${stock}`,
  name: 'Oil',
  kind: 'material',
  imageUrl: null,
  isRare: false,
  isUntradeable: false,
  tt: 1,
  decay: null,
  stock,
  details: { type: { id: 'type', name: 'Material' } },
});

describe('ItemList', () => {
  it('displays the material type name', () => {
    render(<ItemList kind="material" rows={[createRow(0)]} showMaterialType />);

    expect(screen.getByText('Material')).toBeTruthy();
    expect(screen.queryByText('[object Object]')).toBeNull();
  });

  it('keeps the sell column space but hides its button when stock is empty', () => {
    render(<ItemList kind="material" rows={[createRow(0)]} />);

    expect(screen.getByText('Stock')).toBeTruthy();
    expect(screen.getByText('0')).toBeTruthy();
    expect(
      document
        .querySelector('button[aria-label="Sell"]')
        ?.getAttribute('aria-hidden'),
    ).toBe('true');
  });

  it('exposes the sell action when stock is available', () => {
    const onSell = vi.fn();
    render(<ItemList kind="material" rows={[createRow(2)]} onSell={onSell} />);

    fireEvent.click(screen.getByRole('button', { name: 'Sell' }));

    expect(onSell).toHaveBeenCalledWith(expect.objectContaining({ stock: 2 }));
  });

  it('enables refining only for materials with recipes', () => {
    render(
      <ItemList
        kind="material"
        rows={[
          {
            ...createRow(1),
            id: 'refinable',
            refinable: true,
          } as unknown as ItemRow,
          {
            ...createRow(1),
            id: 'not-refinable',
            refinable: false,
          } as unknown as ItemRow,
        ]}
      />,
    );

    const buttons = screen.getAllByRole('button', { name: 'Refine' });
    expect((buttons[0] as HTMLButtonElement).disabled).toBe(false);
    expect((buttons[1] as HTMLButtonElement).disabled).toBe(true);
  });

  it('disables refining when the material stock is empty', () => {
    render(
      <ItemList
        kind="material"
        rows={[{ ...createRow(0), refinable: true } as unknown as ItemRow]}
      />,
    );
    expect(
      (screen.getByRole('button', { name: 'Refine' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
});
