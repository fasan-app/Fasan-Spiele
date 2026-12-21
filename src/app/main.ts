// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Start: Einstellungen laden, App einhängen, um dauerhaften Speicher bitten. MPL-2.0
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import '../ui/stil.css';
import { mount } from 'svelte';
import App from './App.svelte';
import { laden } from './einstellungen.svelte';
import { tastaturBeobachten } from '../ui/tastatur';
tastaturBeobachten();
import { dauerhaftBitten } from '../kern/speicher';
import { anmelden } from './version.svelte';
import { knopfklangStarten } from '../ui/knopfklang';

const ziel = document.getElementById('app')!;
await laden();
ziel.textContent = '';
mount(App, { target: ziel });
(window as unknown as { fasanBereit: number }).fasanBereit = performance.now();
knopfklangStarten();
void dauerhaftBitten();
void anmelden();
