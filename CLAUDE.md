# NFL Fantasy Draft Board

Tierbasiertes, vertikales Draft Board für NFL Fantasy Football. Läuft rein im Browser,
kein Backend: alle Daten liegen in IndexedDB, nichts wird hochgeladen.

Fachliche Beschreibung und Bedienung stehen im [README](README.md) — diese Datei sammelt
nur, was beim Arbeiten am Code wichtig ist.

## Befehle

```bash
npm run dev      # Vite auf Port 5180
npm run build    # tsc -b && vite build
npx tsc -b       # nur Typecheck
```

Es gibt keine Testsuite. Änderungen werden im Browser gegen die echten Daten geprüft
(`public/seed/…xlsx` wird beim ersten Start eingelesen, 447 Spieler).

## Aufbau

| Datei | Rolle |
| --- | --- |
| `src/App.tsx` | Gesamter App-State, Persistenz-Anbindung, drei Tabs (Board / Draft / Quellen) |
| `src/lib/parse.ts` | Excel- und CSV-Import: Kopfzeile finden, Blöcke trennen, Position erkennen |
| `src/lib/board.ts` | Aktive Quellen zusammenführen, Ränge vergeben, Filter |
| `src/lib/draft.ts` | Snake-Reihenfolge, Pick-Nummern, Draft-Status |
| `src/lib/draftGrade.ts` | Auswertung der Teams anhand der Board-Rangfolge |
| `src/lib/useDragDrop.ts` | Drag & Drop über Pointer-Events (nicht HTML5-DnD) |
| `src/lib/tiers.ts` | Tier-Spalten: Zeilen, Lücken, Platzieren, Migration |
| `src/lib/db.ts` | IndexedDB-Wrapper, ein Objekt unter dem Schlüssel `app` |

## Dinge, die man leicht kaputt macht

- **Spielerschlüssel** (`playerKey` in `parse.ts`) ist `normalisierterName|Position`. Daran
  hängen Tier-Zuordnung, Favoriten, Handcuff-Labels und Draft-Picks. Ändert sich die
  Normalisierung, verlieren bestehende Boards ihre Zuordnungen.
- **Tier-Spalten** (`Tier.columns`) halten je Position ein Array, in dem `null` einen bewusst
  freigelassenen Platz bedeutet. Der Index ist die Zeile. Lücken dürfen beim Entfernen *nicht*
  zusammenrutschen, sonst verliert der Nutzer seine Zeilenausrichtung. Nur nachlaufende
  `null` werden getrimmt.
- **Ränge** (`RB1`, `WR2`) folgen der Board-Reihenfolge — Tier für Tier, darin zeilenweise
  von oben (`tierKeys`) — und *nicht* der Projektion. Lücken zählen nicht mit. Siehe
  `buildBoard` in `board.ts`.
- **Drag & Drop** läuft über Pointer-Events. Mit der Maus zieht die ganze Karte, mit dem
  Finger nur das Positionsbadge (`[data-drag-handle]`). Bekommt die Karte wieder
  `touch-action: none`, lässt sich das Board auf dem Handy nicht mehr scrollen.
- **Mehrere Tabellenblätter**: Fantasy-Sheets stellen oft mehrere Tabellen nebeneinander,
  getrennt durch Leerspalten. `splitBlocks` zerlegt das. Blocküberschriften wie
  „WR and TE COMBINED“ dürfen die Position *nicht* festlegen — sonst landen TEs als WR im
  Board.
- **State-Migration**: `AppState` wird beim Laden mit `EMPTY_STATE` gemerged. Neue Felder
  brauchen dort einen Default, sonst laufen ältere Stände auf `undefined`.

## Konventionen

- Oberfläche und Kommentare auf Deutsch, Bezeichner auf Englisch.
- Kommentare erklären das *Warum*, nicht das Was — sparsam einsetzen.
- Kein State-Management-Framework: ein `useState` in `App.tsx`, Änderungen über `patch()`.
- Positionsfarben und Layout-Tokens stehen als CSS-Variablen in `src/styles.css`.
