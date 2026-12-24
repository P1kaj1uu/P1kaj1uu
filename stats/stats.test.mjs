import assert from 'node:assert/strict';
import test from 'node:test';
import { streaks } from './streak.mjs';
import { overviewSvg, range, summarySvg } from './render.mjs';
import { mergeTraffic } from './traffic.mjs';

test('delayed traffic uses API totals and replaces only observed dates', () => {
  const previous = { '2026-12-08': 8, '2026-12-09': 20, '2026-12-10': 4 };
  const responses = [
    { count: 601, views: [
      { timestamp: '2026-12-09T00:00:00Z', count: 28 },
      { timestamp: '2026-12-10T00:00:00Z', count: 0 },
    ] },
    { count: 13, views: [{ timestamp: '2026-12-09T00:00:00Z', count: 13 }] },
  ];
  const merged = mergeTraffic(previous, responses, 'views', '2026-12-24');
  assert.equal(merged.total, 614);
  assert.deepEqual(merged.history, { '2026-12-08': 8, '2026-12-09': 41, '2026-12-10': 0 });
  assert.deepEqual(mergeTraffic(merged.history, responses, 'views', '2026-12-24'), merged);
});

test('overview includes earlier clone dates when API windows differ', () => {
  const svg = overviewSvg({
    views: { '2026-12-11': 2 },
    clones: { '2026-12-09': 7, '2026-12-10': 3 },
  }, '2026-12-11');
  assert.match(svg, /每日浏览 2 次、克隆 10 次/);
});

test('UTC window crosses year boundary and gaps break the line', () => {
  const days = range('2026-01-02', 3);
  assert.deepEqual(days, ['2025-12-31', '2026-01-01', '2026-01-02']);
  const svg = overviewSvg({
    views: { [days[0]]: 2, [days[2]]: 0 },
    clones: { [days[0]]: 1, [days[2]]: 3 },
  }, days[2]);
  assert.match(svg, /每日浏览 2 次、克隆 4 次/);
  assert.match(svg, /class="v"[^>]+ d="M[^"]+M/);
  assert.doesNotMatch(svg, /NaN|undefined/);
});

test('summary groups languages beyond the top four by byte count', () => {
  const svg = summarySvg({
    count: 1, today: '2026-01-01', stars: 2, forks: 0, followers: 3,
    views: 9, clones: 4, downloads: 1, languages: { 'A&B': 6, B: 1, C: 1, D: 1, E: 1 },
  });
  assert.match(svg, /A&amp;B 60.0%/);
  assert.match(svg, /其他 10.0%/);
  assert.doesNotMatch(svg, /NaN|undefined/);
});

test('streak crosses New Year, resets after a gap and allows an unfinished today', () => {
  const dates = range('2026-01-05', 7);
  const days = [1, 3, 1, 0, 1, 2, 0].map((contributionCount, i) => ({
    date: dates[i], contributionCount,
  }));
  assert.deepEqual(streaks(days, dates.at(-1)), {
    total: 8, longest: 3, bestStart: '2025-12-30', bestEnd: '2026-01-01',
    current: 2, start: '2026-01-03', end: '2026-01-04',
  });
});
