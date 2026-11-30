import L from 'leaflet'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import 'leaflet/dist/leaflet.css'
import { MODERN_LAYERS, type TileLayerDef } from '../config/layers'
import { spotCategories } from '../config/spotCategories'
import { useGeolocation } from '../hooks/useGeolocation'
import { useSpots } from '../hooks/useSpots'
import type { Spot } from '../types'
import CompareSlider from './CompareSlider'
import LocateButton from './LocateButton'
import SpotSheet, { sheetTransitionMs, type SheetStage } from './SpotSheet'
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
  const mapRef = useRef<L.Map | null>(null)
  const markersRef = useRef(new Map<string, L.Marker>())
  const [ratio, setRatio] = useState(0.5)
  const ratioRef = useRef(ratio)
  const warnedLayers = useRef(new Set<string>())
  const [failedLayerId, setFailedLayerId] = useState<string | null>(null)
  const dismissToast = useCallback(() => setFailedLayerId(null), [])
  const spotsState = useSpots()
  const spots = spotsState.status === 'ready' ? spotsState.spots : emptySpots
  const [sheet, setSheet] = useState<{ spotId: string; closing: boolean; restoreFocus: boolean } | null>(null)
  const [sheetStage, setSheetStage] = useState<SheetStage>(1)
  const sheetSpot = spots.find(({ id }) => id === sheet?.spotId)
  const selectedSpotId = sheet?.closing ? null : sheet?.spotId
  const [spotsErrorDismissed, setSpotsErrorDismissed] = useState(false)
  const dismissSpotsError = useCallback(() => setSpotsErrorDismissed(true), [])
  const { status: locationStatus, position, error: locationError, start, stop } = useGeolocation()
  const [locateControl, setLocateControl] = useState<HTMLDivElement | null>(null)
  const [following, setFollowing] = useState(false)
  const needsInitialView = useRef(true)
  const locationLayers = useRef<{ dot: L.CircleMarker; accuracy: L.Circle } | null>(null)
  const [dismissedLocationError, setDismissedLocationError] = useState(locationError)
  const dismissLocationError = useCallback(() => setDismissedLocationError(locationError), [locationError])

  const locateStatus = locationStatus === 'active'
    ? following ? 'following' : 'tracking'
    : locationStatus === 'locating' ? 'locating' : 'idle'

  function handleLocateClick() {
    if (locateStatus === 'idle') {
      needsInitialView.current = true
      setFollowing(true)
      start()
    } else if (locateStatus === 'tracking') {
      setFollowing(true)
    } else {
      setFollowing(false)
      stop()
    }
  }

  const closeSpot = useCallback((restoreFocus = true) => {
    setSheet((current) => current && !current.closing ? { ...current, closing: true, restoreFocus } : current)
  }, [])

  const finishClosing = useCallback(() => {
    if (!sheet?.closing) return
    setSheet((current) => current === sheet ? null : current)
    setSheetStage(1)
    if (sheet.restoreFocus) {
      markersRef.current.get(sheet.spotId)?.getElement()?.focus({ preventScroll: true })
    }
  }, [sheet])

  const alignSpot = useCallback((spot: Spot, height: number, onlyIfCovered: boolean) => {
    const map = mapRef.current
    if (!map) return

    const pin: L.LatLngTuple = [spot.lat, spot.lng]
    const mapHeight = map.getSize().y
    const visibleHeight = mapHeight - height
    if (onlyIfCovered && map.latLngToContainerPoint(pin).y + markerSize * 0.6 <= visibleHeight) return

    // Place the pin in the upper part of the map visible above the sheet.
    const offset = mapHeight / 2 - visibleHeight * 0.35
    const center = map.project(pin).add([0, offset])
    map.panTo(map.unproject(center), {
      animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      duration: sheetTransitionMs / 1000,
    })
  }, [])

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
    const controlContainer = document.createElement('div')
    L.DomEvent.disableClickPropagation(controlContainer)
    const control = new L.Control({ position: 'bottomright' })
    control.onAdd = () => controlContainer
    control.addTo(map)
    setLocateControl(controlContainer)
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
    const closeSpotOnMapClick = () => closeSpot(false)
    const stopFollowingOnDrag = () => setFollowing(false)
    map.on('click', closeSpotOnMapClick)
    map.on('dragstart', stopFollowingOnDrag)
    updateClip()

    const resizeObserver = new ResizeObserver(() => map.invalidateSize())
    resizeObserver.observe(container)

    return () => {
      resizeObserver.disconnect()
      map.off(clipEvents, updateClip)
      map.off('click', closeSpotOnMapClick)
      map.off('dragstart', stopFollowingOnDrag)
      map.remove()
      mapRef.current = null
      locationLayers.current = null
    }
  }, [closeSpot, updateClip])

  useLayoutEffect(() => {
    const map = mapRef.current
    if (!map) return

    const layers = locationLayers.current
    if (!position) {
      layers?.dot.remove()
      layers?.accuracy.remove()
      locationLayers.current = null
      return
    }

    const latLng: L.LatLngTuple = [position.lat, position.lng]
    if (layers) {
      layers.dot.setLatLng(latLng)
      layers.accuracy.setLatLng(latLng).setRadius(position.accuracy)
    } else {
      const accuracy = L.circle(latLng, {
        radius: position.accuracy,
        color: '#236dc4',
        weight: 1,
        fillOpacity: 0.15,
        interactive: false,
      }).addTo(map)
      const dot = L.circleMarker(latLng, {
        radius: 7,
        color: '#fff',
        weight: 2,
        fillColor: '#236dc4',
        fillOpacity: 1,
        interactive: false,
      }).addTo(map)
      locationLayers.current = { dot, accuracy }
    }
  }, [position])

  useLayoutEffect(() => {
    const map = mapRef.current
    if (!map || !following || !position) return

    const latLng: L.LatLngTuple = [position.lat, position.lng]
    if (needsInitialView.current) {
      needsInitialView.current = false
      map.setView(latLng, Math.max(map.getZoom(), 16), { animate: false })
    } else {
      map.panTo(latLng, { animate: false })
    }
  }, [following, position])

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
      marker.on('click', () => {
        setSheet((current) => current?.spotId === spot.id && !current.closing
          ? current : { spotId: spot.id, closing: false, restoreFocus: false })
      }).addTo(map)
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

  useEffect(() => {
    const map = mapRef.current
    if (map) onMapReady?.(map)
  }, [onMapReady])

  return (
    <div ref={frameRef} className="map-frame">
      <div ref={containerRef} className="map-view" />
      {locateControl && createPortal(<LocateButton status={locateStatus} onClick={handleLocateClick} />, locateControl)}
      <CompareSlider
        ratio={ratio}
        onRatioChange={setRatio}
        historyLabel={historyLayer.shortLabel}
        modernLabel={modernLayer.shortLabel}
      />
      {sheetSpot && sheet && (
        <SpotSheet
          spot={sheetSpot}
          frameRef={frameRef}
          stage={sheetStage}
          closing={sheet.closing}
          onStageChange={setSheetStage}
          onAlign={alignSpot}
          onClose={closeSpot}
          onClosed={finishClosing}
        />
      )}
      {locationError && locationError !== dismissedLocationError ? (
        <Toast key="location-error" message={locationError.message} onDismiss={dismissLocationError} />
      ) : spotsState.status === 'error' && !spotsErrorDismissed ? (
        <Toast key="spots-error" message={spotsErrorMessage} onDismiss={dismissSpotsError} />
      ) : failedLayerId && (
        <Toast key={failedLayerId} message={historyErrorMessage} onDismiss={dismissToast} />
      )}
    </div>
  )
}
