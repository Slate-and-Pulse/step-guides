#!/usr/bin/env node
/**
 * Validates every .stepguide file under guides/<slug>/ and builds a static,
 * zero-dependency browsable catalog (site/index.html + site/guides/*.html).
 *
 * Usage:
 *   node scripts/build-catalog.mjs --validate-only
 *   node scripts/build-catalog.mjs
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const GUIDES_DIR = path.join(ROOT, 'guides');
const SITE_DIR = path.join(ROOT, 'site');
const SITE_GUIDES_DIR = path.join(SITE_DIR, 'guides');
const VALIDATE_ONLY = process.argv.includes('--validate-only');

function resolveCliInvocation() {
  if (process.env.STEPGUIDE_CLI && fs.existsSync(process.env.STEPGUIDE_CLI)) {
    return { cmd: process.execPath, prefix: [path.resolve(process.env.STEPGUIDE_CLI)] };
  }
  const monorepoCli = path.resolve(ROOT, '../../dist/cli.js');
  if (fs.existsSync(monorepoCli)) {
    return { cmd: process.execPath, prefix: [monorepoCli] };
  }
  return { cmd: 'npx', prefix: ['-y', 'step-guide-studio'] };
}

function runCli(cli, args) {
  return execFileSync(cli.cmd, [...cli.prefix, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildIndexHtml(entries) {
  const categories = Array.from(new Set(entries.map(e => e.category))).sort();
  const cardsHtml = entries
    .map(entry => {
      const tagsHtml = entry.tags
        .map(tag => `<span class="tag">${escapeHtml(tag)}</span>`)
        .join('');
      const searchText = escapeHtml(
        `${entry.title} ${entry.subtitle} ${entry.category} ${entry.tags.join(' ')}`.toLowerCase()
      );
      return `      <article class="card" data-category="${escapeHtml(entry.category)}" data-search="${searchText}">
        <div class="card-meta">
          <span class="pill">${escapeHtml(entry.category)}</span>
          <span class="steps">${entry.stepCount} steps &middot; ${entry.htmlKb} KB offline</span>
        </div>
        <h2><a href="./guides/${escapeHtml(entry.slug)}.html">${escapeHtml(entry.title)}</a></h2>
        <p class="desc">${escapeHtml(entry.subtitle)}</p>
        <div class="tags">${tagsHtml}</div>
        <div class="actions">
          <a class="btn btn-primary" href="./guides/${escapeHtml(entry.slug)}.html">Open Interactive Guide</a>
          <a class="btn" href="./guides/${escapeHtml(entry.slug)}.html" download="${escapeHtml(entry.slug)}.html">Download .html</a>
          <a class="btn btn-ghost" href="./guides/${escapeHtml(entry.slug)}.stepguide">JSON Source</a>
        </div>
      </article>`;
    })
    .join('\n');

  const categoryButtons = [
    `<button type="button" class="cat-btn" data-cat="all" aria-pressed="true">All (${entries.length})</button>`,
    ...categories.map(cat => {
      const count = entries.filter(e => e.category === cat).length;
      return `<button type="button" class="cat-btn" data-cat="${escapeHtml(cat)}" aria-pressed="false">${escapeHtml(cat)} (${count})</button>`;
    }),
  ].join('\n        ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Step Guides Library - Open, Version-Controlled Interactive How-To Guides</title>
  <meta
    name="description"
    content="Free, version-controlled single-file interactive HTML how-to guides built with Step Guide Studio. Open in any browser or download offline with zero sign-up."
  />
  <style>
    :root {
      color-scheme: light dark;
      --bg: #f8fafc;
      --surface: #ffffff;
      --muted-bg: #f1f5f9;
      --text: #0f172a;
      --muted: #475569;
      --border: #e2e8f0;
      --accent: #ea580c;
      --accent-soft: #fff7ed;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0f172a;
        --surface: #1e293b;
        --muted-bg: #0b1220;
        --text: #f8fafc;
        --muted: #cbd5e1;
        --border: #334155;
        --accent: #fb923c;
        --accent-soft: rgba(251, 146, 60, 0.14);
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font: 400 16px/1.55 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: var(--bg);
      color: var(--text);
    }
    .wrap { max-width: 1080px; margin: 0 auto; padding: 0 20px; }
    header {
      border-bottom: 1px solid var(--border);
      background: var(--surface);
      padding: 16px 0;
    }
    .head-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .brand { font-weight: 700; text-decoration: none; color: var(--text); }
    .hero { padding: 40px 0 24px; }
    .kicker {
      display: inline-block;
      margin: 0 0 10px;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--accent);
      font-size: 0.82rem;
      font-weight: 700;
    }
    h1 { margin: 0 0 10px; font-size: clamp(1.8rem, 3.6vw, 2.5rem); line-height: 1.15; letter-spacing: -0.02em; }
    .lead { margin: 0; max-width: 68ch; color: var(--muted); font-size: 1.04rem; }
    search {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
      margin: 24px 0 16px;
    }
    search input {
      flex: 1 1 260px;
      padding: 10px 14px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: var(--surface);
      color: var(--text);
      font: inherit;
    }
    .cats { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 24px; }
    .cat-btn {
      padding: 6px 12px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--muted);
      font: 600 0.86rem/1.2 inherit;
      cursor: pointer;
    }
    .cat-btn[aria-pressed="true"] {
      background: var(--accent);
      border-color: var(--accent);
      color: #ffffff;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
      gap: 18px;
      padding-bottom: 48px;
    }
    .card {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 20px;
      border: 1px solid var(--border);
      border-radius: 14px;
      background: var(--surface);
    }
    .card[hidden] { display: none; }
    .card-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 0.82rem;
      color: var(--muted);
    }
    .pill {
      padding: 2px 9px;
      border-radius: 999px;
      background: var(--muted-bg);
      color: var(--text);
      font-weight: 600;
    }
    .card h2 { margin: 0; font-size: 1.15rem; line-height: 1.3; }
    .card h2 a { color: var(--text); text-decoration: none; }
    .card h2 a:hover { text-decoration: underline; }
    .desc { margin: 0; color: var(--muted); font-size: 0.94rem; flex: 1 1 auto; }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; }
    .tag {
      font-size: 0.78rem;
      padding: 2px 8px;
      border-radius: 6px;
      background: var(--muted-bg);
      color: var(--muted);
    }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 6px; }
    .btn {
      display: inline-flex;
      align-items: center;
      padding: 8px 12px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      text-decoration: none;
      font-size: 0.86rem;
      font-weight: 600;
    }
    .btn-primary { background: var(--accent); border-color: var(--accent); color: #ffffff; }
    .btn-ghost { background: transparent; }
    footer {
      border-top: 1px solid var(--border);
      padding: 24px 0;
      color: var(--muted);
      font-size: 0.9rem;
    }
    footer a { color: var(--text); }
  </style>
</head>
<body>
  <header>
    <div class="wrap head-row">
      <a class="brand" href="./">Step Guides Library</a>
      <div>
        <a class="btn btn-primary" href="https://stepguide.studio/app/">Create Your Own Guide Free</a>
      </div>
    </div>
  </header>

  <main class="wrap">
    <section class="hero">
      <p class="kicker">Git Version-Controlled &middot; Single-File Offline HTML</p>
      <h1>Open library of interactive step-by-step guides</h1>
      <p class="lead">
        Every guide below lives as a readable <code>.stepguide</code> file in Git, is validated in CI, and exports to
        one offline HTML file anyone can click through with zero account. Maintained by humans and Playwright AI agents.
      </p>

      <search>
        <label for="guide-filter" class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;">Filter guides</label>
        <input id="guide-filter" type="search" placeholder="Search guides (e.g. SSH, DNS, Playwright, offline)..." />
      </search>

      <div class="cats" role="group" aria-label="Filter by category">
        ${categoryButtons}
      </div>
    </section>

    <section class="grid" aria-label="Available interactive guides">
${cardsHtml}
    </section>
  </main>

  <footer>
    <div class="wrap head-row">
      <span>Built with <a href="https://stepguide.studio/">Step Guide Studio</a> - local-first, offline step-by-step guides.</span>
      <span><a href="https://stepguide.studio/playwright-guides.html">Auto-update guides with Playwright &amp; Git</a></span>
    </div>
  </footer>

  <script>
    (function () {
      var input = document.getElementById('guide-filter');
      var cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
      var buttons = Array.prototype.slice.call(document.querySelectorAll('.cat-btn'));
      var activeCat = 'all';
      function apply() {
        var q = (input && input.value ? input.value : '').trim().toLowerCase();
        cards.forEach(function (card) {
          var catOk = activeCat === 'all' || card.getAttribute('data-category') === activeCat;
          var qOk = !q || (card.getAttribute('data-search') || '').indexOf(q) !== -1;
          card.hidden = !(catOk && qOk);
        });
      }
      if (input) input.addEventListener('input', apply);
      buttons.forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeCat = btn.getAttribute('data-cat') || 'all';
          buttons.forEach(function (b) {
            b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
          });
          apply();
        });
      });
    })();
  </script>
</body>
</html>
`;
}

function main() {
  const cli = resolveCliInvocation();
  const slugs = fs
    .readdirSync(GUIDES_DIR, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => d.name)
    .sort();

  if (slugs.length === 0) {
    throw new Error('No guide directories found under guides/.');
  }

  if (!VALIDATE_ONLY) {
    fs.mkdirSync(SITE_GUIDES_DIR, { recursive: true });
  }

  const catalogEntries = [];

  for (const slug of slugs) {
    const dir = path.join(GUIDES_DIR, slug);
    const guideFile = path.join(dir, 'guide.stepguide');
    const metaFile = path.join(dir, 'meta.json');
    if (!fs.existsSync(guideFile)) {
      throw new Error(`Missing guide.stepguide in guides/${slug}`);
    }

    // 1. Validate with strict schema + lint checks
    const valRaw = runCli(cli, ['validate', guideFile, '--lint']);
    const val = JSON.parse(valRaw);
    if (!val.valid) {
      throw new Error(`Guide "${slug}" failed validation:\n${valRaw}`);
    }

    const guideJson = JSON.parse(fs.readFileSync(guideFile, 'utf8'));
    const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : {};

    let htmlKb = 0;
    if (!VALIDATE_ONLY) {
      const outHtml = path.join(SITE_GUIDES_DIR, `${slug}.html`);
      const expRaw = runCli(cli, ['export-html', guideFile, '-o', outHtml, '--bake']);
      const exp = JSON.parse(expRaw);
      htmlKb = Math.max(1, Math.round(exp.bytes / 1024));
      fs.copyFileSync(guideFile, path.join(SITE_GUIDES_DIR, `${slug}.stepguide`));
    }

    catalogEntries.push({
      slug,
      title: guideJson.title,
      subtitle: guideJson.subtitle || meta.summary || '',
      category: meta.category || 'General',
      tags: Array.isArray(meta.tags) ? meta.tags : [],
      stepCount: Array.isArray(guideJson.steps) ? guideJson.steps.length : 0,
      htmlKb,
    });
  }

  if (!VALIDATE_ONLY) {
    const indexHtml = buildIndexHtml(catalogEntries);
    fs.writeFileSync(path.join(SITE_DIR, 'index.html'), indexHtml, 'utf8');
    console.log(`Built Step Guides Library catalog (${catalogEntries.length} guides) in site/index.html.`);
  } else {
    console.log(`Validated ${catalogEntries.length} .stepguide files with zero errors.`);
  }
}

main();
