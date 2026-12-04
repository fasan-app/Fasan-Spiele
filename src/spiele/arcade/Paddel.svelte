<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import ArcadeRahmen from './ArcadeRahmen.svelte';
  import { Paddel } from './paddel';
</script>

<ArcadeRahmen id="paddel" titel="Paddel" hinweis="Dein Schläger unten folgt dem Finger. Wer zuerst 7 Punkte hat, gewinnt." optionen={['Gemütlich', 'Normal', 'Profi']} option={1} neu={(o, s) => new Paddel(o, s)} />
