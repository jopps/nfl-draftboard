import { useMemo, useState } from 'react'
import type { BoardPlayer, Position, Tier } from '../types'
import { POSITIONS } from '../types'
import { emptyColumns, tierKeys } from '../lib/tiers'

interface Props {
  tiers: Tier[]
  players: BoardPlayer[]
  /** Beschriftung des laufenden Picks, null wenn der Draft durch ist */
  currentLabel: string | null
  currentTeam: string | null
  onPick: (key: string) => void
  onClose: () => void
}

/** Untere Spielerliste im Draft — gruppiert nach den selbst angelegten Tiers. */
export function DraftPlayers({ tiers, players, currentLabel, currentTeam, onPick, onClose }: Props) {
  const [positions, setPositions] = useState<Position[]>([])
  const [q, setQ] = useState('')
  const [hideDrafted, setHideDrafted] = useState(true)

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return players.filter((p) => {
      if (positions.length && !positions.includes(p.pos)) return false
      if (hideDrafted && p.drafted) return false
      if (needle && !p.name.toLowerCase().includes(needle) && !p.team.toLowerCase().includes(needle)) return false
      return true
    })
  }, [players, positions, q, hideDrafted])

  const columns = useMemo(() => {
    const byTier = new Map<string, BoardPlayer[]>()
    for (const t of tiers) byTier.set(t.id, [])
    const rest: BoardPlayer[] = []
    for (const p of filtered) {
      const bucket = p.tierId ? byTier.get(p.tierId) : undefined
      if (bucket) bucket.push(p)
      else rest.push(p)
    }
    // Reihenfolge innerhalb eines Tiers bleibt die des Boards
    const order = new Map<string, number>()
    tiers.forEach((t) => tierKeys(t).forEach((k, i) => order.set(k, i)))
    for (const list of byTier.values()) list.sort((a, b) => (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0))

    const cols = tiers.map((t) => ({ tier: t, players: byTier.get(t.id) ?? [] }))
    if (rest.length) {
      cols.push({ tier: { id: '__rest', label: 'Ohne Tier', color: '#64748b', columns: emptyColumns() }, players: rest })
    }
    return cols.filter((c) => c.players.length > 0)
  }, [filtered, tiers])

  return (
    <section className="draft-players">
      <header className="dp-head">
        <strong>Spieler</strong>
        {currentLabel ? (
          <span className="muted small">
            Klick vergibt an Pick <b>{currentLabel}</b> · {currentTeam}
          </span>
        ) : (
          <span className="muted small">Draft ist vollständig</span>
        )}

        <div className="pos-filter">
          {POSITIONS.map((pos) => {
            const on = positions.includes(pos)
            return (
              <button
                key={pos}
                className={`pos-chip pos-${pos}${on ? ' on' : ''}`}
                onClick={() => setPositions((f) => (on ? f.filter((x) => x !== pos) : [...f, pos]))}
              >
                {pos}
              </button>
            )
          })}
        </div>

        <input className="search" placeholder="Suchen…" value={q} onChange={(e) => setQ(e.target.value)} />

        <button className={`toggle${hideDrafted ? ' on' : ''}`} onClick={() => setHideDrafted((v) => !v)}>
          Gedraftete ausblenden
        </button>

        <button className="icon-btn" onClick={onClose} title="Spielerliste ausblenden">
          ▾
        </button>
      </header>

      <div className="dp-columns">
        {columns.length === 0 && (
          <p className="muted small pad">
            {tiers.length === 0
              ? 'Noch keine Tiers angelegt — im Tab „Board“ Tiers erstellen und Spieler einsortieren.'
              : 'Kein Spieler passt zum Filter.'}
          </p>
        )}
        {columns.map(({ tier, players: list }) => (
          <div className="dp-column" key={tier.id} style={{ '--tier-color': tier.color } as React.CSSProperties}>
            <div className="dp-column-head">
              <span className="dp-swatch" />
              <span className="dp-tier-label">{tier.label || 'Ohne Titel'}</span>
              <span className="muted small">{list.length}</span>
            </div>
            <div className="dp-column-body">
              {list.map((p) => (
                <button
                  key={p.key}
                  className={`dp-row pos-${p.pos}${p.drafted ? ' is-drafted' : ''}`}
                  disabled={!!p.drafted || !currentLabel}
                  onClick={() => onPick(p.key)}
                  title={p.drafted ? `${p.drafted.label} · ${p.drafted.teamName}` : `An Pick ${currentLabel} vergeben`}
                >
                  <span className="pos-badge">
                    {p.pos}
                    {p.positionRank}
                  </span>
                  <span className="dp-name">
                    {p.name}
                    {p.meta.favorite && <span className="heart-inline"> ♥</span>}
                    {p.meta.handcuff && <span className="tag hc active inline">HC</span>}
                  </span>
                  {p.drafted ? (
                    <span className="dp-taken">{p.drafted.teamName}</span>
                  ) : (
                    <span className="muted small">{p.team}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
