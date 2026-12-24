import { day, range } from './render.mjs';

export function mergeTraffic(previous, responses, key, today) {
  let total = 0;
  const daily = {};
  for (const response of responses) {
    total += response.count;
    for (const { timestamp, count } of response[key]) {
      const date = day(timestamp);
      daily[date] = (daily[date] ?? 0) + count;
    }
  }
  // Replace observed dates once per run, preserving history outside GitHub's window.
  const cutoff = range(today, 91)[0];
  const history = Object.fromEntries(Object.entries({ ...previous, ...daily })
    .filter(([date]) => date >= cutoff)
    .sort(([a], [b]) => a.localeCompare(b)));
  return { total, history };
}
