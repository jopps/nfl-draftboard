import { useState } from 'react'
import type { BoardPlayer, Position, Tier } from '../types'
import { POSITIONS, TIER_COLORS } from '../types'
import type { DragApi } from '../lib/useDragDrop'
import { PlayerCard } from './PlayerCard'

export interface BoardHandlers {
  onToggleFavorite: (key: string) => void
  onToggleHandcuff: (key: string) => void
  onAssign: (key: string, tierId: string | null, beforeKey?: string | null) => void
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

  const all = p.tier.playerIds.map((k) => p.playersByKey.get(k)).filter((x): x is BoardPlayer => !!x)
  const shown = all.filter((x) => p.visibleKeys.has(x.key))
  const hidden = all.length - shown.length

  const counts: Record<string, number> = {}
  for (const pl of all) counts[pl.pos] = (counts[pl.pos] ?? 0) + 1

  const isTarget = p.drag.target?.tierId === p.tier.id
  // Ans-Ende-Marke nur in der Spalte der Position, die gerade gezogen wird
  const draggedPos = p.drag.dragKey ? p.playersByKey.get(p.drag.dragKey)?.pos : undefined
  const appendIn = isTarget && p.drag.target?.beforeKey === null ? draggedPos : undefined

  const card = (pl: BoardPlayer) => (
    <PlayerCard
      key={pl.key}
      player={pl}
      tiers={p.tiers}
      onToggleFavorite={p.onToggleFavorite}
      onToggleHandcuff={p.onToggleHandcuff}
      onAssign={p.onAssign}
      onDragStart={p.drag.start}
      dragging={p.drag.dragKey === pl.key}
      insertBefore={isTarget && p.drag.target?.beforeKey === pl.key}
    />
  )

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
        className={`tier-body${isTarget ? ' is-over' : ''}${shown.length === 0 ? ' is-empty' : ''}`}
        data-drop="tier"
        data-tier-id={p.tier.id}
      >
        {shown.length === 0 ? (
          <span className="drop-hint">{isTarget ? 'Hier ablegen' : 'Spieler hierher ziehen'}</span>
        ) : (
          <div className="pos-columns" style={{ '--pos-cols': p.columns.length } as React.CSSProperties}>
            {p.columns.map((pos) => {
              const list = shown.filter((pl) => pl.pos === pos)
              return (
                <div key={pos} className={`pos-column pos-${pos}`}>
                  <div className="pos-column-head">
                    {pos}
                    {list.length > 1 && <span className="muted"> {list.length}</span>}
                  </div>
                  <div className="pos-column-cards">
                    {list.map(card)}
                    {appendIn === pos && <div className="insert-marker" />}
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
