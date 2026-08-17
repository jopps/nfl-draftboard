import { useState } from 'react'
import type { BoardPlayer, Tier } from '../types'
import type { DragApi } from '../lib/useDragDrop'
import { PlayerCard } from './PlayerCard'

interface Props {
  players: BoardPlayer[]
  tiers: Tier[]
  drag: DragApi
  onToggleFavorite: (key: string) => void
  onToggleHandcuff: (key: string) => void
  onAssign: (key: string, tierId: string | null, beforeKey?: string | null) => void
  onClose: () => void
}

const PAGE = 60

export function Pool({ players, tiers, drag, onToggleFavorite, onToggleHandcuff, onAssign, onClose }: Props) {
  const [limit, setLimit] = useState(PAGE)
  const visible = players.slice(0, limit)
  const isTarget = drag.dragKey !== null && drag.target?.tierId === null

  return (
    <aside className={`pool${isTarget ? ' is-over' : ''}`} data-drop="pool">
      <header className="pool-head">
        <h2>Pool</h2>
        <span className="pool-count">{players.length}</span>
        <button className="icon-btn" onClick={onClose} title="Pool ausblenden">
          ›
        </button>
      </header>

      <div className="pool-body">
        {players.length === 0 && <p className="muted small">Keine Spieler — Filter prüfen oder Quelle aktivieren.</p>}
        {visible.map((p) => (
          <PlayerCard
            key={p.key}
            player={p}
            tiers={tiers}
            onToggleFavorite={onToggleFavorite}
            onToggleHandcuff={onToggleHandcuff}
            onAssign={onAssign}
            onDragStart={drag.start}
            dragging={drag.dragKey === p.key}
          />
        ))}
        {limit < players.length && (
          <button className="load-more" onClick={() => setLimit((l) => l + PAGE)}>
            Weitere {Math.min(PAGE, players.length - limit)} anzeigen
          </button>
        )}
      </div>
    </aside>
  )
}
