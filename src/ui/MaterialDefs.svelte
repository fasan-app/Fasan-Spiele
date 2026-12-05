<script lang="ts"></script>
<!-- SPDX-License-Identifier: MPL-2.0 -->
<!-- Fasan Spiele – gemeinsame Verläufe für Glanz und Schatten (einmal im Dokument, farbunabhängig): eine Lichtquelle oben links.
     Glanz = durchscheinende Ebene über der Grundfarbe, darum funktioniert sie mit jeder Farbe, auch mit Stilvariablen. -->
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="m-glanz" cx=".35" cy=".3" r=".85">
      <stop offset="0" stop-color="#fff" stop-opacity=".42" /><stop offset=".45" stop-color="#fff" stop-opacity=".06" />
      <stop offset=".75" stop-color="#000" stop-opacity=".08" /><stop offset="1" stop-color="#000" stop-opacity=".30" />
    </radialGradient>
    <radialGradient id="m-glanz-foto" cx=".33" cy=".28" r=".9">
      <stop offset="0" stop-color="#fff" stop-opacity=".7" /><stop offset=".18" stop-color="#fff" stop-opacity=".22" /><stop offset=".5" stop-color="#fff" stop-opacity="0" />
      <stop offset=".8" stop-color="#000" stop-opacity=".18" /><stop offset="1" stop-color="#000" stop-opacity=".5" />
    </radialGradient>
    <radialGradient id="m-kontakt-foto"><stop offset="0" stop-color="#000" stop-opacity=".55" /><stop offset=".6" stop-color="#000" stop-opacity=".2" /><stop offset="1" stop-color="#000" stop-opacity="0" /></radialGradient>
    <!-- Foto-3D: Kantenlicht (oben hell, unten dunkel) als Strichverlauf, Würfelflächen, vertiefte Augen -->
    <linearGradient id="m-kante" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".6" /><stop offset=".5" stop-color="#fff" stop-opacity="0" /><stop offset="1" stop-color="#000" stop-opacity=".45" /></linearGradient>
    <linearGradient id="m-wuerfel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".0" /><stop offset=".6" stop-color="#000" stop-opacity=".05" /><stop offset="1" stop-color="#000" stop-opacity=".22" /></linearGradient>
    <linearGradient id="m-wuerfel-foto" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9" /><stop offset=".35" stop-color="#fff" stop-opacity=".0" /><stop offset=".75" stop-color="#000" stop-opacity=".12" /><stop offset="1" stop-color="#000" stop-opacity=".38" /></linearGradient>
    <radialGradient id="m-auge" cx=".6" cy=".7" r=".8"><stop offset="0" stop-color="#555" /><stop offset=".5" stop-color="#1B1B1A" /><stop offset="1" stop-color="#000" /></radialGradient>
    <radialGradient id="m-kontakt"><stop offset="0" stop-color="#000" stop-opacity=".36" /><stop offset="1" stop-color="#000" stop-opacity="0" /></radialGradient>
  </defs>
</svg>
