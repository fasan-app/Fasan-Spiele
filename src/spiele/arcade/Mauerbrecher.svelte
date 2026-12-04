<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import ArcadeRahmen from './ArcadeRahmen.svelte';
  import { Mauerbrecher } from './mauerbrecher';
</script>

<ArcadeRahmen id="mauerbrecher" titel="Mauerbrecher" hinweis="Schläger mit dem Finger oder den Pfeiltasten bewegen. Tippen schießt den Ball ab." optionen={['Leicht', 'Normal', 'Schwer']} option={1} neu={(o, s) => new Mauerbrecher(o, s)} />
