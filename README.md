# おつかいリスト（購入予定リスト・おつかいリスト管理アプリ）

購入予定の商品・おつかい・店舗・買い物・購入履歴を一体で管理するスマホアプリです（Expo / React Native / TypeScript）。
「何を買うか → どこで買うか → 誰が買うか → 買い物中に確認 → 購入済み → 履歴」を一連の流れで扱います。
iOS・Android・ブラウザの3つで同じコードが動きます。

- 仕様：`購入予定リスト・おつかいリスト管理アプリ_詳細仕様書_v2.0.docx`、`MASTER_PROMPT.md`
- 仕様と実装の差異：[`SPEC_NOTES.md`](SPEC_NOTES.md)

## 動かし方

前提：Node.js 20 以上（Android Studio・Xcode は不要）

```bash
npm install
npx expo start --web   # ブラウザで確認
npx expo start         # 表示されたQRコードをスマホの Expo Go アプリで読み取ると実機で動きます
npm test               # 業務ロジックの自動テスト（48件）
npm run typecheck      # 型チェック
npm run build:web      # Web版を dist/ に出力
```

## GitHub へのアップと Web 公開（GitHub Pages）

```bash
git remote add origin https://github.com/<ユーザー名>/<リポジトリ名>.git
git push -u origin main
```

1. GitHub のリポジトリ画面で **Settings → Pages → Source** を **GitHub Actions** にします（初回のみ）。
2. 以降は `main` に push するたびに `.github/workflows/deploy-web.yml` が
   型チェック → テスト → Web版ビルド → 公開 を自動で行います。
3. 公開先：`https://<ユーザー名>.github.io/<リポジトリ名>/`

※ リポジトリ名に合わせたパス（baseUrl）はワークフローが自動で設定します（`app.config.js`）。

## Android 実機で確認する（APK を GitHub Actions で作る）

`.github/workflows/build-android-apk.yml` が、GitHub 上で APK を自動で作ります（Android Studio・Expo アカウントは不要）。

1. `main` に push すると自動で始まります（約15〜25分）。手動で動かす場合は GitHub の **Actions → Build Android APK → Run workflow**。
2. 終わったら、その実行結果のページ下部 **Artifacts** から `otsukai-list-….apk` をダウンロードします（zip に入っています。保存期間30日）。
3. スマホに APK を送り（Google ドライブ・メール添付など）、タップしてインストールします。
   初回は「この提供元のアプリを許可」を求められるので許可してください。
4. 新しい APK は上書きインストールできます（データは残ります）。

`v1.0.0` のようなタグを push すると、Releases ページにも APK が添付されます。
```bash
git tag v1.0.0 && git push origin v1.0.0
```

※ テスト配布用に Expo 標準のデバッグ用の鍵で署名しています。Google Play で公開するときは自分の署名鍵に切り替えてください。
※ iPhone は APK を使えません。iPhone では Expo Go（`npx expo start`）で確認してください。

## ストア配信用のビルド（必要になったら）

EAS（Expo のクラウドビルド）を使います。手元に Android Studio は不要です。
```bash
npx eas-cli@latest build -p android   # APK / AAB
npx eas-cli@latest build -p ios
```

## 機能（MVP）

| 画面 | 主な機能 |
|---|---|
| ホーム | 今日買うもの・期限切れ・期限間近・おつかい件数、期限が近い商品、お気に入り店舗（未購入件数・買い物開始）、地図への導線、買い物中の再開、商品追加 |
| 購入予定 | 商品名・数量・店舗・期限・優先度・状態の一覧、チェックで購入済み（金額は任意）、状態/店舗/カテゴリ/期限/優先度で絞り込み、メニュー（編集・おつかい化・削除） |
| 商品追加・詳細 | 商品名（必須）・数量・単位・カテゴリ・店舗（登録店舗 or 地図から選択）・予算・優先度・期限・担当者・メモ、重複登録の確認（数量を追加／別商品）、購入済みにする、おつかいにする、削除、再購入 |
| おつかい | 進行中/購入済み/キャンセル、依頼（新しく追加 or 購入予定から選ぶ）、依頼者・担当者・店舗・期限・メモ、確認する→買い物開始→購入完了、キャンセル |
| 買い物モード | 店舗の購入予定＋おつかい商品を大きな行で表示、チェック（この時点では未確定）、進捗、購入完了（チェック済みのみ購入済み＋履歴、未チェックは購入予定に残る）、中断 |
| マップ | OpenStreetMap、現在地周辺の店舗ピン、カテゴリ・範囲（500m〜5km）・お気に入り・購入予定ありで絞り込み、店舗名/住所キーワード、地名検索、このエリアで検索、リスト表示（距離順）、ピン→店舗カード（店舗詳細／この店舗で買う／お気に入り）、長押し（PCは右クリック）で店舗を手動登録 |
| 店舗詳細 | 住所・カテゴリ・営業時間・電話・情報源、お気に入り、購入予定・おつかい一覧、買い物開始、商品追加、メモ、経路案内、編集、削除 |
| 購入履歴 | 日付ごとの一覧、検索、もう一度購入予定に追加 |
| 検索 | 商品・店舗・おつかい、購入済みを含む/含まない、店舗・カテゴリ・期限で絞り込み |
| 通知設定 | 一括停止、期限間近（1〜3日前）、期限超過、おつかい依頼、おつかい期限（スマホアプリのみ） |
| カテゴリ・メンバー・店舗管理 | 追加・名前変更・削除、店舗の検索・お気に入り・手動登録 |

### データの安全性
- データは端末内（ブラウザ版はそのブラウザ内）に保存され、オフラインでも使えます。
- 更新は「コピーに処理 → 成功したら丸ごと差し替え」で行い、途中で失敗しても中途半端な状態は保存されません（トランザクション）。
- 購入完了・削除などは二重タップしても1回分しか実行されません。
- 買い物中にアプリを閉じた場合は、次回起動時に「再開／終了」を確認します。

## 外部サービス（APIキー不要）

| 用途 | サービス | 変更方法 |
|---|---|---|
| 地図タイル | OpenStreetMap 標準タイル（Leaflet で表示） | `src/components/map/types.ts` |
| 周辺店舗検索 | Overpass API | 環境変数 `EXPO_PUBLIC_OVERPASS_URL` |
| 住所・地名検索 | Nominatim | 環境変数 `EXPO_PUBLIC_NOMINATIM_URL` |

**一般公開する場合の注意**：OSM 公式のタイル・Nominatim・公開 Overpass サーバーは大量アクセスや商用利用に向きません。利用者が増える場合は自前サーバーまたは商用プロバイダ（MapTiler、Stadia Maps など）へ切り替えてください。
APIキーが必要なサービスに変える場合も、キーをソースコードに書かず `.env.local`（Git 管理外）に置いてください。

表示：地図と店舗詳細に「© OpenStreetMap contributors」を表示しています。アイコンは Phosphor Icons（MIT、`THIRD_PARTY_LICENSE_phosphor.txt`）。

## 構成

```
src/
  app/                 画面（Expo Router）。(tabs) はホーム・購入予定・マップ・おつかい・メニュー
  domain/
    types.ts           データモデル・状態の定義
    logic/             入力チェック・重複検知・おつかいの状態遷移・距離・日付・OSM変換（画面から独立）
    usecases/          商品・買い物・おつかい・店舗・設定の業務処理
    __tests__/         自動テスト
  data/                保存データの形（db.ts）・一覧用の抽出（selectors.ts）
  state/               データストア（読み取り・トランザクション・保存）
  services/            店舗検索・現在地・通知
  components/          共通部品・ダイアログ・地図（Web: Leaflet / スマホ: WebView＋Leaflet）
```

## 未実装（仕様上「初期版では後回し」）
家族共有（複数端末の同期）、AI機能、定期購入、予算分析、レシート読み取り、価格比較、ルート最適化。

## 既知の制約
- ブラウザ版では通知は届きません（設定画面に表示）。
- ブラウザ版のデータはそのブラウザ内だけに保存されます（別の端末・ブラウザとは共有されません）。
- Claude 上のプレビュー版は外部への通信が制限されるため、地図の背景と店舗検索は表示されません。GitHub Pages や `npx expo start --web` では表示されます。
- 実機（iOS / Android）での動作確認はまだです。Android は上記の APK、iPhone は Expo Go で確認してください。
