import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, colors } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function AccountScreen() {
  const { session } = useAuth();
  return (
    <View style={styles.container}>
      <Card style={{ gap: 6 }}>
        <Text style={styles.label}>Signed in as</Text>
        <Text style={styles.value}>{session?.user.email}</Text>
      </Card>
      <Card style={{ gap: 6 }}>
        <Text style={styles.label}>Plan</Text>
        <Text style={styles.value}>Free (MVP)</Text>
        <Text style={styles.note}>
          Your recordings, transcripts and books are stored privately in your Book Me account. Only you can
          access them.
        </Text>
      </Card>
      <Button title="Sign out" variant="danger" onPress={() => supabase.auth.signOut()} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 12, backgroundColor: colors.paper },
  label: { fontSize: 13, color: colors.muted },
  value: { fontSize: 17, color: colors.ink, fontWeight: '500' },
  note: { fontSize: 13, color: colors.muted, lineHeight: 18 },
});
