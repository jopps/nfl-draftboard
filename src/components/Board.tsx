import { useState } from 'react'
import type { BoardPlayer, Position, Tier } from '../types'
import { POSITIONS, TIER_COLORS } from '../types'
import type { DragApi } from '../lib/useDragDrop'
import { posOfKey, tierKeys, tierRows } from '../lib/tiers'
import { PlayerCard } from './PlayerCard'

export interface BoardHandlers {
  onToggleFavorite: (key: string) => void
  onToggleHandcuff: (key: string) => void
  onAssign: (key: string, tierId: string | null, row?: number | null) => void
  onUpdateTier: (id: string, patch: Partial<Tier>) => void
  onDeleteTier: (id: string) => void
  onMoveTier: (id: string, dir: -1 | 1) => void
  onAddTier: () => void
}

interface BoardProps extends BoardHandlers {
  tiers: Tier[]
  playersByKey: Map<string, BoardPlayer>
  visibleKeys: Set<string>
  /** Welche Positionsspalten gezeigt werden — folgt dem Positionsfilter */
  columns: Position[]
  drag: DragApi
}

export function Board(props: BoardProps) {
  const { tiers } = props
  return (
    <div className="board">
      {tiers.length === 0 && (
        <div className="empty-hint">
          <p>Noch keine Tiers angelegt.</p>
          <p className="muted">
            Tiers sind reine Trennlinien mit Beschriftung — leg sie an und zieh die Spieler aus dem Pool hinein.
          </p>
        </div>
      )}

      {tiers.map((tier, index) => (
        <TierBlock
          {...props}
          key={tier.id}
          tier={tier}
          index={index}
          isFirst={index === 0}
          isLast={index === tiers.length - 1}
        />
      ))}

      <button className="add-tier" onClick={props.onAddTier}>
        + Tier hinzufügen
      </button>
    </div>
  )
}

interface TierBlockProps extends BoardProps {
  tier: Tier
  index: number
  isFirst: boolean
  isLast: boolean
}

function TierBlock(p: TierBlockProps) {
  const [colorOpen, setColorOpen] = useState(false)

  const all = tierKeys(p.tier)
  const hidden = all.filter((k) => !p.visibleKeys.has(k)).length

  const counts: Record<string, number> = {}
  for (const k of all) {
    const pos = posOfKey(k)
    if (pos) counts[pos] = (counts[pos] ?? 0) + 1
  }

  const isTarget = p.drag.target?.tierId === p.tier.id
  const dragging = p.drag.dragKey !== null
  const draggedPos = p.drag.dragKey ? posOfKey(p.drag.dragKey) : null

  // Beim Ziehen ein paar freie Zeilen mehr anbieten — sonst käme man in einem
  // leeren Tier nie auf Zeile 3, ohne die Zeilen darüber zu belegen
  const filledRows = tierRows(p.tier)
  const rows = dragging ? Math.max(filledRows + 3, 4) : filledRows

  return (
    <section className="tier" style={{ '--tier-color': p.tier.color } as React.CSSProperties}>
      <header className="tier-head">
        <span className="tier-num">{p.index + 1}</span>
        <button className="tier-color" onClick={() => setColorOpen((v) => !v)} title="Farbe ändern" />
        {colorOpen && (
          <div className="color-pop">
            {TIER_COLORS.map((c) => (
              <button
                key={c}
                style={{ background: c }}
                onClick={() => {
                  p.onUpdateTier(p.tier.id, { color: c })
                  setColorOpen(false)
                }}
              />
            ))}
          </div>
        )}
        <input
          className="tier-label"
          value={p.tier.label}
          placeholder="Beschriftung…"
          onChange={(e) => p.onUpdateTier(p.tier.id, { label: e.target.value })}
        />
        <div className="tier-counts">
          {POSITIONS.map((pos) =>
            counts[pos] ? (
              <span key={pos} className={`mini-badge pos-${pos}`}>
                {pos} {counts[pos]}
              </span>
            ) : null,
          )}
          {hidden > 0 && <span className="mini-badge muted-badge">{hidden} ausgeblendet</span>}
        </div>
        <div className="tier-tools">
          <button className="icon-btn" disabled={p.isFirst} onClick={() => p.onMoveTier(p.tier.id, -1)} title="Nach oben">
            ↑
          </button>
          <button className="icon-btn" disabled={p.isLast} onClick={() => p.onMoveTier(p.tier.id, 1)} title="Nach unten">
            ↓
          </button>
          <button className="icon-btn danger" onClick={() => p.onDeleteTier(p.tier.id)} title="Tier löschen">
            ✕
          </button>
        </div>
      </header>

      <div
        className={`tier-body${isTarget ? ' is-over' : ''}${dragging ? ' is-dragging' : ''}`}
        data-drop="tier"
        data-tier-id={p.tier.id}
      >
        {rows === 0 ? (
          <span className="drop-hint">Spieler hierher ziehen</span>
        ) : (
          <div className="pos-columns" style={{ '--pos-cols': p.columns.length } as React.CSSProperties}>
            {p.columns.map((pos) => {
              const col = p.tier.columns[pos]
              const filled = col.filter(Boolean).length
              return (
                <div key={pos} className={`pos-column pos-${pos}`}>
                  <div className="pos-column-head">
                    {pos}
                    {filled > 1 && <span className="muted"> {filled}</span>}
                  </div>
                  <div className="pos-column-cards">
                    {Array.from({ length: rows }, (_, row) => {
                      const key = col[row] ?? null
                      const player = key ? p.playersByKey.get(key) : undefined
                      const show = player && p.visibleKeys.has(player.key)
                      const targeted = isTarget && p.drag.target?.row === row && draggedPos === pos
                      return (
                        <div
                          key={row}
                          className={`slot${key ? ' is-filled' : ''}${targeted ? ' is-target' : ''}`}
                          data-row={row}
                        >
                          {show ? (
                            <PlayerCard
                              player={player}
                              tiers={p.tiers}
                              onToggleFavorite={p.onToggleFavorite}
                              onToggleHandcuff={p.onToggleHandcuff}
                              onAssign={p.onAssign}
                              onDragStart={p.drag.start}
                              dragging={p.drag.dragKey === player.key}
                            />
                          ) : (
                            <span className="slot-empty">{targeted ? 'hier' : ''}</span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
