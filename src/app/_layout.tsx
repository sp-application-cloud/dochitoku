import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HeaderBack, goHome } from '../components/HeaderBack';
import { SavedHeaderButton } from '../components/SavedHeaderButton';
import { SavedProvider } from '../state/SavedContext';
import { SettingsProvider } from '../state/SettingsContext';
import { colors } from '../theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <SavedProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerShadowVisible: false,
            headerTintColor: colors.ink,
            headerTitleStyle: { fontWeight: '800' },
            contentStyle: { backgroundColor: colors.bg },
            headerBackVisible: false,
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen
            name="compare/[category]"
            options={{
              title: '',
              headerLeft: () => <HeaderBack label="ホーム" onPress={goHome} />,
              headerRight: () => <SavedHeaderButton />,
            }}
          />
          <Stack.Screen name="settings" options={{ title: 'あなたの設定', headerLeft: () => <HeaderBack /> }} />
          <Stack.Screen name="saved/index" options={{ title: '保存した比較', headerLeft: () => <HeaderBack /> }} />
          <Stack.Screen name="saved/[id]" options={{ title: '', headerLeft: () => <HeaderBack label="一覧" /> }} />
          <Stack.Screen name="+not-found" options={{ headerShown: false }} />
        </Stack>
        </SavedProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}
