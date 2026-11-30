import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'

type CompareSliderProps = {
  ratio: number
  onRatioChange: (ratio: number) => void
  historyLabel: string
  modernLabel: string
}

function clampRatio(value: number) {
  return Math.min(1, Math.max(0, value))
}

export default function CompareSlider({
  ratio,
  onRatioChange,
  historyLabel,
  modernLabel,
}: CompareSliderProps) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ pointerId: number; startX: number; startRatio: number } | null>(null)

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || drag.current) return
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { pointerId: event.pointerId, startX: event.clientX, startRatio: ratio }
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const activeDrag = drag.current
    const width = overlayRef.current?.getBoundingClientRect().width
    if (!activeDrag || event.pointerId !== activeDrag.pointerId || !width) return
    onRatioChange(clampRatio(activeDrag.startRatio + (event.clientX - activeDrag.startX) / width))
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerId === drag.current?.pointerId) drag.current = null
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    let nextRatio: number
    switch (event.key) {
      case 'ArrowLeft':
        nextRatio = ratio - 0.05
        break
      case 'ArrowRight':
        nextRatio = ratio + 0.05
        break
      case 'Home':
        nextRatio = 0
        break
      case 'End':
        nextRatio = 1
        break
      default:
        return
    }
    event.preventDefault()
    onRatioChange(clampRatio(nextRatio))
  }

  return (
    <div
      className="compare-overlay"
      ref={overlayRef}
      style={{ '--compare-position': `${ratio * 100}%` } as CSSProperties}
    >
      <div className="compare-side compare-side--history">
        <span className="compare-badge">{historyLabel}</span>
      </div>
      <div className="compare-side compare-side--modern">
        <span className="compare-badge">{modernLabel}</span>
      </div>
      <div className="compare-line" />
      <div
        className="compare-grip"
        role="slider"
        aria-label="歴史地図と現代地図の境界"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(ratio * 100)}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => {
          handlePointerMove(event)
          endDrag(event)
        }}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onKeyDown={handleKeyDown}
      >
        <span aria-hidden="true">◀ ▶</span>
      </div>
    </div>
  )
}
