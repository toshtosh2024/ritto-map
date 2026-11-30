import { HISTORY_LAYERS } from '../config/layers'

type EraSelectorProps = {
  value: string
  onChange: (id: string) => void
}

export default function EraSelector({ value, onChange }: EraSelectorProps) {
  return (
    <select
      className="era-selector"
      aria-label="歴史地図の年代"
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
    >
      {HISTORY_LAYERS.map(({ id, label, selectorLabel }) => (
        <option key={id} value={id}>{selectorLabel ?? label}</option>
      ))}
    </select>
  )
}
