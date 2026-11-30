import { useEffect, useId, useLayoutEffect, useRef, type Ref } from 'react'
import { spotCategories } from '../config/spotCategories'
import type { Spot } from '../types'
import ShopInfo from './ShopInfo'

type SpotSheetProps = {
  spot: Spot
  onClose: () => void
  ref: Ref<HTMLElement>
}

export default function SpotSheet({ spot, onClose, ref }: SpotSheetProps) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    closeRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <section ref={ref} className="spot-sheet" role="dialog" aria-modal="false" aria-labelledby={titleId}>
      <header className="spot-sheet-header">
        <div>
          <p className="spot-category">{spotCategories[spot.category].label}</p>
          <h2 id={titleId}>{spot.name}</h2>
          <p className="spot-kana">{spot.kana}</p>
        </div>
        <button ref={closeRef} type="button" className="spot-close" aria-label="閉じる" onClick={onClose}>
          <span aria-hidden="true">×</span>
        </button>
      </header>
      <div className="spot-sheet-body">
        {spot.isDummy && <p className="spot-note">※ 解説・写真はダミーです</p>}
        {spot.photos.map((photo) => (
          <figure className="spot-photo" key={photo.src}>
            <img src={`${import.meta.env.BASE_URL}${photo.src}`} alt={photo.caption} />
            <figcaption>{[photo.caption, photo.year, photo.credit].filter(Boolean).join(' · ')}</figcaption>
          </figure>
        ))}
        <p className="spot-summary">{spot.summary}</p>
        <p>{spot.description}</p>
        {spot.shop && <ShopInfo shop={spot.shop} />}
      </div>
    </section>
  )
}
