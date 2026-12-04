// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Quizfragen: Umwelt und Klima. Regeln: siehe ../fragen.ts
import { Q, S, type Frage } from '../bau';

export const UMWELT: Frage[] = [
  Q('klima-kopf', 'umwelt', '„Deutschland hat nur rund 2 % Anteil am weltweiten Ausstoß.“ Wie liegt der Treibhausgas-Ausstoß pro Person in Deutschland im Vergleich zum Weltdurchschnitt?',
    ['Unter dem Weltdurchschnitt', 'Etwa im Weltdurchschnitt', 'Rund 20 % darüber', 'Über 60 % darüber'], 3,
    'Das ist mehr als viermal so viel wie in Indien. Beides stimmt gleichzeitig: Der Anteil am Gesamtausstoß ist klein, weil wenige Menschen hier leben. Pro Kopf (mit Importen) sind es etwa 10 Tonnen im Jahr. Das klimafreundlichste Zehntel liegt bei 7, das klimaschädlichste bei fast 18 Tonnen.',
    S('Umweltbundesamt: Pro-Kopf-Ausstoß', 'amtlich', 'https://umweltbundesamt.de/print/88592'), true),
  Q('klima-1990', 'umwelt', 'Um wie viel sind Deutschlands Treibhausgas-Emissionen von 1990 bis 2025 gesunken?',
    ['Um etwa 10 %', 'Um etwa 25 %', 'Um etwa 48 %', 'Um etwa 70 %'], 2,
    'Vor allem weil weniger Kohle verbrannt wird. Am wenigsten tat sich in der Landwirtschaft: minus 28 %. 2025 sanken die Emissionen kaum noch (minus 0,1 %).',
    S('Umweltbundesamt: Treibhausgas-Emissionen in Deutschland', 'amtlich', 'https://www.umweltbundesamt.de/daten/klima/treibhausgas-emissionen-in-deutschland'), true),
  Q('waermepumpe', 'umwelt', 'Das Fraunhofer ISE hat vier Jahre lang 77 Wärmepumpen in bestehenden Häusern gemessen. Wie viel Wärme lieferten sie aus 1 kWh Strom?',
    ['Etwa 1 kWh, wie ein Heizstab', 'Etwa 1,5 bis 2 kWh', '2,6 bis 5,4 kWh', 'Mehr als 8 kWh'], 2,
    'Die Pumpe holt den Rest aus Luft oder Erde. Das gelingt auch im Altbau, nicht nur im Neubau. Die Forschenden fanden aber auch Fehler bei Planung und Einbau, die viel Effizienz kosten.',
    S('Fraunhofer ISE, Presseinformation 03.11.2025', 'forschung', 'https://www.ise.fraunhofer.de/de/presse-und-medien/presseinformationen/2025/waermepumpen-heizen-auch-im-altbau-klimafreundlich-forschungsprojekt-des-fraunhofer-ise-abgeschlossen.html'), true),
  Q('windkraft-voegel', 'umwelt', 'Was tötet nach Schätzungen des NABU in Deutschland die meisten Vögel – von diesen vier Ursachen?',
    ['Windkraftanlagen', 'Glasscheiben', 'Straßenverkehr', 'Stromleitungen'], 1,
    'Geschätzt bis zu 115 Millionen Vögel pro Jahr sterben an Glas, an Windrädern etwa 100.000. Viel geteilte Beiträge mit höheren Windrad-Zahlen prüfte CORRECTIV: unbelegt. Trotzdem zählt der Standort, etwa für den seltenen Rotmilan.',
    S('NABU: Vogelgefahr Windenergieanlagen; CORRECTIV-Faktencheck 2019', 'faktencheck', 'https://www.nabu.de/natur-und-artenwissen/voegel/gefahren-fuer-voegel/100000-tote-voegel-durch-windraeder')),
  Q('insekten', 'umwelt', 'Um wie viel sank die Masse fliegender Insekten in 63 deutschen Schutzgebieten von 1989 bis 2016?',
    ['Um etwa 25 %', 'Um etwa 50 %', 'Um etwa 76 %', 'Um etwa 95 %'], 2,
    'Im Hochsommer waren es sogar 82 %. Gemessen hat der Entomologische Verein Krefeld mit immer gleichen Fallen – in Schutzgebieten, nicht auf Äckern. Wetter, Landnutzung und Lebensraum erklärten den Rückgang nicht vollständig. Viele Vögel und Wildpflanzen hängen von Insekten ab.',
    S('Hallmann u. a. (2017), PLOS ONE', 'studie', 'https://pubmed.ncbi.nlm.nih.gov/29045418/'), true),
];
