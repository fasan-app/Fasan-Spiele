<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import ArcadeRahmen from './ArcadeRahmen.svelte';
  import { t, type Schluessel } from '../../texte';
  import { Flattern } from './flattern';
</script>

<ArcadeRahmen id="flattern" titel={t('spiel.flattern.name')} hinweis={t('arcade.flattern.hinweis')} optionen={['arcade.opt.weit', 'arcade.opt.normal', 'arcade.opt.eng'].map((k) => t(k as Schluessel))} option={1} neu={(o, s) => new Flattern(o, s)} />
