import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, colors } from '@/components/ui';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email || password.length < 6) {
      Alert.alert('Check your details', 'Enter an email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    const { data, error } =
      mode === 'signIn'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
    setBusy(false);
    if (error) Alert.alert('Authentication failed', error.message);
    else if (mode === 'signUp' && !data.session)
      Alert.alert('Confirm your email', 'We sent you a confirmation link. Open it, then sign in.');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
        <View style={styles.hero}>
          <Text style={styles.logo}>📖</Text>
          <Text style={styles.title}>Book Me</Text>
          <Text style={styles.tagline}>Speak your days. We&apos;ll write your book.</Text>
        </View>

        {!isSupabaseConfigured && (
          <Text style={styles.warning}>
            Supabase is not configured. Copy .env.example to .env and set EXPO_PUBLIC_SUPABASE_URL and
            EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart Expo.
          </Text>
        )}

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor={colors.muted}
          secureTextEntry
          autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
          value={password}
          onChangeText={setPassword}
        />
        <Button title={mode === 'signIn' ? 'Sign in' : 'Create account'} onPress={submit} loading={busy} />
        <Button
          variant="secondary"
          title={mode === 'signIn' ? "New here? Create an account" : 'Have an account? Sign in'}
          onPress={() => setMode(mode === 'signIn' ? 'signUp' : 'signIn')}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  container: { flex: 1, padding: 24, justifyContent: 'center', gap: 12 },
  hero: { alignItems: 'center', marginBottom: 24 },
  logo: { fontSize: 56 },
  title: { fontSize: 36, fontWeight: '700', color: colors.ink, fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }) },
  tagline: { fontSize: 15, color: colors.muted, marginTop: 6 },
  warning: { color: colors.danger, fontSize: 13, textAlign: 'center' },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.ink,
  },
});
