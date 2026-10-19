// app.json の設定に、ビルド環境ごとの値を加える。
// - EXPO_BASE_URL：GitHub Pages（https://<ユーザー名>.github.io/<リポジトリ名>/）で公開するときのパス
//   （.github/workflows/deploy-web.yml が自動で設定）
// - ANDROID_VERSION_CODE：APK の通し番号。新しい APK を上書きインストールできるよう毎回増やす
//   （.github/workflows/build-android-apk.yml が自動で設定）
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(process.env.ANDROID_VERSION_CODE ? { versionCode: Number(process.env.ANDROID_VERSION_CODE) } : {}),
  },
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
