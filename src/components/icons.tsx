/**
 * アイコン：Phosphor Icons（MIT License, https://phosphoricons.com）
 * 使うアイコンの形データだけを iconPaths.ts に取り込み、アプリを軽く保つ。
 * ライセンス表記：THIRD_PARTY_LICENSE_phosphor.txt
 */
import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme';
import { ICON_PATHS } from './iconPaths';

export type IconName = keyof typeof ICON_PATHS;

export function Icon({
  name,
  size = 22,
  color = colors.ink,
  weight = 'regular',
}: {
  name: IconName;
  size?: number;
  color?: string;
  weight?: 'regular' | 'bold' | 'fill';
}) {
  const paths = ICON_PATHS[name][weight];
  return (
    <Svg width={size} height={size} viewBox="0 0 256 256" accessibilityElementsHidden importantForAccessibility="no">
      {paths.map((d, i) => (
        <Path key={i} d={d} fill={color} />
      ))}
    </Svg>
  );
}
