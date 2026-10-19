/**
 * 商品比較（仕様書 5〜6章）
 * 価格だけでなく容量・個数・重量・回数を考慮して単価で比較する。
 */
import { buildResult, betterOf, sideLabel } from './ResultBuilder';
import { ScoreCalculator } from './ScoreCalculator';
import { diffPercent, num, percent, yen } from './format';
import { weightsOf } from './settings';
import { ComparisonResult, UserSettings, ValidationError } from './types';

export type WeightUnit = 'g' | 'kg';
export type VolumeUnit = 'ml' | 'L';
export type CountUnit = '個' | '枚' | '本' | '回' | '箱' | '袋' | 'ロール';
export type ProductUnit = WeightUnit | VolumeUnit | CountUnit;

export const PRODUCT_UNITS: ProductUnit[] = ['ml', 'L', 'g', 'kg', '個', '枚', '本', '回', '箱', '袋', 'ロール'];

type UnitGroup = 'weight' | 'volume' | 'count';

const UNIT_TABLE: Record<ProductUnit, { group: UnitGroup; toBase: number }> = {
  g: { group: 'weight', toBase: 1 },
  kg: { group: 'weight', toBase: 1000 },
  ml: { group: 'volume', toBase: 1 },
  L: { group: 'volume', toBase: 1000 },
  個: { group: 'count', toBase: 1 },
  枚: { group: 'count', toBase: 1 },
  本: { group: 'count', toBase: 1 },
  回: { group: 'count', toBase: 1 },
  箱: { group: 'count', toBase: 1 },
  袋: { group: 'count', toBase: 1 },
  ロール: { group: 'count', toBase: 1 },
};

export interface ProductInput {
  label?: string;
  /** 表示価格（円） */
  price: number;
  quantity: number;
  unit: ProductUnit;
  /** 割引率（%） */
  discountPercent?: number;
  /** ポイント還元率（%） */
  pointPercent?: number;
  /** 満足度 1〜10（任意） */
  satisfaction?: number;
}

export interface ProductDetail {
  /** 割引後の価格 */
  salePrice: number;
  /** ポイント相当額 */
  pointValue: number;
  /** 実質価格（ポイントを現金扱いする設定のときのみポイントを差し引く） */
  effectivePrice: number;
  /** 共通単位（g / ml / 個）に換算した数量 */
  baseQuantity: number;
  /** 共通単位あたりの単価 */
  unitPrice: number;
  /** 表示単位あたりの単価（円/L、円/100g、円/個） */
  displayUnitPrice: number;
}

export const ProductComparisonCalculator = {
  /** 単位換算（g⇔kg, ml⇔L） */
  toBase(quantity: number, unit: ProductUnit): number {
    return quantity * UNIT_TABLE[unit].toBase;
  },

  /** 表示用の単価単位を決める */
  displayUnit(unitA: ProductUnit, unitB: ProductUnit): { label: string; factor: number } {
    const g = UNIT_TABLE[unitA].group;
    if (g === 'volume') return { label: 'L', factor: 1000 };
    if (g === 'weight') return { label: '100g', factor: 100 };
    return { label: unitA === unitB ? unitA : '個', factor: 1 };
  },

  detail(p: ProductInput, pointsAsCash: boolean, displayFactor: number): ProductDetail {
    if (!(p.price >= 0)) throw new ValidationError('価格は0以上で入力してください');
    if (!(p.quantity > 0)) throw new ValidationError('数量は0より大きい値で入力してください');
    const discount = p.discountPercent ?? 0;
    const point = p.pointPercent ?? 0;
    if (discount < 0 || discount > 100) throw new ValidationError('割引率は0〜100%で入力してください');
    if (point < 0 || point > 100) throw new ValidationError('ポイント還元率は0〜100%で入力してください');

    const salePrice = p.price * (1 - discount / 100);
    // ポイントは表示価格（10,000円 × 10% = 1,000pt）に対して付与する（仕様書 Case 10）。
    // 割引と併用する場合は割引後価格に対して付与する。
    const pointValue = salePrice * (point / 100);
    const effectivePrice = pointsAsCash ? salePrice - pointValue : salePrice;
    const baseQuantity = ProductComparisonCalculator.toBase(p.quantity, p.unit);
    const unitPrice = effectivePrice / baseQuantity;
    return {
      salePrice,
      pointValue,
      effectivePrice,
      baseQuantity,
      unitPrice,
      displayUnitPrice: unitPrice * displayFactor,
    };
  },

  compare(a: ProductInput, b: ProductInput, settings: UserSettings): ComparisonResult {
    const ga = UNIT_TABLE[a.unit].group;
    const gb = UNIT_TABLE[b.unit].group;
    if (ga !== gb) {
      throw new ValidationError('AとBの単位の種類が異なります（重量・容量・個数のいずれかにそろえてください）');
    }
    if (ga === 'count' && a.unit !== b.unit) {
      throw new ValidationError(`「${a.unit}」と「${b.unit}」は比較できません。同じ単位にそろえてください`);
    }

    const labels = { a: a.label || 'A', b: b.label || 'B' };
    const du = ProductComparisonCalculator.displayUnit(a.unit, b.unit);
    const dA = ProductComparisonCalculator.detail(a, settings.pointsAsCash, du.factor);
    const dB = ProductComparisonCalculator.detail(b, settings.pointsAsCash, du.factor);

    const winner = ScoreCalculator.judge(dA.unitPrice, dB.unitPrice, 'lower');
    const cost = ScoreCalculator.relative(dA.unitPrice, dB.unitPrice, 'lower');
    const savingRate = ScoreCalculator.rate(dA.displayUnitPrice, dB.displayUnitPrice, 'lower');

    const sameQuantity = dA.baseQuantity === dB.baseQuantity;
    const samePrice = dA.effectivePrice === dB.effectivePrice;
    const moneyDiff = sameQuantity ? Math.abs(dA.effectivePrice - dB.effectivePrice) : undefined;
    const unitDiff = Math.abs(dA.displayUnitPrice - dB.displayUnitPrice);

    const hasDiscount = (a.discountPercent ?? 0) > 0 || (b.discountPercent ?? 0) > 0;
    const hasPoint = (a.pointPercent ?? 0) > 0 || (b.pointPercent ?? 0) > 0;

    const metrics = [
      { label: '表示価格', a: yen(a.price), b: yen(b.price) },
      ...(hasDiscount
        ? [{ label: '割引後', a: yen(dA.salePrice), b: yen(dB.salePrice) }]
        : []),
      ...(hasPoint
        ? [{ label: 'ポイント', a: `${num(dA.pointValue)}pt`, b: `${num(dB.pointValue)}pt` }]
        : []),
      ...(hasDiscount || (hasPoint && settings.pointsAsCash)
        ? [
            {
              label: '実質価格',
              a: yen(dA.effectivePrice),
              b: yen(dB.effectivePrice),
              better: betterOf(dA.effectivePrice, dB.effectivePrice, 'lower'),
            },
          ]
        : []),
      { label: '数量', a: `${num(a.quantity)}${a.unit}`, b: `${num(b.quantity)}${b.unit}` },
      {
        label: `単価（1${du.label}あたり）`,
        a: yen(dA.displayUnitPrice),
        b: yen(dB.displayUnitPrice),
        better: betterOf(dA.unitPrice, dB.unitPrice, 'lower'),
      },
    ];

    const reasons: string[] = [];
    const notes: string[] = [];
    const W = sideLabel(labels, winner);
    const L = winner === 'A' ? labels.b : labels.a;
    const wD = winner === 'A' ? dA : dB;
    const lD = winner === 'A' ? dB : dA;

    if (winner === 'tie' && sameQuantity && moneyDiff! > 0) {
      const cheaper = dA.effectivePrice < dB.effectivePrice ? labels.a : labels.b;
      reasons.push(
        `実質価格は${labels.a}が${yen(dA.effectivePrice)}、${labels.b}が${yen(dB.effectivePrice)}。${cheaper}の方が${yen(
          moneyDiff!,
        )}安いですが、差は${diffPercent(savingRate)}程度のため、金額差としてはほぼ同等と判断します。`,
      );
    } else if (winner === 'tie') {
      reasons.push(
        `1${du.label}あたりの価格は${labels.a}が${yen(dA.displayUnitPrice)}、${labels.b}が${yen(
          dB.displayUnitPrice,
        )}で、差は${diffPercent(savingRate)}程度（3%未満）のため、ほぼ同等と判断します。`,
      );
    } else if (samePrice && !sameQuantity) {
      const qW = winner === 'A' ? a : b;
      const qL = winner === 'A' ? b : a;
      const moreRate = ScoreCalculator.rate(dA.baseQuantity, dB.baseQuantity, 'higher');
      reasons.push(
        `価格は同じ${yen(wD.effectivePrice)}ですが、${W}は${num(qW.quantity)}${qW.unit}で${L}（${num(
          qL.quantity,
        )}${qL.unit}）より${percent(moreRate)}多く入っています。`,
      );
    } else if (sameQuantity) {
      reasons.push(
        `同じ量で、${W}は${yen(wD.effectivePrice)}、${L}は${yen(lD.effectivePrice)}。${W}の方が${yen(
          moneyDiff ?? 0,
        )}安くなります。`,
      );
    } else {
      reasons.push(
        `1${du.label}あたりで比べると、${W}は${yen(wD.displayUnitPrice)}、${L}は${yen(
          lD.displayUnitPrice,
        )}。${W}の方が${yen(unitDiff)}（${percent(savingRate)}）安くなります。`,
      );
      if (wD.effectivePrice > lD.effectivePrice) {
        notes.push(`支払額は${W}の方が${yen(wD.effectivePrice - lD.effectivePrice)}高くなります。使い切れる量かどうかも確認してください。`);
      }
    }
    if (hasPoint && !settings.pointsAsCash) {
      notes.push('ポイントは「現金と同等に使える」設定がオフのため、実質価格に含めていません。');
    }

    return buildResult({
      labels,
      winner,
      cost,
      satisfaction:
        a.satisfaction !== undefined && b.satisfaction !== undefined
          ? { a: a.satisfaction, b: b.satisfaction }
          : undefined,
      weights: weightsOf(settings),
      metrics,
      moneyDiff,
      savingRate,
      reasons,
      notes,
    });
  },
};
