import { DEFAULT_HOURLY_VALUE } from './TimeValueCalculator';
import { PROFILES, ScoreCalculator } from './ScoreCalculator';
import { UserSettings, Weights } from './types';

export const DEFAULT_SETTINGS: UserSettings = {
  hourlyValue: DEFAULT_HOURLY_VALUE,
  convertTimeToMoney: true,
  pointsAsCash: true,
  profile: 'balance',
  customWeights: { ...PROFILES.balance },
};

export function weightsOf(settings: UserSettings): Weights {
  return ScoreCalculator.resolveWeights(settings.profile, settings.customWeights);
}

/** 時間コスト計算に使う実効時間価値（換算しないモードでは0） */
export function effectiveHourly(settings: UserSettings): number {
  return settings.convertTimeToMoney ? settings.hourlyValue : 0;
}
