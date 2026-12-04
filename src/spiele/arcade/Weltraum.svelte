<!-- SPDX-License-Identifier: MPL-2.0 -->
<script lang="ts">
  import ArcadeRahmen from './ArcadeRahmen.svelte';
  import { Weltraum } from './weltraum';
</script>

<ArcadeRahmen id="weltraum" titel="Weltraum-Abwehr" hinweis="Finger bewegt das Schiff, gedrückt halten schießt. Am PC: Pfeiltasten und Leertaste." optionen={['Leicht', 'Normal', 'Schwer']} option={1} neu={(o, s) => new Weltraum(o, s)} />
