# HarmonyMaster · Ruota dei giri

Ruota 3D interattiva dei giri di accordi per compositori.

**Apri l'app:** https://superzep.github.io/HarmonyMaster/

- 10 giri famosi (asse del pop, anni '50, ii–V–I, cadenza andalusa, canone di Pachelbel, blues in 12 battute e altri) con storia e canzoni
- Ascolto in qualsiasi tonalità, con stili ritmici (pop, swing, rumba flamenca, barocco, shuffle…) e pianoforte campionato
- Laboratorio per costruire il proprio giro, con somiglianze e sostituzioni
- Guida alla melodia: note sicure, tensioni e note da evitare su ogni accordo
- "Rendilo meno scontato": varianti più audaci con indice di originalità
- Export MIDI (accordi, basso, batteria) per la tua DAW

## Struttura

- `index.html`: tutta l'app (HTML, CSS, JavaScript; Three.js r128 da cdnjs)
- `piano/`: campioni di pianoforte (raccolta tonejs-instruments)

## In locale

```
py -m http.server 8000
```

poi apri http://localhost:8000.
