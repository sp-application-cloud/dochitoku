/**
 * アイコン：Phosphor Icons（MIT License, https://phosphoricons.com）
 * 必要なアイコンのパスだけを iconPaths.ts に持ち、react-native-svg で描画する。
 */
import React from 'react';
import Svg, { G, Path } from 'react-native-svg';
import { ICON_PATHS } from './iconPaths';

/** 'back' は chevron を左右反転して描画する */
export type IconName = keyof typeof ICON_PATHS | 'back';
export type IconWeight = 'regular' | 'bold' | 'fill' | 'duotone';

export function Icon({
  name,
  size = 22,
  color,
  weight = 'regular',
  duotoneColor,
}: {
  name: IconName;
  size?: number;
  color: string;
  weight?: IconWeight;
  /** duotone の面の色（省略時は color を薄く） */
  duotoneColor?: string;
}) {
  const flip = name === 'back';
  const p = ICON_PATHS[flip ? 'chevron' : name];
  return (
    <Svg width={size} height={size} viewBox="0 0 256 256" accessibilityElementsHidden importantForAccessibility="no">
      <G transform={flip ? 'translate(256 0) scale(-1 1)' : undefined}>
        {weight === 'duotone' &&
          p.duotoneBg.map((d, i) => <Path key={`bg${i}`} d={d} fill={duotoneColor ?? color} opacity={duotoneColor ? 1 : 0.2} />)}
        {p[weight].map((d, i) => (
          <Path key={i} d={d} fill={color} />
        ))}
      </G>
    </Svg>
  );
}
