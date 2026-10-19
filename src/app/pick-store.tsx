import React from 'react';
import { StoreMap } from '../components/StoreMap';

/** 商品登録画面の「地図から選択」（詳細仕様書 11.1） */
export default function PickStore() {
  return <StoreMap pickMode />;
}
