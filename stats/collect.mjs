import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile } from 'node:fs/promises';
import { day, range, overviewSvg, summarySvg } from './render.mjs';
import { mergeTraffic } from './traffic.mjs';

const run = promisify(execFile);
const owner = 'P1kaj1uu';
async function api(path, paginate = false) {
  const flags = paginate ? ['--paginate', '--slurp'] : [];
  const { stdout } = await run('gh', ['api', path, ...flags], { maxBuffer: 32 * 1024 ** 2 });
  const data = JSON.parse(stdout);
  return paginate ? data.flat() : data;
}

const historyFile = new URL('history.json', import.meta.url);
const history = JSON.parse(await readFile(historyFile, 'utf8'));
const today = day(Date.now());
const traffic = { views: [], clones: [] };
const { followers } = await api('users/' + owner);
const repos = (await api('users/' + owner + '/repos?type=owner&per_page=100', true))
  .filter(r => !r.private && !r.fork);
if (!repos.length) throw new Error('No public source repositories found');

const stats = { followers, count: repos.length, today, stars: 0, forks: 0, downloads: 0, languages: {} };
for (const repo of repos) {
  const base = 'repos/' + repo.full_name;
  const [languages, releases, views, clones] = await Promise.all([
    api(base + '/languages'), api(base + '/releases?per_page=100', true),
    api(base + '/traffic/views'), api(base + '/traffic/clones'),
  ]);
  stats.stars += repo.stargazers_count;
  stats.forks += repo.forks_count;
  for (const [lang, bytes] of Object.entries(languages)) {
    stats.languages[lang] = (stats.languages[lang] ?? 0) + bytes;
  }
  for (const release of releases) {
    if (!release.draft) for (const asset of release.assets) stats.downloads += asset.download_count;
  }
  traffic.views.push(views);
  traffic.clones.push(clones);
}
if (today !== day(Date.now())) throw new Error('UTC date changed during collection, retry');
for (const key of ['views', 'clones']) {
  const merged = mergeTraffic(history[key], traffic[key], key, today);
  stats[key] = merged.total;
  history[key] = merged.history;
}
const summary = summarySvg(stats);
const overview = overviewSvg(history, range(today, 2)[0]);
await writeFile(new URL('charts/summary.svg', import.meta.url), summary);
await writeFile(new URL('charts/overview.svg', import.meta.url), overview);
await writeFile(historyFile, JSON.stringify(history, null, 2) + '\n');
console.log('Updated', repos.length, 'repositories');
