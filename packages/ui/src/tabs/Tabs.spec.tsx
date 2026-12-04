import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Tab } from './Tab';
import { TabContent } from './TabContent';
import { TabList } from './TabList';
import { Tabs } from './Tabs';
import type { TabsProps } from './tabs.types';

/** Render an uncontrolled tabs group with three tabs, the last one disabled. */
function renderTabs(props: Partial<TabsProps> = {}): ReturnType<typeof render> {
  return render(
    <Tabs defaultValue="one" {...props}>
      <TabList aria-label="Sections">
        <Tab value="one" className="tab" selectedClassName="selected">
          One
        </Tab>
        <Tab value="two" className="tab" selectedClassName="selected">
          Two
        </Tab>
        <Tab value="three" className="tab" disabled>
          Three
        </Tab>
      </TabList>
      <TabContent value="one" className="panel">
        First
      </TabContent>
      <TabContent value="two" className="panel">
        Second
      </TabContent>
      <TabContent value="three" className="panel">
        Third
      </TabContent>
    </Tabs>,
  );
}

describe('Tabs', () => {
  it('renders only the active panel and links it to its tab', () => {
    renderTabs();

    const tab = screen.getByRole('tab', { name: 'One' });
    expect(tab.getAttribute('aria-selected')).toBe('true');
    expect(tab.tabIndex).toBe(0);
    expect(tab.className).toContain('tab');
    expect(tab.className).toContain('selected');

    const panel = screen.getByRole('tabpanel', { name: 'One' });
    expect(panel.className).toContain('panel');
    expect(panel.id).toBe(tab.getAttribute('aria-controls'));
    expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);

    const inactive = screen.getByRole('tab', { name: 'Two' });
    expect(inactive.getAttribute('aria-selected')).toBe('false');
    expect(inactive.tabIndex).toBe(-1);
    expect(inactive.className).not.toContain('selected');
    expect(screen.queryByRole('tabpanel', { name: 'Two' })).toBeNull();
  });

  it('switches the active tab and panel on click', () => {
    renderTabs();

    fireEvent.click(screen.getByRole('tab', { name: 'Two' }));

    expect(
      screen.getByRole('tab', { name: 'Two' }).getAttribute('aria-selected'),
    ).toBe('true');
    expect(screen.getByRole('tabpanel', { name: 'Two' }).textContent).toBe(
      'Second',
    );
    expect(screen.queryByRole('tabpanel', { name: 'One' })).toBeNull();
  });

  it('moves between enabled tabs with the keyboard', () => {
    renderTabs();

    const one = screen.getByRole('tab', { name: 'One' });
    one.focus();
    fireEvent.keyDown(one, { key: 'ArrowRight' });
    expect(
      screen.getByRole('tab', { name: 'Two' }).getAttribute('aria-selected'),
    ).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Two' }), {
      key: 'ArrowRight',
    });
    expect(
      screen.getByRole('tab', { name: 'One' }).getAttribute('aria-selected'),
    ).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'One' }), {
      key: 'End',
    });
    expect(
      screen.getByRole('tab', { name: 'Two' }).getAttribute('aria-selected'),
    ).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Two' }), {
      key: 'Home',
    });
    expect(
      screen.getByRole('tab', { name: 'One' }).getAttribute('aria-selected'),
    ).toBe('true');
  });

  it('notifies the caller without writing a controlled value', () => {
    const onValueChange = vi.fn();
    renderTabs({ value: 'one', onValueChange });

    fireEvent.click(screen.getByRole('tab', { name: 'Two' }));

    expect(onValueChange).toHaveBeenCalledWith('two');
    expect(
      screen.getByRole('tab', { name: 'One' }).getAttribute('aria-selected'),
    ).toBe('true');
  });

  it('keeps inactive content mounted but hidden when requested', () => {
    render(
      <Tabs defaultValue="one">
        <TabList aria-label="Sections">
          <Tab value="one">One</Tab>
          <Tab value="two">Two</Tab>
        </TabList>
        <TabContent value="one">First</TabContent>
        <TabContent value="two" keepMounted>
          Second
        </TabContent>
      </Tabs>,
    );

    expect(screen.queryByRole('tabpanel', { name: 'Two' })).toBeNull();
    expect(screen.getByText('Second')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Two' }));

    expect(screen.getByRole('tabpanel', { name: 'Two' }).textContent).toBe(
      'Second',
    );
  });
});
