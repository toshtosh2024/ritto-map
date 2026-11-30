import MapView from './components/MapView'

export default function App() {
  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>旧東海道 今昔マップ</h1>
          <p>栗東・手原</p>
        </div>
      </header>
      <main className="map-area" aria-label="栗東・手原の地図">
        <MapView />
      </main>
    </div>
  )
}
