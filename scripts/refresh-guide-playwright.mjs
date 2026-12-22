#!/usr/bin/env node
/**
 * Example Playwright UI-Drift Refresh Script for Version-Controlled Guides
 *
 * Demonstrates how a developer or AI coding agent refreshes a Git-tracked
 * .stepguide file when a target web app's UI changes:
 *   1. Loads the existing guides/<slug>/guide.stepguide JSON
 *   2. Visits each step's metadata.url in Playwright
 *   3. Re-measures metadata.selector -> updates normalized 0..10000 hotspot coordinates
 *   4. Captures a fresh PNG screenshot into ./assets/<step-id>.png
 *   5. Validates and saves clean, minimal JSON diffs ready for a Pull Request
 *
 * Usage:
 *   node scripts/refresh-guide-playwright.mjs guides/step-guide-studio-quickstart/guide.stepguide --base-url http://127.0.0.1:4173
 */

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const VIEWPORT = { width: 1200, height: 780 };

function toPermille(px, total) {
  return Math.max(0, Math.min(10000, Math.round((px / total) * 10000)));
}

async function refreshGuide(guidePath, baseUrlOverride) {
  const absGuide = path.resolve(guidePath);
  const guideDir = path.dirname(absGuide);
  const guide = JSON.parse(fs.readFileSync(absGuide, 'utf8'));

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: VIEWPORT });
  let updatedCount = 0;

  try {
    for (const step of guide.steps) {
      if (step.kind !== 'image' || !step.metadata?.url) continue;

      const targetUrl = baseUrlOverride
        ? step.metadata.url.replace(/^https?:\/\/[^/]+/, baseUrlOverride.replace(/\/$/, ''))
        : step.metadata.url;

      await page.goto(targetUrl, { waitUntil: 'networkidle' });
      await page.waitForTimeout(200);

      // Re-measure primary hotspot from live DOM selector if present
      if (step.metadata.selector) {
        const box = await page.locator(step.metadata.selector).first().boundingBox();
        if (box) {
          const hotspot = step.annotations.find(a => a.type === 'hotspot');
          if (hotspot) {
            hotspot.x = toPermille(box.x + box.width / 2, VIEWPORT.width);
            hotspot.y = toPermille(box.y + box.height / 2, VIEWPORT.height);
          }
        }
      }

      // Overwrite sidecar PNG so Git tracks only the real visual diff
      if (step.media?.src && step.media.src.startsWith('./')) {
        const imgPath = path.resolve(guideDir, step.media.src);
        fs.mkdirSync(path.dirname(imgPath), { recursive: true });
        await page.screenshot({ path: imgPath, type: 'png' });
        step.media.width = VIEWPORT.width;
        step.media.height = VIEWPORT.height;
        updatedCount += 1;
      }
    }

    guide.updatedAt = new Date().toISOString();
    fs.writeFileSync(absGuide, `${JSON.stringify(guide, null, 2)}\n`, 'utf8');
    console.log(`Refreshed ${updatedCount} image step(s) in ${guidePath}. Run "npm run validate" next.`);
  } finally {
    await browser.close();
  }
}

const guideArg = process.argv[2];
const baseIdx = process.argv.indexOf('--base-url');
const baseUrl = baseIdx >= 0 ? process.argv[baseIdx + 1] : null;

if (!guideArg) {
  console.log('Usage: node scripts/refresh-guide-playwright.mjs <path/to/guide.stepguide> [--base-url http://127.0.0.1:4173]');
  process.exit(0);
}

refreshGuide(guideArg, baseUrl).catch(err => {
  console.error(err);
  process.exit(1);
});
