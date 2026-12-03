// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Start: Einstellungen laden, App einhängen, um dauerhaften Speicher bitten. MPL-2.0
import '../ui/stil.css';
import { mount } from 'svelte';
import App from './App.svelte';
import { laden } from './einstellungen.svelte';
import { dauerhaftBitten } from '../kern/speicher';
import { anmelden } from './version.svelte';

const ziel = document.getElementById('app')!;
await laden();
ziel.textContent = '';
mount(App, { target: ziel });
(window as unknown as { fasanBereit: number }).fasanBereit = performance.now();
void dauerhaftBitten();
void anmelden();
