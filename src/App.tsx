import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Board } from './components/Board'
import { Pool } from './components/Pool'
import { Sources } from './components/Sources'
import { DraftView } from './components/DraftView'
import { applyFilters, buildBoard, newTier, type Filters } from './lib/board'
import { loadState, saveState } from './lib/db'
import { createDraft, setPick } from './lib/draft'
import { parseFile } from './lib/parse'
import { useDragDrop } from './lib/useDragDrop'
import type { AppState, Position, Scoring, Tier } from './types'
import { POSITIONS, TIER_COLORS } from './types'

const SEED_FILE = '2026-FFB-Projections-0805-1.xlsx'

const EMPTY_STATE: AppState = {
  sources: [],
  tiers: [],
  meta: {},
  settings: { scoring: 'ppr', showPool: true, hideDrafted: false, showDraftPlayers: true },
  seedLoaded: false,
  drafts: [],
  activeDraftId: null,
}

export default function App() {
  const [state, setState] = useState<AppState | null>(null)
  const [tab, setTab] = useState<'board' | 'sources' | 'draft'>('board')
  const [busy, setBusy] = useState<string | null>(null)
  const [draftListOpen, setDraftListOpen] = useState(false)
  const [filters, setFilters] = useState<Omit<Filters, 'hideDrafted'>>({
    positions: [],
    search: '',
    favoritesOnly: false,
    handcuffsOnly: false,
  })
  const seedRan = useRef(false)

  /* --------------------------- Laden & Speichern --------------------------- */

  useEffect(() => {
    loadState().then((loaded) =>
      // ältere Stände kennen die Draft-Felder noch nicht
      setState(
        loaded
          ? { ...EMPTY_STATE, ...loaded, settings: { ...EMPTY_STATE.settings, ...loaded.settings } }
          : EMPTY_STATE,
      ),
    )
  }, [])

  useEffect(() => {
    if (!state) return
    const t = setTimeout(() => void saveState(state), 400)
    return () => clearTimeout(t)
  }, [state])

  // Startdatensatz beim allerersten Start einlesen
  useEffect(() => {
    if (!state || state.seedLoaded || state.sources.length > 0 || seedRan.current) return
    seedRan.current = true
    ;(async () => {
      setBusy(SEED_FILE)
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}seed/${encodeURIComponent(SEED_FILE)}`)
        if (!res.ok) throw new Error(String(res.status))
        const file = new File([await res.blob()], SEED_FILE)
        const source = await parseFile(file)
        setState((s) => (s ? { ...s, sources: [source], seedLoaded: true } : s))
      } catch (err) {
        console.warn('Startdatensatz nicht geladen:', err)
        setState((s) => (s ? { ...s, seedLoaded: true } : s))
      } finally {
        setBusy(null)
      }
    })()
  }, [state])

  /* ------------------------------- Aktionen -------------------------------- */

  const patch = useCallback((fn: (s: AppState) => AppState) => setState((s) => (s ? fn(s) : s)), [])

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      for (const file of Array.from(files)) {
        setBusy(file.name)
        try {
          const source = await parseFile(file)
          patch((s) => ({ ...s, sources: [...s.sources, source] }))
        } catch (err) {
          alert(`"${file.name}" konnte nicht gelesen werden.\n\n${err}`)
        } finally {
          setBusy(null)
        }
      }
    },
    [patch],
  )

  const replaceSource = useCallback(
    async (id: string, file: File) => {
      setBusy(file.name)
      try {
        const parsed = await parseFile(file)
        patch((s) => ({
          ...s,
          sources: s.sources.map((src) =>
            src.id === id ? { ...parsed, id: src.id, active: src.active, addedAt: Date.now() } : src,
          ),
        }))
      } catch (err) {
        alert(`"${file.name}" konnte nicht gelesen werden.\n\n${err}`)
      } finally {
        setBusy(null)
      }
    },
    [patch],
  )

  const assign = useCallback(
    (key: string, tierId: string | null, beforeKey?: string | null) => {
      patch((s) => {
        const tiers = s.tiers.map((t) => ({ ...t, playerIds: t.playerIds.filter((id) => id !== key) }))
        if (tierId !== null) {
          const t = tiers.find((x) => x.id === tierId)
          if (t) {
            // beforeKey wird auf der bereits bereinigten Liste gesucht — kein Off-by-one
            const i = beforeKey ? t.playerIds.indexOf(beforeKey) : -1
            const at = i >= 0 ? i : t.playerIds.length
            t.playerIds = [...t.playerIds.slice(0, at), key, ...t.playerIds.slice(at)]
          }
        }
        return { ...s, tiers }
      })
    },
    [patch],
  )

  const drag = useDragDrop(assign)

  const toggleMeta = useCallback(
    (key: string, field: 'favorite' | 'handcuff') =>
      patch((s) => ({
        ...s,
        meta: { ...s.meta, [key]: { ...s.meta[key], [field]: !s.meta[key]?.[field] } },
      })),
    [patch],
  )

  /* --------------------------------- Drafts -------------------------------- */

  const patchDraft = useCallback(
    (fn: (d: import('./types').Draft) => import('./types').Draft) =>
      patch((s) => ({
        ...s,
        drafts: s.drafts.map((d) => (d.id === s.activeDraftId ? fn(d) : d)),
      })),
    [patch],
  )

  const draftHandlers = useMemo(
    () => ({
      create: (name: string, teams: number, rounds: number, snake: boolean, mySlot: number) => {
        setDraftListOpen(false)
        patch((s) => {
          const d = createDraft(name, teams, rounds, snake, mySlot)
          return { ...s, drafts: [...s.drafts, d], activeDraftId: d.id }
        })
      },
      open: (id: string | null) => {
        setDraftListOpen(false)
        patch((s) => ({ ...s, activeDraftId: id }))
      },
      remove: (id: string) => {
        setDraftListOpen(true)
        patch((s) => ({
          ...s,
          drafts: s.drafts.filter((d) => d.id !== id),
          activeDraftId: s.activeDraftId === id ? null : s.activeDraftId,
        }))
      },
      rename: (id: string, name: string) =>
        patch((s) => ({ ...s, drafts: s.drafts.map((d) => (d.id === id ? { ...d, name } : d)) })),
      pick: (index: number, key: string | null) => patchDraft((d) => setPick(d, index, key)),
      renameTeam: (teamIndex: number, name: string) =>
        patchDraft((d) => ({ ...d, teams: d.teams.map((t, i) => (i === teamIndex ? { ...t, name } : t)) })),
      setMyTeam: (teamId: string | null) => patchDraft((d) => ({ ...d, myTeamId: teamId })),
    }),
    [patch, patchDraft],
  )

  /* -------------------------------- Ableitung ------------------------------- */

  const players = useMemo(() => (state ? buildBoard(state) : []), [state])
  const playersByKey = useMemo(() => new Map(players.map((p) => [p.key, p])), [players])
  const hideDrafted = state?.settings.hideDrafted ?? false
  const filtered = useMemo(
    () => applyFilters(players, { ...filters, hideDrafted }),
    [players, filters, hideDrafted],
  )
  const visibleKeys = useMemo(() => new Set(filtered.map((p) => p.key)), [filtered])
  const poolPlayers = useMemo(() => filtered.filter((p) => p.tierId === null), [filtered])

  if (!state) return <div className="loading">Lade …</div>

  const assignedCount = state.tiers.reduce((n, t) => n + t.playerIds.length, 0)
  const activeSources = state.sources.filter((s) => s.active).length
  const activeDraft = state.drafts.find((d) => d.id === state.activeDraftId) ?? null
  const draftedCount = players.reduce((n, p) => n + (p.drafted ? 1 : 0), 0)

  return (
    <div className="app">
      <header className="topbar">
        <h1>
          <span className="logo">🏈</span> Draft Board <span className="year">2026</span>
        </h1>

        <nav className="tabs">
          <button className={tab === 'board' ? 'on' : ''} onClick={() => setTab('board')}>
            Board
          </button>
          <button className={tab === 'draft' ? 'on' : ''} onClick={() => setTab('draft')}>
            Draft
            {activeDraft && <span className="pill live">{activeDraft.name}</span>}
          </button>
          <button className={tab === 'sources' ? 'on' : ''} onClick={() => setTab('sources')}>
            Quellen <span className="pill">{activeSources}/{state.sources.length}</span>
          </button>
        </nav>

        <div className="topbar-right">
          <label className="field">
            Scoring
            <select
              value={state.settings.scoring}
              onChange={(e) =>
                patch((s) => ({ ...s, settings: { ...s.settings, scoring: e.target.value as Scoring } }))
              }
            >
              <option value="ppr">PPR</option>
              <option value="half">Half-PPR</option>
              <option value="std">Standard</option>
            </select>
          </label>
          <span className="stat">
            {players.length} Spieler · {assignedCount} im Board
            {activeDraft && ` · ${draftedCount} gedraftet`}
          </span>
        </div>
      </header>

      {tab === 'board' ? (
        <>
          <div className="filterbar">
            <div className="pos-filter">
              {POSITIONS.map((pos) => {
                const on = filters.positions.includes(pos)
                return (
                  <button
                    key={pos}
                    className={`pos-chip pos-${pos}${on ? ' on' : ''}`}
                    onClick={() =>
                      setFilters((f) => ({
                        ...f,
                        positions: on ? f.positions.filter((p) => p !== pos) : [...f.positions, pos as Position],
                      }))
                    }
                  >
                    {pos}
                  </button>
                )
              })}
              {filters.positions.length > 0 && (
                <button className="link" onClick={() => setFilters((f) => ({ ...f, positions: [] }))}>
                  alle
                </button>
              )}
            </div>

            <input
              className="search"
              placeholder="Spieler oder Team suchen…"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            />

            <button
              className={`toggle${filters.favoritesOnly ? ' on' : ''}`}
              onClick={() => setFilters((f) => ({ ...f, favoritesOnly: !f.favoritesOnly }))}
            >
              ♥ Favoriten
            </button>
            <button
              className={`toggle${filters.handcuffsOnly ? ' on' : ''}`}
              onClick={() => setFilters((f) => ({ ...f, handcuffsOnly: !f.handcuffsOnly }))}
            >
              HC Handcuffs
            </button>
            {activeDraft && (
              <button
                className={`toggle${state.settings.hideDrafted ? ' on' : ''}`}
                onClick={() =>
                  patch((s) => ({ ...s, settings: { ...s.settings, hideDrafted: !s.settings.hideDrafted } }))
                }
                title="Gedraftete Spieler durchgestrichen anzeigen oder ganz ausblenden"
              >
                Gedraftete ausblenden
              </button>
            )}

            <span className="spacer" />

            {!state.settings.showPool && (
              <button
                className="toggle"
                onClick={() => patch((s) => ({ ...s, settings: { ...s.settings, showPool: true } }))}
              >
                Pool einblenden
              </button>
            )}
          </div>

          <main className="workspace">
            <Board
              tiers={state.tiers}
              playersByKey={playersByKey}
              visibleKeys={visibleKeys}
              columns={filters.positions.length ? filters.positions : POSITIONS}
              drag={drag}
              onToggleFavorite={(k) => toggleMeta(k, 'favorite')}
              onToggleHandcuff={(k) => toggleMeta(k, 'handcuff')}
              onAssign={assign}
              onAddTier={() => patch((s) => ({ ...s, tiers: [...s.tiers, newTier(s.tiers.length, TIER_COLORS)] }))}
              onUpdateTier={(id, p) =>
                patch((s) => ({ ...s, tiers: s.tiers.map((t) => (t.id === id ? { ...t, ...p } : t)) }))
              }
              onDeleteTier={(id) =>
                patch((s) => {
                  const t = s.tiers.find((x) => x.id === id)
                  if (t && t.playerIds.length > 0 && !confirm(`"${t.label}" löschen? ${t.playerIds.length} Spieler gehen zurück in den Pool.`))
                    return s
                  return { ...s, tiers: s.tiers.filter((x) => x.id !== id) }
                })
              }
              onMoveTier={(id, dir) =>
                patch((s) => {
                  const i = s.tiers.findIndex((t) => t.id === id)
                  const j = i + dir
                  if (i < 0 || j < 0 || j >= s.tiers.length) return s
                  const tiers: Tier[] = [...s.tiers]
                  ;[tiers[i], tiers[j]] = [tiers[j], tiers[i]]
                  return { ...s, tiers }
                })
              }
            />

            {state.settings.showPool && (
              <Pool
                players={poolPlayers}
                tiers={state.tiers}
                drag={drag}
                onToggleFavorite={(k) => toggleMeta(k, 'favorite')}
                onToggleHandcuff={(k) => toggleMeta(k, 'handcuff')}
                onAssign={assign}
                onClose={() => patch((s) => ({ ...s, settings: { ...s.settings, showPool: false } }))}
              />
            )}
          </main>
        </>
      ) : tab === 'draft' ? (
        <main className="workspace single draft">
          <DraftView
            drafts={state.drafts}
            activeDraft={activeDraft}
            listOpen={draftListOpen}
            onShowList={setDraftListOpen}
            tiers={state.tiers}
            players={players}
            playersByKey={playersByKey}
            showPlayers={state.settings.showDraftPlayers}
            onCreate={draftHandlers.create}
            onOpen={draftHandlers.open}
            onDelete={draftHandlers.remove}
            onRename={draftHandlers.rename}
            onSetPick={draftHandlers.pick}
            onRenameTeam={draftHandlers.renameTeam}
            onSetMyTeam={draftHandlers.setMyTeam}
            onTogglePlayers={() =>
              patch((s) => ({ ...s, settings: { ...s.settings, showDraftPlayers: !s.settings.showDraftPlayers } }))
            }
          />
        </main>
      ) : (
        <main className="workspace single">
          <Sources
            sources={state.sources}
            busy={busy}
            onAddFiles={addFiles}
            onReplace={replaceSource}
            onDelete={(id) => patch((s) => ({ ...s, sources: s.sources.filter((x) => x.id !== id) }))}
            onToggleActive={(id) =>
              patch((s) => ({ ...s, sources: s.sources.map((x) => (x.id === id ? { ...x, active: !x.active } : x)) }))
            }
            onReset={() => {
              seedRan.current = false
              setState({ ...EMPTY_STATE })
            }}
            onToggleSheet={(sourceId, sheetName) =>
              patch((s) => ({
                ...s,
                sources: s.sources.map((src) =>
                  src.id !== sourceId
                    ? src
                    : {
                        ...src,
                        sheets: src.sheets.map((sh) => (sh.name === sheetName ? { ...sh, enabled: !sh.enabled } : sh)),
                      },
                ),
              }))
            }
          />
        </main>
      )}

      {busy && tab === 'board' && <div className="toast">Verarbeite {busy} …</div>}

      {drag.dragKey && drag.pointer && (
        <div className="drag-ghost" style={{ left: drag.pointer.x + 12, top: drag.pointer.y + 12 }}>
          {(() => {
            const p = playersByKey.get(drag.dragKey)
            return p ? (
              <span className={`ghost-card pos-${p.pos}`}>
                <b>{p.pos}{p.positionRank}</b> {p.name}
              </span>
            ) : null
          })()}
        </div>
      )}
    </div>
  )
}
