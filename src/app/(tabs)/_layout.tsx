import { Tabs } from 'expo-router';
import React from 'react';
import { Icon, IconName } from '../../components/icons';
import { colors } from '../../theme';

const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ color, focused }: { color: unknown; focused: boolean }) => (
    <Icon name={icon} size={24} color={String(color)} weight={focused ? 'fill' : 'regular'} />
  ),
});

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.faint,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={tab('ホーム', 'home')} />
      <Tabs.Screen name="products" options={tab('購入予定', 'list')} />
      <Tabs.Screen name="map" options={tab('マップ', 'map')} />
      <Tabs.Screen name="errands" options={tab('おつかい', 'errand')} />
      <Tabs.Screen name="menu" options={tab('メニュー', 'menu')} />
    </Tabs>
  );
}
