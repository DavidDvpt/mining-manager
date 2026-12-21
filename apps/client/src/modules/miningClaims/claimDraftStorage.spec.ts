import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  clearOtherDrafts,
  loadClaimDraft,
  removeClaimTotal,
  saveClaimTotal,
} from './claimDraftStorage';

const total = { quantity: '5', tt: '0.30' };

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

it('restores each total and the claim of the last extraction', () => {
  saveClaimTotal('open', 'a', total, true);
  saveClaimTotal('open', 'b', { quantity: '1', tt: '0' }, false);
  expect(loadClaimDraft('open')).toEqual({
    totals: { a: total, b: { quantity: '1', tt: '0' } },
    lastClaimId: 'a',
  });
});

it('forgets a closed claim and drops the key with the last one', () => {
  saveClaimTotal('open', 'a', total, true);
  saveClaimTotal('open', 'b', total, false);
  removeClaimTotal('open', 'a');
  expect(loadClaimDraft('open')).toEqual({ totals: { b: total } });
  removeClaimTotal('open', 'b');
  expect(localStorage).toHaveLength(0);
});

it('clears the other sessions only', () => {
  localStorage.setItem('unrelated', 'kept');
  saveClaimTotal('old', 'a', total, true);
  saveClaimTotal('open', 'b', total, true);
  clearOtherDrafts('open');
  expect(loadClaimDraft('old').totals).toEqual({});
  expect(loadClaimDraft('open').totals).toEqual({ b: total });
  expect(localStorage.getItem('unrelated')).toBe('kept');
});

it.each([
  'not json',
  'null',
  '[]',
  '{"totals":null}',
  '{"totals":{"a":{"quantity":"x","tt":"1"},"b":{"quantity":"1"},"c":null},"lastClaimId":4}',
])('ignores invalid content: %s', (content) => {
  localStorage.setItem('mining-claims:open', content);
  expect(loadClaimDraft('open')).toEqual({ totals: {} });
});

it('never throws when the browser refuses the storage', () => {
  const refuse = () => {
    throw new Error('Refused');
  };
  vi.stubGlobal('localStorage', {
    getItem: refuse,
    setItem: refuse,
    removeItem: refuse,
  });
  saveClaimTotal('open', 'a', total, true);
  removeClaimTotal('open', 'a');
  clearOtherDrafts('open');
  expect(loadClaimDraft('open')).toEqual({ totals: {} });
});
