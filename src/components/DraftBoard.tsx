import { useEffect, useMemo, useRef, useState } from 'react'
import type { BoardPlayer, Draft, Tier } from '../types'
import { POSITIONS } from '../types'
import { cellOfPick, currentPickIndex, pickIndexAt, pickLabel } from '../lib/draft'
import { tierKeys } from '../lib/tiers'

/** "Ja'Marr Chase" -> "J. Chase" — wie auf dem Sleeper-Board */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length < 2) return name
  return `${parts[0][0]}. ${parts.slice(1).join(' ')}`
}

interface Props {
  draft: Draft
  playersByKey: Map<string, BoardPlayer>
  onSetPick: (index: number, playerKey: string | null) => void
  onRenameTeam: (teamIndex: number, name: string) => void
  onSetMyTeam: (teamId: string | null) => void
  available: BoardPlayer[]
  tiers: Tier[]
}

export function DraftBoard({ draft, playersByKey, onSetPick, onRenameTeam, onSetMyTeam, available, tiers }: Props) {
  const [dialogPick, setDialogPick] = useState<number | null>(null)
  const current = currentPickIndex(draft)
  const currentCell = current >= 0 ? cellOfPick(draft, current) : null
  const boardRef = useRef<HTMLDivElement>(null)

  // laufenden Pick beim Öffnen und nach jedem Pick in den sichtbaren Bereich holen
  useEffect(() => {
    boardRef.current?.querySelector('.dcell.is-current')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [current])

  const rows = Array.from({ length: draft.rounds }, (_, r) => r)

  return (
    <div className="draft-board" ref={boardRef}>
      <div className="dgrid" style={{ '--cols': draft.teams.length } as React.CSSProperties}>
        <div className="dgrid-head">
          {draft.teams.map((t, i) => (
            <div key={t.id} className={`dteam${t.id === draft.myTeamId ? ' is-mine' : ''}`}>
              <button
                className={`mine-star${t.id === draft.myTeamId ? ' on' : ''}`}
                title={t.id === draft.myTeamId ? 'Nicht mehr mein Team' : 'Als mein Team markieren'}
                onClick={() => onSetMyTeam(t.id === draft.myTeamId ? null : t.id)}
              >
                {t.id === draft.myTeamId ? '★' : '☆'}
              </button>
              <input value={t.name} onChange={(e) => onRenameTeam(i, e.target.value)} title="Teamname ändern" />
            </div>
          ))}
        </div>

        {rows.map((round) => (
          <div className="dgrid-row" key={round}>
            {draft.teams.map((t, teamIndex) => {
              const index = pickIndexAt(draft, round, teamIndex)
              const key = draft.picks[index]
              const player = key ? playersByKey.get(key) : undefined
              const isCurrent = index === current
              return (
                <button
                  key={t.id}
                  className={[
                    'dcell',
                    player ? `pos-${player.pos}` : 'is-empty',
                    isCurrent ? 'is-current' : '',
                    t.id === draft.myTeamId ? 'is-mine' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setDialogPick(index)}
                  title={player ? `${player.name} — ${t.name} (${pickLabel(draft, index)})` : `Pick ${pickLabel(draft, index)} · ${t.name}`}
                >
                  <span className="dcell-label">{pickLabel(draft, index)}</span>
                  {player ? (
                    <>
                      <span className="dcell-name">{shortName(player.name)}</span>
                      <span className="dcell-meta">
                        {player.pos} - {player.team} ({player.bye ?? '—'})
                      </span>
                    </>
                  ) : key ? (
                    <span className="dcell-name unknown">{key.split('|')[0]}</span>
                  ) : (
                    <span className="dcell-empty">{isCurrent ? 'am Zug' : ''}</span>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </div>

      {dialogPick !== null && (
        <PickDialog
          draft={draft}
          index={dialogPick}
          available={available}
          tiers={tiers}
          current={playersByKey.get(draft.picks[dialogPick] ?? '') ?? null}
          onClose={() => setDialogPick(null)}
          onPick={(k) => {
            onSetPick(dialogPick, k)
            setDialogPick(null)
          }}
        />
      )}

      {currentCell && (
        <div className="draft-hint muted small">
          Am Zug: <strong>{draft.teams[currentCell.teamIndex]?.name}</strong> mit Pick {pickLabel(draft, current)}
        </div>
      )}
    </div>
  )
}

const PAGE = 60

function PickDialog({
  draft,
  index,
  available,
  tiers,
  current,
  onClose,
  onPick,
}: {
  draft: Draft
  index: number
  available: BoardPlayer[]
  tiers: Tier[]
  current: BoardPlayer | null
  onClose: () => void
  onPick: (key: string | null) => void
}) {
  const [q, setQ] = useState('')
  const [pos, setPos] = useState<string | null>(null)
  const [limit, setLimit] = useState(PAGE)
  const [byTier, setByTier] = useState(true)
  const { teamIndex } = cellOfPick(draft, index)
  const team = draft.teams[teamIndex]

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return available
      .filter((p) => (pos ? p.pos === pos : true))
      .filter((p) => !needle || p.name.toLowerCase().includes(needle) || p.team.toLowerCase().includes(needle))
  }, [available, q, pos])

  /** Gruppen in Board-Reihenfolge: erst die Tiers, dann alles ohne Tier. */
  const groups = useMemo(() => {
    if (!byTier || tiers.length === 0) return [{ tier: null as Tier | null, players: list }]
    const buckets = new Map<string, BoardPlayer[]>(tiers.map((t) => [t.id, []]))
    const rest: BoardPlayer[] = []
    for (const p of list) {
      const b = p.tierId ? buckets.get(p.tierId) : undefined
      if (b) b.push(p)
      else rest.push(p)
    }
    const order = new Map<string, number>()
    tiers.forEach((t) => tierKeys(t).forEach((k, i) => order.set(k, i)))
    for (const b of buckets.values()) b.sort((a, c) => (order.get(a.key) ?? 0) - (order.get(c.key) ?? 0))

    const out = tiers.map((t) => ({ tier: t as Tier | null, players: buckets.get(t.id) ?? [] }))
    if (rest.length) out.push({ tier: null, players: rest })
    return out.filter((g) => g.players.length > 0)
  }, [list, tiers, byTier])

  // gleichmässig über die Gruppen kappen, damit die Liste flott bleibt
  const shown = useMemo(() => {
    let left = limit
    const out: { tier: Tier | null; players: BoardPlayer[] }[] = []
    for (const g of groups) {
      if (left <= 0) break
      out.push({ tier: g.tier, players: g.players.slice(0, left) })
      left -= g.players.length
    }
    return out
  }, [groups, limit])

  const total = list.length

  useEffect(() => setLimit(PAGE), [q, pos, byTier])

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])

  const row = (p: BoardPlayer) => (
    <button key={p.key} className={`pick-row pos-${p.pos}`} onClick={() => onPick(p.key)}>
      <span className="pos-badge">
        {p.pos}
        {p.positionRank}
      </span>
      <span className="pick-name">
        {p.name}
        {p.meta.favorite && <span className="heart-inline"> ♥</span>}
        {p.meta.handcuff && <span className="tag hc active inline">HC</span>}
      </span>
      <span className="muted small">
        {p.team} · Bye {p.bye ?? '—'}
      </span>
      <span className="pts">{p.points !== null ? p.points.toFixed(1) : '—'}</span>
    </button>
  )

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal pick-modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <strong>
            Pick {pickLabel(draft, index)} · {team?.name}
          </strong>
          <span className="muted small">Spieler anklicken zum Vergeben</span>
          {current && (
            <button className="danger" onClick={() => onPick(null)}>
              Pick leeren ({current.name})
            </button>
          )}
          <button className="icon-btn" onClick={onClose}>
            ✕
          </button>
        </header>

        <div className="pick-filters">
          <input
            className="search"
            placeholder="Filtern (optional) …"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && shown[0]?.players[0]) onPick(shown[0].players[0].key)
            }}
          />
          {POSITIONS.map((x) => (
            <button
              key={x}
              className={`pos-chip pos-${x}${pos === x ? ' on' : ''}`}
              onClick={() => setPos(pos === x ? null : x)}
            >
              {x}
            </button>
          ))}
          {tiers.length > 0 && (
            <button className={`toggle${byTier ? ' on' : ''}`} onClick={() => setByTier((v) => !v)}>
              Nach Tiers
            </button>
          )}
        </div>

        <div className="pick-list">
          {total === 0 && <p className="muted small pad">Kein passender Spieler mehr verfügbar.</p>}
          {shown.map((g, i) => (
            <div key={g.tier?.id ?? `rest_${i}`}>
              {g.tier !== null ? (
                <div className="pick-group" style={{ '--tier-color': g.tier.color } as React.CSSProperties}>
                  <span className="dp-swatch" />
                  {g.tier.label || 'Ohne Titel'}
                  <span className="muted small">{g.players.length}</span>
                </div>
              ) : (
                byTier && tiers.length > 0 && <div className="pick-group is-rest">Ohne Tier</div>
              )}
              {g.players.map(row)}
            </div>
          ))}
          {shown.reduce((n, g) => n + g.players.length, 0) < total && (
            <button className="load-more wide" onClick={() => setLimit((l) => l + PAGE)}>
              Weitere anzeigen ({total - shown.reduce((n, g) => n + g.players.length, 0)} übrig)
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
