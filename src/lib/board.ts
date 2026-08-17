import type { AppState, BoardPlayer, ParsedPlayer, Position, Scoring, Source, Tier } from '../types'
import { draftedMap } from './draft'
import { sourcePlayers } from './parse'
import { emptyColumns, tierKeys } from './tiers'

function score(p: ParsedPlayer, scoring: Scoring): number | null {
  const v = scoring === 'ppr' ? p.ppr : scoring === 'half' ? p.half : p.std
  return v ?? p.std ?? p.ppr ?? p.half
}

/**
 * Führt alle aktiven Quellen zu einer Liste zusammen. Kommt ein Spieler in
 * mehreren Quellen vor, wird der Punkte-Mittelwert gebildet (Konsens).
 */
export function buildBoard(state: AppState): BoardPlayer[] {
  const byKey = new Map<string, { base: ParsedPlayer; points: number[]; sources: string[] }>()

  for (const source of state.sources) {
    if (!source.active) continue
    for (const p of sourcePlayers(source)) {
      let entry = byKey.get(p.key)
      if (!entry) {
        entry = { base: p, points: [], sources: [] }
        byKey.set(p.key, entry)
      } else {
        entry.base = {
          ...entry.base,
          team: entry.base.team || p.team,
          bye: entry.base.bye ?? p.bye,
        }
      }
      const s = score(p, state.settings.scoring)
      if (s !== null) entry.points.push(s)
      entry.sources.push(source.fileName)
    }
  }

  const tierOf = new Map<string, string>()
  for (const tier of state.tiers) for (const id of tierKeys(tier)) tierOf.set(id, tier.id)

  const drafted = draftedMap(state.drafts.find((d) => d.id === state.activeDraftId) ?? null)

  const players: BoardPlayer[] = [...byKey.values()].map((e) => ({
    ...e.base,
    points: e.points.length ? e.points.reduce((a, b) => a + b, 0) / e.points.length : null,
    sourceCount: e.sources.length,
    sourceNames: e.sources,
    overallRank: 0,
    positionRank: 0,
    meta: state.meta[e.base.key] ?? {},
    tierId: tierOf.get(e.base.key) ?? null,
    drafted: drafted.get(e.base.key) ?? null,
  }))

  // Rangfolge ist das eigene Board: Tier für Tier, darin zeilenweise von oben.
  // Wer noch in keinem Tier liegt, hängt danach — nach Punkten sortiert.
  const boardOrder = new Map<string, number>()
  let n = 0
  for (const tier of state.tiers) {
    for (const key of tierKeys(tier)) if (!boardOrder.has(key)) boardOrder.set(key, n++)
  }

  players.sort((a, b) => {
    const ai = boardOrder.get(a.key)
    const bi = boardOrder.get(b.key)
    if (ai !== undefined && bi !== undefined) return ai - bi
    if (ai !== undefined) return -1
    if (bi !== undefined) return 1
    return (b.points ?? -Infinity) - (a.points ?? -Infinity) || a.name.localeCompare(b.name)
  })

  const posCounter: Record<string, number> = {}
  players.forEach((p, i) => {
    p.overallRank = i + 1
    posCounter[p.pos] = (posCounter[p.pos] ?? 0) + 1
    p.positionRank = posCounter[p.pos]
  })

  return players
}

export interface Filters {
  positions: Position[]
  search: string
  favoritesOnly: boolean
  handcuffsOnly: boolean
  hideDrafted: boolean
}

export function applyFilters(players: BoardPlayer[], f: Filters): BoardPlayer[] {
  const q = f.search.trim().toLowerCase()
  return players.filter((p) => {
    if (f.positions.length && !f.positions.includes(p.pos)) return false
    if (f.favoritesOnly && !p.meta.favorite) return false
    if (f.handcuffsOnly && !p.meta.handcuff) return false
    if (f.hideDrafted && p.drafted) return false
    if (q && !p.name.toLowerCase().includes(q) && !p.team.toLowerCase().includes(q)) return false
    return true
  })
}

export function newTier(index: number, colors: string[]): Tier {
  return {
    id: `tier_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    label: `Tier ${index + 1}`,
    color: colors[index % colors.length],
    columns: emptyColumns(),
  }
}

/** Anzahl Spieler, die eine Quelle aktuell beisteuert. */
export function sourceStats(source: Source): { players: number; byPos: Record<string, number> } {
  const players = sourcePlayers(source)
  const byPos: Record<string, number> = {}
  for (const p of players) byPos[p.pos] = (byPos[p.pos] ?? 0) + 1
  return { players: players.length, byPos }
}
