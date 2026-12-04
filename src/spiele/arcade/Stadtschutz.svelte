<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import ArcadeRahmen from './ArcadeRahmen.svelte';
  import { t, type Schluessel } from '../../texte';
  import { Stadtschutz } from './stadtschutz';
</script>

<ArcadeRahmen id="stadtschutz" titel={t('spiel.stadtschutz.name')} hinweis={t('arcade.stadtschutz.hinweis')} optionen={['arcade.opt.leicht', 'arcade.opt.normal', 'arcade.opt.schwer'].map((k) => t(k as Schluessel))} option={1} neu={(o, s) => new Stadtschutz(o, s)} />
