// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Bühne: Lieder. Nur gemeinfreie Melodien (Volkslieder, Komponisten vor 1929), selbst als Notentext gesetzt.
// Tonnamen deutsch: H = h, „is“ erhöht, „es“/„s“ erniedrigt. Längen siehe noten.ts (lesen). MPL-2.0
import { t, type Schluessel } from '../../texte';
import { lesen, type Lied } from './noten';

const lied = (id: string, name: string, herkunft: string, bpm: number, takt: number, text: string): Lied =>
  ({ id, get name() { return t(`lied.${id}` as Schluessel) || name; }, get herkunft() { return t(`lied.${id}.herkunft` as Schluessel) || herkunft; }, bpm, takt, melodie: lesen(text) });

export const LIEDER: Lied[] = [
  lied('entchen', 'Alle meine Entchen', 'Volkslied', 92, 2,
    'C4/ D4/ E4/ F4/ | G4 G4 | A4/ A4/ A4/ A4/ | G4- | A4/ A4/ A4/ A4/ | G4- | F4/ F4/ F4/ F4/ | E4 E4 | D4/ D4/ D4/ D4/ | C4-'),
  lied('funkel', 'Morgen kommt der Weihnachtsmann', 'Volkslied, Frankreich um 1761', 100, 4,
    'C4 C4 G4 G4 | A4 A4 G4- | F4 F4 E4 E4 | D4 D4 C4- | G4 G4 F4 F4 | E4 E4 D4- | G4 G4 F4 F4 | E4 E4 D4- | C4 C4 G4 G4 | A4 A4 G4- | F4 F4 E4 E4 | D4 D4 C4-'),
  lied('jakob', 'Bruder Jakob', 'Kanon, Volkslied', 116, 4,
    'C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4- | E4 F4 G4- | G4/ A4/ G4/ F4/ E4 C4 | G4/ A4/ G4/ F4/ E4 C4 | C4 G3 C4- | C4 G3 C4-'),
  lied('haenschen', 'Hänschen klein', 'Volkslied', 116, 4,
    'G4 E4 E4- | F4 D4 D4- | C4 D4 E4 F4 | G4 G4 G4- | G4 E4 E4- | F4 D4 D4- | C4 E4 G4 G4 | C4~ | D4 D4 D4 D4 | D4 E4 F4- | E4 E4 E4 E4 | E4 F4 G4- | G4 E4 E4- | F4 D4 D4- | C4 E4 G4 G4 | C4~'),
  lied('freude', 'Ode an die Freude', 'Ludwig van Beethoven, 1824', 112, 4,
    'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4. D4/ D4- | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4. C4/ C4- | D4 D4 E4 C4 | D4 E4/ F4/ E4 C4 | D4 E4/ F4/ E4 D4 | C4 D4 G3- | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4. C4/ C4-'),
  lied('korobuschka', 'Korobuschka', 'Russisches Volkslied, 1861', 140, 4,
    'E5 H4/ C5/ D5 C5/ H4/ | A4 A4/ C5/ E5 D5/ C5/ | H4. C5/ D5 E5 | C5 A4 A4- | r/ D5 F5/ A5 G5/ F5/ | E5. C5/ E5 D5/ C5/ | H4 H4/ C5/ D5 E5 | C5 A4 A4 r | E5 H4/ C5/ D5 C5/ H4/ | A4 A4/ C5/ E5 D5/ C5/ | H4. C5/ D5 E5 | C5 A4 A4-'),
  lied('elise', 'Für Elise', 'Ludwig van Beethoven, 1810', 150, 3,
    'E5/ Dis5/ | E5/ Dis5/ E5/ H4/ D5/ C5/ | A4 r/ C4/ E4/ A4/ | H4 r/ E4/ Gis4/ H4/ | C5 r/ E4/ E5/ Dis5/ | E5/ Dis5/ E5/ H4/ D5/ C5/ | A4 r/ C4/ E4/ A4/ | H4 r/ E4/ C5/ H4/ | A4-'),
  lied('bergkoenig', 'In der Halle des Bergkönigs', 'Edvard Grieg, 1875', 132, 4,
    'A3 H3 C4 D4 | E4 C4 E4- | Dis4 H3 Dis4- | D4 Ais3 D4- | A3 H3 C4 D4 | E4 C4 E4 A4 | G4 E4 C4 E4 | G4~ | E4 Fis4 Gis4 A4 | H4 Gis4 H4- | C5 Gis4 C5- | H4 Gis4 H4- | E4 Fis4 Gis4 A4 | H4 Gis4 H4 E5 | D5 H4 Gis4 H4 | D5~'),
];
