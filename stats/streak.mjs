import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function streaks(days, today) {
  let total = 0, current = 0, longest = 0, start, bestStart, bestEnd, end;
  for (const { date, contributionCount } of days) {
    if (date > today) continue;
    if (!contributionCount) {
      // Today is still open, so yesterday's streak remains active.
      if (date !== today) current = 0;
      continue;
    }
    total += contributionCount;
    if (!current) start = date;
    end = date;
    if (++current > longest) {
      longest = current;
      bestStart = start;
      bestEnd = end;
    }
  }
  return { total, current, longest, start, end, bestStart, bestEnd };
}

function calendar(from, to) {
  const query = `query { user(login:"P1kaj1uu") {
    contributionsCollection(from:"${from}T00:00:00Z", to:"${to}T23:59:59Z") {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
  }}`;
  const result = JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', 'query=' + query]));
  const { weeks } = result.data.user.contributionsCollection.contributionCalendar;
  const days = weeks.flatMap(w => w.contributionDays).filter(d => d.date >= from && d.date <= to);
  if (days.length !== (Date.parse(to) - Date.parse(from)) / 86400000 + 1) {
    throw new Error('Incomplete GitHub calendar for ' + from);
  }
  return days;
}

function render(days, today) {
  const s = streaks(days, today);
  const format = d => new Date(d).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  });
  const period = (a, b) => a === b ? format(a) : format(a) + ' – ' + format(b);
  const columns = [
    [s.total.toLocaleString('en-US'), 'Total Contributions', format(days[0].date) + ' – Present'],
    [s.current, 'Current Streak', s.current ? period(s.start, s.end) : '—'],
    [s.longest, 'Longest Streak', s.longest ? period(s.bestStart, s.bestEnd) : '—'],
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="225" viewBox="0 0 540 225" role="img" aria-label="${columns.map(([v,l]) => l + ': ' + v).join(', ')}">
  <rect x=".5" y=".5" width="539" height="224" rx="5" fill="#151515" stroke="#ddd"/>
  <path d="M180 30V195M360 30V195" stroke="#ddd"/>
  <circle cx="270" cy="80" r="39" fill="none" stroke="#ff9200" stroke-width="5"/>
  <path fill="#ff9200" stroke="#151515" stroke-width="3" d="M270 21c4 12-10 13-5 21 3-1 5-4 6-8 12 11-1 17-5 12-1-1-2-2-3-5-2 7 2 13 8 13 16 0 14-22-1-33Z"/>
  <g font-family="Arial,sans-serif" text-anchor="middle" fill="#fff">
${columns.map(([value, label, dates], i) => `    <g transform="translate(${90 + i * 180} 0)">
      <text y="91" font-size="31" font-weight="bold">${value}</text>
      <text y="150" font-size="15" font-weight="bold" fill="${i === 1 ? '#ff9200' : '#fff'}">${label}</text>
      <text y="180" font-size="11" fill="#bbb">${dates}</text>
    </g>`).join('\n')}
  </g>
</svg>\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const today = new Date().toISOString().slice(0, 10);
  const days = [];
  // P1kaj1uu's contribution calendar starts in 2021.
  for (let year = 2021; year <= Number(today.slice(0, 4)); year++) {
    days.push(...calendar(year + '-01-01', today.startsWith(String(year)) ? today : year + '-12-31'));
  }
  writeFileSync(new URL('charts/streak.svg', import.meta.url), render(days, today));
}
