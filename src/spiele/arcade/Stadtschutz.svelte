<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import ArcadeRahmen from './ArcadeRahmen.svelte';
  import { Stadtschutz } from './stadtschutz';
</script>

<ArcadeRahmen id="stadtschutz" titel="Stadtschutz" hinweis="Tippe dorthin, wo die Abwehrwolke entstehen soll. Schütze die sechs Städte." optionen={['Leicht', 'Normal', 'Schwer']} option={1} neu={(o, s) => new Stadtschutz(o, s)} />
