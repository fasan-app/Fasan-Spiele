<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import ArcadeRahmen from './ArcadeRahmen.svelte';
  import { t, type Schluessel } from '../../texte';
  import { Weltraum } from './weltraum';
</script>

<ArcadeRahmen id="weltraum" titel={t('spiel.weltraum.name')} hinweis={t('arcade.weltraum.hinweis')} optionen={['arcade.opt.leicht', 'arcade.opt.normal', 'arcade.opt.schwer'].map((k) => t(k as Schluessel))} option={1} neu={(o, s) => new Weltraum(o, s)} />
