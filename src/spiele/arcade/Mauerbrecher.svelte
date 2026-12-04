<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import ArcadeRahmen from './ArcadeRahmen.svelte';
  import { t, type Schluessel } from '../../texte';
  import { Mauerbrecher } from './mauerbrecher';
</script>

<ArcadeRahmen id="mauerbrecher" titel={t('spiel.mauerbrecher.name')} hinweis={t('arcade.mauerbrecher.hinweis')} optionen={['arcade.opt.leicht', 'arcade.opt.normal', 'arcade.opt.schwer'].map((k) => t(k as Schluessel))} option={1} neu={(o, s) => new Mauerbrecher(o, s)} />
