#!/usr/bin/env node
/**
 * Playwright Generator for Batch 2 Public Guides (`Slate-and-Pulse/step-guides`)
 *
 * Generates deterministic, Git-tracked `.stepguide` files + crisp Playwright PNG
 * screenshots (with exact DOM-measured 0..10000 permille coordinates) for:
 *   1. redact-screenshots-permanently
 *   2. vscode-cursor-mcp-server-setup
 *   3. playwright-trace-and-html-report
 *
 * Run:
 *   node examples/step-guides-library/scripts/generate-batch2-guides.mjs
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LIB_ROOT = path.resolve(__dirname, '..');
const GUIDES_ROOT = path.join(LIB_ROOT, 'guides');
const MONOREPO_WEB = path.resolve(LIB_ROOT, '../../dist/web');

const VIEWPORT = { width: 1200, height: 760 };
const NOW_ISO = '2026-12-22T20:00:00.000Z';

const MIME_BY_EXT = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawUrl = req.url || '/';
      const [urlPath] = rawUrl.split('?');
      const safeRel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      let fullPath = path.resolve(rootDir, safeRel);
      if (fullPath.startsWith(rootDir) && fs.existsSync(fullPath) && fs.statSync(fullPath).isDirectory()) {
        fullPath = path.join(fullPath, 'index.html');
      }
      if (!fullPath.startsWith(rootDir) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_BY_EXT[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

function toPermille(px, total) {
  return Math.max(0, Math.min(10000, Math.round((px / total) * 10000)));
}

async function measureRect(page, selector, padPx = 4) {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`Could not measure selector: ${selector}`);
  const x = Math.max(0, box.x - padPx);
  const y = Math.max(0, box.y - padPx);
  const w = Math.min(VIEWPORT.width - x, box.width + padPx * 2);
  const h = Math.min(VIEWPORT.height - y, box.height + padPx * 2);
  return {
    x: toPermille(x, VIEWPORT.width),
    y: toPermille(y, VIEWPORT.height),
    w: Math.max(40, toPermille(w, VIEWPORT.width)),
    h: Math.max(40, toPermille(h, VIEWPORT.height)),
    cx: toPermille(box.x + box.width / 2, VIEWPORT.width),
    cy: toPermille(box.y + box.height / 2, VIEWPORT.height),
  };
}

function writeGuideBundle(slug, guide, meta) {
  const dir = path.join(GUIDES_ROOT, slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'guide.stepguide'), `${JSON.stringify(guide, null, 2)}\n`, 'utf8');
  fs.writeFileSync(path.join(dir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`, 'utf8');
  console.log(`Generated guide "${slug}" (${guide.steps.length} steps)`);
}

// ---------------------------------------------------------------------------
// Guide 1: redact-screenshots-permanently
// ---------------------------------------------------------------------------
async function generateRedactionGuide(browser, studioUrl) {
  const slug = 'redact-screenshots-permanently';
  const assetsDir = path.join(GUIDES_ROOT, slug, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });

  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });

  // Step 1: Realistic Billing & API Keys screen with real redaction regions baked on export!
  await page.setContent(`<!doctype html>
<html>
<head>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #f1f5f9; color: #0f172a; }
  .topbar { height: 56px; background: #0f172a; color: #f8fafc; display: flex; align-items: center; justify-content: space-between; padding: 0 28px; }
  .brand { font-weight: 700; font-size: 16px; display: flex; align-items: center; gap: 10px; }
  .badge { background: #1e293b; color: #94a3b8; font-size: 12px; padding: 4px 10px; border-radius: 99px; }
  .layout { max-width: 1080px; margin: 28px auto; display: grid; grid-template-columns: 220px 1fr; gap: 24px; padding: 0 20px; }
  .nav { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; height: fit-content; }
  .nav-item { padding: 10px 12px; border-radius: 8px; font-size: 14px; color: #475569; margin-bottom: 4px; }
  .nav-item.active { background: #eff6ff; color: #1d4ed8; font-weight: 600; }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; margin-bottom: 20px; }
  h1 { margin: 0 0 6px; font-size: 22px; }
  .sub { margin: 0 0 20px; color: #64748b; font-size: 14px; }
  .row { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border: 1px solid #e2e8f0; border-radius: 10px; margin-bottom: 12px; background: #f8fafc; }
  .label { font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; margin-bottom: 4px; }
  .mono { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 15px; font-weight: 600; color: #0f172a; padding: 4px 8px; background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; display: inline-block; }
  .btn { background: #2563eb; color: #fff; border: 0; padding: 10px 16px; border-radius: 8px; font-weight: 600; font-size: 14px; }
  .btn-muted { background: #e2e8f0; color: #334155; }
  .warn-banner { background: #fef3c7; border: 1px solid #fcd34d; color: #92400e; padding: 12px 16px; border-radius: 10px; font-size: 13px; margin-bottom: 18px; }
</style>
</head>
<body>
  <div class="topbar">
    <div class="brand">Acme Billing Console <span class="badge">Production</span></div>
    <div style="font-size:13px; color:#cbd5e1;">finance-admin@example-corp.test</div>
  </div>
  <div class="layout">
    <div class="nav">
      <div class="nav-item">Overview</div>
      <div class="nav-item">Invoices</div>
      <div class="nav-item active">API Keys &amp; Payouts</div>
      <div class="nav-item">Team Access</div>
      <div class="nav-item">Audit Log</div>
    </div>
    <div>
      <div class="card">
        <h1>API Keys &amp; Payout Settings</h1>
        <p class="sub">Rotate keys periodically and never share live credentials in support tickets or SOP screenshots.</p>
        <div class="warn-banner">Sensitive values below are masked with permanent pixel-baked redaction before this guide is exported.</div>
        <div class="row">
          <div>
            <div class="label">Live Secret API Key</div>
            <div id="secret-api-key" class="mono">sk_live_9821_DEMO_DO_NOT_EXPOSE_7741</div>
          </div>
          <button id="rotate-btn" class="btn">Rotate Key</button>
        </div>
        <div class="row">
          <div>
            <div class="label">Payout Bank Account (IBAN)</div>
            <div id="secret-iban" class="mono">DE89 3704 0044 0532 0130 00</div>
          </div>
          <button class="btn btn-muted">Edit Bank</button>
        </div>
        <div class="row">
          <div>
            <div class="label">Webhook Signing Endpoint</div>
            <div id="public-webhook" class="mono">https://api.example-corp.test/webhooks/billing</div>
          </div>
          <button class="btn btn-muted">Test</button>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`);

  const rotateRect = await measureRect(page, '#rotate-btn');
  const keyRect = await measureRect(page, '#secret-api-key', 6);
  const ibanRect = await measureRect(page, '#secret-iban', 6);
  await page.screenshot({ path: path.join(assetsDir, 'step-01.png'), type: 'png' });

  // Step 2: Live screenshot inside Step Guide Studio showing the Hide Info redaction tool!
  await page.goto(`${studioUrl}/app/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="welcome-screen"]');
  await page.getByRole('button', { name: /Explore Interactive Demo/i }).click();
  await page.waitForSelector('.sg-step-item');
  await page.waitForTimeout(250);
  const dismissStrip = page.locator('[data-testid="dismiss-install-strip-btn"]');
  if (await dismissStrip.isVisible().catch(() => false)) {
    await dismissStrip.click();
    await page.waitForTimeout(100);
  }
  const redactToolBtn = page.locator('[data-testid="stage-annotation-toolbar"] button').filter({ hasText: /Hide Info|Redact/i }).first();
  if (await redactToolBtn.isVisible().catch(() => false)) {
    await redactToolBtn.click();
    await page.waitForTimeout(150);
  }
  const toolbarRect = await measureRect(page, '[data-testid="stage-annotation-toolbar"]');
  const exportBtnRect = await measureRect(page, '[data-testid="header-export-btn"]');
  await page.screenshot({ path: path.join(assetsDir, 'step-02.png'), type: 'png' });

  await page.close();

  const compareSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 300" role="img" aria-label="CSS overlay blur versus pixel-baked redaction">
  <rect width="880" height="300" rx="16" fill="#f8fafc"/>
  <rect x="28" y="28" width="394" height="244" rx="14" fill="#fff1f2" stroke="#fda4af" stroke-width="2"/>
  <text x="52" y="64" font-family="system-ui,sans-serif" font-size="16" font-weight="700" fill="#9f1239">UNSAFE: CSS Blur Overlay</text>
  <rect x="52" y="88" width="346" height="58" rx="8" fill="#ffffff" stroke="#fecdd3"/>
  <text x="68" y="114" font-family="monospace" font-size="13" fill="#475569">Layer 1 (PNG): sk_live_9821... (INTACT)</text>
  <text x="68" y="134" font-family="system-ui,sans-serif" font-size="12" fill="#be123c">Layer 2 (CSS): filter: blur(8px) overlay</text>
  <text x="52" y="180" font-family="system-ui,sans-serif" font-size="13" fill="#881337">1. Open DevTools or View Page Source</text>
  <text x="52" y="204" font-family="system-ui,sans-serif" font-size="13" fill="#881337">2. Delete overlay div or download raw image</text>
  <text x="52" y="228" font-family="system-ui,sans-serif" font-size="13" font-weight="700" fill="#9f1239">Result: Full secret recovered in 2 seconds</text>

  <rect x="458" y="28" width="394" height="244" rx="14" fill="#ecfdf5" stroke="#6ee7b7" stroke-width="2"/>
  <text x="482" y="64" font-family="system-ui,sans-serif" font-size="16" font-weight="700" fill="#065f46">SAFE: Pixel-Baked Redaction</text>
  <rect x="482" y="88" width="346" height="58" rx="8" fill="#ffffff" stroke="#a7f3d0"/>
  <text x="498" y="114" font-family="monospace" font-size="13" fill="#065f46">Flattened PNG: [REDACTED PIXELS]</text>
  <text x="498" y="134" font-family="system-ui,sans-serif" font-size="12" fill="#047857">Redaction metadata stripped before export</text>
  <text x="482" y="180" font-family="system-ui,sans-serif" font-size="13" fill="#064e3b">1. Original secret RGB bytes overwritten locally</text>
  <text x="482" y="204" font-family="system-ui,sans-serif" font-size="13" fill="#064e3b">2. Exported HTML/PDF/DOCX has no raw layer</text>
  <text x="482" y="228" font-family="system-ui,sans-serif" font-size="13" font-weight="700" fill="#065f46">Result: Irreversible even in DevTools</text>
</svg>`;

  const guide = {
    schemaVersion: 1,
    id: slug,
    title: 'How to Permanently Redact Sensitive Info in Screenshots',
    subtitle: 'Why CSS overlay blurs leak secrets in seconds, and how to permanently flatten redacted pixels before sharing any guide or screenshot.',
    author: 'Slate & Pulse',
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
    theme: 'paper-light',
    frameStyle: 'browser',
    defaultViewMode: 'tour',
    steps: [
      {
        id: 'step-01',
        kind: 'image',
        title: 'Spot sensitive fields before sharing any screenshot',
        bodyMarkdown:
          'API keys, bank IBANs, emails, and customer IDs often hide in routine support screenshots.\n\nNotice how both the **Live Secret API Key** and **Payout IBAN** in this live example are permanently pixel-baked into the exported PNG pixels.',
        callout: {
          tone: 'warning',
          text: 'Never rely on thin semi-transparent markers or CSS blur overlays. Both can be reversed or inspected in seconds.',
        },
        media: {
          src: './assets/step-01.png',
          mimeType: 'image/png',
          width: VIEWPORT.width,
          height: VIEWPORT.height,
          alt: 'Billing and API keys dashboard with sensitive fields redacted',
        },
        annotations: [
          {
            id: 'red-01',
            type: 'redaction',
            x: keyRect.x,
            y: keyRect.y,
            w: keyRect.w,
            h: keyRect.h,
            mode: 'pixelate',
            strength: 8,
          },
          {
            id: 'red-02',
            type: 'redaction',
            x: ibanRect.x,
            y: ibanRect.y,
            w: ibanRect.w,
            h: ibanRect.h,
            mode: 'solid',
            strength: 8,
          },
          {
            id: 'hl-01',
            type: 'highlight',
            x: rotateRect.x,
            y: rotateRect.y,
            w: rotateRect.w,
            h: rotateRect.h,
            color: 'accent',
          },
          {
            id: 'hs-01',
            type: 'hotspot',
            x: rotateRect.cx,
            y: rotateRect.cy,
            label: 'Click Rotate Key (safe UI element)',
            stepBadge: '1',
            advanceOnClick: true,
          },
        ],
        metadata: { source: 'playwright' },
      },
      {
        id: 'step-02',
        kind: 'image',
        title: 'Cover private regions locally with Hide Info before exporting',
        bodyMarkdown:
          'In **Step Guide Studio** (runs 100% offline in your browser or VS Code), pick **Hide Info** on the stage toolbar and drag over any sensitive region.\n\nWhen you click **Export**, every masked region is destructively overwritten in the exported image pixels.',
        callout: {
          tone: 'tip',
          text: 'Your local .stepguide project keeps redaction boxes editable for you, while exported HTML/PDF/Markdown/Word files permanently destroy the hidden pixels.',
        },
        media: {
          src: './assets/step-02.png',
          mimeType: 'image/png',
          width: VIEWPORT.width,
          height: VIEWPORT.height,
          alt: 'Step Guide Studio workspace with Hide Info redaction tool selected',
        },
        annotations: [
          {
            id: 'hl-01',
            type: 'highlight',
            x: toolbarRect.x,
            y: toolbarRect.y,
            w: toolbarRect.w,
            h: toolbarRect.h,
            color: 'amber',
          },
          {
            id: 'hs-01',
            type: 'hotspot',
            x: exportBtnRect.cx,
            y: exportBtnRect.cy,
            label: 'Export with permanent pixel baking',
            stepBadge: '2',
            advanceOnClick: true,
          },
        ],
        metadata: { source: 'playwright' },
      },
      {
        id: 'step-03',
        kind: 'diagram',
        title: 'Why CSS overlay blur fails (and how pixel baking prevents leaks)',
        bodyMarkdown:
          'Many cloud documentation tools place a CSS `filter: blur()` element on top of the untouched original image. Anyone who opens DevTools or inspects the exported file can recover the original text immediately.',
        diagramSvg: compareSvg,
        annotations: [],
        metadata: { source: 'playwright' },
      },
      {
        id: 'step-04',
        kind: 'note',
        title: 'Quick privacy check + pre-share checklist',
        bodyMarkdown:
          'Verify your understanding below, then run through the 4-point checklist before attaching screenshots to tickets, docs, or public GitHub issues.',
        annotations: [],
        widgets: [
          {
            id: 'wdg-quiz-redact',
            type: 'quiz',
            question: 'Which redaction method guarantees hidden text cannot be recovered in browser DevTools?',
            options: [
              { id: 'opt-1', label: 'A CSS filter: blur() overlay on top of the screenshot' },
              { id: 'opt-2', label: 'A semi-transparent black highlighter stroke' },
              { id: 'opt-3', label: 'Destructively overwriting the image pixels (pixelate or solid fill) before export' },
            ],
            correctOptionId: 'opt-3',
            explanation: 'Destructive pixel baking overwrites the underlying RGB values permanently so the original pixels no longer exist in the exported file.',
          },
          {
            id: 'wdg-chk-redact',
            type: 'checklist',
            heading: 'Before you share a screenshot or walkthrough',
            items: [
              { id: 'c1', text: 'Check browser bookmarks bar, tab titles, and email avatars for unintended PII' },
              { id: 'c2', text: 'Mask API tokens, session cookies, customer emails, and account numbers with solid or heavy pixelation' },
              { id: 'c3', text: 'Export with --bake (or Step Guide Studio Export) so pixels are flattened locally' },
              { id: 'c4', text: 'Open the exported file offline to confirm zero secrets remain visible' },
            ],
          },
        ],
        metadata: { source: 'playwright' },
      },
    ],
  };

  writeGuideBundle(slug, guide, {
    slug,
    category: 'Privacy & Security',
    tags: ['redaction', 'privacy', 'screenshots', 'security', 'offline'],
    maintainedBy: 'Playwright + Step Guide Studio CLI',
    playwrightTarget: 'scripts/generate-batch2-guides.mjs',
  });
}

// ---------------------------------------------------------------------------
// Guide 3: vscode-cursor-mcp-server-setup
// ---------------------------------------------------------------------------
async function generateMcpSetupGuide(browser) {
  const slug = 'vscode-cursor-mcp-server-setup';
  const assetsDir = path.join(GUIDES_ROOT, slug, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });

  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });

  // Step 1: Realistic IDE editor showing .vscode/mcp.json with dual-MCP config
  await page.setContent(`<!doctype html>
<html>
<head>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #e2e8f0; }
  .winbar { height: 42px; background: #1e293b; display: flex; align-items: center; justify-content: space-between; padding: 0 18px; border-bottom: 1px solid #334155; font-size: 13px; }
  .dots { display: flex; gap: 7px; }
  .dot { width: 11px; height: 11px; border-radius: 50%; }
  .grid { display: grid; grid-template-columns: 240px 1fr; height: calc(760px - 42px); }
  .sidebar { background: #111827; border-right: 1px solid #1f2937; padding: 16px; }
  .tree-title { font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: #94a3b8; margin-bottom: 12px; }
  .file { padding: 7px 10px; border-radius: 6px; font-size: 13px; color: #cbd5e1; margin-bottom: 3px; font-family: ui-monospace, monospace; }
  .file.active { background: #1d4ed8; color: #ffffff; font-weight: 600; }
  .editor { padding: 24px 32px; background: #0b1120; }
  .tabbar { display: flex; gap: 10px; margin-bottom: 18px; border-bottom: 1px solid #1e293b; padding-bottom: 10px; }
  .tab { background: #1e293b; color: #f8fafc; padding: 6px 14px; border-radius: 6px; font-size: 13px; font-family: ui-monospace, monospace; }
  .codebox { background: #0f172a; border: 1px solid #334155; border-radius: 12px; padding: 22px 26px; font-family: ui-monospace, SFMono-Regular, monospace; font-size: 15px; line-height: 1.7; }
  .block { padding: 8px 12px; border-radius: 8px; margin: 6px 0; }
  .block-pw { background: rgba(56, 189, 248, 0.09); border: 1px solid rgba(56, 189, 248, 0.35); }
  .block-sg { background: rgba(249, 115, 22, 0.11); border: 1px solid rgba(249, 115, 22, 0.45); }
  .k { color: #7dd3fc; } .s { color: #86efac; } .p { color: #94a3b8; }
  .status { margin-top: 20px; display: flex; gap: 12px; }
  .pill { background: #064e3b; color: #a7f3d0; padding: 8px 14px; border-radius: 99px; font-size: 13px; font-weight: 600; }
</style>
</head>
<body>
  <div class="winbar">
    <div class="dots"><span class="dot" style="background:#ef4444"></span><span class="dot" style="background:#f59e0b"></span><span class="dot" style="background:#22c55e"></span></div>
    <div>my-web-app - .vscode/mcp.json</div>
    <div style="color:#94a3b8">MCP: 2 servers ready</div>
  </div>
  <div class="grid">
    <div class="sidebar">
      <div class="tree-title">Explorer</div>
      <div class="file">.vscode/</div>
      <div id="mcp-file" class="file active">&nbsp;&nbsp;mcp.json</div>
      <div class="file">docs/</div>
      <div class="file">&nbsp;&nbsp;guides/</div>
      <div class="file">src/</div>
      <div class="file">tests/</div>
      <div class="file">package.json</div>
    </div>
    <div class="editor">
      <div class="tabbar"><div class="tab">.vscode/mcp.json</div></div>
      <div class="codebox">
        <div><span class="p">{</span></div>
        <div>&nbsp;&nbsp;<span class="k">"mcpServers"</span><span class="p">: {</span></div>
        <div id="pw-block" class="block block-pw">
          <div>&nbsp;&nbsp;&nbsp;&nbsp;<span class="k">"playwright"</span><span class="p">: {</span></div>
          <div>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<span class="k">"command"</span><span class="p">:</span> <span class="s">"npx"</span><span class="p">,</span></div>
          <div>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<span class="k">"args"</span><span class="p">: [</span><span class="s">"-y"</span><span class="p">,</span> <span class="s">"@playwright/mcp@latest"</span><span class="p">]</span></div>
          <div>&nbsp;&nbsp;&nbsp;&nbsp;<span class="p">},</span></div>
        </div>
        <div id="sg-block" class="block block-sg">
          <div>&nbsp;&nbsp;&nbsp;&nbsp;<span class="k">"step-guide-studio"</span><span class="p">: {</span></div>
          <div>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<span class="k">"command"</span><span class="p">:</span> <span class="s">"npx"</span><span class="p">,</span></div>
          <div>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<span class="k">"args"</span><span class="p">: [</span><span class="s">"-y"</span><span class="p">,</span> <span class="s">"step-guide-studio"</span><span class="p">,</span> <span class="s">"mcp"</span><span class="p">,</span> <span class="s">"--root"</span><span class="p">,</span> <span class="s">"."</span><span class="p">]</span></div>
          <div>&nbsp;&nbsp;&nbsp;&nbsp;<span class="p">}</span></div>
        </div>
        <div>&nbsp;&nbsp;<span class="p">}</span></div>
        <div><span class="p">}</span></div>
      </div>
      <div class="status">
        <div class="pill">stdio transport (100% local)</div>
        <div class="pill">Zero API keys required</div>
      </div>
    </div>
  </div>
</body>
</html>`);

  const mcpFileRect = await measureRect(page, '#mcp-file');
  const pwBlockRect = await measureRect(page, '#pw-block');
  const sgBlockRect = await measureRect(page, '#sg-block');
  await page.screenshot({ path: path.join(assetsDir, 'step-01.png'), type: 'png' });

  // Step 2: Connected MCP Tools & Prompts view
  await page.setContent(`<!doctype html>
<html>
<head>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; padding: 34px 44px; }
  .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
  h1 { margin: 0; font-size: 24px; }
  .badge { background: #065f46; color: #a7f3d0; padding: 6px 14px; border-radius: 99px; font-size: 13px; font-weight: 600; }
  .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; }
  .panel { background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 22px; }
  .panel h2 { margin: 0 0 14px; font-size: 16px; color: #cbd5e1; }
  .tool { background: #0f172a; border: 1px solid #334155; border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; }
  .tool-name { font-family: ui-monospace, monospace; font-weight: 700; color: #38bdf8; font-size: 14px; }
  .tool-desc { font-size: 13px; color: #94a3b8; margin-top: 4px; }
  .prompt-card { background: rgba(249, 115, 22, 0.12); border: 1px solid rgba(249, 115, 22, 0.5); border-radius: 10px; padding: 14px 16px; margin-bottom: 12px; }
  .prompt-name { font-family: ui-monospace, monospace; font-weight: 700; color: #fdba74; font-size: 14px; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Connected Local MCP Servers</h1>
      <div style="color:#94a3b8; font-size:14px; margin-top:4px;">io.github.Slate-and-Pulse/step-guide-studio + @playwright/mcp</div>
    </div>
    <div class="badge">Connected (stdio)</div>
  </div>
  <div class="cols">
    <div id="tools-panel" class="panel">
      <h2>6 Structured Guide Tools</h2>
      <div class="tool"><div class="tool-name">stepguide_read</div><div class="tool-desc">Inspect metadata, steps, URLs &amp; selectors without raw base64 bloat.</div></div>
      <div class="tool"><div class="tool-name">stepguide_create</div><div class="tool-desc">Create a new .stepguide file with targets, widgets &amp; one-shot HTML export.</div></div>
      <div class="tool"><div class="tool-name">stepguide_edit</div><div class="tool-desc">Batch-update changed steps, screenshots, and pixel/permille annotations.</div></div>
      <div class="tool"><div class="tool-name">stepguide_validate</div><div class="tool-desc">Run Schema v1 validation + blind-agent quality lint checks.</div></div>
      <div class="tool"><div class="tool-name">stepguide_export</div><div class="tool-desc">Bake PNG redactions permanently and export offline HTML, MD, DOCX, or PPTX.</div></div>
    </div>
    <div class="panel">
      <h2>Built-in Prompts &amp; Resources</h2>
      <div id="refresh-prompt" class="prompt-card">
        <div class="prompt-name">refresh_guide_with_playwright</div>
        <div class="tool-desc" style="color:#fed7aa">Reads each step's URL &amp; selector, drives @playwright/mcp to capture fresh screenshots, updates changed hotspots, validates, and exports baked HTML.</div>
      </div>
      <div class="tool"><div class="tool-name">explain_as_walkthrough</div><div class="tool-desc">Turns a codebase/PR explanation into a clickable interactive walkthrough.</div></div>
      <div class="tool"><div class="tool-name">stepguide://quickstart</div><div class="tool-desc">Agent quickstart guide with dual-MCP pairing instructions.</div></div>
      <div class="tool"><div class="tool-name">stepguide://schema</div><div class="tool-desc">Canonical Schema v1 specification for deterministic JSON output.</div></div>
    </div>
  </div>
</body>
</html>`);

  const toolsRect = await measureRect(page, '#tools-panel');
  const promptRect = await measureRect(page, '#refresh-prompt');
  await page.screenshot({ path: path.join(assetsDir, 'step-02.png'), type: 'png' });

  await page.close();

  const guide = {
    schemaVersion: 1,
    id: slug,
    title: 'Connect a Local MCP Server in VS Code, Cursor & Claude Code',
    subtitle: 'Wire a zero-dependency local stdio MCP server alongside @playwright/mcp so your AI coding agent can navigate apps, take fresh screenshots, and update Git-tracked guides.',
    author: 'Slate & Pulse',
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
    theme: 'midnight-slate',
    frameStyle: 'window',
    defaultViewMode: 'tour',
    steps: [
      {
        id: 'step-01',
        kind: 'image',
        title: 'Add the dual-MCP config file to your workspace',
        bodyMarkdown:
          'Create `.vscode/mcp.json` (VS Code) or `.cursor/mcp.json` (Cursor) and register both **`@playwright/mcp`** (live browser navigation) and **`step-guide-studio`** (Git-tracked `.stepguide` authoring + pixel-baked HTML export).\n\nUse the copyable template below, or pick your editor path.',
        media: {
          src: './assets/step-01.png',
          mimeType: 'image/png',
          width: VIEWPORT.width,
          height: VIEWPORT.height,
          alt: 'VS Code mcp.json configuration with playwright and step-guide-studio servers',
        },
        annotations: [
          { id: 'hl-01', type: 'highlight', x: pwBlockRect.x, y: pwBlockRect.y, w: pwBlockRect.w, h: pwBlockRect.h, color: 'accent' },
          { id: 'hl-02', type: 'highlight', x: sgBlockRect.x, y: sgBlockRect.y, w: sgBlockRect.w, h: sgBlockRect.h, color: 'amber' },
          { id: 'hs-01', type: 'hotspot', x: mcpFileRect.cx, y: mcpFileRect.cy, label: 'Create mcp.json in your project', stepBadge: '1', advanceOnClick: true },
        ],
        widgets: [
          {
            id: 'wdg-tpl-mcp',
            type: 'templateText',
            title: 'Copyable dual-MCP config (VS Code / Cursor / Antigravity)',
            body: '{\n  "mcpServers": {\n    "playwright": {\n      "command": "npx",\n      "args": ["-y", "@playwright/mcp@latest"]\n    },\n    "step-guide-studio": {\n      "command": "npx",\n      "args": ["-y", "step-guide-studio", "mcp", "--root", "{{WORKSPACE_ROOT}}"]\n    }\n  }\n}',
            placeholders: ['WORKSPACE_ROOT'],
          },
        ],
        choices: [
          { id: 'ch-vscode', label: 'Continue with VS Code / Cursor', targetStepId: 'step-02' },
          { id: 'ch-claude', label: 'Using Claude Code CLI? Jump to CLI commands', targetStepId: 'step-03' },
        ],
        metadata: { source: 'playwright' },
      },
      {
        id: 'step-02',
        kind: 'image',
        title: 'Verify connected tools and run refresh_guide_with_playwright',
        bodyMarkdown:
          'Reload your editor window (or restart MCP servers). Your AI assistant now sees **6 structured guide tools** plus the **`refresh_guide_with_playwright`** prompt.\n\nEverything communicates over local `stdio` with zero cloud accounts or API keys.',
        media: {
          src: './assets/step-02.png',
          mimeType: 'image/png',
          width: VIEWPORT.width,
          height: VIEWPORT.height,
          alt: 'Connected local MCP tools and refresh_guide_with_playwright prompt',
        },
        annotations: [
          { id: 'hl-01', type: 'highlight', x: toolsRect.x, y: toolsRect.y, w: toolsRect.w, h: toolsRect.h, color: 'accent' },
          { id: 'hs-01', type: 'hotspot', x: promptRect.cx, y: promptRect.cy, label: 'Run refresh_guide_with_playwright prompt', stepBadge: '2', advanceOnClick: true },
        ],
        metadata: { source: 'playwright' },
      },
      {
        id: 'step-03',
        kind: 'code',
        title: 'Claude Code CLI setup & local smoke check',
        bodyMarkdown:
          'If you use **Claude Code**, register both local MCP servers in two terminal commands, then verify Node 20+ can launch `step-guide-studio`.',
        codeBlock: {
          language: 'bash',
          code: 'claude mcp add playwright -- npx -y @playwright/mcp@latest\nclaude mcp add step-guide-studio -- npx -y step-guide-studio mcp --root .\n\n# Quick local version check\nnpx -y step-guide-studio --version',
          caption: 'Register both local MCP servers in Claude Code CLI',
        },
        annotations: [],
        metadata: { source: 'playwright' },
      },
      {
        id: 'step-04',
        kind: 'note',
        title: 'Confirm your local MCP workflow is ready',
        bodyMarkdown:
          'Try asking your coding agent: *"Use Playwright to visit http://localhost:3000/settings, capture updated screenshots, update docs/guides/settings.stepguide, and export baked offline HTML."*',
        annotations: [],
        widgets: [
          {
            id: 'wdg-chk-mcp',
            type: 'checklist',
            heading: 'Local MCP verification checklist',
            items: [
              { id: 'm1', text: 'Node.js 20+ installed and available on PATH' },
              { id: 'm2', text: 'Both playwright and step-guide-studio listed as Running in your editor' },
              { id: 'm3', text: 'Tested stepguide_read or refresh_guide_with_playwright on a local .stepguide file' },
            ],
          },
        ],
        metadata: { source: 'playwright' },
      },
    ],
  };

  writeGuideBundle(slug, guide, {
    slug,
    category: 'AI & Automation',
    tags: ['mcp', 'vscode', 'cursor', 'claude-code', 'playwright'],
    maintainedBy: 'Playwright + Step Guide Studio CLI',
    playwrightTarget: 'scripts/generate-batch2-guides.mjs',
  });
}

// ---------------------------------------------------------------------------
// Guide 4: playwright-trace-and-html-report
// ---------------------------------------------------------------------------
async function generatePlaywrightReportGuide(browser) {
  const slug = 'playwright-trace-and-html-report';
  const assetsDir = path.join(GUIDES_ROOT, slug, 'assets');
  fs.mkdirSync(assetsDir, { recursive: true });

  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });

  // Step 1: Realistic Playwright HTML Report screen with flaky retry + step-guide attachment
  await page.setContent(`<!doctype html>
<html>
<head>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; }
  .bar { background: #ffffff; border-bottom: 1px solid #e2e8f0; padding: 16px 32px; display: flex; justify-content: space-between; align-items: center; }
  .chips { display: flex; gap: 10px; }
  .chip { padding: 6px 12px; border-radius: 99px; font-size: 13px; font-weight: 600; border: 1px solid #cbd5e1; background: #fff; }
  .chip-pass { background: #ecfdf5; border-color: #6ee7b7; color: #065f46; }
  .chip-flaky { background: #fffbeb; border-color: #fcd34d; color: #92400e; }
  .wrap { max-width: 1060px; margin: 26px auto; padding: 0 24px; }
  .file-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; margin-bottom: 18px; }
  .file-hdr { background: #f1f5f9; padding: 12px 18px; font-family: ui-monospace, monospace; font-size: 13px; font-weight: 600; color: #334155; }
  .test-row { padding: 16px 18px; border-top: 1px solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; }
  .test-row.flaky { background: #fffbeb; }
  .name { font-weight: 600; font-size: 15px; }
  .meta { font-size: 12px; color: #64748b; margin-top: 4px; }
  .att-row { display: flex; gap: 8px; margin-top: 10px; }
  .att { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 6px; font-size: 12px; font-weight: 600; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
  .att-trace { background: #f5f3ff; color: #6d28d9; border-color: #ddd6fe; }
</style>
</head>
<body>
  <div class="bar">
    <div style="font-weight:700; font-size:18px;">Playwright HTML Report</div>
    <div class="chips">
      <span class="chip">All (12)</span>
      <span class="chip chip-pass">Passed (11)</span>
      <span id="flaky-filter" class="chip chip-flaky">Flaky (1)</span>
    </div>
  </div>
  <div class="wrap">
    <div class="file-card">
      <div class="file-hdr">tests/invoices/approve-invoice.spec.ts</div>
      <div id="flaky-row" class="test-row flaky">
        <div>
          <div class="name">approve pending invoice (retried #1 - passed)</div>
          <div class="meta">chromium - 2.4s - Retried once after timeout waiting for POST /api/invoices/approve</div>
          <div class="att-row">
            <span id="trace-pill" class="att att-trace">trace.zip (Open Trace Viewer)</span>
            <span id="guide-pill" class="att">step-guide (Offline Interactive HTML)</span>
          </div>
        </div>
        <div style="font-weight:700; color:#b45309; font-size:13px;">FLAKY</div>
      </div>
      <div class="test-row">
        <div>
          <div class="name">reject invoice with missing cost center</div>
          <div class="meta">chromium - 1.1s</div>
        </div>
        <div style="font-weight:700; color:#059669; font-size:13px;">PASSED</div>
      </div>
      <div class="test-row">
        <div>
          <div class="name">export redacted monthly invoice summary</div>
          <div class="meta">chromium - 1.6s</div>
        </div>
        <div style="font-weight:700; color:#059669; font-size:13px;">PASSED</div>
      </div>
    </div>
  </div>
</body>
</html>`);

  const flakyFilterRect = await measureRect(page, '#flaky-filter');
  const tracePillRect = await measureRect(page, '#trace-pill');
  const guidePillRect = await measureRect(page, '#guide-pill');
  await page.screenshot({ path: path.join(assetsDir, 'step-01.png'), type: 'png' });

  // Step 2: Realistic Trace Viewer timeline + action + network inspection screen
  await page.setContent(`<!doctype html>
<html>
<head>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #e2e8f0; }
  .timeline { height: 74px; background: #1e293b; border-bottom: 1px solid #334155; padding: 12px 24px; display: flex; align-items: center; gap: 14px; }
  .strip { flex: 1; height: 42px; background: #0f172a; border: 1px solid #475569; border-radius: 8px; display: flex; align-items: center; padding: 0 12px; gap: 8px; }
  .tick { height: 22px; flex: 1; background: #334155; border-radius: 4px; }
  .tick.err { background: #dc2626; }
  .main { display: grid; grid-template-columns: 280px 1fr 300px; height: calc(760px - 74px); }
  .pane { padding: 16px; border-right: 1px solid #1e293b; }
  .pane-title { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #94a3b8; margin-bottom: 12px; }
  .act { padding: 10px 12px; border-radius: 8px; font-family: ui-monospace, monospace; font-size: 13px; margin-bottom: 8px; background: #111827; border: 1px solid #1f2937; }
  .act.fail { background: rgba(220, 38, 38, 0.16); border-color: #ef4444; color: #fecaca; font-weight: 600; }
  .snapshot { background: #f8fafc; color: #0f172a; border-radius: 10px; padding: 24px; height: 100%; }
  .net-row { padding: 10px 12px; border-radius: 8px; font-family: ui-monospace, monospace; font-size: 12px; background: #111827; margin-bottom: 8px; border: 1px solid #1f2937; }
  .net-row.err { background: rgba(220, 38, 38, 0.16); border-color: #ef4444; color: #fca5a5; }
</style>
</head>
<body>
  <div id="timeline-bar" class="timeline">
    <div style="font-weight:700; font-size:14px;">Playwright Trace Viewer</div>
    <div class="strip">
      <div class="tick"></div><div class="tick"></div><div class="tick"></div><div class="tick err"></div><div class="tick"></div><div class="tick"></div>
    </div>
    <div style="font-size:12px; color:#94a3b8;">1,420 ms</div>
  </div>
  <div class="main">
    <div class="pane">
      <div class="pane-title">Actions</div>
      <div class="act">page.goto("/invoices")</div>
      <div class="act">stepguide.step("Click Approve")</div>
      <div id="failed-action" class="act fail">locator.click([data-testid="approve-btn"])</div>
      <div class="act">expect(statusBanner).toBeVisible()</div>
    </div>
    <div class="pane">
      <div class="pane-title">DOM Snapshot (Before / Action / After)</div>
      <div id="dom-snapshot" class="snapshot">
        <div style="font-size:13px; color:#64748b; margin-bottom:10px;">Live interactive DOM snapshot at 1,420 ms</div>
        <div style="font-weight:700; font-size:20px; margin-bottom:12px;">Invoice #4821</div>
        <div style="padding:12px 16px; background:#eff6ff; border:2px solid #2563eb; border-radius:8px; display:inline-block; font-weight:600; color:#1d4ed8;">Approve Invoice</div>
        <div style="margin-top:16px; padding:12px; background:#fef2f2; border:1px solid #fecaca; border-radius:8px; color:#991b1b; font-size:13px;">Spinner still active: API returned 503 before retry succeeded</div>
      </div>
    </div>
    <div class="pane" style="border-right:0;">
      <div class="pane-title">Network &amp; Console</div>
      <div class="net-row">200 GET /invoices (42ms)</div>
      <div class="net-row">200 GET /api/invoices/4821 (88ms)</div>
      <div id="net-err" class="net-row err">503 POST /api/invoices/approve (1,120ms)</div>
      <div class="net-row">200 POST /api/invoices/approve (retry #1)</div>
    </div>
  </div>
</body>
</html>`);

  const actionRect = await measureRect(page, '#failed-action');
  const netErrRect = await measureRect(page, '#net-err');
  const timelineRect = await measureRect(page, '#timeline-bar');
  await page.screenshot({ path: path.join(assetsDir, 'step-02.png'), type: 'png' });

  await page.close();

  const guide = {
    schemaVersion: 1,
    id: slug,
    title: "Debug Flaky Tests With Playwright's HTML Report & Trace Viewer",
    subtitle: 'Isolate retried tests in Playwright HTML Report, inspect DOM snapshots and failing API calls in Trace Viewer, and auto-attach interactive walkthroughs with playwright-stepguide.',
    author: 'Slate & Pulse',
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
    theme: 'paper-light',
    frameStyle: 'browser',
    defaultViewMode: 'tour',
    steps: [
      {
        id: 'step-01',
        kind: 'image',
        title: 'Filter for Flaky tests and open the attached Trace',
        bodyMarkdown:
          'Run `npx playwright show-report` after any local or CI run. Click the **Flaky** filter chip to jump straight to tests that failed before passing on retry.\n\nNotice how `playwright-stepguide` also attaches a clickable offline **`step-guide`** HTML walkthrough right beside `trace.zip`.',
        media: {
          src: './assets/step-01.png',
          mimeType: 'image/png',
          width: VIEWPORT.width,
          height: VIEWPORT.height,
          alt: 'Playwright HTML Report showing flaky test with trace.zip and step-guide attachments',
        },
        annotations: [
          { id: 'hl-01', type: 'highlight', x: flakyFilterRect.x, y: flakyFilterRect.y, w: flakyFilterRect.w, h: flakyFilterRect.h, color: 'amber' },
          { id: 'hl-02', type: 'highlight', x: guidePillRect.x, y: guidePillRect.y, w: guidePillRect.w, h: guidePillRect.h, color: 'green' },
          { id: 'hs-01', type: 'hotspot', x: tracePillRect.cx, y: tracePillRect.cy, label: 'Open Trace Viewer for failed attempt', stepBadge: '1', advanceOnClick: true },
        ],
        metadata: { source: 'playwright' },
      },
      {
        id: 'step-02',
        kind: 'image',
        title: 'Correlate the failing Action with the DOM Snapshot & Network tab',
        bodyMarkdown:
          'Inside **Trace Viewer**, click the highlighted red action in the left sidebar. Scrub the top filmstrip to compare **Before**, **Action**, and **After** DOM snapshots, then check the **Network** pane to see whether a slow or `503` API call caused the flake.',
        media: {
          src: './assets/step-02.png',
          mimeType: 'image/png',
          width: VIEWPORT.width,
          height: VIEWPORT.height,
          alt: 'Playwright Trace Viewer correlating a failed click action with a 503 network response',
        },
        annotations: [
          { id: 'hl-01', type: 'highlight', x: timelineRect.x, y: timelineRect.y, w: timelineRect.w, h: timelineRect.h, color: 'accent' },
          { id: 'arr-01', type: 'arrow', x1: actionRect.cx, y1: actionRect.cy, x2: netErrRect.cx, y2: netErrRect.cy, color: 'red' },
          { id: 'hs-01', type: 'hotspot', x: netErrRect.cx, y: netErrRect.cy, label: 'Inspect 503 POST /api/invoices/approve', stepBadge: '2', advanceOnClick: true },
        ],
        metadata: { source: 'playwright' },
      },
      {
        id: 'step-03',
        kind: 'code',
        title: 'Enable on-first-retry traces + auto-attach offline walkthroughs',
        bodyMarkdown:
          'Configure `trace: "on-first-retry"` alongside **`playwright-stepguide/reporter`** in `playwright.config.ts` so CI captures traces only when needed and attaches self-contained HTML walkthroughs with drift summaries.',
        codeBlock: {
          language: 'ts',
          code: "import { defineConfig } from '@playwright/test';\n\nexport default defineConfig({\n  retries: process.env.CI ? 2 : 0,\n  use: {\n    trace: 'on-first-retry',\n  },\n  reporter: [\n    ['html'],\n    ['playwright-stepguide/reporter', {\n      outDir: 'docs/guides',\n      exportHtml: true,\n      bakeRedactions: true,\n      failOnUnbaked: true,\n    }],\n  ],\n});",
          caption: 'playwright.config.ts with Trace Viewer + playwright-stepguide reporter',
        },
        annotations: [],
        metadata: { source: 'playwright' },
      },
      {
        id: 'step-04',
        kind: 'note',
        title: 'Flaky-test triage checklist',
        bodyMarkdown:
          'Before increasing a timeout, verify these 4 root causes in Trace Viewer so your suite stays fast and deterministic.',
        annotations: [],
        widgets: [
          {
            id: 'wdg-chk-pw',
            type: 'checklist',
            heading: 'Playwright flake root-cause checklist',
            items: [
              { id: 'p1', text: 'Replace arbitrary waitForTimeout() calls with web-first expect(locator).toBeVisible() assertions' },
              { id: 'p2', text: 'Check Network tab for slow/5xx backend responses or unmocked third-party requests' },
              { id: 'p3', text: 'Inspect Before/After DOM snapshots for layout shifts or overlapping animations' },
              { id: 'p4', text: 'Confirm parallel tests use isolated data so workers never collide' },
            ],
          },
          {
            id: 'wdg-quiz-pw',
            type: 'quiz',
            question: 'Which Playwright trace setting keeps green CI runs fast while still capturing full traces for flaky tests?',
            options: [
              { id: 'o1', label: "trace: 'on'" },
              { id: 'o2', label: "trace: 'on-first-retry'" },
              { id: 'o3', label: "trace: 'off'" },
            ],
            correctOptionId: 'o2',
            explanation: "'on-first-retry' records zero trace overhead on passing runs and automatically captures a full DOM/network trace when a test retries.",
          },
        ],
        metadata: { source: 'playwright' },
      },
    ],
  };

  writeGuideBundle(slug, guide, {
    slug,
    category: 'Developer Setup',
    tags: ['playwright', 'debugging', 'trace-viewer', 'html-report', 'ci'],
    maintainedBy: 'Playwright + playwright-stepguide',
    playwrightTarget: 'scripts/generate-batch2-guides.mjs',
  });
}

async function main() {
  if (!fs.existsSync(path.join(MONOREPO_WEB, 'app', 'index.html'))) {
    throw new Error('dist/web/app/index.html missing. Run "npm run build" in repo root first.');
  }
  const { server, url: studioUrl } = await startStaticServer(MONOREPO_WEB);
  const browser = await chromium.launch({ headless: true });
  try {
    await generateRedactionGuide(browser, studioUrl);
    await generateMcpSetupGuide(browser);
    await generatePlaywrightReportGuide(browser);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
