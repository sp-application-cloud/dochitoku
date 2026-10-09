/**
 * 外食 vs 自炊（仕様書 7〜11章）
 * 外食実質コスト ＝ 外食費 ＋ 外食に必要な時間コスト
 * 自炊実質コスト ＝ 食材費 ＋ 調理時間コスト ＋ 買い物時間コスト ＋ 洗い物時間コスト
 * 時間価値を変更すると勝者が変わるのは正常な仕様（仕様書 11章）。
 */
import { compareMoneyTime } from './MoneyTimeComparator';
import { minutes } from './format';
import { ComparisonResult, UserSettings } from './types';

export interface EatOutInput {
  /** 外食費 */
  price: number;
  /** 移動・待ち時間を含む外食に必要な時間（分） */
  minutes: number;
  satisfaction?: number;
}

export interface CookInput {
  ingredientCost: number;
  cookMinutes: number;
  shoppingMinutes?: number;
  dishMinutes?: number;
  satisfaction?: number;
}

export const MealComparisonCalculator = {
  cookMinutesTotal(c: CookInput): number {
    return c.cookMinutes + (c.shoppingMinutes ?? 0) + (c.dishMinutes ?? 0);
  },

  compare(eatOut: EatOutInput, cook: CookInput, settings: UserSettings): ComparisonResult {
    const cookTotal = MealComparisonCalculator.cookMinutesTotal(cook);
    const hasBreakdown = (cook.shoppingMinutes ?? 0) > 0 || (cook.dishMinutes ?? 0) > 0;
    return compareMoneyTime({
      labels: { a: '外食', b: '自炊' },
      a: { money: eatOut.price, minutes: eatOut.minutes, satisfaction: eatOut.satisfaction },
      b: { money: cook.ingredientCost, minutes: cookTotal, satisfaction: cook.satisfaction },
      settings,
      moneyLabel: '外食費／食材費',
      breakdown: hasBreakdown
        ? [
            { label: '調理時間', a: '—', b: minutes(cook.cookMinutes) },
            { label: '買い物時間', a: '—', b: minutes(cook.shoppingMinutes ?? 0) },
            { label: '洗い物時間', a: '—', b: minutes(cook.dishMinutes ?? 0) },
          ]
        : undefined,
    });
  },
};
