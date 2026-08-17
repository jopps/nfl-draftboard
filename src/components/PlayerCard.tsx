import type { BoardPlayer, Tier } from '../types'

interface Props {
  player: BoardPlayer
  tiers: Tier[]
  onToggleFavorite: (key: string) => void
  onToggleHandcuff: (key: string) => void
  onAssign: (key: string, tierId: string | null, beforeKey?: string | null) => void
  onDragStart: (key: string, e: React.PointerEvent) => void
  dragging: boolean
  /** Einfügemarke: vor dieser Karte würde der gezogene Spieler landen */
  insertBefore?: boolean
}

export function PlayerCard({
  player: p,
  tiers,
  onToggleFavorite,
  onToggleHandcuff,
  onAssign,
  onDragStart,
  dragging,
  insertBefore,
}: Props) {
  return (
    <article
      className={[
        'card',
        `pos-${p.pos}`,
        dragging ? 'is-dragging' : '',
        p.meta.favorite ? 'is-fav' : '',
        insertBefore ? 'insert-before' : '',
        p.drafted ? 'is-drafted' : '',
        p.drafted?.isMine ? 'is-mine' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-card-key={p.key}
      onPointerDown={(e) => onDragStart(p.key, e)}
      title={p.sourceCount > 1 ? `Konsens aus ${p.sourceCount} Quellen:\n${p.sourceNames.join('\n')}` : p.sourceNames[0]}
    >
      <div className="card-top">
        <span className="pos-badge" data-drag-handle title="Zum Verschieben hier greifen">
          {p.pos}
          {p.positionRank}
        </span>
        <span className="card-name">{p.name}</span>
        <button
          className={`icon-btn heart${p.meta.favorite ? ' active' : ''}`}
          onClick={() => onToggleFavorite(p.key)}
          title={p.meta.favorite ? 'Favorit entfernen' : 'Als Favorit markieren'}
          aria-pressed={!!p.meta.favorite}
        >
          {p.meta.favorite ? '♥' : '♡'}
        </button>
      </div>

      <div className="card-meta">
        {p.drafted ? (
          <>
            <span className="taken-badge">{p.drafted.label}</span>
            <span className="taken-team">{p.drafted.teamName}</span>
          </>
        ) : (
          <>
            <span className="team">{p.team || '—'}</span>
            <span className="dot">·</span>
            <span>Bye {p.bye ?? '—'}</span>
            <span className="dot">·</span>
            <span className="pts">{p.points !== null ? p.points.toFixed(1) : '—'}</span>
            {p.sourceCount > 1 && <span className="src-count">{p.sourceCount}×</span>}
          </>
        )}
      </div>

      <div className="card-actions">
        {p.pos === 'RB' && (
          <button
            className={`tag hc${p.meta.handcuff ? ' active' : ''}`}
            onClick={() => onToggleHandcuff(p.key)}
            title={p.meta.handcuff ? 'Handcuff-Label entfernen' : 'Als Handcuff markieren'}
            aria-pressed={!!p.meta.handcuff}
          >
            HC
          </button>
        )}
        <select
          className="tier-select"
          value={p.tierId ?? ''}
          onChange={(e) => onAssign(p.key, e.target.value || null)}
          title="Tier zuweisen"
        >
          <option value="">– Pool –</option>
          {tiers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label || 'Ohne Titel'}
            </option>
          ))}
        </select>
      </div>
    </article>
  )
}
