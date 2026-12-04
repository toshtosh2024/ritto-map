export type SpotCategory = 'station' | 'shrine' | 'historic' | 'merchant' | 'landmark' | 'shop'

export type Photo = {
  src: string
  caption: string
  year: string
  credit: string
  license?: string
  licenseUrl?: string
  sourceUrl?: string
}

export type Link = {
  label: string
  url: string
}

export type Product = {
  name: string
  volume: string
  price: number
  description: string
}

export type Shop = {
  status: 'open' | 'closed' | 'preparing'
  hours: string
  closedDays: string
  phone: string
  url: string
  note: string
  products: Product[]
}

export type Spot = {
  id: string
  name: string
  kana: string
  category: SpotCategory
  lat: number
  lng: number
  summary: string
  description: string
  photos: Photo[]
  isDummy: boolean
  links?: Link[]
  sources?: Link[]
  shop?: Shop
}

export type SpotsFile = {
  version: number
  updated: string
  spots: Spot[]
}
