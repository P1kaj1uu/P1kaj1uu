const OVERVIEW_DAYS = 90;
const STYLE = `<style>
  .t{fill:#1f2328;font:600 13px -apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans SC","PingFang SC",sans-serif}
  .s{fill:#59636e;font:11px -apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans SC","PingFang SC",sans-serif}
  .g{stroke:#d1d9e0;stroke-width:1}
  .v{stroke:#257de0}.vf{fill:#257de0}.c{stroke:#f47230}.cf{fill:#f47230}
  .ring{stroke:#ffffff}
  @media (prefers-color-scheme: dark){
    .t{fill:#f0f6fc}.s{fill:#9198a1}.g{stroke:#3d444d}
    .v{stroke:#338ced}.vf{fill:#338ced}.c{stroke:#e76624}.cf{fill:#e76624}
    .ring{stroke:#0d1117}
  }
</style>`;

// Summary card only: stat tiles and the categorical language palette.
const CARD_STYLE = STYLE.replace('</style>', `  .n{fill:#1f2328;font:600 24px -apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans SC","PingFang SC",sans-serif}
  .box{fill:none;stroke:#d1d9e0;stroke-width:1}
  .l1{fill:#257de0}.l2{fill:#f47230}.l3{fill:#00b894}.l4{fill:#f2a600}
  .l5{fill:#ee7fac}.l6{fill:#008a17}.l7{fill:#6a4ce2}.l8{fill:#ec4647}.l0{fill:#8c959f}
  @media (prefers-color-scheme: dark){
    .n{fill:#f0f6fc}.box{stroke:#3d444d}
    .l1{fill:#338ced}.l2{fill:#e76624}.l3{fill:#00a888}.l4{fill:#d28e05}
    .l5{fill:#e24d8b}.l6{fill:#0aac23}.l7{fill:#9887ef}.l8{fill:#eb6263}.l0{fill:#6e7681}
  }
</style>`);
export const day = (d) => new Date(d).toISOString().slice(0, 10);
const addDays = (d, n) => day(Date.parse(d + 'T00:00:00Z') + n * 86400000);
const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'));
export function compact(n) {
  if (n == null) return '—';
  if (n < 10000) return fmt(n);
  const [d, u] = n < 1e6 ? [1e3, 'K'] : [1e6, 'M'];
  return `${(n / d).toFixed(n / d < 100 ? 1 : 0).replace(/\.0$/, '')}${u}`;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function range(endDay, n) {
  return Array.from({ length: n }, (_, i) => addDays(endDay, i - n + 1));
}

export function niceMax(v) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/** SVG path through non-null points; nulls break the line. */
function linePath(values, x, y) {
  let d = '';
  let pen = false;
  values.forEach((v, i) => {
    if (v == null) { pen = false; return; }
    d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    pen = true;
  });
  return d;
}

function areaPaths(values, x, y, base) {
  const parts = [];
  let run = [];
  const flush = () => {
    if (run.length > 1) {
      const top = run.map(([i, v]) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('L');
      parts.push(`M${x(run[0][0]).toFixed(1)},${base}L${top}L${x(run.at(-1)[0]).toFixed(1)},${base}Z`);
    }
    run = [];
  };
  values.forEach((v, i) => (v == null ? flush() : run.push([i, v])));
  flush();
  return parts.join('');
}

export function overviewSvg(history, endDay) {
  const W = 820, H = 230, L = 44, R = 92, T = 44, B = 28;
  const pw = W - L - R, ph = H - T - B;
  const firstSeen = [...Object.keys(history.views), ...Object.keys(history.clones)].sort()[0];
  if (!firstSeen) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 80" width="${W}" height="80" role="img" aria-label="等待首次采集">${STYLE}
<text class="t" x="0" y="22">个人仓库每日浏览与克隆</text>
<text class="s" x="0" y="48">等待首次采集：配置 STATS_TOKEN 后运行 Repo stats 工作流</text></svg>\n`;
  }
  let days = range(endDay, OVERVIEW_DAYS);
  if (firstSeen > days[0]) days = days.filter((d) => d >= firstSeen);
  if (days.length < 2) days = range(endDay, 2);
  const views = days.map(d => history.views[d] ?? null);
  const clones = days.map(d => history.clones[d] ?? null);
  const max = niceMax(Math.max(1, ...views.filter((v) => v != null), ...clones.filter((v) => v != null)));
  const x = (i) => L + (days.length === 1 ? 0 : (i / (days.length - 1)) * pw);
  const y = (v) => T + ph - (v / max) * ph;
  const base = T + ph;
  const sum = (a) => a.reduce((s, v) => s + (v ?? 0), 0);

  const grid = [0, max / 2, max]
    .map((g) => `<line class="g" x1="${L}" x2="${L + pw}" y1="${y(g)}" y2="${y(g)}"/>` +
      `<text class="s" x="${L - 8}" y="${y(g) + 4}" text-anchor="end">${fmt(g)}</text>`)
    .join('');
  const mid = Math.floor((days.length - 1) / 2);
  const xLabels = [[0, 'start'], [mid, 'middle'], [days.length - 1, 'end']]
    .map(([i, a]) => `<text class="s" x="${x(i)}" y="${H - 8}" text-anchor="${a}">${days[i].slice(5)}</text>`)
    .join('');

  // Direct end labels on the last observed point of each series, nudged apart.
  const lastIdx = (a) => a.findLastIndex((v) => v != null);
  const ends = [
    { a: views, cls: 'v', name: '浏览' },
    { a: clones, cls: 'c', name: '克隆' },
  ].map((s) => ({ ...s, i: lastIdx(s.a) })).filter((s) => s.i >= 0)
    .map((s) => ({ ...s, ly: y(s.a[s.i]) }));
  if (ends.length === 2 && Math.abs(ends[0].ly - ends[1].ly) < 14) {
    const [hi, lo] = ends[0].ly <= ends[1].ly ? ends : [ends[1], ends[0]];
    const c = (hi.ly + lo.ly) / 2;
    hi.ly = c - 7; lo.ly = c + 7;
  }
  const endMarks = ends.map((s) =>
    `<circle class="${s.cls}f ring" cx="${x(s.i)}" cy="${y(s.a[s.i])}" r="4" stroke-width="2"/>` +
    `<text class="s" x="${x(s.i) + 10}" y="${s.ly + 4}">${s.name} ${fmt(s.a[s.i])}</text>`).join('');

  const legend =
    `<rect class="vf" x="${W - 196}" y="12" width="12" height="3" rx="1.5"/><text class="s" x="${W - 178}" y="17">浏览 ${fmt(sum(views))}</text>` +
    `<rect class="cf" x="${W - 100}" y="12" width="12" height="3" rx="1.5"/><text class="s" x="${W - 82}" y="17">克隆 ${fmt(sum(clones))}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="个人仓库近 ${days.length} 天每日浏览 ${sum(views)} 次、克隆 ${sum(clones)} 次">${STYLE}
<text class="t" x="0" y="18">个人仓库每日浏览与克隆（次）</text>
<text class="s" x="0" y="34">近 ${days.length} 天 · ${days[0]} 至 ${days.at(-1)} · 断开处为未采集</text>
${legend}
${grid}
<path class="vf" opacity="0.10" d="${areaPaths(views, x, y, base)}"/>
<path class="v" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="${linePath(views, x, y)}"/>
<path class="c" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="${linePath(clones, x, y)}"/>
${endMarks}
${xLabels}
</svg>\n`;
}

export function summarySvg(stats) {
  const W = 820;
  const tiles = [
    ['Star', stats.stars], ['Fork', stats.forks], ['关注者', stats.followers],
    ['近 14 天浏览', stats.views], ['近 14 天克隆', stats.clones], ['下载', stats.downloads],
  ];
  const gap = 12, top = 52, th = 68;
  const tw = (W - gap * (tiles.length - 1)) / tiles.length;
  const tileSvg = tiles.map(([label, v], i) => {
    const x = i * (tw + gap);
    return `<rect class="box" x="${(x + 0.5).toFixed(1)}" y="${top + 0.5}" width="${(tw - 1).toFixed(1)}" height="${th - 1}" rx="6"/>` +
      `<text class="n" x="${(x + 16).toFixed(1)}" y="${top + 34}">${compact(v)}</text>` +
      `<text class="s" x="${(x + 16).toFixed(1)}" y="${top + 54}">${label}</text>`;
  }).join('\n');

  const ranked = Object.entries(stats.languages).sort((a, b) => b[1] - a[1]);
  const total = ranked.reduce((sum, [, bytes]) => sum + bytes, 0);
  const langs = [];
  let other = 0;
  for (const [name, bytes] of ranked) {
    if (langs.length < 4 && bytes / total >= 0.005) {
      langs.push({ name, share: bytes / total, slot: [1, 5, 4, 8][langs.length] });
    } else other += bytes;
  }
  if (other) langs.push({ name: '其他', share: other / total, slot: 0 });
  let langSvg = '';
  let H = top + th + 4;
  if (langs.length) {
    const y0 = top + th + 28, bh = 8, segGap = 2;
    const usable = W - segGap * (langs.length - 1);
    let x = 0;
    // Clip to a fully rounded track; segments are separated by a 2px gap.
    const segs = langs.map((l) => {
      const w = Math.max(usable * l.share, 1);
      const r = `<rect class="l${l.slot}" x="${x.toFixed(1)}" y="${y0}" width="${w.toFixed(1)}" height="${bh}"/>`;
      x += w + segGap;
      return r;
    }).join('');
    let lx = 0;
    const legend = langs.map((l) => {
      const label = `${l.name} ${(l.share * 100).toFixed(1)}%`;
      const item = `<rect class="l${l.slot}" x="${lx}" y="${y0 + 22}" width="10" height="10" rx="2"/>` +
        `<text class="s" x="${lx + 16}" y="${y0 + 31}">${esc(label)}</text>`;
      lx += 16 + label.length * 6.6 + 22;
      return item;
    }).join('');
    langSvg = `<text class="s" x="0" y="${y0 - 10}">语言分布（按代码量）</text>
<clipPath id="bar"><rect x="0" y="${y0}" width="${W}" height="${bh}" rx="${bh / 2}"/></clipPath>
<g clip-path="url(#bar)">${segs}</g>
${legend}`;
    H = y0 + 40;
  }
  const label = tiles.map(([l, v]) => `${l} ${v}`).join('，') +
    (langs.length ? `；语言：${langs.map((l) => `${l.name} ${(l.share * 100).toFixed(1)}%`).join('，')}` : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label)}">${CARD_STYLE}
<text class="t" x="0" y="18">个人仓库概览</text>
<text class="s" x="0" y="34">${stats.count} 个仓库合计 · 截至 ${stats.today}</text>
${tileSvg}
${langSvg}
</svg>\n`;
}

