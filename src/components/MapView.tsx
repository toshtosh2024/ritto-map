import L from 'leaflet'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import 'leaflet/dist/leaflet.css'
import { MODERN_LAYERS, type TileLayerDef } from '../config/layers'
import CompareSlider from './CompareSlider'
import Toast from './Toast'

const modernLayer = MODERN_LAYERS[0]
const clipEvents = 'move zoom zoomend viewreset resize'
const historyErrorMessage = '歴史地図の一部が読み込めません。別の年代をお試しください'

type MapViewProps = {
  historyLayer: TileLayerDef
  onMapReady?: (map: L.Map) => void
}

export default function MapView({ historyLayer, onMapReady }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const [ratio, setRatio] = useState(0.5)
  const ratioRef = useRef(ratio)
  const warnedLayers = useRef(new Set<string>())
  const [failedLayerId, setFailedLayerId] = useState<string | null>(null)
  const dismissToast = useCallback(() => setFailedLayerId(null), [])

  const updateClip = useCallback(() => {
    const map = mapRef.current
    const pane = map?.getPane('historyPane')
    if (!map || !pane) return

    const size = map.getSize()
    const nw = map.containerPointToLayerPoint([0, 0])
    const se = map.containerPointToLayerPoint(size)
    const clipX = nw.x + size.x * ratioRef.current
    pane.style.clip = `rect(${nw.y}px, ${clipX}px, ${se.y}px, ${nw.x}px)`
  }, [])

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return

    const map = L.map(container, {
      center: [35.0258, 135.9990],
      zoom: 16,
      minZoom: 10,
      maxZoom: 18,
    })

    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>')
    const historyPane = map.createPane('historyPane')
    historyPane.style.zIndex = '250'

    L.tileLayer(modernLayer.url, {
      attribution: modernLayer.attribution,
      minZoom: modernLayer.minZoom,
      maxNativeZoom: modernLayer.maxNativeZoom,
      maxZoom: map.getMaxZoom(),
    }).addTo(map)

    mapRef.current = map
    map.on(clipEvents, updateClip)
    updateClip()

    const resizeObserver = new ResizeObserver(() => map.invalidateSize())
    resizeObserver.observe(container)

    return () => {
      resizeObserver.disconnect()
      map.off(clipEvents, updateClip)
      map.remove()
      mapRef.current = null
    }
  }, [updateClip])

  useLayoutEffect(() => {
    ratioRef.current = ratio
    updateClip()
  }, [ratio, updateClip])

  useLayoutEffect(() => {
    const map = mapRef.current
    if (!map) return

    const layer = L.tileLayer(historyLayer.url, {
      pane: 'historyPane',
      attribution: historyLayer.attribution,
      minZoom: historyLayer.minZoom ?? map.getMinZoom(),
      maxNativeZoom: historyLayer.maxNativeZoom,
      maxZoom: map.getMaxZoom(),
      tms: historyLayer.tms,
    })

    let errorCount = 0
    function handleTileError() {
      errorCount += 1
      if (errorCount < 5 || warnedLayers.current.has(historyLayer.id)) return
      warnedLayers.current.add(historyLayer.id)
      setFailedLayerId(historyLayer.id)
    }

    layer.on('tileerror', handleTileError).addTo(map)
    return () => {
      layer.off('tileerror', handleTileError)
      layer.remove()
    }
  }, [historyLayer])

  useEffect(() => {
    const map = mapRef.current
    if (map) onMapReady?.(map)
  }, [onMapReady])

  return (
    <div className="map-frame">
      <div ref={containerRef} className="map-view" />
      <CompareSlider
        ratio={ratio}
        onRatioChange={setRatio}
        historyLabel={historyLayer.shortLabel}
        modernLabel={modernLayer.shortLabel}
      />
      {failedLayerId && (
        <Toast key={failedLayerId} message={historyErrorMessage} onDismiss={dismissToast} />
      )}
    </div>
  )
}
