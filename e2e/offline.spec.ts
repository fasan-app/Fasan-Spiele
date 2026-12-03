// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Offline: nach dem ersten Besuch laufen Startseite und jedes Spiel ohne Netz. MPL-2.0
import { expect, test } from '@playwright/test';
import { SPIELE } from '../src/spiele/katalog';

test('alle Spiele offline nach erstem Besuch', async ({ page, context }) => {
  await page.goto('./');
  await page.waitForFunction(() => navigator.serviceWorker.controller, undefined, { timeout: 20_000 });
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => (window as unknown as { fasanBereit?: number }).fasanBereit);
  for (const s of SPIELE) {
    await page.goto(`#/spiel/${s.id}`);
    await expect(page.getByText('Das Spiel ließ sich nicht laden')).toHaveCount(0);
    await expect(page.locator('.rahmen h1')).toHaveText(s.name);
    await page.waitForTimeout(150);
  }
});
