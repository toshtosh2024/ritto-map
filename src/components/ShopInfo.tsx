import type { Shop } from '../types'

const statusLabels = {
  open: '営業中',
  closed: '休業中',
  preparing: '準備中',
} satisfies Record<Shop['status'], string>

export default function ShopInfo({ shop }: { shop: Shop }) {
  return (
    <section className="shop-info">
      <h3>販売商品・営業情報</h3>
      <span className={`shop-status shop-status--${shop.status}`}>{statusLabels[shop.status]}</span>

      <dl className="shop-hours">
        <dt>営業時間</dt>
        <dd>{shop.hours}</dd>
        <dt>定休日</dt>
        <dd>{shop.closedDays}</dd>
        {shop.phone.trim() && (
          <>
            <dt>電話</dt>
            <dd><a href={`tel:${shop.phone}`}>{shop.phone}</a></dd>
          </>
        )}
        {shop.url.trim() && (
          <>
            <dt>Webサイト</dt>
            <dd><a href={shop.url} target="_blank" rel="noopener noreferrer">{shop.url}</a></dd>
          </>
        )}
      </dl>

      <ul className="shop-products">
        {shop.products.map((product) => (
          <li key={product.name}>
            <div className="shop-product-heading">
              <strong>{product.name} <span>{product.volume}</span></strong>
              <span className="shop-price">¥{product.price.toLocaleString('ja-JP')}</span>
            </div>
            <p>{product.description}</p>
          </li>
        ))}
      </ul>
      {shop.note && <p className="spot-note">{shop.note}</p>}
    </section>
  )
}
