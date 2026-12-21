import { describe, expect, it } from 'vitest';
import {
  chatParserConfig,
  parseChatLine,
  type ChatCategory,
} from '../index.ts';

/** Parse a line with only the requested category enabled. */
function parse(category: ChatCategory, line: string) {
  return parseChatLine(line, {
    categories: { ...chatParserConfig, [category]: true },
  });
}

describe('concrete chat parsers', () => {
  it('recognizes found and depleted claims without inventing a resource', () => {
    expect(
      parse(
        'claims',
        '2025-01-02 03:04:05 [System] [] You have claimed a resource! (Gazzurdite Stone)',
      ),
    ).toEqual([
      {
        category: 'claims',
        type: 'claim-found',
        payload: {
          resource: 'Gazzurdite Stone',
          timestamp: '2025-01-02 03:04:05',
        },
      },
    ]);
    expect(parse('claims', 'This resource is depleted')).toEqual([
      { category: 'claims', type: 'claim-depleted', payload: {} },
    ]);
  });

  it('preserves item quantities and TT decimal text, including an absent value', () => {
    expect(
      parse(
        'receivedItems',
        'You received Narcanisum Stone x (10) Value: 0.10 PED',
      ),
    ).toEqual([
      {
        category: 'receivedItems',
        type: 'item-received',
        payload: { item: 'Narcanisum Stone', quantity: '10', ttValue: '0.10' },
      },
    ]);
    expect(
      parse(
        'receivedItems',
        '12:34:56 You received Mineral Resource Deed x (1) Value:',
      ),
    ).toEqual([
      {
        category: 'receivedItems',
        type: 'item-received',
        payload: {
          item: 'Mineral Resource Deed',
          quantity: '1',
          timestamp: '12:34:56',
        },
      },
    ]);
    expect(
      parse(
        'receivedItems',
        'You received Ore x (9007199254740993) Value: 123456789012345.0010 PED',
      )[0].payload,
    ).toEqual({
      item: 'Ore',
      quantity: '9007199254740993',
      ttValue: '123456789012345.0010',
    });
    expect(
      parse('receivedItems', 'You received Ore x (1) Value: 0.1 USD'),
    ).toEqual([]);
  });

  it.each([
    [
      '[Mineral Resource Deed] x (1) Value: 0 PED',
      { item: 'Mineral Resource Deed', quantity: '1', ttValue: '0' },
    ],
    [
      '[Lysterium Stone] x (36) Value: 0.36 PED',
      { item: 'Lysterium Stone', quantity: '36', ttValue: '0.36' },
    ],
    [
      'Lysterium Stone x (36) Value: 0.36 PED',
      { item: 'Lysterium Stone', quantity: '36', ttValue: '0.36' },
    ],
    [
      'Item [L] x (1) Value: 0.10 PED',
      { item: 'Item [L]', quantity: '1', ttValue: '0.10' },
    ],
  ])(
    'removes only the brackets around the whole item name: %s',
    (text, payload) => {
      const timestamp = '2026-12-21 12:50:57';
      expect(
        parse(
          'receivedItems',
          `${timestamp} [System] [] You received ${text}`,
        )[0].payload,
      ).toEqual({ ...payload, timestamp });
    },
  );

  it('recognizes mining announcements and preserves their distinction and values', () => {
    const message =
      'Jane Doe has found a deposit (Gazzurdite Stone) with a value of 123.40 PED! A record has been added to the Hall of Fame.';
    expect(
      parse('globals', `2025-01-02 03:04:05 [Globals] [] ${message}`),
    ).toEqual([
      {
        category: 'globals',
        type: 'global',
        payload: {
          source: 'mining',
          message,
          timestamp: '2025-01-02 03:04:05',
          player: 'Jane Doe',
          target: 'Gazzurdite Stone',
          valuePed: '123.40',
          distinction: 'hof',
        },
      },
    ]);
    expect(
      parse(
        'globals',
        'Team Alpha has found a deposit (Oil) with a value of 1000 PED! All Time High',
      )[0].payload,
    ).toMatchObject({
      source: 'mining',
      player: 'Team Alpha',
      target: 'Oil',
      valuePed: '1000',
      distinction: 'ath',
    });
  });

  it('preserves other Globals announcements and extracts recognized details', () => {
    const message =
      'Jane Doe killed a creature (Atrox) with a value of 50 PED!';
    expect(parse('globals', `[Globals] [] ${message}`)).toEqual([
      {
        category: 'globals',
        type: 'global',
        payload: {
          source: 'globals',
          message,
          player: 'Jane Doe',
          target: 'Atrox',
          valuePed: '50',
        },
      },
    ]);
    expect(parse('globals', '[Globals] [] An announcement')).toEqual([
      {
        category: 'globals',
        type: 'global',
        payload: { source: 'globals', message: 'An announcement' },
      },
    ]);
  });

  it.each([
    ['claims', 'This resource is depleted'],
    ['receivedItems', 'You received Mineral Resource Deed x (1) Value:'],
    ['globals', '[Globals] [] An announcement'],
  ] as const)('independently enables and disables %s', (category, line) => {
    expect(parse(category, line)).toHaveLength(1);
    expect(
      parseChatLine(line, {
        categories: {
          ...chatParserConfig,
          claims: true,
          receivedItems: true,
          globals: true,
          [category]: false,
        },
      }),
    ).toEqual([]);
  });

  it.each(['', 'unrelated message', '[System] [] unrelated message'])(
    'ignores unknown line %j',
    (line) => {
      expect(
        parseChatLine(line, {
          categories: {
            ...chatParserConfig,
            claims: true,
            receivedItems: true,
            globals: true,
          },
        }),
      ).toEqual([]);
    },
  );
});
