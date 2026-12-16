import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Badge, Button, Card, EmptyState, colors, formatDate, formatDuration } from '@/components/ui';
import { listEntries, type Entry } from '@/lib/api';

const statusTone = { uploaded: 'warn', transcribing: 'warn', transcribed: 'ok', failed: 'error' } as const;

export default function JournalScreen() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setEntries(await listEntries());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={entries}
        keyExtractor={(e) => e.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        ListHeaderComponent={error ? <Text style={styles.error}>{error}</Text> : undefined}
        ListEmptyComponent={
          loading ? undefined : (
            <EmptyState
              title="Your story starts with your voice"
              body="Tap the record button and talk about your day. We'll transcribe it and keep it safe."
            />
          )
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push({ pathname: '/entry/[id]', params: { id: item.id } })}>
            <Card style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.date}>
                  {formatDate(item.recorded_at)} · {formatDuration(item.duration_ms)}
                </Text>
                <Badge label={item.status} tone={statusTone[item.status]} />
              </View>
              <Text style={styles.title} numberOfLines={1}>
                {item.title || 'Untitled entry'}
              </Text>
              {item.transcript ? (
                <Text style={styles.preview} numberOfLines={2}>
                  {item.transcript}
                </Text>
              ) : null}
            </Card>
          </Pressable>
        )}
      />
      <View style={styles.footer}>
        <Button title="🎙️  Record entry" onPress={() => router.push('/record')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  list: { padding: 16, gap: 12, paddingBottom: 100 },
  card: { gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  date: { color: colors.muted, fontSize: 13 },
  title: { fontSize: 17, fontWeight: '600', color: colors.ink },
  preview: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  error: { color: colors.danger, marginBottom: 8 },
  footer: { position: 'absolute', left: 16, right: 16, bottom: 16 },
});
