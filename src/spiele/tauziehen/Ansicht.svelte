<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – Tauziehen: Wer schneller tippt, zieht das Seil zu sich. Zu zweit an einem Handy (obere Hälfte gedreht) oder
     gegen den Computer, der mit menschlich schwankendem Tempo tippt. Mehrere Finger gleichzeitig zählen einzeln. -->
<script lang="ts">
  import { t } from '../../texte';
  import { melde, tonBereit } from '../../ui/rueckmeldung';
  const STUFEN = [{ k: 'arcade.opt.gemuetlich', hz: 4.5 }, { k: 'arcade.opt.normal', hz: 6.5 }, { k: 'tauziehen.flink', hz: 8.5 }] as const;
  let modus: 'computer' | 'zwei' = $state('computer'), stufe = $state(1);
  let phase: 'wahl' | 'zaehlen' | 'laeuft' | 'ende' = $state('wahl');
  let seil = $state(0), zaehler = $state(3), sieger: 0 | 1 | null = $state(null);
  const ZIEL = 30; // Tipps Vorsprung zum Sieg
  let takt = 0;

  function los() {
    tonBereit(); seil = 0; sieger = null; zaehler = 3; phase = 'zaehlen';
    const t = setInterval(() => { zaehler--; melde('tick'); if (zaehler <= 0) { clearInterval(t); phase = 'laeuft'; if (modus === 'computer') computer(); } }, 700);
  }
  function computer() {
    // Abstand zwischen zwei Tipps schwankt wie bei Menschen; über die Zeit wird der Computer müde.
    const start = performance.now();
    const naechster = () => {
      if (phase !== 'laeuft') return;
      const muede = 1 + (performance.now() - start) / 40000;
      const hz = STUFEN[stufe]!.hz / muede, abstand = 1000 / hz * (0.7 + Math.random() * 0.6);
      takt = window.setTimeout(() => { zug(1); naechster(); }, abstand);
    };
    naechster();
  }
  function zug(wer: 0 | 1) {
    if (phase !== 'laeuft') return;
    seil += wer === 0 ? 1 : -1;
    if (Math.abs(seil) >= ZIEL) { sieger = seil > 0 ? 0 : 1; phase = 'ende'; clearTimeout(takt); melde('ende'); }
  }
  $effect(() => () => clearTimeout(takt));
  const anteil = $derived(seil / ZIEL); // −1 … 1
</script>

{#if phase === 'wahl'}
  <div class="wahl">
    <div class="reihe" role="radiogroup" aria-label={t('tauziehen.gegner')}>
      <button role="radio" aria-checked={modus === 'computer'} class="option" onclick={() => (modus = 'computer')}>{t('gr.modusComputer')}</button>
      <button role="radio" aria-checked={modus === 'zwei'} class="option" onclick={() => (modus = 'zwei')}>{t('tauziehen.zuZweitAnEinem')}</button>
    </div>
    <div class="wechsel">
      <div class="reihe" role="radiogroup" aria-label={t('buehne.stufe')} inert={modus !== 'computer'} class:aus={modus !== 'computer'}>
        {#each STUFEN as s, k (s.k)}<button role="radio" aria-checked={stufe === k} class="option" onclick={() => (stufe = k)}>{t(s.k)}</button>{/each}
      </div>
      <p class="leise" class:aus={modus === 'computer'} aria-hidden={modus === 'computer'}>{t('tauziehen.legtDasHandyFlach')}</p>
    </div>
    <button class="knopf gross" onclick={los}>{t('arcade.los')}</button>
  </div>
{:else}
  <div class="feld spielflaeche">
    <button class="haelfte oben" class:computer={modus === 'computer'} disabled={modus === 'computer'} onpointerdown={(e) => { e.preventDefault(); zug(1); }} aria-label={t('tauziehen.blauZieht')}>
      <span class="schild" class:dreh={modus === 'zwei'}>{modus === 'computer' ? t('vier.beginnComputer') : phase === 'ende' ? t(sieger === 1 ? 'tauziehen.gewonnen' : 'tauziehen.verloren') : t('tauziehen.tippen')}</span>
    </button>
    <div class="seil" aria-hidden="true">
      <div class="band"></div>
      <div class="knoten" style:transform="translateY({-anteil * 38}vh)"></div>
    </div>
    <button class="haelfte unten" onpointerdown={(e) => { e.preventDefault(); zug(0); }} aria-label={t('tauziehen.orangeZieht')}>
      <span class="schild">{phase === 'zaehlen' ? zaehler : phase === 'ende' ? t(sieger === 0 ? 'tauziehen.gewonnen' : 'tauziehen.verloren') : t('tauziehen.tippen')}</span>
    </button>
    {#if phase === 'ende'}<div class="ende"><button class="knopf" onclick={los}>{t('arcade.nochmal')}</button><button class="knopf leise" onclick={() => (phase = 'wahl')}>{t('app.zurueck')}</button></div>{/if}
  </div>
{/if}

<style>
  .wahl { display: grid; gap: var(--a3); }
  /* Beide Varianten liegen übereinander: der Knopf darunter bleibt beim Umschalten stehen. */
  .wechsel { display: grid; }
  .wechsel > * { grid-area: 1 / 1; margin: 0; align-self: start; transition: opacity var(--dauer, .2s) ease; }
  .wechsel > .aus { visibility: hidden; opacity: 0; }
  .reihe { display: flex; flex-wrap: wrap; gap: var(--a2); }
  .option { min-height: var(--ziel); padding: 0 var(--a4); border-radius: var(--r2); border: 2px solid var(--linie); background: var(--flaeche2); cursor: pointer; }
  .option[aria-checked='true'] { border-color: var(--akzent); }
  .gross { min-height: 56px; font-size: 18px; }
  .feld { position: relative; flex: 1; min-height: 70dvh; display: grid; grid-template-rows: 1fr 1fr; border-radius: var(--r3); overflow: hidden; }
  .haelfte { border: 0; font-size: 32px; font-weight: 800; color: #fff; cursor: pointer; }
  .oben { background: #1D4E89; } .unten { background: #C2410C; }
  .oben.computer { opacity: 1; cursor: default; }
  .haelfte:active { filter: brightness(1.15); }
  .schild { position: relative; z-index: 2; display: inline-block; padding: 6px 18px; border-radius: 999px; background: rgb(0 0 0 / .28); }
  .dreh { transform: rotate(180deg); }
  .seil { position: absolute; left: 50%; top: 0; bottom: 0; width: 0; pointer-events: none; }
  .band { position: absolute; left: -4px; top: 0; bottom: 0; width: 8px; background: repeating-linear-gradient(#D9B26A 0 10px, #B98F45 10px 20px); }
  .knoten { position: absolute; left: -22px; top: calc(50% - 22px); width: 44px; height: 44px; border-radius: 50%; background: #fff; border: 5px solid #E9B23C;
    box-shadow: 0 4px 14px rgb(0 0 0 / .35); transition: transform 90ms ease-out; }
  .ende { position: absolute; inset: auto 0 16px; display: flex; justify-content: center; gap: var(--a2); }
</style>
