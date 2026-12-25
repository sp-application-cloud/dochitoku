export type CostField = 'fare' | 'fuel' | 'parking' | 'other';

/**
 * 移動手段の名前から、よく使う費用欄を決める（入力欄を減らすため）。
 * - 徒歩・自転車：費用欄なし
 * - 車・バイク・レンタカーなど：ガソリン代・駐車料金・高速代など
 * - それ以外（電車・バス・タクシー・新幹線など）：運賃
 * - 名前が空：すべて表示
 * ほかの欄も「＋ ほかの費用も入力」から開ける。
 */
export function costFieldsFor(label: string): CostField[] {
  const l = label.trim();
  if (!l) return ['fare', 'fuel', 'parking', 'other'];
  if (/徒歩|歩き|自転車|チャリ/.test(l)) return [];
  // 「電車」「列車」も「車」を含むため、公共交通を先に判定する
  if (/電車|列車|汽車|新幹線|地下鉄|モノレール|バス|タクシー|飛行機|船|フェリー/.test(l)) return ['fare'];
  if (/車|バイク|カー/.test(l)) return ['fuel', 'parking', 'other'];
  return ['fare'];
}
