type LocateButtonProps = {
  status: 'idle' | 'locating' | 'following' | 'tracking'
  onClick: () => void
}

const labels: Record<LocateButtonProps['status'], string> = {
  idle: '現在地を表示',
  locating: '現在地の取得を中止',
  following: '現在地の追跡を終了',
  tracking: '現在地へ移動して追従を再開',
}

export default function LocateButton({ status, onClick }: LocateButtonProps) {
  return (
    <button
      type="button"
      className={`locate-button locate-button--${status}`}
      aria-label={labels[status]}
      title={labels[status]}
      onClick={onClick}
    >
      <span className="locate-icon" aria-hidden="true" />
    </button>
  )
}
