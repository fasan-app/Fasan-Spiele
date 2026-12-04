<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import { t, type Schluessel } from '../../texte';
  import ArcadeRahmen from './ArcadeRahmen.svelte';
  import { Wuestenlauf } from './flattern';
</script>

<ArcadeRahmen id="wuestenlauf" titel={t('spiel.wuestenlauf.name')} hinweis={t('arcade.wuestenlauf.hinweis')} optionen={['arcade.opt.gemuetlich', 'arcade.opt.normal', 'schlange.flott'].map((k) => t(k as Schluessel))} option={1} neu={(o, s) => new Wuestenlauf(o, s)} />
