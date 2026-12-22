/**
 * Example Playwright spec demonstrating automated guide generation & UI-drift
 * refresh with `playwright-stepguide`.
 *
 * Run against any live or local web app:
 *   npx playwright test tests/step-guide-studio.spec.ts
 */

import { test } from 'playwright-stepguide';

test('Step Guide Studio quickstart walkthrough', async ({ page, stepguide }) => {
  stepguide.configure({
    title: 'Step Guide Studio Quickstart',
    subtitle: 'Create an interactive walkthrough and export one offline HTML file.',
    outFile: 'guides/step-guide-studio-quickstart/guide.stepguide',
    theme: 'paper-light',
    exportHtml: true,
    bakeRedactions: true,
  });

  await page.goto('https://stepguide.studio/app/', { waitUntil: 'networkidle' });

  await stepguide.step('Explore the interactive demo', {
    click: page.getByRole('button', { name: /Explore Interactive Demo/i }),
    note: 'Open the built-in demo guide locally with zero signup.',
  });

  await page.getByRole('button', { name: /Explore Interactive Demo/i }).click();

  await stepguide.step('Switch to Tour Mode or Export offline HTML', {
    highlight: page.getByRole('button', { name: /Export/i }),
    note: 'Export one self-contained interactive HTML walkthrough that works offline.',
  });
});
