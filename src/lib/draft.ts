import type { Draft, DraftedInfo, DraftTeam } from '../types'

const id = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`

export function createDraft(
  name: string,
  teamCount: number,
  rounds: number,
  snake: boolean,
  /** eigener Draft-Platz, 1-basiert; 0 = kein eigenes Team */
  mySlot = 0,
): Draft {
  const teams: DraftTeam[] = Array.from({ length: teamCount }, (_, i) => ({
    id: id('team'),
    name: `Team ${i + 1}`,
  }))
  return {
    id: id('draft'),
    name: name.trim() || 'Neuer Draft',
    createdAt: Date.now(),
    teams,
    rounds,
    snake,
    myTeamId: teams[mySlot - 1]?.id ?? null,
    picks: Array<string | null>(teamCount * rounds).fill(null),
  }
}

/**
 * Position innerhalb der Runde -> Spaltenindex.
 * Bei Snake läuft jede zweite Runde rückwärts; die Umrechnung ist symmetrisch,
 * also gilt dieselbe Funktion auch für den umgekehrten Weg.
 */
export function flip(pos: number, teamCount: number, round: number, snake: boolean): number {
  return snake && round % 2 === 1 ? teamCount - 1 - pos : pos
}

/** Fortlaufende Pick-Nummer für eine Zelle (Runde, Spalte). */
export function pickIndexAt(draft: Draft, round: number, teamIndex: number): number {
  const t = draft.teams.length
  return round * t + flip(teamIndex, t, round, draft.snake)
}

/** Zelle (Runde, Spalte) für eine fortlaufende Pick-Nummer. */
export function cellOfPick(draft: Draft, index: number): { round: number; teamIndex: number; posInRound: number } {
  const t = draft.teams.length
  const round = Math.floor(index / t)
  const posInRound = index % t
  return { round, teamIndex: flip(posInRound, t, round, draft.snake), posInRound }
}

/** Sleeper-Schreibweise: Runde.PositionInDerRunde, z. B. "2.12" */
export function pickLabel(draft: Draft, index: number): string {
  const { round, posInRound } = cellOfPick(draft, index)
  return `${round + 1}.${posInRound + 1}`
}

/** Nächster offener Pick in der Reihenfolge, -1 wenn der Draft durch ist. */
export function currentPickIndex(draft: Draft): number {
  return draft.picks.findIndex((p) => p === null)
}

export function madePicks(draft: Draft): number {
  return draft.picks.reduce((n, p) => n + (p ? 1 : 0), 0)
}

/** Jeder Pick vergeben — der Draft ist durch. */
export function isComplete(draft: Draft): boolean {
  return draft.picks.length > 0 && draft.picks.every((p) => p !== null)
}

/** playerKey -> wo der Spieler gelandet ist. */
export function draftedMap(draft: Draft | null): Map<string, DraftedInfo> {
  const out = new Map<string, DraftedInfo>()
  if (!draft) return out
  draft.picks.forEach((key, i) => {
    if (!key) return
    const { teamIndex } = cellOfPick(draft, i)
    const team = draft.teams[teamIndex]
    out.set(key, {
      teamName: team?.name ?? '?',
      label: pickLabel(draft, i),
      isMine: !!team && team.id === draft.myTeamId,
    })
  })
  return out
}

/** Setzt einen Spieler auf einen Pick; entfernt ihn zuvor von jedem anderen Pick. */
export function setPick(draft: Draft, index: number, playerKey: string | null): Draft {
  const picks = draft.picks.map((p) => (playerKey && p === playerKey ? null : p))
  picks[index] = playerKey
  return { ...draft, picks }
}

/** Spieler eines Teams in Pick-Reihenfolge. */
export function teamRoster(draft: Draft, teamIndex: number): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = []
  draft.picks.forEach((key, i) => {
    if (!key) return
    if (cellOfPick(draft, i).teamIndex === teamIndex) out.push({ key, label: pickLabel(draft, i) })
  })
  return out
}
