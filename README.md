# 旧東海道 今昔マップ（栗東・手原）

滋賀県栗東市・手原周辺の旧東海道を散策するための、スマートフォン向けWebアプリのプロトタイプです。地図上の境界を左右に動かすと、明治から昭和にかけての地図と現在の地図を見比べられます。年代の切り替え、スポットの詳細表示、GPSによる現在地表示に対応しています。

スポットの解説文と写真の出典は [SOURCES.md](SOURCES.md) にまとめています。

- 公開URL [https://toshtosh2024.github.io/ritto-map/](https://toshtosh2024.github.io/ritto-map/)
- リポジトリ [https://github.com/toshtosh2024/ritto-map](https://github.com/toshtosh2024/ritto-map)

## ローカルでの起動

Node.js は `package.json` の `engines` に従い、20.19.0 以上の 20.x または 22.12.0 以上が必要です。GitHub Actions では Node.js 24 を使用します。

```bash
npm ci
npm run dev
```

開発中は [http://localhost:5173/ritto-map/](http://localhost:5173/ritto-map/) を開きます。公開用のビルドを作成して手元で確認するには、次のコマンドを実行します。

```bash
npm run build
npm run preview
```

ビルド成果物は `dist/` に出力されます。プレビューの既定URLは [http://localhost:4173/ritto-map/](http://localhost:4173/ritto-map/) です。

### スマートフォン実機での確認

PCで `npm run dev -- --host` を実行し、同じLANに接続したスマートフォンから、Viteが表示するLANのURL（例 `http://192.168.1.10:5173/ritto-map/`）を開くと、画面表示やタッチ操作を確認できます。

位置情報は HTTPS または localhost でのみ利用できます。LANのIPアドレスに HTTP でアクセスした場合は位置情報を利用できないため、実機で現在地機能を試すときは HTTPS の公開URLを使います。

## スポットデータの編集

[`public/data/spots.json`](public/data/spots.json) の `spots` 配列にスポットを追加・編集します。ファイル直下の `version` はデータ形式のバージョン番号、`updated` は更新日（`YYYY-MM-DD`）です。

| 項目 | 内容 |
| --- | --- |
| `id` | 重複しないID。英小文字とハイフンを使います。 |
| `name`, `kana` | スポット名と読み仮名。 |
| `category` | `station`（駅）、`shrine`（神社）、`historic`（史跡）、`merchant`（旧商家・町並み）、`landmark`（標・目印）、`shop`（店）のいずれか。 |
| `lat`, `lng` | 緯度と経度。十進度の数値で記入します。 |
| `summary`, `description` | 短い概要と詳しい解説。 |
| `photos` | 写真の配列。各要素に `src`（画像パス）、`caption`（説明）、`year`（撮影年・年代）、`credit`（撮影者・作者など）を記入します。任意で `license`（ライセンス名）、`licenseUrl`（ライセンスのURL）、`sourceUrl`（出典ページのURL）を記入すると、写真の下にリンク付きで表示されます。写真がなければ `[]` にします。 |
| `isDummy` | 解説や写真がダミーの場合は `true` にすると、詳細画面にその旨が表示されます。 |
| `links` | 任意。公式サイトなどのリンクの配列で、各要素に `label`（表示名）と `url` を記入します。解説の下に表示されます。 |
| `sources` | 任意。解説文の出典の配列で、`links` と同じ形式です。画面には表示せず、記録用に使います。 |
| `shop` | 販売商品・営業情報があるスポットに追加する任意項目です。 |

写真は `public/photos/` に置き、`src` には `photos/wachusan-tokaido.jpg` のように先頭のスラッシュを付けずに記入します。写真の出典とライセンスは [SOURCES.md](SOURCES.md) にも記録します。

座標を調べるには、地理院地図で地名や住所を検索し、目的地点に画面中央の十字を合わせます。左下の矢印を開き、十進度で表示される緯度・経度の順に `lat`、`lng` へ転記します。[地理院地図](https://maps.gsi.go.jp/)・[標高・住所の確認](https://maps.gsi.go.jp/help/intro/kinolist/2-jusho.html)

### `shop` の項目

| 項目 | 内容 |
| --- | --- |
| `status` | `open`（営業中）、`closed`（休業中）、`preparing`（準備中）のいずれか。 |
| `hours`, `closedDays` | 営業時間と定休日。 |
| `phone`, `url` | 電話番号とWebサイトのURL。表示する情報がなければ空文字にします。 |
| `note` | 備考。なければ空文字にします。 |
| `products` | 商品の配列。各要素に `name`（商品名）、`volume`（内容量）、`price`（円単位の整数）、`description`（商品説明）を記入します。商品がなければ `[]` にします。 |

## 地図レイヤの追加・変更

[`src/config/layers.ts`](src/config/layers.ts) の `HISTORY_LAYERS` に追加したレイヤは年代メニューに表示され、先頭のレイヤが初期表示になります。現代地図は `MODERN_LAYERS` で定義します。表示する現代地図を変更するには、[`src/components/MapView.tsx`](src/components/MapView.tsx) の `modernLayer` が参照する要素を変更します。

既存の定義を参考に、一意な `id`、表示名 `label`、短い表示名 `shortLabel`、タイルURL `url`、出典 `attribution`、タイルが提供される最大ズーム `maxNativeZoom` を指定します。必要に応じて `minZoom` も指定します。

今昔マップは南西原点の TMS です。このアプリでは URL に `{y}` を使い、`tms: true` で Leaflet に Y 座標を反転させます。近江のタイルは `maxNativeZoom: 16` とし、ズーム17以上ではタイルを拡大表示します。[今昔マップのタイルマップサービス](https://ktgis.net/kjmapw/tilemapservice.html)

## ディレクトリ構成

```text
.github/workflows/deploy.yml  GitHub Pages のデプロイ設定
docs/design.md               設計メモ
public/data/spots.json       スポットデータ
public/photos/               スポットの写真
src/components/              地図・比較スライダー・スポット詳細など
src/config/                  地図レイヤ・スポットカテゴリの定義
src/hooks/                   位置情報の取得・スポットデータの読み込み
vite.config.ts               Vite の設定（base は /ritto-map/）
```

## デプロイ

初回は GitHub リポジトリの **Settings → Pages → Build and deployment** で **Source** を **GitHub Actions** に設定します。[GitHub Pages の公開元を設定する](https://docs.github.com/ja/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

`main` への push で GitHub Actions がビルドし、`dist/` を GitHub Pages に自動デプロイします。GitHub の **Actions** タブから **Deploy to GitHub Pages** を手動で実行することもできます。

## 出典・利用条件

- 歴史地図は谷謙二氏（埼玉大学）の今昔マップのタイルを使用しています。利用時は画面内に「今昔マップ on the web」の表記が必要です。一般公開時は作者への連絡が推奨されています。[今昔マップのタイルマップサービス](https://ktgis.net/kjmapw/tilemapservice.html)
- 現代地図と一部の空中写真は国土地理院の地理院タイルを使用しています。画面上に出典として「国土地理院」を表示し、地理院タイル一覧へリンクしています。[地理院タイルの利用条件](https://maps.gsi.go.jp/development/ichiran.html)
- 地図の描画には Leaflet を使用しています。[Leaflet](https://leafletjs.com/)
- スポットの写真は Wikimedia Commons の CC0・CC BY-SA 4.0・パブリックドメインの画像です。撮影者・ライセンス・出典は各写真の下と [SOURCES.md](SOURCES.md) に記載しています。

## プライバシー

現在地ボタンを押したときに、ブラウザが位置情報へのアクセスを求めます。取得した位置情報は端末内の地図表示と追従にのみ使い、外部に送信・保存しません。

## 未対応事項

- 写真のないスポット（手原の町並み・手原稲荷神社・東経136度子午線の標・手原醤油跡地・九品の滝）への、利用条件を確認した写真の追加
- PWA・タイルキャッシュによるオフライン対応
- 透過度スライダーによる地図の重ね合わせ
- 旧東海道のルート線（GeoJSON）の表示、スポット一覧・検索
- 多言語対応
- ショップ情報の更新フローの整備（現在は JSON を直接編集）

詳細は[設計メモの第7章](docs/design.md#7-未対応将来課題mvp外)を参照してください。
