import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { isSupabaseConfigured } from '@/lib/supabase';

function RootNavigator() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.paper },
        headerTintColor: colors.accent,
        headerTitleStyle: { color: colors.ink },
        contentStyle: { backgroundColor: colors.paper },
      }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="record" options={{ title: 'New voice entry', presentation: 'modal' }} />
        <Stack.Screen name="entry/[id]" options={{ title: 'Journal entry' }} />
        <Stack.Screen name="book/new" options={{ title: 'Create a book' }} />
        <Stack.Screen name="book/[id]" options={{ title: '' }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  if (!isSupabaseConfigured) return <BackendNotConfigured />;
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </AuthProvider>
  );
}

function BackendNotConfigured() {
  return (
    <View style={styles.notConfigured}>
      <StatusBar style="dark" />
      <Text style={styles.logo}>📖</Text>
      <Text style={styles.title}>Book Me</Text>
      <Text style={styles.heading}>Backend not configured</Text>
      <Text style={styles.body}>
        This build has no Supabase connection. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in
        .env, then rebuild the app. See the README for setup steps.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notConfigured: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 10,
    backgroundColor: colors.paper,
  },
  logo: { fontSize: 56 },
  title: { fontSize: 32, fontWeight: '700', color: colors.ink },
  heading: { fontSize: 18, fontWeight: '600', color: colors.danger, marginTop: 12 },
  body: { fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center' },
});
