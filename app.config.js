// app.json の設定に、ビルド環境ごとの値を加える。
// - ANDROID_VERSION_CODE：APK の通し番号。新しい APK を上書きインストールできるよう毎回増やす
//   （.github/workflows/build-android-apk.yml が GitHub Actions の実行番号を自動で設定）
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(process.env.ANDROID_VERSION_CODE ? { versionCode: Number(process.env.ANDROID_VERSION_CODE) } : {}),
  },
});
