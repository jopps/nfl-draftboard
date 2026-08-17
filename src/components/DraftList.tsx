import { useState } from 'react'
import type { BoardPlayer, Draft } from '../types'
import { isComplete, madePicks } from '../lib/draft'
import { gradeDraft } from '../lib/draftGrade'

interface Props {
  drafts: Draft[]
  activeId: string | null
  playersByKey: Map<string, BoardPlayer>
  onCreate: (name: string, teams: number, rounds: number, snake: boolean, mySlot: number) => void
  onOpen: (id: string) => void
  onDelete: (id: string) => void
  onRename: (id: string, name: string) => void
}

const fmtDate = (ts: number) =>
  new Date(ts).toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Platzierung des eigenen Teams, sobald ein eigenes Team markiert ist. */
function myPlacement(draft: Draft, playersByKey: Map<string, BoardPlayer>) {
  if (!draft.myTeamId || madePicks(draft) === 0) return null
  const grades = gradeDraft(draft, playersByKey)
  const i = grades.findIndex((g) => g.team.id === draft.myTeamId)
  if (i < 0) return null
  return { place: i + 1, total: grades.length, name: grades[i].team.name }
}

export function DraftList({ drafts, activeId, playersByKey, onCreate, onOpen, onDelete, onRename }: Props) {
  const [open, setOpen] = useState(drafts.length === 0)
  const [name, setName] = useState('')
  const [teams, setTeams] = useState(12)
  const [rounds, setRounds] = useState(14)
  const [snake, setSnake] = useState(true)
  const [mySlot, setMySlot] = useState(1)

  const submit = () => {
    onCreate(name, teams, rounds, snake, mySlot)
    setName('')
    setOpen(false)
  }

  return (
    <div className="draft-list">
      <header className="draft-list-head">
        <h2>Drafts</h2>
        {!open && (
          <button className="primary" onClick={() => setOpen(true)}>
            + Neuer Draft
          </button>
        )}
      </header>

      {open && (
        <form
          className="draft-form"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <label className="field-block">
            Name
            <input
              value={name}
              autoFocus
              placeholder="z. B. AFFC Divisionsliga 05"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="field-block">
            Teams
            <input
              type="number"
              min={2}
              max={20}
              value={teams}
              onChange={(e) => {
                const v = Math.min(20, Math.max(2, Number(e.target.value) || 2))
                setTeams(v)
                setMySlot((s) => Math.min(s, v))
              }}
            />
          </label>
          <label className="field-block">
            Runden
            <input
              type="number"
              min={1}
              max={30}
              value={rounds}
              onChange={(e) => setRounds(Math.min(30, Math.max(1, Number(e.target.value) || 1)))}
            />
          </label>
          <label className="field-block">
            Mein Platz
            <select value={mySlot} onChange={(e) => setMySlot(Number(e.target.value))}>
              <option value={0}>— keins —</option>
              {Array.from({ length: teams }, (_, i) => (
                <option key={i} value={i + 1}>
                  Team {i + 1}
                </option>
              ))}
            </select>
          </label>
          <label className="field-check">
            <input type="checkbox" checked={snake} onChange={(e) => setSnake(e.target.checked)} />
            Snake (jede zweite Runde rückwärts)
          </label>
          <div className="draft-form-actions">
            <button type="submit" className="primary">
              Draft anlegen
            </button>
            {drafts.length > 0 && (
              <button type="button" onClick={() => setOpen(false)}>
                Abbrechen
              </button>
            )}
          </div>
        </form>
      )}

      {drafts.length === 0 && !open && <p className="muted">Noch kein Draft angelegt.</p>}

      <div className="draft-cards">
        {drafts.map((d) => {
          const total = d.teams.length * d.rounds
          const made = madePicks(d)
          const done = isComplete(d)
          const place = myPlacement(d, playersByKey)
          return (
            <section
              key={d.id}
              className={`draft-card${d.id === activeId ? ' is-active' : ''}${done ? ' is-done' : ''}`}
            >
              <div className="draft-card-title">
                <input
                  className="draft-name"
                  value={d.name}
                  onChange={(e) => onRename(d.id, e.target.value)}
                  title="Name ändern"
                />
                {done && <span className="status-chip done">abgeschlossen</span>}
                {!done && d.id === activeId && <span className="pill live">aktiv</span>}
              </div>
              <span className="muted small">
                {fmtDate(d.createdAt)} · {d.teams.length} Teams · {d.rounds} Runden · {d.snake ? 'Snake' : 'Linear'}
              </span>
              <div className="draft-progress" title={`${made} von ${total} Picks`}>
                <span style={{ width: `${total ? (made / total) * 100 : 0}%` }} />
              </div>
              <span className="muted small">
                {made} / {total} Picks
              </span>

              {place && (
                <div className="card-place">
                  <span className="place-badge small">
                    Platz {place.place}
                    <small> von {place.total}</small>
                  </span>
                  <span className="muted small">
                    {place.name}
                    {done ? '' : ' · Zwischenstand'}
                  </span>
                </div>
              )}

              <div className="draft-card-actions">
                <button className="primary" onClick={() => onOpen(d.id)}>
                  {done ? 'Auswertung' : d.id === activeId ? 'Weiter draften' : 'Öffnen'}
                </button>
                <button
                  className="danger"
                  onClick={() => {
                    if (confirm(`Draft "${d.name}" mit ${made} Picks wirklich löschen?`)) onDelete(d.id)
                  }}
                >
                  Löschen
                </button>
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
