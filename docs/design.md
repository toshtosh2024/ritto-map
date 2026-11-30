# 旧東海道 今昔マップ（栗東市・手原）設計メモ

最終更新: 2026-11-29 / 対象: MVPプロトタイプ

## 1. 目的とスコープ

滋賀県栗東市・手原の旧東海道を歩きながら、明治〜昭和の地図と現在の地図を見比べられるスマートフォン向けWebアプリ。

- ログイン不要、バックエンドなし（静的サイト / GitHub Pages）
- 有料API・APIキーが必要なサービスは使わない
- 位置情報は端末内でのみ使い、外部に送らない

## 2. 技術構成

| 項目 | 採用 | 備考 |
|---|---|---|
| ビルド | Vite + React + TypeScript | `base: '/ritto-map/'` |
| 地図 | Leaflet 1.9.x（素のLeafletを `useRef`/`useEffect` で包む） | 比較スワイプでペインを直接clipするため、react-leafletは使わない |
| ホスティング | GitHub Pages（GitHub Actionsでビルド・デプロイ） | HTTPSなのでGeolocation APIが使える |
| データ | `public/data/spots.json` を実行時に `fetch` | `import.meta.env.BASE_URL` 基準で読む |

### 地図タイル（事前に疎通確認済み）

| 用途 | 名称 | URL | ズーム | 備考 |
|---|---|---|---|---|
| 現代 | 地理院 標準地図 | `https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png` | 5–18 | 出典: 国土地理院 |
| 現代(代替) | 地理院 淡色地図 | `.../xyz/pale/{z}/{x}/{y}.png` | 5–18 | |
| 歴史 | 今昔マップ「近江」1891–1909年 | `https://ktgis.net/kjmapw/kjtilemap/omi/2man/{z}/{x}/{-y}.png` | 8–16 | **TMS（南西原点）なので `{-y}`**。既定で表示する |
| 歴史 | 今昔マップ「近江」1920–1922年 | `.../omi/00/{z}/{x}/{-y}.png` | 8–16 | |
| 歴史 | 今昔マップ「近江」1954年 | `.../omi/01/{z}/{x}/{-y}.png` | 8–16 | |
| 歴史 | 今昔マップ「近江」1967–1971年 | `.../omi/02/{z}/{x}/{-y}.png` | 8–16 | |
| 歴史(代替) | 地理院 空中写真 1961–1969年 | `https://cyberjapandata.gsi.go.jp/xyz/ort_old10/{z}/{x}/{y}.png` | 10–17 | 今昔マップ不通時の代替として選択肢に入れる |

- 今昔マップの利用条件: **画面内に「今昔マップ on the web」の文字を必ず表示**する。一般公開時は作者（埼玉大学 谷謙二氏）への連絡が推奨されている（任意）。
- 今昔マップのタイルはz16までしかないため、`maxNativeZoom: 16` とし、地図全体の `maxZoom: 18` まではタイルを拡大表示する。
- 手原周辺のタイル（omi/2man・00・01、z14–16）が200で返ることを確認済み。明治期の地図に、草津線の南側を東西に走る旧東海道沿いの手原村の集落が写っている。

## 3. 画面構成（1画面構成）

```
┌──────────────────────────────┐
│ 旧東海道 今昔マップ   [年代 ▼] (i) │ ← ヘッダー（固定・小さめ）
├──────────────────────────────┤
│                 ┃              │
│   歴史地図       ◀●▶   現代地図     │ ← 地図（全画面）。縦の境界線＋丸ハンドルを
│   (左側)         ┃   (右側)       │   左右にドラッグして比較
│     📍スポット    ┃     🔵現在地     │
│                 ┃          [◎] │ ← 現在地ボタン（右下）
│ 今昔マップ on the web / 国土地理院   │ ← クレジット（常時表示）
├──────────────────────────────┤
│ ▔▔▔ 手原醤油跡地                  │ ← スポットをタップすると下からシート
│ [古写真(ダミー)]  解説…             │   （販売商品・営業情報は該当スポットのみ）
└──────────────────────────────┘
```

### 3.1 地図と比較スライダー
- 初期表示: 中心 `35.0258, 135.9990`、ズーム16
- 現代地図を下に、歴史地図を上に重ね、上の歴史地図の表示範囲を境界線の左側だけにclipする（スワイプ比較）
  - 歴史レイヤは専用のpane（例: `historyPane`）に入れ、そのpaneに `clip-path` / `clip` をかける
  - `move` / `zoom` / `resize` / スライダー操作のたびにclip範囲を計算し直す（`map.containerPointToLayerPoint` で地図コンテナ座標をペイン座標に変換）
- 境界ハンドル
  - Pointer Eventsでドラッグ（`setPointerCapture`）。ハンドル操作中は地図がパンしないよう `L.DomEvent.disableClickPropagation` / `stopPropagation` を使う
  - タッチ領域は44px以上
  - `role="slider"`、`aria-valuenow`、左右キー操作に対応
  - 初期位置50%、範囲0〜100%
- 年代セレクタ（ヘッダー）: 上の表の歴史レイヤから選ぶ。切り替えても境界位置は維持する

### 3.2 GPS現在地
- 「現在地」ボタンを押したときに初めて `navigator.geolocation.watchPosition` を開始する（ページを開いただけでは位置情報の許可を求めない）
  - オプション: `{ enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }`
- 青い点＋精度円（`accuracy` m）をリアルタイム更新する
- 初回取得時に現在地へ移動する。以後は追従モード（ボタンの状態表示あり）。ユーザーが地図をドラッグしたら追従を解除し、ボタンを押すと再び追従する
- エラー表示: 許可拒否 / 取得不可 / タイムアウト / 非対応ブラウザ をトーストで表示する（日本語）
- アンマウント時と停止時に `clearWatch` を呼ぶ
- **座標はstateとLeafletにだけ渡す。fetch・保存・ログ出力はしない**

### 3.3 スポット
- `spots.json` を読み込み、カテゴリ別の色をつけた `L.divIcon` マーカーで表示する（Leafletのデフォルト画像アイコンはバンドラー環境で崩れるので使わない）
- マーカーをタップすると下からシートを表示する
  - 名称、カテゴリ、古写真（ダミーSVG、キャプション・年代つき）、要約、本文
  - `isDummy: true` のスポットには「解説・写真はダミーです」と明示する
  - `shop` があれば「販売商品・営業情報」欄を表示する（営業状況、営業時間、定休日、連絡先、商品一覧＝名称・内容量・価格・説明、備考）
  - 閉じるボタン、地図タップ、Escキーで閉じる
- 選択中のマーカーを強調表示する
- シートの高さは3段階（小・中・大）で変えられる（T7で追加）
  - 小: つまみと見出し（カテゴリ・名称・よみ）が見え、本文の冒頭がのぞく程度
  - 中: 地図枠の高さの50%。開いたときの初期値
  - 大: 地図枠の高さ − 8rem（上部に地図が残り、ズームボタン・比較ラベル・現在地ボタン・クレジットが重ならずに収まる）
  - シート上端のつまみ・見出し部分をドラッグして高さを変え、指を離すと最寄りの段階に吸着する。素早く払うと、離した高さからその方向の次の段階へ移る。小より下に払うと閉じる
  - つまみはボタンでもあり、タップまたはEnter/Spaceで 小→中→大→小 と切り替わる。↑/↓キーで1段階ずつ変わる
  - 開いたまま別のスポットに切り替えたときは、選んだ高さを維持して内容だけ入れ替える。閉じてから開き直すと中に戻る（保存はしない）
- 開閉と高さの変更は、地図の位置合わせ・比較のつまみ・右下のコントロールがシートの上端と同じフレームで動くようにする。一部だけ先にワープしない

### 3.4 情報（i）モーダル
- アプリ説明、操作方法、出典・クレジット、「位置情報は端末内でのみ使用し送信しません」の明記

### 3.5 モバイル対応
- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`
- 地図の高さは `100dvh` から算出し、`env(safe-area-inset-*)` を考慮する
- iOS Safari / Android Chrome を想定。横スクロール禁止

## 4. データ形式

### 4.1 `public/data/spots.json`

```jsonc
{
  "version": 1,
  "updated": "2026-11-29",
  "spots": [
    {
      "id": "tehara-shoyu",              // 一意なID（英小文字・ハイフン）
      "name": "手原醤油跡地",
      "kana": "てはらしょうゆあとち",
      "category": "shop",                // station | shrine | historic | merchant | landmark | shop
      "lat": 35.0260,
      "lng": 136.0018,
      "summary": "1〜2行の短い解説",
      "description": "本文（200字程度）",
      "photos": [
        { "src": "photos/tehara-shoyu.svg", "caption": "醤油蔵（イメージ）", "year": "明治期（想定）", "credit": "ダミー画像" }
      ],
      "isDummy": true,
      "shop": {                          // 任意。販売・営業情報を持つスポットのみ
        "status": "preparing",           // open | closed | preparing
        "hours": "10:00〜16:00",
        "closedDays": "火曜・水曜",
        "phone": "",
        "url": "",
        "note": "営業情報はダミーです",
        "products": [
          { "name": "手原醤油（濃口）", "volume": "500ml", "price": 864, "description": "…" }
        ]
      }
    }
  ]
}
```

- 型は `src/types.ts` に `Spot` / `Shop` / `Product` / `SpotsFile` として定義する
- 読み込み時に最低限の検証（必須項目と緯度経度の数値チェック）を行い、不正なスポットは除外して `console.warn` する
- 写真パスは `BASE_URL` 基準の相対パス

### 4.2 収録スポット（実在スポット＋ダミー解説、座標は概算）

| id | 名称 | category | lat | lng | 備考 |
|---|---|---|---|---|---|
| tehara-station | JR手原駅 | station | 35.02731 | 135.99944 | 地理院ジオコーダ値。散策の起点 |
| tehara-machinami | 旧東海道 手原の町並み | merchant | 35.0262 | 135.9960 | 旧商家が残る街道筋 |
| tehara-inari | 手原稲荷神社 | shrine | 35.0262 | 135.9978 | 位置は概算 |
| meridian-136 | 東経136度子午線の標 | landmark | 35.0260 | 136.0000 | 位置は概算 |
| tehara-shoyu | 手原醤油跡地 | shop | 35.0260 | 136.0018 | 販売商品・営業情報あり（ダミー）。位置は仮置き |
| magari-jin | 鈎の陣跡（永正寺） | historic | 35.0247 | 135.9920 | 上鈎。位置は概算 |
| megawa-tateba | 目川立場跡（田楽茶屋） | historic | 35.0168 | 135.9832 | 手原の西 |
| wachusan | 旧和中散本舗（大角家住宅） | merchant | 35.0178 | 136.0300 | 六地蔵。手原の東 |

解説文はすべてダミー（`isDummy: true`）。正式公開の前に、市・地元関係者による確認と差し替えが必要。

### 4.3 レイヤ定義 `src/config/layers.ts`

```ts
type TileLayerDef = {
  id: string; label: string; url: string;
  attribution: string;           // HTML
  minZoom?: number; maxNativeZoom: number;
  tms?: boolean;                 // 今昔マップは true（もしくはURLに {-y}）
};
export const MODERN_LAYERS: TileLayerDef[];   // std（既定）, pale
export const HISTORY_LAYERS: TileLayerDef[];  // omi-2man（既定）, omi-00, omi-01, omi-02, gsi-ort_old10
```

## 5. ディレクトリ構成（予定）

```
ritto-map/   （ローカル作業ディレクトリ名は ritto-konjakumap）
├─ .github/workflows/deploy.yml
├─ docs/design.md
├─ public/
│  ├─ data/spots.json
│  └─ photos/*.svg            # ダミー古写真（セピア調プレースホルダー）
├─ src/
│  ├─ main.tsx / App.tsx / index.css
│  ├─ types.ts
│  ├─ config/layers.ts
│  ├─ hooks/useGeolocation.ts
│  ├─ hooks/useSpots.ts
│  └─ components/
│     ├─ MapView.tsx          # Leaflet初期化・レイヤ・マーカー
│     ├─ CompareSlider.tsx    # 境界ハンドル
│     ├─ EraSelector.tsx
│     ├─ LocateButton.tsx
│     ├─ SpotSheet.tsx        # 詳細シート（ShopInfo含む）
│     ├─ ShopInfo.tsx
│     ├─ InfoModal.tsx
│     └─ Toast.tsx
├─ index.html
├─ vite.config.ts            # base: '/ritto-map/'
└─ README.md
```

## 6. タスク分割（Codexへの発注単位）

各タスク完了時の受け入れ条件: `npm run build` が警告なく通ること（型エラーなし）＋設計メモとの差分レビュー。

| # | タスク | 内容 | 受け入れ条件 |
|---|---|---|---|
| T1 | 雛形 | Vite+React+TS、leaflet導入、base設定、全画面の地理院地図（手原中心）、モバイル用CSS、ヘッダー | build成功。`dist/index.html` のアセットパスが `/ritto-map/` で始まる |
| T2 | 歴史地図と比較スライダー | `layers.ts`、年代セレクタ、歴史paneのclip、ドラッグ可能な境界ハンドル、クレジット常時表示 | ズーム・パン・リサイズ後もclipがずれない。ハンドル操作で地図がパンしない |
| T3 | スポット | `spots.json`（4.2の8件）、型、読み込みと検証、divIconマーカー、詳細シート、ショップ欄、ダミーSVG写真 | 手原醤油跡地にだけ販売商品・営業情報欄が出る。JSONを壊しても画面が落ちない |
| T4 | GPS | `useGeolocation`（watchPosition/clearWatch）、現在地マーカー＋精度円、追従モード、エラートースト、情報モーダル | 位置情報を外部に送るコードがない。ボタンを押すまで許可を求めない |
| T5 | デプロイ構成 | GitHub Actions（checkout → setup-node → npm ci → build → upload-pages-artifact → deploy-pages）、README | workflowの構文が正しい。READMEに起動方法・データ編集方法・クレジットがある |
| T6 | 公開（指揮側） | GitHubリポジトリ作成・push・Pages（build_type=workflow）有効化・公開URL確認 | `https://toshtosh2024.github.io/ritto-map/` が200で開き、JSとJSONが読み込める |
| T7 | シート改善（公開後の指摘） | 開くときの揺れの解消、3段階の高さ変更（3.3） | 開閉・ドラッグ中、比較のつまみと右下コントロールがシート上端と同じフレームで動く。ドラッグとキーボードで高さを変えられる |

### レビュー観点
- 要件1〜5と制約（APIキーなし・位置情報を送信しない）を満たしているか
- 今昔マップのクレジット表記、TMSのy反転
- 地図のイベントリスナー・watchPositionの後始末（React StrictModeでの二重初期化）
- スマホ幅（375px）でUIが重ならないか、タッチ操作
- 不要な依存を足していないか

## 7. 未対応・将来課題（MVP外）
- 正式な解説文・古写真（著作権確認済みのもの）への差し替え
- オフライン対応（PWA / タイルキャッシュ）
- 透過度スライダーによる重ね合わせモード
- 旧東海道のルート線（GeoJSON）表示、スポット一覧・検索
- 多言語対応
- ショップ情報の更新フロー（現在はJSONを直接編集してコミット）
- 今昔マップはz16までのため、z17〜18では拡大表示となり粗くなる（歴史レイヤ選択時のmaxZoom制限などを検討）
- iOS Safari / Android Chrome 実機での確認（MVPはヘッドレスChromium＋模擬GPSでのみ確認）
- スポット座標・名称の現地確認（現在は地理院ジオコーダと明治期地形図からの概算）
- 今昔マップ作者への公開連絡（利用条件上は推奨）
