<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import ArcadeRahmen from './ArcadeRahmen.svelte';
  import { t, type Schluessel } from '../../texte';
  import { Paddel } from './paddel';
</script>

<ArcadeRahmen id="paddel" titel={t('spiel.paddel.name')} hinweis={t('arcade.paddel.hinweis')} optionen={['arcade.opt.gemuetlich', 'arcade.opt.normal', 'arcade.opt.profi'].map((k) => t(k as Schluessel))} option={1} neu={(o, s) => new Paddel(o, s)} />
