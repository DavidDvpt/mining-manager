import { describe, expect, it } from 'vitest';
import { parseChatLinePrefix } from './chat-line-prefix.ts';
import { parseClaim } from './claim.parser.ts';
import { parseReceivedItem } from './received-item.parser.ts';
import { parseGlobal } from './global.parser.ts';

describe('chat line prefix', () => {
  it.each([
    ['message', { message: 'message' }],
    ['  12:34:56 message  ', { timestamp: '12:34:56', message: 'message' }],
    ['2025-01-02 03:04:05 [System] [] message', { timestamp: '2025-01-02 03:04:05', channel: 'System', message: 'message' }],
    ['[Globals] message', { channel: 'Globals', message: 'message' }],
    ['12:34:56 [Globals][] message', { timestamp: '12:34:56', channel: 'Globals', message: 'message' }],
    ['2025/01/02 03:04:05 message', { message: '2025/01/02 03:04:05 message' }],
    ['12:34 message', { message: '12:34 message' }],
    ['', { message: '' }],
  ])('extracts the supported envelope from %j', (line, expected) => {
    expect(parseChatLinePrefix(line)).toEqual(expected);
  });
});

describe('claim pattern', () => {
  it.each([
    'You have claimed a resource! ()',
    'You have claimed a resource! (Oil (Crude))',
    'You have claimed a resource! (Oil) extra',
    'Other: You have claimed a resource! (Oil)',
    'You have claimed a resource (Oil)',
    'This resource is depleted!',
  ])('rejects a near match: %s', (line) => {
    expect(parseClaim(line)).toEqual([]);
  });

  it('preserves the timestamp on depletion', () => {
    expect(parseClaim('12:34:56 [System] [] This resource is depleted')).toEqual([
      { category: 'claims', type: 'claim-depleted', payload: { timestamp: '12:34:56' } },
    ]);
  });
});

describe('received item pattern', () => {
  it.each([
    ['You received Ore x (0010) Value: 000.0100 PED', { item: 'Ore', quantity: '0010', ttValue: '000.0100' }],
    ['You received Ore x (1) Value:  ', { item: 'Ore', quantity: '1' }],
    ['You received Ore x (2) Value: 10 PED', { item: 'Ore', quantity: '2', ttValue: '10' }],
    ['You received Ore x (2) Value:0.01 PED', { item: 'Ore', quantity: '2', ttValue: '0.01' }],
  ])('extracts the full values from %s', (line, payload) => {
    expect(parseReceivedItem(line)).toEqual([{ category: 'receivedItems', type: 'item-received', payload }]);
  });

  it.each([
    'You received  x (1) Value:',
    'You received Ore x (-1) Value:',
    'You received Ore x (1.5) Value:',
    'You received Ore x () Value:',
    'You received Ore x (1) Value: .10 PED',
    'You received Ore x (1) Value: 1. PED',
    'You received Ore x (1) Value: -1 PED',
    'You received Ore x (1) Value: 1 PED extra',
    'You received Ore x (1) Value: 1',
  ])('rejects a malformed item line: %s', (line) => {
    expect(parseReceivedItem(line)).toEqual([]);
  });
});

describe('global patterns', () => {
  it.each([
    ['Jane Doe has found a deposit (Oil) with a value of 50 PED!', 'mining', 'Jane Doe', 'Oil', '50'],
    ['[Globals] [] Team Alpha has found a deposit (Lysterium Stone) with a value of 50.010 PED!', 'mining', 'Team Alpha', 'Lysterium Stone', '50.010'],
    ['[Globals] [] Jane Doe killed a creature (Atrox) with a value of 99 PED!', 'globals', 'Jane Doe', 'Atrox', '99'],
    ['[Globals] [] Team Alpha crafted an item (Widget) with a value of 1.20 PED!', 'globals', 'Team Alpha', 'Widget', '1.20'],
  ])('extracts announcement fields from %s', (line, source, player, target, valuePed) => {
    expect(parseGlobal(line)[0].payload).toMatchObject({ source, player, target, valuePed });
  });

  it.each([
    ['HoF', 'hof'], ['hall of fame', 'hof'], ['ATH', 'ath'], ['All Time High', 'ath'],
  ])('detects distinction %s', (marker, distinction) => {
    expect(parseGlobal(`[Globals] [] Announcement: ${marker}`)[0].payload).toMatchObject({ distinction });
  });

  it('does not detect distinction markers inside other words', () => {
    expect(parseGlobal('[Globals] [] A path through the foothills')[0].payload).not.toHaveProperty('distinction');
  });

  it.each([
    'Jane has found a deposit () with a value of 50 PED!',
    'Jane has found a deposit (Oil) with a value of .5 PED!',
    'Jane has found a deposit (Oil) with a value of 50 PEDs!',
    'Jane killed a creature (Atrox) with a value of 50 PED!',
    '[Globals] []',
  ])('rejects an unchannelled or empty non-match: %s', (line) => {
    expect(parseGlobal(line)).toEqual([]);
  });

  it('retains a malformed announcement on Globals without inventing fields', () => {
    const message = 'Jane has found a deposit (Oil) with a value of .5 PED!';
    expect(parseGlobal(`[Globals] [] ${message}`)).toEqual([
      { category: 'globals', type: 'global', payload: { source: 'globals', message } },
    ]);
  });
});
