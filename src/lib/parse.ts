import * as XLSX from 'xlsx'
import type { ParsedPlayer, Position, Source, SourceSheet } from '../types'

/* ------------------------------------------------------------------ *
 * Spaltenerkennung
 * ------------------------------------------------------------------ */

const ALIASES = {
  name: ['player', 'name', 'spieler', 'overall player', 'quarterback', 'running back', 'wide receiver', 'tight end', 'wr and te combined', 'full name'],
  team: ['tm', 'team', 'nfl team', 'tm.'],
  pos: ['pos', 'position', 'pos.'],
  bye: ['bye', 'bye week', 'byeweek', 'bw'],
  ppr: ['ppr', 'fpts ppr', 'pts ppr', 'points ppr', 'full ppr'],
  half: ['half', 'half ppr', 'halfppr', 'hppr', '0.5 ppr'],
  std: ['fps', 'fpts', 'fantasy points', 'points', 'pts', 'proj', 'projection', 'projected points', 'standard', 'std'],
  posRank: ['pos rk', 'posrank', 'pos rank', 'positional rank'],
  rank: ['rk', 'rank', 'rang', 'ovr rk', 'overall rank', 'ovr rank', '#'],
} as const

type Field = keyof typeof ALIASES

const norm = (v: unknown) =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()

function fieldOf(header: unknown): Field | null {
  const h = norm(header)
  if (!h) return null
  // exakte Treffer haben Vorrang vor Teiltreffern ("FPS" vor "AUC$")
  for (const f of Object.keys(ALIASES) as Field[]) {
    if ((ALIASES[f] as readonly string[]).includes(h)) return f
  }
  return null
}

/** Header-Zeile suchen: die Zeile in den ersten 12, die am meisten bekannte Spalten trifft. */
function findHeaderRow(rows: unknown[][]): number {
  let best = -1
  let bestScore = 0
  for (let i = 0; i < Math.min(12, rows.length); i++) {
    const row = rows[i] ?? []
    let score = 0
    for (const cell of row) if (fieldOf(cell)) score++
    // eine Header-Zeile braucht mindestens einen Namen
    const hasName = row.some((c) => fieldOf(c) === 'name')
    if (hasName && score > bestScore) {
      bestScore = score
      best = i
    }
  }
  return best
}

/* ------------------------------------------------------------------ *
 * Blöcke: viele Fantasy-Sheets legen mehrere Tabellen nebeneinander,
 * getrennt durch leere Spalten.
 * ------------------------------------------------------------------ */

interface Block {
  from: number
  to: number // exklusiv
  cols: Partial<Record<Field, number>>
  headerName: string
}

function splitBlocks(header: unknown[]): Block[] {
  // 1. an leeren Header-Spalten in Segmente teilen
  const segments: [number, number][] = []
  let start: number | null = null
  for (let c = 0; c <= header.length; c++) {
    const empty = c === header.length || !norm(header[c])
    if (empty) {
      if (start !== null) segments.push([start, c])
      start = null
    } else if (start === null) {
      start = c
    }
  }

  // 2. innerhalb eines Segments an weiteren Namensspalten teilen
  const blocks: Block[] = []
  for (const [segFrom, segTo] of segments) {
    const nameCols: number[] = []
    for (let c = segFrom; c < segTo; c++) if (fieldOf(header[c]) === 'name') nameCols.push(c)
    if (nameCols.length === 0) continue

    for (let i = 0; i < nameCols.length; i++) {
      // Blockstart: eine Rangspalte direkt links vom Namen gehört noch dazu
      let from = i === 0 ? segFrom : nameCols[i]
      if (i > 0 && fieldOf(header[nameCols[i] - 1]) === 'rank') from = nameCols[i] - 1
      const to = i === nameCols.length - 1 ? segTo : nameCols[i + 1]

      const cols: Partial<Record<Field, number>> = {}
      for (let c = from; c < to; c++) {
        const f = fieldOf(header[c])
        if (f && cols[f] === undefined) cols[f] = c
      }
      if (cols.name === undefined) continue
      blocks.push({ from, to, cols, headerName: String(header[nameCols[i]] ?? '') })
    }
  }
  return blocks
}

/* ------------------------------------------------------------------ *
 * Positionen
 * ------------------------------------------------------------------ */

const POS_FROM_TEXT: [RegExp, Position][] = [
  [/^qb|quarterback/i, 'QB'],
  [/^rb|running ?back|halfback/i, 'RB'],
  [/^wr|wide ?receiver|receiver/i, 'WR'],
  [/^te|tight ?end/i, 'TE'],
]

function posFromText(v: unknown): Position | null {
  const s = String(v ?? '').trim()
  if (!s) return null
  for (const [re, p] of POS_FROM_TEXT) if (re.test(s)) return p
  return null
}

const POSITION_WORDS: Record<Position, string> = {
  QB: 'quarterbacks?',
  RB: 'running ?backs?',
  WR: 'wide ?receivers?',
  TE: 'tight ?ends?',
}

/**
 * Position aus einer Blocküberschrift — aber nur, wenn sie eindeutig ist.
 * "WR and TE COMBINED" nennt zwei Positionen und darf den Block nicht festlegen.
 */
function blockPosFromHeader(v: unknown): Position | null {
  const s = String(v ?? '')
  const hits = new Set<Position>()
  for (const p of Object.keys(POSITION_WORDS) as Position[]) {
    if (new RegExp(`\\b(${p}|${POSITION_WORDS[p]})\\b`, 'i').test(s)) hits.add(p)
  }
  if (hits.size > 1) return null
  return posFromText(s)
}

/** "WR12" -> { pos: 'WR', rank: 12 } */
function parsePosRank(v: unknown): { pos: Position | null; rank: number | null } {
  const s = String(v ?? '').trim()
  const m = /^([A-Za-z]+)\s*(\d+)$/.exec(s)
  if (!m) return { pos: posFromText(s), rank: null }
  return { pos: posFromText(m[1]), rank: Number(m[2]) }
}

const TEAM_FIX: Record<string, string> = {
  JAC: 'JAX', WAS: 'WSH', LA: 'LAR', STL: 'LAR', OAK: 'LV', SD: 'LAC', ARZ: 'ARI', BLT: 'BAL', CLV: 'CLE', HST: 'HOU',
}

const NAME_SUFFIX = /\s+(jr|sr|ii|iii|iv|v)$/i

/** Quellenübergreifend stabiler Schlüssel: "C.J. Stroud" und "CJ Stroud" landen beim selben Spieler. */
export function playerKey(name: string, pos: Position): string {
  const n = name
    .toLowerCase()
    .replace(/[.''`]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(NAME_SUFFIX, '')
    .trim()
  return `${n}|${pos}`
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  const cleaned = String(v).replace(/[^0-9.,\-]/g, '').replace(/,(?=\d{3}\b)/g, '')
  const n = Number(cleaned.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/* ------------------------------------------------------------------ *
 * Ein Sheet parsen
 * ------------------------------------------------------------------ */

const MAX_PREVIEW_ROWS = 400

function parseSheet(sheetName: string, rows: unknown[][]): SourceSheet {
  const headerIdx = findHeaderRow(rows)
  const empty = (note: string): SourceSheet => ({
    name: sheetName,
    enabled: false,
    columns: (rows[0] ?? []).map((c) => String(c ?? '')),
    rows: [],
    players: [],
    note,
  })

  if (headerIdx < 0) return empty('Keine Spalte "Player"/"Name" gefunden')

  const header = rows[headerIdx]
  const blocks = splitBlocks(header)
  if (blocks.length === 0) return empty('Keine auswertbare Tabelle gefunden')

  const sheetPos = posFromText(sheetName.trim().length <= 3 ? sheetName.trim() : '')
  const body = rows.slice(headerIdx + 1)

  const players: ParsedPlayer[] = []
  const seen = new Set<string>()

  for (const block of blocks) {
    const blockPos = blockPosFromHeader(block.headerName) ?? sheetPos

    for (const row of body) {
      const rawName = row[block.cols.name!]
      const name = String(rawName ?? '').trim()
      if (!name || /^\d+$/.test(name)) continue

      const prFromCol = block.cols.posRank !== undefined ? parsePosRank(row[block.cols.posRank]) : { pos: null, rank: null }
      // Zeilenbezogene Angaben ("WR12", Spalte "Pos") schlagen die Blockannahme
      const pos =
        prFromCol.pos ??
        (block.cols.pos !== undefined ? posFromText(row[block.cols.pos]) : null) ??
        blockPos
      if (!pos) continue

      const key = playerKey(name, pos)
      if (seen.has(key)) continue
      seen.add(key)

      const std = block.cols.std !== undefined ? num(row[block.cols.std]) : null
      const ppr = block.cols.ppr !== undefined ? num(row[block.cols.ppr]) : null
      const half = block.cols.half !== undefined ? num(row[block.cols.half]) : null
      const team = String(row[block.cols.team ?? -1] ?? '').trim().toUpperCase()

      players.push({
        key,
        name,
        team: TEAM_FIX[team] ?? team,
        pos,
        bye: block.cols.bye !== undefined ? num(row[block.cols.bye]) : null,
        // QBs haben in vielen Dateien nur eine Punktespalte — die gilt dann für alle Formate
        ppr: ppr ?? (pos === 'QB' ? std : null),
        half: half ?? (pos === 'QB' ? std : null),
        std,
        posRank: prFromCol.rank ?? (block.cols.rank !== undefined ? num(row[block.cols.rank]) : null),
      })
    }
  }

  const columns = header.map((c) => String(c ?? ''))
  return {
    name: sheetName,
    enabled: false,
    columns,
    rows: body.slice(0, MAX_PREVIEW_ROWS).map((r) => columns.map((_, i) => (r[i] ?? null) as string | number | null)),
    players,
    note: players.length === 0 ? 'Keine Position erkennbar (Spalte "Pos" oder Blattname QB/RB/WR/TE nötig)' : undefined,
  }
}

/* ------------------------------------------------------------------ *
 * Datei -> Source
 * ------------------------------------------------------------------ */

/**
 * Blätter automatisch aktivieren: Enthält die Datei je ein Blatt pro Position
 * (wie die Fantasy-Footballers-Projektionen), werden genau diese aktiviert.
 * Sonst das Blatt mit den meisten Spielern.
 */
function autoEnable(sheets: SourceSheet[]): void {
  const singlePos = sheets.filter((s) => {
    if (s.players.length < 5) return false
    const first = s.players[0].pos
    return s.players.every((p) => p.pos === first)
  })
  const covered = new Set(singlePos.map((s) => s.players[0].pos))

  if (covered.size >= 3) {
    // pro Position das Blatt mit den meisten Spielern
    for (const pos of covered) {
      const candidates = singlePos.filter((s) => s.players[0].pos === pos)
      candidates.sort((a, b) => {
        const aNamed = norm(a.name) === pos.toLowerCase() ? 1 : 0
        const bNamed = norm(b.name) === pos.toLowerCase() ? 1 : 0
        return bNamed - aNamed || b.players.length - a.players.length
      })
      candidates[0].enabled = true
    }
    return
  }

  const best = [...sheets].sort((a, b) => b.players.length - a.players.length)[0]
  if (best && best.players.length > 0) best.enabled = true
}

export async function parseFile(file: File): Promise<Source> {
  const isCsv = /\.csv$/i.test(file.name)
  const wb = isCsv
    ? XLSX.read(await file.text(), { type: 'string', raw: false })
    : XLSX.read(await file.arrayBuffer(), { type: 'array' })

  const sheets: SourceSheet[] = wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name]
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: null,
      blankrows: false,
      raw: true,
    })
    return parseSheet(name, rows)
  })

  autoEnable(sheets)

  return {
    id: `src_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    fileName: file.name,
    addedAt: Date.now(),
    active: true,
    sheets,
  }
}

/** Aktive Spieler einer Quelle (über alle aktivierten Blätter, dedupliziert). */
export function sourcePlayers(source: Source): ParsedPlayer[] {
  const out = new Map<string, ParsedPlayer>()
  for (const sheet of source.sheets) {
    if (!sheet.enabled) continue
    for (const p of sheet.players) {
      const existing = out.get(p.key)
      if (!existing) {
        out.set(p.key, p)
      } else {
        // fehlende Werte aus weiteren Blättern ergänzen
        out.set(p.key, {
          ...existing,
          team: existing.team || p.team,
          bye: existing.bye ?? p.bye,
          ppr: existing.ppr ?? p.ppr,
          half: existing.half ?? p.half,
          std: existing.std ?? p.std,
          posRank: existing.posRank ?? p.posRank,
        })
      }
    }
  }
  return [...out.values()]
}
