export const colors = {
  bg: '#F7F4EE',
  card: '#FFFFFF',
  ink: '#1D2230',
  sub: '#5F6675',
  faint: '#9AA0AC',
  line: '#E6E1D8',
  field: '#F3EFE8',
  /** A側のアクセント */
  a: '#E8613C',
  aSoft: '#FDEBE4',
  /** B側のアクセント */
  b: '#1F8A8A',
  bSoft: '#E0F2F1',
  tie: '#7A6FBF',
  tieSoft: '#ECEAF8',
  primary: '#1D2230',
  error: '#C0392B',
  errorSoft: '#FBEAEA',
  good: '#2E7D4F',
};

export const radius = { s: 8, m: 12, l: 18 };

export const sideColor = (side: 'A' | 'B' | 'tie') =>
  side === 'A' ? colors.a : side === 'B' ? colors.b : colors.tie;
export const sideSoft = (side: 'A' | 'B' | 'tie') =>
  side === 'A' ? colors.aSoft : side === 'B' ? colors.bSoft : colors.tieSoft;
