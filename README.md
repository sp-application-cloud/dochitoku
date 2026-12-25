# どっち得？（Expo / React Native）

「お金・時間・手間を全部考えたら、結局どれが一番得なのか？」を数字で比べるスマホアプリです。
計算エンジンは仕様書「『どっち得？』計算エンジン詳細仕様書」にもとづいて実装しています。

## 動かし方

前提：Node.js 20 以上、スマホに **Expo Go** アプリ（iOS / Android）

```bash
npm install
npx expo start        # 表示されたQRコードを Expo Go で読み取ると実機で動きます
npm test              # 計算エンジンの自動テスト（仕様書のテストケース）
npm run typecheck     # 型チェック
npx expo start --web  # ブラウザで確認
npm run build:pwa     # PWA（ブラウザ版）を dist/ に書き出す
```

## GitHub で作れるもの

GitHub に push すると、GitHub Actions が自動で作ります。Mac・Android Studio・Expo のアカウントは不要です。

| 出力先 | ワークフロー | いつ動く | できるもの |
|---|---|---|---|
| PWA（ブラウザ版） | `deploy-pwa.yml` | main に push | GitHub Pages で公開：`https://<ユーザー名>.github.io/<リポジトリ名>/` |
| Android | `build-android-apk.yml` | main に push／タグ | APK（実機確認用） |
| iPhone | `build-ios.yml` | 手動実行／タグ | シミュレーター用アプリ（いつも）、IPA（署名の登録後）、TestFlight へのアップロード（API キーの登録後） |

できたファイルは、Actions の実行結果ページの下にある **Artifacts** からダウンロードできます（30日間）。`v1.0.0` のようなタグを push すると、Releases ページにも APK・IPA が添付されます。

iPhone 版を push のたびに動かさないのは、非公開リポジトリでは macOS の実行時間が Linux の10倍として数えられるためです（GitHub の無料枠を早く使い切らないように）。

### 初回の設定

1. GitHub で新しいリポジトリを作り、このフォルダを push します（コミット履歴は作成済みです）。

   ```bash
   git remote add origin https://github.com/<ユーザー名>/dotchitoku.git
   git push -u origin main
   ```

2. **Settings → Pages → Source** を「**GitHub Actions**」にします（PWA の公開に必要）。
   - 無料プランでは、リポジトリが **公開（Public）** のときだけ GitHub Pages を使えます。Source の欄が出ないときは、Settings → General の一番下の「Change repository visibility」で公開にするか、GitHub Pro にしてください。
   - 最初の「Deploy PWA」は Pages の設定前に動いて失敗することがあります。その場合は Actions 画面から **Re-run all jobs** を押してください。
3. **Actions** タブで「Deploy PWA」と「Build Android APK」が動いていることを確認します。iPhone 版は **Actions → Build iOS → Run workflow** で動かします。

## PWA（ブラウザ版）

- 公開先：`https://<ユーザー名>.github.io/<リポジトリ名>/`（main に push するたびに自動更新）
- スマホのブラウザで開き、「ホーム画面に追加」（iPhone の Safari は共有ボタン →「ホーム画面に追加」）すると、アプリのように全画面で使えます。
- 一度開けば、電波がなくても起動します（Service Worker：`public/sw.js`）。
- 比較画面や保存一覧の URL を直接開いても表示できます（`404.html` で同じページを返します）。
- 保存した比較・設定・前回の入力は、そのブラウザの中に保存されます（スマホアプリ版とは共有されません）。
- 手元での書き出し：`npm run build:pwa`（GitHub Pages 用のパスは Actions が `EXPO_BASE_URL=/リポジトリ名` で自動で付けます）

## Android 実機用の APK を作る（GitHub Actions）

`.github/workflows/build-android-apk.yml` により、GitHub 上で APK を自動で作ります。Android Studio や Expo のアカウントは不要です。

1. このフォルダを GitHub のリポジトリに push します（ブランチ名は `main`）。push すると自動でビルドが始まります（約15〜25分）。手動で動かす場合は **Actions → Build Android APK → Run workflow**。
2. 終わったら、その実行結果のページ下部 **Artifacts** から `dotchitoku-….apk` をダウンロードします（zip に入っています。保存期間30日）。
3. スマホに APK を送り（Google ドライブ・メール添付など）、タップしてインストールします。初回は「この提供元のアプリを許可」を求められるので許可してください。
4. 新しい APK は上書きインストールできます（保存した比較や設定は残ります）。

`v1.0.0` のようなタグを push すると、Releases ページにも APK が添付されます。
```bash
git tag v1.0.0 && git push origin v1.0.0
```

- アプリID（パッケージ名）は `app.dotchitoku`、APK の通し番号（versionCode）は Actions の実行番号が自動で入ります（`app.config.js`）。
- 対象はスマホ向けの CPU（arm64 / armv7）に絞っています。パソコン上の Android エミュレーターでは動かない場合があります。
- テスト配布用に Expo 標準のデバッグ用の鍵で署名しています。Google Play で公開するときは自分の署名鍵に切り替えてください。
- iPhone は APK を使えません。iPhone では Expo Go（`npx expo start`）で確認してください。

## iPhone 版（GitHub Actions）

**Actions → Build iOS → Run workflow** で実行します（`v1.0.0` のようなタグを push したときも動きます）。

- **署名なしでも**、シミュレーター用のアプリ（`dotchitoku-ios-simulator-…`）が毎回できます。ビルドが通るかの確認用で、Mac の Xcode のシミュレーターで動かせます。
- **実機・TestFlight** で使うには、下の「iPhone 版の署名」を登録します。登録すると IPA（`dotchitoku-ipa-…`）ができ、API キーも登録すると TestFlight へ自動でアップロードします。
- アプリ ID は `app.dotchitoku`、ホーム画面の名前は「どっち得？」です。ビルド番号は Actions の実行番号が自動で入ります（`app.config.js`）。
- 手早く試すだけなら、iPhone に Expo Go を入れて `npx expo start` の QR コードを読み取る方法もあります。

### iPhone 版の署名（実機・TestFlight で使うとき）

実機で動かしたり App Store に出したりするには、**Apple Developer Program（有料）** への登録が必要です。Mac がなくても、次の手順で準備できます。

1. 秘密鍵と証明書署名要求（CSR）を作ります（Windows は Git Bash などで `openssl` を使います）。

   ```bash
   openssl genrsa -out ios-dist.key 2048
   openssl req -new -key ios-dist.key -out ios-dist.csr -subj "/CN=dotchitoku"
   ```

2. [Apple Developer](https://developer.apple.com/account/) の **Certificates** で「Apple Distribution」証明書を作り、`ios-dist.csr` をアップロードして、できた `distribution.cer` をダウンロードします。
3. 証明書を `.p12` にまとめます（パスワードを決めて入力します）。

   ```bash
   openssl x509 -inform DER -in distribution.cer -out distribution.pem
   openssl pkcs12 -export -legacy -inkey ios-dist.key -in distribution.pem -out ios-dist.p12
   ```

4. **Identifiers** で App ID `app.dotchitoku` を登録し、**Profiles** で「App Store Connect」用のプロビジョニングプロファイルを作ってダウンロードします（`.mobileprovision`）。
5. `.p12` と `.mobileprovision` を base64 の文字にして（Mac・Linux：`base64 -i ファイル名`、Windows の PowerShell：`[Convert]::ToBase64String([IO.File]::ReadAllBytes("ファイル名"))`）、リポジトリの **Settings → Secrets and variables → Actions → New repository secret** で登録します。

   | 名前 | 中身 |
   |---|---|
   | `IOS_CERTIFICATE_P12_BASE64` | `.p12` を base64 にしたもの |
   | `IOS_CERTIFICATE_PASSWORD` | `.p12` のパスワード |
   | `IOS_PROVISIONING_PROFILE_BASE64` | `.mobileprovision` を base64 にしたもの |
   | `IOS_TEAM_ID` | チーム ID（Apple Developer の Membership に表示される10文字） |

6. （任意）TestFlight へ自動でアップロードするには、[App Store Connect](https://appstoreconnect.apple.com/) でアプリを登録し、**ユーザとアクセス → 統合 → App Store Connect API** でキーを作って、次も登録します。

   | 名前 | 中身 |
   |---|---|
   | `APPSTORE_API_KEY_ID` | キー ID |
   | `APPSTORE_API_ISSUER_ID` | 発行者 ID |
   | `APPSTORE_API_KEY_P8_BASE64` | ダウンロードした `.p8` を base64 にしたもの |

7. **Actions → Build iOS → Run workflow** で実行します。

- 登録した端末だけに配る（Ad Hoc）場合は、Ad Hoc 用のプロファイルを登録し、**Variables** に `IOS_EXPORT_METHOD` = `release-testing` を登録します。
- 以前に別の方法で App Store にアップロードしたことがあり、ビルド番号が重なる場合は、**Variables** に `IOS_BUILD_NUMBER_OFFSET`（足す数）を登録します。
- 作った鍵・証明書・パスワードはなくさないよう、安全な場所に保管してください（`.gitignore` でリポジトリには入らないようにしています）。

## 構成

```
src/
  engine/                         計算ロジック（UIから完全に分離・純粋なTypeScript）
    TimeValueCalculator.ts        時間価値・時間コスト（3章・31章）
    ScoreCalculator.ts            相対スコア・同点判定・お得率・総合スコア（4章・20〜30章）
    ProductComparisonCalculator.ts 商品比較（5〜6章）
    MealComparisonCalculator.ts   外食vs自炊（7〜11章）
    SubscriptionComparisonCalculator.ts サブスク（12〜13章）
    TransportationCalculator.ts   移動比較（14〜15章）
    PurchaseCalculator.ts         買う vs 買わない（16〜19章）
    MoneyTimeComparator.ts        「金額＋時間×時間価値」の共通処理
    ResultBuilder.ts              結果（見出し・スコア・理由・注記）の組み立て
    __tests__/                    仕様書の全テストケース（金額±1円、割合±0.1pt）
  categories/                     各カテゴリの入力フォームと engine の橋渡し
  components/                     共通UI・結果表示（ResultView）
  app/                            画面（Expo Router）：ホーム / 比較 / 設定
  state/SettingsContext.tsx       ユーザー設定（端末に保存）
  state/savedLogic.ts             保存した比較の上限・追加・削除・重複判定（テストあり）
  state/SavedContext.tsx          保存した比較（端末に保存）
  state/drafts.ts                 カテゴリごとの前回の入力（端末に保存・テストあり）
  components/FieldChain.tsx       キーボードの「次へ」で次の入力欄へ移動
public/                           PWA 用のファイル（ひな形の index.html・manifest・Service Worker・アイコン）
scripts/build-pwa.js              PWA の書き出し
scripts/ios-signing.js            iPhone 版の署名設定（GitHub Actions が使う）
.github/workflows/                自動ビルド（PWA・Android・iPhone）
```

## 画面

- **ホーム**：5カテゴリと現在の設定（時間価値・価値観）
- **画面移動**：比較画面の左上に「ホーム」、設定画面に「戻る」ボタン。比較画面の上部タブと下部「ほかの比較をする」から別カテゴリへ直接移動できます（URLを直接開いた場合もホームへ戻れます）
- **比較画面**：A/B入力 →「比較する」で結果。時間価値のチップを切り替えると即座に再計算され、勝者が入れ替わる様子が確認できます（11章）
- **入力を楽にする工夫**
  - 必要な欄がそろった時点で、画面下に判定（例：「外食がおすすめ！ 外食の方が250円お得」）が出ます。「結果を見る」で詳しい結果と保存確認へ
  - 結果を表示中は、入力や時間価値を変えるとその場で結果も更新されます
  - 時間・回数・年数・割引率などの欄には、よく使う値の候補（10分・30分…）があり、タップで入力できます。入力欄の「×」で消せます
  - キーボードの「次へ」（iPhone はキーボード上のバーの「次へ」）で次の欄に移動できます
  - カテゴリごとに前回の入力を覚えていて、次に開いたときに復元します（「クリア」で消去）
  - 移動手段は、選んだ手段に合う費用欄だけを表示します（電車・バス→運賃、車→ガソリン代・駐車料金・高速代、徒歩・自転車→なし）。ほかの欄は「＋ ほかの費用も入力」から
  - 商品比較で A の単位を変えると、B の数量が未入力なら B の単位もそろいます
  - 満足度（任意）は「＋ 満足度も入れる」を押したときだけ表示します
- **結果**：判定、差額・短縮時間・お得率、コスパ/タイパ/満足度/総合のスコア、実際の数字、判定理由、あなたの設定（32章・36章）
- **保存**：「比較する」の後に「この比較を保存しますか？（はい／いいえ）」を表示。各項目10件まで（5項目で最大50件）で、上限に達すると保存できない旨を案内します。同じ入力・同じ設定の比較は重複保存しません。結果の上の「この比較を保存する」からも保存できます
- **保存一覧**（ホーム／比較画面右上から）：項目ごとの件数（n / 10）、削除（確認あり）、詳細では保存時の入力と設定で結果を再表示し、「この条件で比較し直す」で入力を読み込めます。保存データは端末内（AsyncStorage）に保存
- **設定**：時間価値（プリセット＋自由入力、換算しないモード）、価値観（バランス/節約/時間/カスタム：合計100%チェック）、ポイントの扱い

仕様書との差分・確認事項は `SPEC_NOTES.md` を参照してください。

## アイコン・素材

- 画面内アイコン：[Phosphor Icons](https://phosphoricons.com)（MIT License・商用利用可）。使用する14個のパスデータだけを `src/components/iconPaths.ts` に収録し、`react-native-svg` で描画しています。ライセンス全文は `THIRD_PARTY_LICENSE_phosphor.txt`。
- アプリアイコン（`assets/`）：本プロジェクト用に作成したオリジナル（シーソーに A＝円・B＝四角）。
