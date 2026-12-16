import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Badge, Button, Card, EmptyState, colors, formatDate } from '@/components/ui';
import { listBooks, type Book } from '@/lib/api';
import { styleLabel } from '@/lib/styles';

const statusTone = { draft: 'default', writing: 'warn', ready: 'ok', failed: 'error' } as const;

export default function BooksScreen() {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setBooks(await listBooks());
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
        data={books}
        keyExtractor={(b) => b.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        ListHeaderComponent={error ? <Text style={styles.error}>{error}</Text> : undefined}
        ListEmptyComponent={
          loading ? undefined : (
            <EmptyState
              title="No books yet"
              body="Pick a few journal entries and a writing style, and Book Me will turn them into chapters."
            />
          )
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push({ pathname: '/book/[id]', params: { id: item.id } })}>
            <Card style={styles.card}>
              <Text style={styles.title}>{item.title}</Text>
              <View style={styles.row}>
                <Text style={styles.meta}>
                  {styleLabel(item.style)} · {formatDate(item.created_at)}
                </Text>
                <Badge label={item.status} tone={statusTone[item.status]} />
              </View>
            </Card>
          </Pressable>
        )}
      />
      <View style={styles.footer}>
        <Button title="✍️  Create a book" onPress={() => router.push('/book/new')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  list: { padding: 16, gap: 12, paddingBottom: 100 },
  card: { gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 18, fontWeight: '600', color: colors.ink },
  meta: { color: colors.muted, fontSize: 13 },
  error: { color: colors.danger, marginBottom: 8 },
  footer: { position: 'absolute', left: 16, right: 16, bottom: 16 },
});
