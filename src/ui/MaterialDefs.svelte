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
    <radialGradient id="m-kontakt"><stop offset="0" stop-color="#000" stop-opacity=".36" /><stop offset="1" stop-color="#000" stop-opacity="0" /></radialGradient>
  </defs>
</svg>
