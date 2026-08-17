import type { Position, Tier } from '../types'
import { POSITIONS } from '../types'

export type TierColumns = Record<Position, (string | null)[]>

export function emptyColumns(): TierColumns {
  return { QB: [], RB: [], WR: [], TE: [] }
}

/** Die Position steckt im Spielerschlüssel: "name|POS". */
export function posOfKey(key: string): Position | null {
  const p = key.split('|')[1] as Position
  return POSITIONS.includes(p) ? p : null
}

function trim(col: (string | null)[]): (string | null)[] {
  const out = [...col]
  while (out.length && out[out.length - 1] === null) out.pop()
  return out
}

/** Ältere Stände hielten eine flache Liste pro Tier — in Spalten überführen. */
export function migrateTier(t: Tier & { playerIds?: string[] }): Tier {
  if (t.columns) return { ...t, columns: { ...emptyColumns(), ...t.columns } }
  const columns = emptyColumns()
  for (const key of t.playerIds ?? []) {
    const pos = posOfKey(key)
    if (pos) columns[pos].push(key)
  }
  const { playerIds: _drop, ...rest } = t
  return { ...rest, columns }
}

/** Anzahl Zeilen, die das Tier belegt (längste Spalte). */
export function tierRows(tier: Tier): number {
  return Math.max(0, ...POSITIONS.map((p) => tier.columns[p].length))
}

/**
 * Alle Spieler eines Tiers in Board-Reihenfolge: zeilenweise von oben,
 * innerhalb einer Zeile QB → RB → WR → TE.
 */
export function tierKeys(tier: Tier): string[] {
  const out: string[] = []
  const rows = tierRows(tier)
  for (let r = 0; r < rows; r++) {
    for (const pos of POSITIONS) {
      const key = tier.columns[pos][r]
      if (key) out.push(key)
    }
  }
  return out
}

export function tierCount(tier: Tier): number {
  return tierKeys(tier).length
}

/** Entfernt einen Spieler aus allen Tiers — der Platz bleibt als Lücke bestehen. */
export function removeFromTiers(tiers: Tier[], key: string): Tier[] {
  return tiers.map((t) => {
    let touched = false
    const columns = { ...t.columns }
    for (const pos of POSITIONS) {
      if (!columns[pos].includes(key)) continue
      touched = true
      columns[pos] = trim(columns[pos].map((k) => (k === key ? null : k)))
    }
    return touched ? { ...t, columns } : t
  })
}

/**
 * Setzt einen Spieler in die Spalte seiner Position.
 * `row === null` hängt ihn unten an; ist die Zeile frei, landet er genau dort;
 * ist sie belegt, rutscht der Rest der Spalte nach unten.
 */
export function placeInTier(tier: Tier, key: string, row: number | null): Tier {
  const pos = posOfKey(key)
  if (!pos) return tier

  const col = [...tier.columns[pos]]
  if (row === null) {
    col.push(key)
  } else if (row >= col.length) {
    while (col.length < row) col.push(null)
    col.push(key)
  } else if (col[row] === null) {
    col[row] = key
  } else {
    col.splice(row, 0, key)
  }

  return { ...tier, columns: { ...tier.columns, [pos]: trim(col) } }
}
