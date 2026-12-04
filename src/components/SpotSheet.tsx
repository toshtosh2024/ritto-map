import {
  useEffect, useId, useLayoutEffect, useRef, useState,
  type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent, type RefObject,
} from 'react'
import { spotCategories } from '../config/spotCategories'
import type { Spot } from '../types'
import ShopInfo from './ShopInfo'

export const sheetTransitionMs = 250
export type SheetStage = 0 | 1 | 2

const stages = [0, 1, 2] as const
const stageLabels = ['小', '中', '大']
const dragThreshold = 4
const flickSpeed = 0.5
const velocityWindowMs = 100
const stageHeightTolerance = 1

type Drag = {
  pointerId: number
  startY: number
  startHeight: number
  moved: boolean
  samples: { y: number; time: number }[]
}

type SpotSheetProps = {
  spot: Spot
  frameRef: RefObject<HTMLDivElement | null>
  stage: SheetStage
  closing: boolean
  onStageChange: (stage: SheetStage) => void
  onAlign: (spot: Spot, height: number, onlyIfCovered: boolean) => void
  onClose: () => void
  onClosed: () => void
}

function stepStage(stage: SheetStage, direction: number) {
  return stages[Math.max(0, Math.min(2, stage + direction))]
}

export default function SpotSheet({
  spot, frameRef, stage, closing, onStageChange, onAlign, onClose, onClosed,
}: SpotSheetProps) {
  const titleId = useId()
  const sheetRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const suppressGripClick = useRef(false)
  const focusPending = useRef(true)
  const hasMeasured = useRef(false)
  const previousAlignment = useRef<{ spotId: string; stage: SheetStage } | null>(null)
  const [sizes, setSizes] = useState<{ spotId: string; heights: [number, number, number] } | null>(null)
  const [dragHeight, setDragHeight] = useState<number | null>(null)
  const heights = sizes?.heights
  const height = closing ? 0 : Math.min(dragHeight ?? heights?.[stage] ?? 0, heights?.[2] ?? 0)
  const measured = sizes?.spotId === spot.id

  useLayoutEffect(() => {
    const frame = frameRef.current
    const heading = headingRef.current
    if (!frame || !heading) return

    const measure = () => {
      hasMeasured.current = true
      const frameHeight = frame.getBoundingClientRect().height
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      const large = Math.max(0, frameHeight - 8 * rem)
      const small = Math.min(large, heading.getBoundingClientRect().height + 2.5 * rem)
      const middle = Math.min(large, Math.max(small, frameHeight / 2))
      const nextHeights: [number, number, number] = [small, middle, large]
      setSizes((current) => (
        current?.spotId === spot.id && current.heights.every((value, index) => value === nextHeights[index])
          ? current : { spotId: spot.id, heights: nextHeights }
      ))
    }

    let frameId = 0
    if (hasMeasured.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      measure()
    } else {
      // Let the browser commit the initial zero height before setting the target.
      frameId = requestAnimationFrame(() => { frameId = requestAnimationFrame(measure) })
    }
    const observer = new ResizeObserver(() => {
      if (hasMeasured.current) measure()
    })
    observer.observe(frame)
    observer.observe(heading)
    return () => {
      cancelAnimationFrame(frameId)
      observer.disconnect()
    }
  }, [frameRef, spot.id])

  useLayoutEffect(() => {
    const frame = frameRef.current
    const sheet = sheetRef.current
    if (!frame || !sheet) return

    const syncHeight = () => frame.style.setProperty('--spot-sheet-height', `${sheet.getBoundingClientRect().height}px`)
    syncHeight()
    const observer = new ResizeObserver(syncHeight)
    observer.observe(sheet)
    return () => {
      observer.disconnect()
      frame.style.removeProperty('--spot-sheet-height')
    }
  }, [frameRef])

  useLayoutEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0
  }, [spot.id])

  useLayoutEffect(() => {
    focusPending.current = !closing
    if (closing) {
      drag.current = null
      setDragHeight(null)
    }
  }, [closing])

  useLayoutEffect(() => {
    if (closing) {
      previousAlignment.current = null
      return
    }
    if (!measured || !heights) return

    const previous = previousAlignment.current
    previousAlignment.current = { spotId: spot.id, stage }
    const spotChanged = previous?.spotId !== spot.id
    if (spotChanged || (previous.stage !== stage && stage !== 2)) {
      onAlign(spot, heights[stage], !spotChanged)
    }
  }, [closing, heights, measured, onAlign, spot, stage])

  useLayoutEffect(() => {
    const sheet = sheetRef.current
    if (!sheet || (!closing && (!measured || dragHeight !== null || !focusPending.current))) return

    function finish() {
      if (closing) {
        onClosed()
        return
      }
      const app = frameRef.current?.closest('.app')
      const scrollTop = app?.scrollTop ?? 0
      const scrollLeft = app?.scrollLeft ?? 0
      focusPending.current = false
      closeRef.current?.focus({ preventScroll: true })
      sheet?.scrollTo(0, 0)
      app?.scrollTo(scrollLeft, scrollTop)
    }

    const animations = sheet.getAnimations()
    if (animations.length === 0) {
      finish()
      return
    }
    let active = true
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (active) finish()
    })
    return () => { active = false }
  }, [closing, dragHeight, frameRef, height, measured, onClosed])

  useEffect(() => {
    if (closing) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [closing, onClose])

  function handlePointerDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || drag.current || !sheetRef.current || !heights) return
    if (event.target instanceof Element && event.target.closest('.spot-close')) return

    focusPending.current = false
    suppressGripClick.current = false
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight: sheetRef.current.getBoundingClientRect().height,
      moved: false,
      samples: [{ y: event.clientY, time: event.timeStamp }],
    }
    setDragHeight(drag.current.startHeight)
  }

  function updateDrag(active: Drag, event: PointerEvent<HTMLElement>) {
    const delta = active.startY - event.clientY
    active.moved ||= Math.abs(delta) >= dragThreshold
    active.samples = active.samples.filter(({ time }) => event.timeStamp - time <= velocityWindowMs)
    active.samples.push({ y: event.clientY, time: event.timeStamp })
    return Math.max(0, Math.min(heights?.[2] ?? 0, active.startHeight + delta))
  }

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const active = drag.current
    if (!active || active.pointerId !== event.pointerId) return
    const nextHeight = updateDrag(active, event)
    if (active.moved) setDragHeight(nextHeight)
  }

  function finishDrag(event: PointerEvent<HTMLElement>) {
    const active = drag.current
    if (!active || active.pointerId !== event.pointerId || !heights) return
    drag.current = null
    setDragHeight(null)
    if (event.type !== 'pointerup') return

    const endHeight = updateDrag(active, event)
    if (!active.moved) return
    suppressGripClick.current = true
    const sample = active.samples[0]
    const elapsed = event.timeStamp - sample.time
    const velocity = elapsed > 0 ? (sample.y - event.clientY) / elapsed : 0
    if (endHeight < heights[0] / 2 || (velocity <= -flickSpeed && endHeight < heights[0])) {
      onClose()
    } else if (velocity >= flickSpeed) {
      const next = stages.find((candidate) => heights[candidate] > endHeight + stageHeightTolerance)
      onStageChange(next ?? 2)
    } else if (velocity <= -flickSpeed) {
      const next = [...stages].reverse().find((candidate) => heights[candidate] < endHeight - stageHeightTolerance)
      if (next === undefined) onClose()
      else onStageChange(next)
    } else {
      const nearest = stages.reduce<SheetStage>((best, candidate) =>
        Math.abs(heights[candidate] - endHeight) < Math.abs(heights[best] - endHeight) ? candidate : best,
      stage)
      onStageChange(nearest)
    }
  }

  function handleGripKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    onStageChange(stepStage(stage, event.key === 'ArrowUp' ? 1 : -1))
  }

  const dragHandlers = {
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: finishDrag,
    onPointerCancel: finishDrag,
    onLostPointerCapture: finishDrag,
  }

  return (
    <section
      ref={sheetRef}
      className={dragHeight === null || closing ? 'spot-sheet' : 'spot-sheet spot-sheet--dragging'}
      style={{ height, '--spot-sheet-duration': `${sheetTransitionMs}ms` } as CSSProperties}
      inert={closing}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
    >
      <div ref={headingRef} className="spot-sheet-heading">
        <button
          type="button"
          className="spot-sheet-grip"
          aria-label={`詳細の高さを変更（現在: ${stageLabels[stage]}）`}
          {...dragHandlers}
          onClick={(event) => {
            if (event.detail === 0 || !suppressGripClick.current) onStageChange(stages[(stage + 1) % stages.length])
          }}
          onKeyDown={handleGripKeyDown}
        >
          <span aria-hidden="true" />
        </button>
        <header className="spot-sheet-header" {...dragHandlers}>
          <div>
            <p className="spot-category">{spotCategories[spot.category].label}</p>
            <h2 id={titleId}>{spot.name}</h2>
            <p className="spot-kana">{spot.kana}</p>
          </div>
          <button ref={closeRef} type="button" className="spot-close" aria-label="閉じる" onClick={onClose}>
            <span aria-hidden="true">×</span>
          </button>
        </header>
      </div>
      <div ref={bodyRef} className="spot-sheet-body">
        {spot.isDummy && <p className="spot-note">※ 解説・写真はダミーです</p>}
        {spot.photos.map((photo) => (
          <figure className="spot-photo" key={photo.src}>
            <img src={`${import.meta.env.BASE_URL}${photo.src}`} alt={photo.caption} />
            <figcaption>
              {[photo.caption, photo.year, photo.credit].filter(Boolean).join(' · ')}
              {photo.license && (
                <>
                  {' · '}
                  {photo.licenseUrl
                    ? <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">{photo.license}</a>
                    : photo.license}
                </>
              )}
              {photo.sourceUrl && (
                <>
                  {' · '}
                  <a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer">出典</a>
                </>
              )}
            </figcaption>
          </figure>
        ))}
        <p className="spot-summary">{spot.summary}</p>
        <p>{spot.description}</p>
        {spot.links && spot.links.length > 0 && (
          <ul className="spot-links">
            {spot.links.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noopener noreferrer">{link.label}</a>
              </li>
            ))}
          </ul>
        )}
        {spot.shop && <ShopInfo shop={spot.shop} />}
      </div>
    </section>
  )
}
