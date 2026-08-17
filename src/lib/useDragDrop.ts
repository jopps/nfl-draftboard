import { useCallback, useEffect, useRef, useState } from 'react'

export interface DropTarget {
  /** null = Pool */
  tierId: string | null
  /** vor diesem Spieler einfügen; null = ans Ende */
  beforeKey: string | null
}

export interface DragApi {
  dragKey: string | null
  pointer: { x: number; y: number } | null
  target: DropTarget | null
  start: (key: string, e: React.PointerEvent) => void
}

const THRESHOLD = 4
const EDGE = 60 // Randzone für Auto-Scroll
const SPEED = 14

/**
 * Drag & Drop auf Basis von Pointer-Events statt der HTML5-Drag-API:
 * funktioniert identisch mit Maus, Trackpad und Touch und erlaubt
 * Auto-Scroll während des Ziehens.
 */
export function useDragDrop(onDrop: (key: string, tierId: string | null, beforeKey: string | null) => void): DragApi {
  const [dragKey, setDragKey] = useState<string | null>(null)
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null)
  const [target, setTarget] = useState<DropTarget | null>(null)

  const session = useRef<{ key: string; x0: number; y0: number; active: boolean } | null>(null)
  const latest = useRef<{ target: DropTarget | null }>({ target: null })
  const scroller = useRef<number | null>(null)

  const stopScroll = () => {
    if (scroller.current !== null) {
      cancelAnimationFrame(scroller.current)
      scroller.current = null
    }
  }

  const resolve = useCallback((x: number, y: number): DropTarget | null => {
    const el = document.elementFromPoint(x, y)
    if (!el) return null

    const zone = el.closest('[data-drop]') as HTMLElement | null
    if (!zone) return null
    if (zone.dataset.drop === 'pool') return { tierId: null, beforeKey: null }

    const tierId = zone.dataset.tierId ?? null
    if (!tierId) return null

    const card = el.closest('[data-card-key]') as HTMLElement | null
    if (!card || !card.parentElement) return { tierId, beforeKey: null }

    const list = card.parentElement
    const cards = [...list.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !!c.dataset.cardKey)
    const i = cards.indexOf(card)
    if (i < 0) return { tierId, beforeKey: null }

    const r = card.getBoundingClientRect()
    const after = y > r.top + r.height / 2
    const at = after ? i + 1 : i
    return { tierId, beforeKey: cards[at]?.dataset.cardKey ?? null }
  }, [])

  const autoScroll = useCallback((y: number) => {
    stopScroll()
    const board = document.querySelector('.board') as HTMLElement | null
    if (!board) return
    const r = board.getBoundingClientRect()
    const up = y < r.top + EDGE
    const down = y > r.bottom - EDGE
    if (!up && !down) return
    const step = () => {
      board.scrollTop += up ? -SPEED : SPEED
      scroller.current = requestAnimationFrame(step)
    }
    scroller.current = requestAnimationFrame(step)
  }, [])

  const start = useCallback(
    (key: string, e: React.PointerEvent) => {
      if (e.button !== 0) return
      const el = e.target as HTMLElement
      // Klicks auf Bedienelemente in der Karte nicht als Drag interpretieren
      if (el.closest('button, select, input, a') && !el.closest('[data-drag-handle]')) return
      // Mit dem Finger zieht nur der Griff — sonst liesse sich die Liste nicht scrollen
      if (e.pointerType !== 'mouse' && !el.closest('[data-drag-handle]')) return
      session.current = { key, x0: e.clientX, y0: e.clientY, active: false }
    },
    [],
  )

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const s = session.current
      if (!s) return
      if (!s.active) {
        if (Math.abs(e.clientX - s.x0) < THRESHOLD && Math.abs(e.clientY - s.y0) < THRESHOLD) return
        s.active = true
        setDragKey(s.key)
        document.body.classList.add('is-dragging-global')
      }
      e.preventDefault()
      setPointer({ x: e.clientX, y: e.clientY })
      const t = resolve(e.clientX, e.clientY)
      latest.current.target = t
      setTarget(t)
      autoScroll(e.clientY)
    }

    const up = () => {
      const s = session.current
      session.current = null
      stopScroll()
      if (!s?.active) return
      const t = latest.current.target
      if (t) onDrop(s.key, t.tierId, t.beforeKey)
      latest.current.target = null
      setDragKey(null)
      setPointer(null)
      setTarget(null)
      document.body.classList.remove('is-dragging-global')
    }

    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      stopScroll()
    }
  }, [onDrop, resolve, autoScroll])

  return { dragKey, pointer, target, start }
}
