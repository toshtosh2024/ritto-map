import { useId, useLayoutEffect, useRef } from 'react'

type InfoModalProps = {
  onClose: () => void
}

export default function InfoModal({ onClose }: InfoModalProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const backdropPressed = useRef(false)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    closeRef.current?.focus({ preventScroll: true })
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="info-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.stopPropagation()
      }}
      onPointerDown={(event) => {
        backdropPressed.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (backdropPressed.current && event.target === event.currentTarget) onClose()
      }}
    >
      <div className="info-modal-content">
        <header className="info-modal-header">
          <h2 id={titleId}>このアプリについて</h2>
          <button ref={closeRef} type="button" className="spot-close" aria-label="閉じる" onClick={onClose}>
            <span aria-hidden="true">×</span>
          </button>
        </header>
        <p>栗東市・手原周辺の旧東海道を、昔と今の地図で見比べるプロトタイプです。</p>
        <h3>使い方</h3>
        <ul>
          <li>境界の丸いつまみを左右に動かして、昔と今の地図を見比べます。</li>
          <li>ヘッダーの年代メニューで昔の地図を切り替えます。</li>
          <li>地図上のマーカーをタップすると、スポットの解説が開きます。</li>
          <li>右下の現在地ボタンを押すと、現在地を表示して追従を始めます。</li>
        </ul>
        <h3>プライバシー</h3>
        <p>位置情報は端末内の地図表示にのみ使用し、外部へ送信・保存しません</p>
        <h3>出典</h3>
        <ul>
          <li><a href="https://ktgis.net/kjmapw/" target="_blank" rel="noopener noreferrer">今昔マップ on the web</a>（埼玉大学 谷謙二）</li>
          <li><a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">国土地理院（地理院タイル）</a></li>
          <li><a href="https://leafletjs.com/" target="_blank" rel="noopener noreferrer">Leaflet</a></li>
        </ul>
        <p>スポット写真の撮影者・ライセンス・出典は各写真の下に記載しています</p>
      </div>
    </dialog>
  )
}
