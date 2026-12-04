<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import ArcadeRahmen from './ArcadeRahmen.svelte';
  import { Flattern } from './flattern';
</script>

<ArcadeRahmen id="flattern" titel="Flattern" hinweis="Tippen gibt Auftrieb. Fliege durch die Lücken." optionen={['Weit', 'Normal', 'Eng']} option={1} neu={(o, s) => new Flattern(o, s)} />
