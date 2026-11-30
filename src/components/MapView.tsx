import L from 'leaflet'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import 'leaflet/dist/leaflet.css'
import { MODERN_LAYERS, type TileLayerDef } from '../config/layers'
import { spotCategories } from '../config/spotCategories'
import { useSpots } from '../hooks/useSpots'
import type { Spot } from '../types'
import CompareSlider from './CompareSlider'
import SpotSheet from './SpotSheet'
import Toast from './Toast'

const modernLayer = MODERN_LAYERS[0]
const clipEvents = 'move zoom zoomend viewreset resize'
const historyErrorMessage = '歴史地図の一部が読み込めません。別の年代をお試しください'
const spotsErrorMessage = 'スポット情報を読み込めませんでした'
const emptySpots: Spot[] = []
const markerSize = 36

type MapViewProps = {
  historyLayer: TileLayerDef
  onMapReady?: (map: L.Map) => void
}

export default function MapView({ historyLayer, onMapReady }: MapViewProps) {
  const frameRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markersRef = useRef(new Map<string, L.Marker>())
  const [ratio, setRatio] = useState(0.5)
  const ratioRef = useRef(ratio)
  const warnedLayers = useRef(new Set<string>())
  const [failedLayerId, setFailedLayerId] = useState<string | null>(null)
  const dismissToast = useCallback(() => setFailedLayerId(null), [])
  const spotsState = useSpots()
  const spots = spotsState.status === 'ready' ? spotsState.spots : emptySpots
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null)
  const selectedSpot = spots.find(({ id }) => id === selectedSpotId)
  const [spotsErrorDismissed, setSpotsErrorDismissed] = useState(false)
  const dismissSpotsError = useCallback(() => setSpotsErrorDismissed(true), [])

  const closeSpot = useCallback(() => {
    if (selectedSpotId) {
      markersRef.current.get(selectedSpotId)?.getElement()?.focus({ preventScroll: true })
    }
    setSelectedSpotId(null)
  }, [selectedSpotId])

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
    const closeSpotOnMapClick = () => setSelectedSpotId(null)
    map.on('click', closeSpotOnMapClick)
    updateClip()

    const resizeObserver = new ResizeObserver(() => map.invalidateSize())
    resizeObserver.observe(container)

    return () => {
      resizeObserver.disconnect()
      map.off(clipEvents, updateClip)
      map.off('click', closeSpotOnMapClick)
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

  useLayoutEffect(() => {
    const map = mapRef.current
    if (!map) return

    const markers = markersRef.current
    for (const spot of spots) {
      const { icon, color } = spotCategories[spot.category]
      const marker = L.marker([spot.lat, spot.lng], {
        pane: 'markerPane',
        title: spot.name,
        alt: spot.name,
        icon: L.divIcon({
          className: 'spot-marker',
          html: `<span class="spot-pin" style="--spot-color:${color}" aria-hidden="true">${icon}</span>`,
          iconSize: [markerSize, markerSize],
        }),
      })
      marker.on('click', () => setSelectedSpotId(spot.id)).addTo(map)
      marker.getElement()?.setAttribute('aria-label', spot.name)
      markers.set(spot.id, marker)
    }

    return () => {
      markers.forEach((marker) => {
        marker.off('click')
        marker.remove()
      })
      markers.clear()
    }
  }, [spots])

  useLayoutEffect(() => {
    markersRef.current.forEach((marker, id) => {
      const isSelected = id === selectedSpotId
      marker.setZIndexOffset(isSelected ? 1000 : 0)
      const element = marker.getElement()
      element?.classList.toggle('spot-marker--selected', isSelected)
      element?.setAttribute('aria-expanded', String(isSelected))
    })
  }, [spots, selectedSpotId])

  useLayoutEffect(() => {
    const frame = frameRef.current
    const sheet = sheetRef.current
    const map = mapRef.current
    if (!selectedSpot || !frame || !sheet || !map) return

    const updateSheetHeight = () => {
      frame.style.setProperty('--spot-sheet-height', `${frame.clientHeight - sheet.offsetTop}px`)
    }
    updateSheetHeight()
    const observer = new ResizeObserver(updateSheetHeight)
    observer.observe(sheet)
    observer.observe(frame)

    // Place the pin in the upper part of the map visible above the sheet.
    const offset = map.getSize().y / 2 - sheet.offsetTop * 0.35
    const center = map.project([selectedSpot.lat, selectedSpot.lng]).add([0, offset])
    map.panTo(map.unproject(center), { animate: false })

    return () => {
      observer.disconnect()
      frame.style.removeProperty('--spot-sheet-height')
    }
  }, [selectedSpot])

  useEffect(() => {
    const map = mapRef.current
    if (map) onMapReady?.(map)
  }, [onMapReady])

  return (
    <div ref={frameRef} className={selectedSpot ? 'map-frame map-frame--spot-open' : 'map-frame'}>
      <div ref={containerRef} className="map-view" />
      <CompareSlider
        ratio={ratio}
        onRatioChange={setRatio}
        historyLabel={historyLayer.shortLabel}
        modernLabel={modernLayer.shortLabel}
      />
      {selectedSpot && <SpotSheet key={selectedSpot.id} spot={selectedSpot} onClose={closeSpot} ref={sheetRef} />}
      {spotsState.status === 'error' && !spotsErrorDismissed ? (
        <Toast key="spots-error" message={spotsErrorMessage} onDismiss={dismissSpotsError} />
      ) : failedLayerId && (
        <Toast key={failedLayerId} message={historyErrorMessage} onDismiss={dismissToast} />
      )}
    </div>
  )
}
