<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import ArcadeRahmen from './ArcadeRahmen.svelte';
  import { Wuestenlauf } from './flattern';
</script>

<ArcadeRahmen id="wuestenlauf" titel="Wüstenlauf" hinweis="Tippen springt, länger halten springt höher. Pfeil runter duckt." optionen={['Gemütlich', 'Normal', 'Flott']} option={1} neu={(o, s) => new Wuestenlauf(o, s)} />
