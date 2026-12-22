# SPDX-License-Identifier: MPL-2.0
# Schreibt die im Spiel genutzten Einzelproben, die es auf der Hoerseite nicht einzeln gab: Radklack (Rad C) und Marimbastaebe.
# Aufruf: python3 ausgabe.py <zielordner>
import sys, numpy as np, synth as S
from synth import *
from runde2 import schreibe
z=sys.argv[1]; S.R=np.random.default_rng(5)
for i in range(8):
    y=raum(filt(zunge('C'),'highpass',70),.35,.10); print('zapfen',schreibe(y,f'{z}/zapfen-{i+1}',-22))
for i,n in enumerate(['C4','C5','C6']):
    y=raum(filt(marimba(hz(n),1.2),'highpass',70),.5,.08); print('stab',n,schreibe(y,f'{z}/stab-{i+1}',-19))
