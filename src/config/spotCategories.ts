import type { SpotCategory } from '../types'

export const spotCategories = {
  station: { label: '駅', icon: '駅', color: '#245b83' },
  shrine: { label: '神社', icon: '社', color: '#8e3429' },
  historic: { label: '史跡', icon: '史', color: '#66447c' },
  merchant: { label: '旧商家・町並み', icon: '商', color: '#725021' },
  landmark: { label: '標・目印', icon: '標', color: '#3e6040' },
  shop: { label: '店', icon: '店', color: '#874731' },
} satisfies Record<SpotCategory, { label: string; icon: string; color: string }>
