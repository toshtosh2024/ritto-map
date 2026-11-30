import { useState } from 'react'
import EraSelector from './components/EraSelector'
import InfoModal from './components/InfoModal'
import MapView from './components/MapView'
import { HISTORY_LAYERS } from './config/layers'

export default function App() {
  const [historyId, setHistoryId] = useState(HISTORY_LAYERS[0].id)
  const [infoOpen, setInfoOpen] = useState(false)
  const historyLayer = HISTORY_LAYERS.find(({ id }) => id === historyId) ?? HISTORY_LAYERS[0]

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>旧東海道 今昔マップ</h1>
          <p>栗東・手原</p>
        </div>
        <EraSelector value={historyLayer.id} onChange={setHistoryId} />
        <button
          type="button"
          className="info-button"
          aria-label="このアプリについて"
          aria-haspopup="dialog"
          onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true })
            setInfoOpen(true)
          }}
        >
          <span aria-hidden="true">ⓘ</span>
        </button>
      </header>
      <main className="map-area" aria-label="栗東・手原の地図">
        <MapView historyLayer={historyLayer} />
      </main>
      {infoOpen && <InfoModal onClose={() => setInfoOpen(false)} />}
    </div>
  )
}
