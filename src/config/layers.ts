export type TileLayerDef = {
  id: string
  label: string
  selectorLabel?: string
  shortLabel: string
  url: string
  attribution: string
  minZoom?: number
  maxNativeZoom: number
  tms?: boolean
}

const gsiTiles = 'https://cyberjapandata.gsi.go.jp/xyz'
const gsiAttribution = '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院</a>'
const omiTiles = 'https://ktgis.net/kjmapw/kjtilemap/omi'
const omiOptions = {
  attribution: '<a href="https://ktgis.net/kjmapw/" target="_blank" rel="noopener">今昔マップ on the web</a>（埼玉大学 谷謙二）',
  maxNativeZoom: 16,
  tms: true,
}

export const MODERN_LAYERS: TileLayerDef[] = [
  {
    id: 'gsi-std',
    label: '標準地図',
    shortLabel: '現在',
    url: `${gsiTiles}/std/{z}/{x}/{y}.png`,
    attribution: gsiAttribution,
    minZoom: 5,
    maxNativeZoom: 18,
  },
  {
    id: 'gsi-pale',
    label: '淡色地図',
    shortLabel: '現在',
    url: `${gsiTiles}/pale/{z}/{x}/{y}.png`,
    attribution: gsiAttribution,
    minZoom: 5,
    maxNativeZoom: 18,
  },
]

export const HISTORY_LAYERS: TileLayerDef[] = [
  {
    ...omiOptions,
    id: 'omi-2man',
    label: '明治 1891–1909',
    shortLabel: '明治',
    url: `${omiTiles}/2man/{z}/{x}/{y}.png`,
  },
  {
    ...omiOptions,
    id: 'omi-00',
    label: '大正 1920–1922',
    shortLabel: '大正',
    url: `${omiTiles}/00/{z}/{x}/{y}.png`,
  },
  {
    ...omiOptions,
    id: 'omi-01',
    label: '昭和29 1954',
    shortLabel: '昭和29',
    url: `${omiTiles}/01/{z}/{x}/{y}.png`,
  },
  {
    ...omiOptions,
    id: 'omi-02',
    label: '昭和40年代 1967–1971',
    shortLabel: '昭和40年代',
    url: `${omiTiles}/02/{z}/{x}/{y}.png`,
  },
  {
    id: 'gsi-ort_old10',
    label: '空中写真 1961–1969（地理院）',
    selectorLabel: '空中写真 1961–1969',
    shortLabel: '空中写真',
    url: `${gsiTiles}/ort_old10/{z}/{x}/{y}.png`,
    attribution: `${gsiAttribution}（空中写真 1961–1969）`,
    minZoom: 10,
    maxNativeZoom: 17,
  },
]
