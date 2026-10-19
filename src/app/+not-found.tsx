import { Redirect } from 'expo-router';
import React from 'react';

/** 見つからないURLはホームへ戻す */
export default function NotFound() {
  return <Redirect href="/" />;
}
