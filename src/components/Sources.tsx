import { useRef, useState } from 'react'
import type { Source, SourceSheet } from '../types'
import { sourceStats } from '../lib/board'

interface Props {
  sources: Source[]
  onAddFiles: (files: FileList | File[]) => void
  onReplace: (id: string, file: File) => void
  onDelete: (id: string) => void
  onToggleActive: (id: string) => void
  onToggleSheet: (sourceId: string, sheetName: string) => void
  onReset: () => void
  busy: string | null
}

const fmtDate = (ts: number) =>
  new Date(ts).toLocaleString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export function Sources({ sources, onAddFiles, onReplace, onDelete, onToggleActive, onToggleSheet, onReset, busy }: Props) {
  const addRef = useRef<HTMLInputElement>(null)
  const replaceRef = useRef<HTMLInputElement>(null)
  const [replaceId, setReplaceId] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [preview, setPreview] = useState<{ source: Source; sheet: string } | null>(null)

  return (
    <div className="sources">
      <div
        className={`dropzone${dragOver ? ' is-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          if (e.dataTransfer.files.length) onAddFiles(e.dataTransfer.files)
        }}
        onClick={() => addRef.current?.click()}
      >
        <strong>Dateien hierher ziehen</strong>
        <span className="muted small">oder klicken — .xlsx, .xls, .csv</span>
        <input
          ref={addRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) onAddFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {busy && <p className="busy">Verarbeite {busy} …</p>}

      <input
        ref={replaceRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f && replaceId) onReplace(replaceId, f)
          setReplaceId(null)
          e.target.value = ''
        }}
      />

      {sources.length === 0 && <p className="muted">Noch keine Quellen geladen.</p>}

      <div className="source-list">
        {sources.map((s) => {
          const stats = sourceStats(s)
          return (
            <section key={s.id} className={`source-card${s.active ? '' : ' inactive'}`}>
              <header className="source-head">
                <label className="switch" title={s.active ? 'Liste deaktivieren' : 'Liste aktivieren'}>
                  <input type="checkbox" checked={s.active} onChange={() => onToggleActive(s.id)} />
                  <span />
                </label>
                <div className="source-title">
                  <strong>{s.fileName}</strong>
                  <span className="muted small">
                    {fmtDate(s.addedAt)} · {stats.players} Spieler
                    {Object.keys(stats.byPos).length > 0 &&
                      ' · ' +
                        (['QB', 'RB', 'WR', 'TE'] as const)
                          .filter((p) => stats.byPos[p])
                          .map((p) => `${stats.byPos[p]} ${p}`)
                          .join(', ')}
                  </span>
                </div>
                <div className="source-tools">
                  <button
                    onClick={() => {
                      setReplaceId(s.id)
                      replaceRef.current?.click()
                    }}
                  >
                    Ersetzen
                  </button>
                  <button
                    className="danger"
                    onClick={() => {
                      if (confirm(`Quelle "${s.fileName}" wirklich löschen?`)) onDelete(s.id)
                    }}
                  >
                    Löschen
                  </button>
                </div>
              </header>

              <SheetList
                source={s}
                onToggleSheet={onToggleSheet}
                onPreview={(sheet) => setPreview({ source: s, sheet })}
              />
            </section>
          )
        })}
      </div>

      <footer className="sources-foot">
        <button
          className="danger"
          onClick={() => {
            if (confirm('Alles zurücksetzen? Quellen, Tiers, Favoriten und Handcuff-Labels werden gelöscht.')) onReset()
          }}
        >
          Alles zurücksetzen
        </button>
        <span className="muted small">
          Alle Daten liegen nur lokal in diesem Browser — nichts wird hochgeladen.
        </span>
      </footer>

      {preview && (
        <PreviewModal
          source={preview.source}
          sheetName={preview.sheet}
          onSelectSheet={(name) => setPreview({ source: preview.source, sheet: name })}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  )
}

/** Blattliste: aktive zuerst, Blätter ohne verwertbare Daten eingeklappt. */
function SheetList({
  source,
  onToggleSheet,
  onPreview,
}: {
  source: Source
  onToggleSheet: (sourceId: string, sheetName: string) => void
  onPreview: (sheetName: string) => void
}) {
  const [showEmpty, setShowEmpty] = useState(false)

  const usable = source.sheets
    .filter((s) => s.players.length > 0)
    .sort((a, b) => Number(b.enabled) - Number(a.enabled) || b.players.length - a.players.length)
  const emptyOnes = source.sheets.filter((s) => s.players.length === 0)

  const row = (sheet: SourceSheet) => (
    <div key={sheet.name} className={`sheet-row${sheet.enabled ? ' on' : ''}`}>
      <label>
        <input
          type="checkbox"
          checked={sheet.enabled}
          disabled={sheet.players.length === 0}
          onChange={() => onToggleSheet(source.id, sheet.name)}
        />
        <span className="sheet-name">{sheet.name}</span>
      </label>
      <span className="muted small">
        {sheet.players.length > 0 ? `${sheet.players.length} Spieler` : (sheet.note ?? 'keine Spieler')}
      </span>
      {sheet.rows.length > 0 && (
        <button className="link" onClick={() => onPreview(sheet.name)}>
          Daten ansehen
        </button>
      )}
    </div>
  )

  return (
    <div className="sheet-list">
      {usable.map(row)}
      {emptyOnes.length > 0 && (
        <>
          <button className="sheet-toggle" onClick={() => setShowEmpty((v) => !v)}>
            {showEmpty ? '▾' : '▸'} {emptyOnes.length} Blätter ohne verwertbare Daten
          </button>
          {showEmpty && emptyOnes.map(row)}
        </>
      )}
    </div>
  )
}

function PreviewModal({
  source,
  sheetName,
  onSelectSheet,
  onClose,
}: {
  source: Source
  sheetName: string
  onSelectSheet: (name: string) => void
  onClose: () => void
}) {
  const [tab, setTab] = useState<'raw' | 'players'>('raw')
  const sheet = source.sheets.find((s) => s.name === sheetName)
  if (!sheet) return null

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <strong>{source.fileName}</strong>
          <select value={sheetName} onChange={(e) => onSelectSheet(e.target.value)}>
            {source.sheets.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name} ({s.players.length})
              </option>
            ))}
          </select>
          <div className="modal-tabs">
            <button className={tab === 'raw' ? 'on' : ''} onClick={() => setTab('raw')}>
              Rohdaten
            </button>
            <button className={tab === 'players' ? 'on' : ''} onClick={() => setTab('players')}>
              Erkannte Spieler
            </button>
          </div>
          <button className="icon-btn" onClick={onClose}>
            ✕
          </button>
        </header>

        <div className="modal-body">
          {tab === 'raw' ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  {sheet.columns.map((c, i) => (
                    <th key={i}>{c || '—'}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sheet.rows.map((r, i) => (
                  <tr key={i}>
                    <td className="muted">{i + 1}</td>
                    {r.map((cell, j) => (
                      <td key={j}>{typeof cell === 'number' ? Math.round(cell * 100) / 100 : (cell ?? '')}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Spieler</th>
                  <th>Pos</th>
                  <th>Team</th>
                  <th>Bye</th>
                  <th>PPR</th>
                  <th>Half</th>
                  <th>Std</th>
                </tr>
              </thead>
              <tbody>
                {sheet.players.map((p, i) => (
                  <tr key={p.key}>
                    <td className="muted">{i + 1}</td>
                    <td>{p.name}</td>
                    <td>{p.pos}</td>
                    <td>{p.team}</td>
                    <td>{p.bye ?? ''}</td>
                    <td>{p.ppr?.toFixed(1) ?? ''}</td>
                    <td>{p.half?.toFixed(1) ?? ''}</td>
                    <td>{p.std?.toFixed(1) ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <footer className="modal-foot muted small">
          {tab === 'raw'
            ? `Vorschau der ersten ${sheet.rows.length} Zeilen`
            : `${sheet.players.length} Spieler aus diesem Blatt erkannt`}
        </footer>
      </div>
    </div>
  )
}
