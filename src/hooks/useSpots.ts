import { useEffect, useState } from 'react'
import { spotCategories } from '../config/spotCategories'
import type { Link, Photo, Product, Shop, Spot, SpotsFile } from '../types'

type SpotsState =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; spots: Spot[] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCoordinate(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

function isOptionalString(value: unknown) {
  return value === undefined || typeof value === 'string'
}

function isPhoto(value: unknown): value is Photo {
  return isRecord(value)
    && typeof value.src === 'string'
    && typeof value.caption === 'string'
    && typeof value.year === 'string'
    && typeof value.credit === 'string'
    && isOptionalString(value.license)
    && isOptionalString(value.licenseUrl)
    && isOptionalString(value.sourceUrl)
}

function isLinks(value: unknown): value is Link[] | undefined {
  return value === undefined || (Array.isArray(value) && value.every((link) => isRecord(link)
    && typeof link.label === 'string'
    && typeof link.url === 'string'))
}

function isProduct(value: unknown): value is Product {
  return isRecord(value)
    && typeof value.name === 'string'
    && typeof value.volume === 'string'
    && typeof value.price === 'number'
    && Number.isInteger(value.price)
    && typeof value.description === 'string'
}

function isShop(value: unknown): value is Shop {
  return isRecord(value)
    && (value.status === 'open' || value.status === 'closed' || value.status === 'preparing')
    && typeof value.hours === 'string'
    && typeof value.closedDays === 'string'
    && typeof value.phone === 'string'
    && typeof value.url === 'string'
    && typeof value.note === 'string'
    && Array.isArray(value.products)
    && value.products.every(isProduct)
}

function isSpot(value: unknown): value is Spot {
  return isRecord(value)
    && typeof value.id === 'string'
    && value.id.trim() !== ''
    && typeof value.name === 'string'
    && value.name.trim() !== ''
    && typeof value.category === 'string'
    && Object.hasOwn(spotCategories, value.category)
    && isCoordinate(value.lat, 20, 46)
    && isCoordinate(value.lng, 122, 154)
    && typeof value.summary === 'string'
    && typeof value.kana === 'string'
    && typeof value.description === 'string'
    && Array.isArray(value.photos)
    && value.photos.every(isPhoto)
    && typeof value.isDummy === 'boolean'
    && isLinks(value.links)
    && isLinks(value.sources)
    && (value.shop === undefined || isShop(value.shop))
}

async function loadSpots(signal: AbortSignal): Promise<SpotsFile> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/spots.json`, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)

  const data: unknown = await response.json()
  signal.throwIfAborted()
  if (!isRecord(data) || !Array.isArray(data.spots)
    || typeof data.version !== 'number' || typeof data.updated !== 'string') {
    throw new Error('Invalid spots file')
  }

  const ids = new Set<string>()
  const spots = data.spots.filter((value: unknown, index): value is Spot => {
    if (!isSpot(value) || ids.has(value.id)) {
      console.warn(`Invalid or duplicate spot at index ${index}`)
      return false
    }
    ids.add(value.id)
    return true
  })
  if (data.spots.length && !spots.length) throw new Error('No valid spots')

  return { version: data.version, updated: data.updated, spots }
}

export function useSpots(): SpotsState {
  const [state, setState] = useState<SpotsState>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    loadSpots(controller.signal).then(
      ({ spots }) => {
        if (!controller.signal.aborted) setState({ status: 'ready', spots })
      },
      (error: unknown) => {
        if (controller.signal.aborted) return
        console.warn('Could not load spots:', error)
        setState({ status: 'error' })
      },
    )
    return () => controller.abort()
  }, [])

  return state
}
