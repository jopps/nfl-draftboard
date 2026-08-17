import { useEffect, useState } from 'react'
import type { BoardPlayer, Draft, Tier } from '../types'
import { cellOfPick, currentPickIndex, isComplete, madePicks, pickLabel } from '../lib/draft'
import { DraftBoard } from './DraftBoard'
import { DraftGrade } from './DraftGrade'
import { DraftList } from './DraftList'
import { DraftPlayers } from './DraftPlayers'

interface Props {
  drafts: Draft[]
  activeDraft: Draft | null
  /** Übersicht statt Board zeigen, ohne den Draft zu deaktivieren */
  listOpen: boolean
  onShowList: (open: boolean) => void
  tiers: Tier[]
  players: BoardPlayer[]
  playersByKey: Map<string, BoardPlayer>
  showPlayers: boolean
  onCreate: (name: string, teams: number, rounds: number, snake: boolean, mySlot: number) => void
  onOpen: (id: string | null) => void
  onDelete: (id: string) => void
  onRename: (id: string, name: string) => void
  onSetPick: (index: number, playerKey: string | null) => void
  onRenameTeam: (teamIndex: number, name: string) => void
  onSetMyTeam: (teamId: string | null) => void
  onTogglePlayers: () => void
}

export function DraftView(p: Props) {
  const [gradeOpen, setGradeOpen] = useState(false)
  const draft = p.activeDraft
  const done = draft ? isComplete(draft) : false

  // Sobald der letzte Pick sitzt, die Auswertung einmalig aufziehen
  useEffect(() => {
    if (done) setGradeOpen(true)
  }, [done, draft?.id])

  if (!draft || p.listOpen) {
    return (
      <DraftList
        drafts={p.drafts}
        activeId={draft?.id ?? null}
        playersByKey={p.playersByKey}
        onCreate={p.onCreate}
        onOpen={p.onOpen}
        onDelete={p.onDelete}
        onRename={p.onRename}
      />
    )
  }

  const current = currentPickIndex(draft)
  const total = draft.teams.length * draft.rounds
  const made = madePicks(draft)
  const currentTeam = current >= 0 ? draft.teams[cellOfPick(draft, current).teamIndex] : null
  const lastPick = draft.picks.reduce((last, k, i) => (k ? i : last), -1)
  const available = p.players.filter((x) => !x.drafted)

  return (
    <div className="draft-view">
      <header className="draft-bar">
        <button className="icon-btn" onClick={() => p.onShowList(true)} title="Zurück zur Draft-Übersicht">
          ‹
        </button>
        <strong>{draft.name}</strong>
        <span className="muted small">
          {draft.teams.length} Teams · {draft.rounds} Runden · {draft.snake ? 'Snake' : 'Linear'}
        </span>

        <span className="draft-progress bar-inline" title={`${made} von ${total} Picks`}>
          <span style={{ width: `${total ? (made / total) * 100 : 0}%` }} />
        </span>
        <span className="muted small">
          {made} / {total}
        </span>

        <label className="field">
          Mein Team
          <select value={draft.myTeamId ?? ''} onChange={(e) => p.onSetMyTeam(e.target.value || null)}>
            <option value="">— keins —</option>
            {draft.teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>

        <span className="spacer" />

        {done ? (
          <span className="status-chip done">Abgeschlossen</span>
        ) : (
          currentTeam && (
            <span className="current-pick">
              Pick <b>{pickLabel(draft, current)}</b> · {currentTeam.name}
            </span>
          )
        )}

        <button className={done ? 'primary' : ''} onClick={() => setGradeOpen(true)}>
          Auswertung
        </button>
        <button disabled={lastPick < 0} onClick={() => p.onSetPick(lastPick, null)} title="Letzten Pick zurücknehmen">
          ↩ Rückgängig
        </button>
        {!p.showPlayers && (
          <button className="toggle" onClick={p.onTogglePlayers}>
            Spielerliste einblenden
          </button>
        )}
      </header>

      <DraftBoard
        draft={draft}
        playersByKey={p.playersByKey}
        available={available}
        tiers={p.tiers}
        onSetPick={p.onSetPick}
        onRenameTeam={p.onRenameTeam}
        onSetMyTeam={p.onSetMyTeam}
      />

      {p.showPlayers && (
        <DraftPlayers
          tiers={p.tiers}
          players={p.players}
          currentLabel={current >= 0 ? pickLabel(draft, current) : null}
          currentTeam={currentTeam?.name ?? null}
          onPick={(key) => current >= 0 && p.onSetPick(current, key)}
          onClose={p.onTogglePlayers}
        />
      )}

      {gradeOpen && (
        <DraftGrade draft={draft} playersByKey={p.playersByKey} onClose={() => setGradeOpen(false)} />
      )}
    </div>
  )
}
