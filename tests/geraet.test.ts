// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest';
import { iosImBrowserTab } from '../src/kern/geraet';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const IPAD_ALS_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
const ANDROID_FF = 'Mozilla/5.0 (Android 14; Mobile; rv:128.0) Gecko/128.0 Firefox/128.0';

describe('iosImBrowserTab', () => {
  it('iPhone im Tab: ja', () => expect(iosImBrowserTab({ userAgent: IPHONE, maxTouchPunkte: 5, eigenstaendig: false })).toBe(true));
  it('iPhone als Home-Bildschirm-App: nein', () => expect(iosImBrowserTab({ userAgent: IPHONE, maxTouchPunkte: 5, eigenstaendig: true })).toBe(false));
  it('iPad, das sich als Mac meldet: ja', () => expect(iosImBrowserTab({ userAgent: IPAD_ALS_MAC, maxTouchPunkte: 5, eigenstaendig: false })).toBe(true));
  it('echter Mac ohne Touch: nein', () => expect(iosImBrowserTab({ userAgent: IPAD_ALS_MAC, maxTouchPunkte: 0, eigenstaendig: false })).toBe(false));
  it('Firefox auf Android: nein', () => expect(iosImBrowserTab({ userAgent: ANDROID_FF, maxTouchPunkte: 5, eigenstaendig: false })).toBe(false));
});
