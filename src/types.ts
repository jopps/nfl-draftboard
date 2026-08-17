export type Position = 'QB' | 'RB' | 'WR' | 'TE'

export const POSITIONS: Position[] = ['QB', 'RB', 'WR', 'TE']

export const POSITION_LABEL: Record<Position, string> = {
  QB: 'Quarterback',
  RB: 'Running Back',
  WR: 'Wide Receiver',
  TE: 'Tight End',
}

/** Eine Zeile, wie sie aus einem Sheet gelesen und normalisiert wurde. */
export interface ParsedPlayer {
  key: string // normalisierter Schlüssel: name|pos — quellenübergreifend stabil
  name: string
  team: string
  pos: Position
  bye: number | null
  ppr: number | null
  half: number | null
  std: number | null
  posRank: number | null // Rang innerhalb der Quelle, falls die Datei einen mitliefert
}

/** Ein einzelnes Tabellenblatt einer hochgeladenen Datei. */
export interface SourceSheet {
  name: string
  enabled: boolean
  columns: string[]
  rows: (string | number | null)[][] // Rohdaten für die Vorschau
  players: ParsedPlayer[]
  note?: string // warum ein Sheet ggf. nichts hergibt
}

/** Eine hochgeladene Datei. */
export interface Source {
  id: string
  fileName: string
  addedAt: number
  active: boolean
  sheets: SourceSheet[]
}

export interface Tier {
  id: string
  label: string
  color: string
  /**
   * Je Position eine Spalte. Der Index ist die Zeile im Tier, `null` ein bewusst
   * freigelassener Platz — so lässt sich ein Spieler auf Zeile 3 setzen, auch wenn
   * darüber noch niemand liegt.
   */
  columns: Record<Position, (string | null)[]>
}

export interface PlayerMeta {
  favorite?: boolean
  handcuff?: boolean
  note?: string
}

export type Scoring = 'ppr' | 'half' | 'std'

export interface DraftTeam {
  id: string
  name: string
}

export interface Draft {
  id: string
  name: string
  createdAt: number
  teams: DraftTeam[]
  rounds: number
  /** Snake: jede zweite Runde läuft rückwärts */
  snake: boolean
  myTeamId: string | null
  /** Länge = teams.length * rounds, Index = fortlaufende Pick-Nummer, Wert = ParsedPlayer.key */
  picks: (string | null)[]
}

export interface Settings {
  scoring: Scoring
  showPool: boolean
  /** Gedraftete Spieler im Tier-Board ausblenden statt durchstreichen */
  hideDrafted: boolean
  showDraftPlayers: boolean
}

export interface AppState {
  sources: Source[]
  tiers: Tier[]
  meta: Record<string, PlayerMeta>
  settings: Settings
  seedLoaded: boolean
  drafts: Draft[]
  activeDraftId: string | null
}

/** Wo ein Spieler im aktiven Draft gelandet ist. */
export interface DraftedInfo {
  teamName: string
  label: string
  isMine: boolean
}

/** Ein Spieler, wie er im Board dargestellt wird: über alle aktiven Quellen zusammengeführt. */
export interface BoardPlayer extends ParsedPlayer {
  points: number | null // gemäss aktivem Scoring
  sourceCount: number
  sourceNames: string[]
  overallRank: number
  positionRank: number
  meta: PlayerMeta
  tierId: string | null
  drafted: DraftedInfo | null
}

export const TIER_COLORS = [
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#eab308',
  '#84cc16',
  '#22c55e',
  '#14b8a6',
  '#06b6d4',
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#d946ef',
  '#ec4899',
  '#64748b',
]
