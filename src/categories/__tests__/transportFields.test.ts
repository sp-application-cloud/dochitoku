import { costFieldsFor } from '../transportFields';

describe('移動手段ごとに表示する費用欄', () => {
  test.each([
    ['電車', ['fare']],
    ['バス', ['fare']],
    ['タクシー', ['fare']],
    ['新幹線', ['fare']],
    ['夜行列車', ['fare']],
    ['自家用車', ['fuel', 'parking', 'other']],
    ['カーシェア', ['fuel', 'parking', 'other']],
    ['車', ['fuel', 'parking', 'other']],
    ['レンタカー', ['fuel', 'parking', 'other']],
    ['バイク', ['fuel', 'parking', 'other']],
    ['自転車', []],
    ['徒歩', []],
    ['', ['fare', 'fuel', 'parking', 'other']],
  ])('%s', (label, expected) => {
    expect(costFieldsFor(label as string)).toEqual(expected);
  });
});
