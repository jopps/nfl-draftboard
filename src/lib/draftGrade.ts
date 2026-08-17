import type { BoardPlayer, Draft, DraftTeam, Position } from '../types'
import { POSITIONS } from '../types'
import { cellOfPick, pickLabel } from './draft'

export interface GradedPick {
  player: BoardPlayer
  /** fortlaufende Pick-Nummer, 1-basiert */
  pickNo: number
  label: string
  /** Board-Rang minus Pick-Nummer: positiv = später geholt als er auf meiner Liste steht */
  value: number
}

export interface TeamGrade {
  team: DraftTeam
  teamIndex: number
  picks: GradedPick[]
  /** unbekannt = Spieler steckt in keiner aktiven Quelle mehr */
  unknown: number
  /** Durchschnittlicher Board-Rang des Rosters, kleiner ist besser */
  avgRank: number | null
  /** Ø Board-Rang der fünf besten Picks — zeigt die Stärke der Roster-Spitze */
  topAvg: number | null
  /** Summe der Value über alle Picks */
  value: number
  /** Platzierung, bei Gleichstand geteilt */
  place: number
  points: number
  byPos: Record<Position, number>
  best: GradedPick | null
  reach: GradedPick | null
}

/**
 * Bewertet den Draft ausschliesslich anhand der eigenen Board-Rangfolge:
 * wer die auf meiner Liste am höchsten stehenden Spieler eingesammelt hat,
 * steht vorne. Sortiert vom besten zum schwächsten Roster.
 */
export function gradeDraft(draft: Draft, playersByKey: Map<string, BoardPlayer>): TeamGrade[] {
  const grades: TeamGrade[] = draft.teams.map((team, teamIndex) => ({
    team,
    teamIndex,
    picks: [],
    unknown: 0,
    avgRank: null,
    topAvg: null,
    value: 0,
    place: 0,
    points: 0,
    byPos: { QB: 0, RB: 0, WR: 0, TE: 0 },
    best: null,
    reach: null,
  }))

  draft.picks.forEach((key, i) => {
    if (!key) return
    const g = grades[cellOfPick(draft, i).teamIndex]
    if (!g) return
    const player = playersByKey.get(key)
    if (!player) {
      g.unknown++
      return
    }
    const pick: GradedPick = {
      player,
      pickNo: i + 1,
      label: pickLabel(draft, i),
      value: player.overallRank - (i + 1),
    }
    g.picks.push(pick)
    g.value += pick.value
    g.points += player.points ?? 0
    g.byPos[player.pos]++
    if (!g.best || pick.value > g.best.value) g.best = pick
    if (!g.reach || pick.value < g.reach.value) g.reach = pick
  })

  const TOP = 5
  for (const g of grades) {
    if (!g.picks.length) continue
    g.avgRank = g.picks.reduce((s, p) => s + p.player.overallRank, 0) / g.picks.length
    const top = [...g.picks].sort((a, b) => a.player.overallRank - b.player.overallRank).slice(0, TOP)
    g.topAvg = top.reduce((s, p) => s + p.player.overallRank, 0) / top.length
  }

  // bester Ø-Board-Rang zuerst, Gleichstand über die Roster-Spitze; Teams ohne Picks ans Ende
  const sorted = grades.sort((a, b) => {
    if (a.avgRank === null && b.avgRank === null) return a.teamIndex - b.teamIndex
    if (a.avgRank === null) return 1
    if (b.avgRank === null) return -1
    return a.avgRank - b.avgRank || (a.topAvg ?? 0) - (b.topAvg ?? 0)
  })

  // Gleichstand teilt sich den Platz — sonst täuscht die Reihenfolge Genauigkeit vor
  const same = (a: TeamGrade, b: TeamGrade) =>
    a.avgRank !== null && b.avgRank !== null &&
    Math.abs(a.avgRank - b.avgRank) < 1e-9 &&
    Math.abs((a.topAvg ?? 0) - (b.topAvg ?? 0)) < 1e-9

  sorted.forEach((g, i) => {
    g.place = i > 0 && same(g, sorted[i - 1]) ? sorted[i - 1].place : i + 1
  })

  return sorted
}

/** Wie viele Spieler auf einer Position insgesamt weg sind — für den Kontext im Kopf. */
export function positionRun(grades: TeamGrade[]): Record<Position, number> {
  const out: Record<Position, number> = { QB: 0, RB: 0, WR: 0, TE: 0 }
  for (const g of grades) for (const pos of POSITIONS) out[pos] += g.byPos[pos]
  return out
}
