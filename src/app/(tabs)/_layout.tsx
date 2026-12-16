import { Tabs } from 'expo-router';
import { Text } from 'react-native';

import { colors } from '@/components/ui';

const icon = (glyph: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{glyph}</Text>;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.paper },
        headerTitleStyle: { color: colors.ink },
        tabBarActiveTintColor: colors.accent,
        tabBarStyle: { backgroundColor: colors.paper },
        sceneStyle: { backgroundColor: colors.paper },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Journal', tabBarIcon: icon('🎙️') }} />
      <Tabs.Screen name="books" options={{ title: 'Books', tabBarIcon: icon('📚') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('👤') }} />
    </Tabs>
  );
}
