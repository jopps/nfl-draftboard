import { useEffect, useMemo } from 'react'
import type { BoardPlayer, Draft } from '../types'
import { POSITIONS } from '../types'
import { isComplete, madePicks } from '../lib/draft'
import { gradeDraft } from '../lib/draftGrade'

interface Props {
  draft: Draft
  playersByKey: Map<string, BoardPlayer>
  onClose: () => void
}

const fmt = (n: number, d = 1) => n.toFixed(d)

export function DraftGrade({ draft, playersByKey, onClose }: Props) {
  const grades = useMemo(() => gradeDraft(draft, playersByKey), [draft, playersByKey])
  const done = isComplete(draft)
  const made = madePicks(draft)

  const mine = grades.find((g) => g.team.id === draft.myTeamId) ?? null
  const unknown = grades.reduce((n, g) => n + g.unknown, 0)
  const shared = mine ? grades.filter((g) => g.place === mine.place).length > 1 : false

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal grade-modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <strong>Auswertung · {draft.name}</strong>
          <span className={`status-chip${done ? ' done' : ''}`}>
            {done ? 'Abgeschlossen' : `Zwischenstand · ${made} von ${draft.picks.length} Picks`}
          </span>
          <button className="icon-btn" onClick={onClose}>
            ✕
          </button>
        </header>

        {mine ? (
          <div className="my-place">
            <div className="my-place-head">
              <span className="place-badge">
                {shared ? 'geteilter ' : ''}Platz {mine.place}
                <small> von {grades.length}</small>
              </span>
              <div>
                <strong>{mine.team.name}</strong>
                <span className="muted small"> — dein Team{done ? '' : ' (Zwischenstand)'}</span>
                <div className="muted small">
                  Ø Board-Rang {mine.avgRank !== null ? fmt(mine.avgRank) : '—'} · Spitze{' '}
                  {mine.topAvg !== null ? fmt(mine.topAvg) : '—'} ·{' '}
                  {POSITIONS.filter((p) => mine.byPos[p]).map((p) => `${mine.byPos[p]} ${p}`).join(', ') ||
                    'keine Picks'}
                </div>
              </div>
            </div>

            {mine.picks.length > 0 && (
              <ol className="my-roster">
                {[...mine.picks]
                  .sort((a, b) => a.pickNo - b.pickNo)
                  .map((pk) => (
                    <li key={pk.player.key} className={`pos-${pk.player.pos}`}>
                      <span className="roster-pick">{pk.label}</span>
                      <span className="roster-pos">
                        {pk.player.pos}
                        {pk.player.positionRank}
                      </span>
                      <span className="roster-name">{pk.player.name}</span>
                      <span className="muted">{pk.player.team}</span>
                    </li>
                  ))}
              </ol>
            )}
          </div>
        ) : (
          <p className="muted small pad">
            Kein eigenes Team markiert — oben im Board über den Stern in der Teamspalte oder über „Mein Team“ wählen.
          </p>
        )}

        <div className="modal-body">
          <table className="data-table grade-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Team</th>
                <th title="Durchschnittlicher Rang der Spieler auf deinem Board — kleiner ist besser">Ø Rang</th>
                <th title="Ø Board-Rang der fünf besten Picks — wie stark ist die Spitze des Rosters">Spitze</th>
                <th title="Summe der projizierten Punkte">Punkte</th>
                {POSITIONS.map((p) => (
                  <th key={p}>{p}</th>
                ))}
                <th>Bester Pick</th>
              </tr>
            </thead>
            <tbody>
              {grades.map((g) => (
                <tr key={g.team.id} className={g.team.id === draft.myTeamId ? 'is-mine' : ''}>
                  <td className="place">{g.place}</td>
                  <td className="team-cell">{g.team.name}</td>
                  <td>{g.avgRank !== null ? fmt(g.avgRank) : '—'}</td>
                  <td>{g.topAvg !== null ? fmt(g.topAvg) : '—'}</td>
                  <td>{fmt(g.points, 0)}</td>
                  {POSITIONS.map((p) => (
                    <td key={p} className={g.byPos[p] === 0 ? 'muted' : ''}>
                      {g.byPos[p]}
                    </td>
                  ))}
                  <td className="best-cell">
                    {g.best ? (
                      <>
                        {g.best.player.name} <span className="muted">({g.best.label}</span>
                        <span className={g.best.value >= 0 ? 'pos-value' : 'neg-value'}>
                          {' '}
                          {g.best.value >= 0 ? `+${g.best.value}` : g.best.value}
                        </span>
                        <span className="muted">)</span>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="modal-foot muted small">
          Bewertet wird ausschliesslich nach <strong>deiner</strong> Board-Reihenfolge: „Ø Rang“ ist der
          durchschnittliche Rang der gedrafteten Spieler auf deiner Liste, „Spitze“ derselbe Wert nur über die fünf
          besten Picks. Ohne einsortierte Tiers entspricht deine Reihenfolge der Projektion. Picken alle Teams strikt
          nach deiner Liste, liegen sie zwangsläufig gleichauf — aussagekräftig wird die Tabelle erst, wenn die
          Gegner davon abweichen.
          {unknown > 0 && ` ${unknown} Pick(s) ohne Spielerdaten wurden übersprungen.`}
        </footer>
      </div>
    </div>
  )
}
