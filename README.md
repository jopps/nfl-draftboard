# NFL Fantasy Draft Board 2026

Tierbasiertes, vertikales Draft Board. Läuft komplett lokal im Browser — alle Daten
liegen in IndexedDB, nichts wird hochgeladen.

## Starten

```bash
npm install
npm run dev
```

→ http://localhost:5180

## Board

- **Tiers** sind reine Trennlinien mit Beschriftung. `+ Tier hinzufügen` am Ende des Boards
  legt ein weiteres an. Farbe über das Quadrat links, Reihenfolge über ↑ ↓, Löschen über ✕
  (Spieler wandern zurück in den Pool).
- **Spieler zuordnen** per Drag & Drop aus dem Pool rechts — oder über das kleine
  Auswahlfeld auf der Karte. Innerhalb eines Tiers lässt sich die Reihenfolge frei ziehen;
  eine blaue Marke zeigt die Einfügestelle. Zurück in den Pool: Karte nach rechts ziehen.
- **♥ Favorit** und **HC** (Handcuff-Label, nur bei Running Backs) direkt auf der Karte.
- **Positionsspalten**: Innerhalb eines Tiers stehen QB, RB, WR und TE in eigenen Spalten
  nebeneinander, pro Zeile also höchstens ein Spieler je Position. Der Positionsfilter
  bestimmt, welche Spalten gezeigt werden.
- **Freie Plätze**: Jede Zeile ist ein eigener Platz. Du kannst einen Spieler gezielt auf
  Zeile 3 setzen, auch wenn darüber noch niemand liegt — die Lücken bleiben stehen, damit
  Zeilen über die Positionen hinweg auf einer Linie liegen. Beim Ziehen werden alle freien
  Plätze sichtbar und ein paar Reservezeilen zusätzlich angeboten.
- **Filter** nach QB / RB / WR / TE, Freitextsuche über Name und Team, sowie
  „nur Favoriten“ / „nur Handcuffs“. Tiers zeigen dann, wie viele Spieler ausgeblendet sind.
- Tier-Zuordnungen, Favoriten und Labels hängen am Spieler, nicht an der Datei — ein
  Dateiwechsel wirft die Board-Arbeit also nicht weg.

### Auf dem Handy

Die Positionsspalten brechen bei schmalen Schirmen auf zwei Spalten um (QB/RB, darunter
WR/TE) und auf sehr schmalen auf eine — die Karten bleiben dabei lesbar breit, lange Namen
brechen um statt abgeschnitten zu werden. Der Pool rutscht unter das Board statt daneben
und lässt sich einklappen.

Zum **Verschieben per Finger** greifst du die Karte am Positionsbadge links (`RB1`); der
Rest der Karte bleibt zum Scrollen frei. Alternativ funktioniert überall das Auswahlfeld
„Tier zuweisen“ auf der Karte (hängt den Spieler unten an). Mit der Maus lässt sich
weiterhin die ganze Karte ziehen.

### Ablegen im Tier

Beim Ziehen entscheidet die **Zeile**, nicht die Spalte — der Spieler landet immer in der
Spalte seiner eigenen Position. Du darfst also über der WR-Spalte loslassen und ein RB geht
trotzdem in die RB-Spalte, in genau diese Zeile.

- Zeile frei → der Spieler landet exakt dort, die Lücken darüber bleiben.
- Zeile belegt → der bisherige Spieler und alles darunter rutschen eine Zeile nach unten.
- Spieler weggezogen → sein Platz bleibt als Lücke stehen, nichts rutscht nach.

Die Positionsränge zählen nur echte Spieler: liegt der einzige RB eines Tiers auf Zeile 3,
ist er trotzdem `RB1`.

### Positionsränge

`RB1`, `WR2` usw. folgen **deinem Board**, nicht der Projektion: Tier für Tier von oben nach
unten, innerhalb eines Tiers in der Reihenfolge, in der du die Karten gezogen hast. Ziehst
du einen RB über einen anderen, tauschen die Ränge sofort. Spieler, die noch in keinem Tier
liegen, kommen danach — untereinander nach Punkten sortiert.

## Draft

Unter **Draft** lassen sich beliebig viele Drafts anlegen, umbenennen und löschen. Beim
Anlegen werden Name, Teamzahl, Rundenzahl und Snake/Linear festgelegt; jeder neue Draft
startet leer. Ein Draft bleibt aktiv, auch wenn du zur Übersicht oder in einen anderen
Tab wechselst — die Übersicht markiert ihn mit „aktiv“.

**Das Board** zeigt Teams als Spalten und Runden als Zeilen, mit Sleeper-Nummerierung
(`1.1`, `2.12`, …). Bei Snake läuft jede zweite Runde rückwärts. Teamnamen sind direkt in
der Kopfzeile editierbar, der Stern markiert dein eigenes Team. Der laufende Pick ist
hervorgehoben und wird automatisch in den sichtbaren Bereich gescrollt.

**Picken** geht auf zwei Wegen, beide ohne Tippen:

- *Untere Spielerliste*: ein Klick auf einen Spieler vergibt ihn an den laufenden Pick.
  Die Liste ist nach deinen Tiers in Spalten gruppiert, gedraftete Spieler sind
  durchgestrichen. Die Liste lässt sich ausblenden — dann ist nur das Board zu sehen.
- *Zelle anklicken*: öffnet die Spielerauswahl für genau diesen Pick, ebenfalls nach Tiers
  gruppiert und komplett durchklickbar. Das Suchfeld ist optional; Enter übernimmt den
  ersten Treffer. Ein belegter Pick lässt sich hier auch wieder leeren.

`↩ Rückgängig` nimmt den letzten Pick zurück.

**Dein Team** legst du beim Anlegen über „Mein Platz“ fest oder jederzeit in der Draft-Leiste
unter „Mein Team“ (alternativ über den Stern in der Teamspalte). Deine Spalte wird dann
hervorgehoben.

**Abgeschlossen**: Sobald jeder Pick vergeben ist, gilt der Draft als abgeschlossen — die
Übersicht zeigt das an der Karte, die Draft-Leiste im Kopf, und die Auswertung geht einmal
automatisch auf.

### Auswertung

Der Knopf `Auswertung` öffnet ein Ranking aller Teams, berechnet **allein aus deiner
Board-Reihenfolge**:

- **Ø Rang** — durchschnittlicher Rang der gedrafteten Spieler auf deiner Liste, kleiner ist
  besser. Das ist das Sortierkriterium.
- **Spitze** — derselbe Wert nur über die fünf besten Picks; dient zugleich als Tiebreak.
- **Punkte**, Positionsverteilung und der **beste Pick** (grösster Abstand zwischen Board-Rang
  und Pick-Nummer) je Team.

Hast du dein Team markiert, steht oben deine **Platzierung** samt komplettem Roster in
Pick-Reihenfolge. Bei exaktem Gleichstand wird der Platz geteilt ausgewiesen.

Eine Einschränkung, die die Tabelle selbst nennt: Picken alle Teams strikt nach deiner Liste,
liegen sie zwangsläufig nahezu gleichauf — aussagekräftig wird die Auswertung erst, wenn die
Gegner davon abweichen.

**Im Tier-Board** (Tab „Board“) erscheinen gedraftete Spieler ausgegraut und durchgestrichen,
mit Pick-Nummer und Team, das sie geholt hat — du siehst also live, wie deine Tiers
leerlaufen. Der Schalter `Gedraftete ausblenden` in der Filterleiste blendet sie stattdessen
ganz aus.

## Quellen

Unter **Quellen** lassen sich `.xlsx`, `.xls` und `.csv` hinzufügen, ersetzen, löschen und
einzeln aktiv/inaktiv schalten. Das Board zeigt immer nur die aktiven Listen. Über
`Daten ansehen` sind Rohdaten und erkannte Spieler pro Tabellenblatt einsehbar.

Kommt ein Spieler in mehreren aktiven Quellen vor, bildet das Board den **Mittelwert**
der Punkte (Badge `2×` auf der Karte, Tooltip nennt die Quellen). Zugeordnet wird über
einen normalisierten Namen, damit `C.J. Stroud` / `CJ Stroud` und
`Marvin Harrison Jr.` / `Marvin Harrison` denselben Spieler treffen.

### Wie Dateien gelesen werden

Der Parser sucht in jedem Blatt die Kopfzeile und erkennt Spalten wie `Player`, `TM`,
`Pos`, `Bye`, `FPS`, `PPR`, `HALF`, `POS RK`. Er kommt auch mit Blättern zurecht, die
mehrere Tabellen nebeneinander stellen (durch Leerspalten getrennt) — wie die
Fantasy-Footballers-Projektionen.

Beim Import werden die passenden Blätter automatisch aktiviert: Gibt es je ein Blatt pro
Position (`QB`, `RB`, `WR`, `TE`), werden genau diese genommen, sonst das Blatt mit den
meisten Spielern. Die Auswahl lässt sich pro Blatt jederzeit ändern.

Als Startdatensatz liegt `public/seed/2026-FFB-Projections-0805-1.xlsx` bei (447 Spieler:
69 QB, 108 RB, 183 WR, 87 TE). Sie wird beim allerersten Start einmalig eingelesen.

## Scoring

Oben rechts umschaltbar zwischen PPR (Standard), Half-PPR und Standard. Punkte und
Positionsränge werden daraufhin neu berechnet.
