import { useCallback, useEffect, useRef, useState } from 'react'

type Position = {
  lat: number
  lng: number
  accuracy: number
  timestamp: number
}

type LocationError = {
  code: number | 'unsupported' | 'insecure'
  message: string
}

type LocationState = {
  status: 'idle' | 'locating' | 'active' | 'error'
  position: Position | null
  error: LocationError | null
}

type LocationWatch = { id: number | null; geolocation: Geolocation }

const idleState: LocationState = { status: 'idle', position: null, error: null }
const positionOptions: PositionOptions = { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
const unavailableMessage = '現在地を取得できませんでした'
const errorMessages: Partial<Record<number, string>> = {
  1: '位置情報の利用が許可されていません。ブラウザの設定をご確認ください',
  2: unavailableMessage,
  3: '現在地の取得に時間がかかっています',
}

export function useGeolocation() {
  const [state, setState] = useState(idleState)
  const watchRef = useRef<LocationWatch | null>(null)

  const clearWatch = useCallback(() => {
    const watch = watchRef.current
    watchRef.current = null
    if (watch && watch.id !== null) watch.geolocation.clearWatch(watch.id)
  }, [])

  useEffect(() => clearWatch, [clearWatch])

  const stop = useCallback(() => {
    clearWatch()
    setState(idleState)
  }, [clearWatch])

  const start = useCallback(() => {
    if (watchRef.current) return

    if (!window.isSecureContext) {
      setState({ ...idleState, status: 'error', error: { code: 'insecure', message: '位置情報はHTTPSでのみ利用できます' } })
      return
    }
    const geolocation = navigator.geolocation
    if (!geolocation) {
      setState({ ...idleState, status: 'error', error: { code: 'unsupported', message: 'このブラウザは位置情報に対応していません' } })
      return
    }

    const watch: LocationWatch = { id: null, geolocation }
    watchRef.current = watch
    setState({ ...idleState, status: 'locating' })
    const id = geolocation.watchPosition(
      ({ coords: { latitude, longitude, accuracy }, timestamp }) => {
        if (watchRef.current !== watch) return
        setState({ status: 'active', position: { lat: latitude, lng: longitude, accuracy, timestamp }, error: null })
      },
      ({ code }) => {
        if (watchRef.current !== watch) return
        const error = { code, message: errorMessages[code] ?? unavailableMessage }
        if (code === 1) {
          clearWatch()
          setState({ ...idleState, status: 'error', error })
          return
        }
        setState((current) => current.error?.code === code ? current : { ...current, error })
      },
      positionOptions,
    )
    watch.id = id
    if (watchRef.current !== watch) geolocation.clearWatch(id)
  }, [clearWatch])

  return { ...state, start, stop }
}
