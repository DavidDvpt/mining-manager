import { describe, expect, it, vi } from 'vitest';
import { chatParserConfig, parseChatLine, type ChatEvent } from '../index.ts';

const claimEvent: ChatEvent<'claims', 'fixture-claim', { id: number }> = {
  category: 'claims',
  type: 'fixture-claim',
  payload: { id: 1 },
};

const skillEvent: ChatEvent<'skills', 'fixture-skill', { id: number }> = {
  category: 'skills',
  type: 'fixture-skill',
  payload: { id: 2 },
};

describe('parseChatLine', () => {
  it('runs only the registered parsers whose categories are enabled', () => {
    const claims = vi.fn(() => [claimEvent]);
    const skills = vi.fn(() => [skillEvent]);
    const parsers = { claims, skills };
    const line = '  fixture line  ';

    expect(
      parseChatLine(line, {
        categories: { ...chatParserConfig, claims: true, skills: false },
        parsers,
      }),
    ).toEqual([claimEvent]);
    expect(claims).toHaveBeenCalledExactlyOnceWith(line);
    expect(skills).not.toHaveBeenCalled();

    expect(
      parseChatLine(line, {
        categories: { ...chatParserConfig, claims: false, skills: true },
        parsers,
      }),
    ).toEqual([skillEvent]);
    expect(skills).toHaveBeenCalledExactlyOnceWith(line);
    expect(claims).toHaveBeenCalledTimes(1);
  });

  it('combines all events from enabled parsers in configuration order', () => {
    const secondClaim = { ...claimEvent, payload: { id: 3 } };

    expect(
      parseChatLine('fixture line', {
        categories: { ...chatParserConfig, claims: true, skills: true },
        parsers: {
          skills: vi.fn(() => [skillEvent]),
          claims: vi.fn(() => [claimEvent, secondClaim]),
        },
      }),
    ).toEqual([claimEvent, secondClaim, skillEvent]);
  });

  it.each(['', 'unrelated message'])(
    'returns an empty array when registered parsers do not recognize %j',
    (line) => {
      /** Match a synthetic line and return no events for every other input. */
      const claims = vi.fn((rawLine: string) =>
        rawLine === 'fixture line' ? [claimEvent] : [],
      );

      expect(
        parseChatLine(line, {
          categories: { ...chatParserConfig, claims: true },
          parsers: { claims },
        }),
      ).toEqual([]);
      expect(claims).toHaveBeenCalledExactlyOnceWith(line);
    },
  );

  it('skips enabled categories without a parser in the production registry', () => {
    expect(
      parseChatLine('fixture line', {
        categories: { ...chatParserConfig, combat: true },
      }),
    ).toEqual([]);
  });

  it('uses the disabled categories by default', () => {
    const claims = vi.fn(() => [claimEvent]);

    expect(parseChatLine('fixture line', { parsers: { claims } })).toEqual([]);
    expect(claims).not.toHaveBeenCalled();
    expect(parseChatLine('fixture line')).toEqual([]);
  });
});
