import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, colors } from '@/components/ui';
import { deleteBook, getBook, writeBook, type Book, type Chapter } from '@/lib/api';
import { exportEpub, exportPdf } from '@/lib/export';
import { styleLabel } from '@/lib/styles';

const serif = Platform.select({ ios: 'Georgia', default: 'serif' });

export default function BookReaderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [book, setBook] = useState<Book | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [entryCount, setEntryCount] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const data = await getBook(id);
    setBook(data.book);
    setChapters(data.chapters);
    setEntryCount(data.entryCount);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load().catch((e) => Alert.alert('Error', String(e)));
    }, [load]),
  );

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      Alert.alert(`${label} failed`, e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const rewrite = () =>
    run('Rewrite', async () => {
      await writeBook(id, (done, total) => setBusy(`Writing ${done}/${total}`)).finally(load);
    });

  const remove = () =>
    Alert.alert('Delete book?', 'Your journal entries are kept; only the book is deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteBook(id);
          router.back();
        },
      },
    ]);

  if (!book) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const incomplete = chapters.length < entryCount;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: book.title }} />
      <View style={styles.cover}>
        <Text style={styles.bookTitle}>{book.title}</Text>
        <Text style={styles.subtitle}>{styleLabel(book.style)}</Text>
        <Text style={styles.subtitle}>
          {chapters.length} chapter{chapters.length === 1 ? '' : 's'}
          {incomplete ? ` of ${entryCount}` : ''}
        </Text>
      </View>

      <View style={styles.actions}>
        <Button
          title="Export PDF"
          variant="secondary"
          style={styles.flex}
          disabled={!chapters.length || !!busy}
          loading={busy === 'PDF export'}
          onPress={() => run('PDF export', () => exportPdf(book, chapters))}
        />
        <Button
          title="Export EPUB"
          variant="secondary"
          style={styles.flex}
          disabled={!chapters.length || !!busy}
          loading={busy === 'EPUB export'}
          onPress={() => run('EPUB export', () => exportEpub(book, chapters))}
        />
      </View>

      {book.status === 'failed' || incomplete ? (
        <Text style={styles.error}>
          {book.error ? `Last run failed: ${book.error}` : 'Some chapters are not written yet.'}
        </Text>
      ) : null}

      {chapters.map((c, i) => (
        <View key={c.id} style={styles.chapter}>
          <Text style={styles.chapterNo}>CHAPTER {i + 1}</Text>
          <Text style={styles.chapterTitle}>{c.title}</Text>
          {c.content
            .split(/\n\s*\n/)
            .filter((p) => p.trim())
            .map((p, j) => (
              <Text key={j} style={styles.paragraph} selectable>
                {p.trim()}
              </Text>
            ))}
        </View>
      ))}

      <View style={styles.footer}>
        <Button
          title={busy?.startsWith('Writing') ? busy : chapters.length ? 'Rewrite all chapters' : 'Write chapters'}
          onPress={rewrite}
          disabled={!!busy}
        />
        <Button title="Delete book" variant="danger" onPress={remove} disabled={!!busy} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 20, gap: 16, paddingBottom: 48 },
  cover: {
    alignItems: 'center',
    paddingVertical: 32,
    borderBottomWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  bookTitle: { fontSize: 30, fontWeight: '700', color: colors.ink, textAlign: 'center', fontFamily: serif },
  subtitle: { fontSize: 14, color: colors.muted, fontStyle: 'italic' },
  actions: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  error: { color: colors.danger, fontSize: 13 },
  chapter: { gap: 12, marginTop: 24 },
  chapterNo: { textAlign: 'center', letterSpacing: 3, fontSize: 12, color: colors.muted },
  chapterTitle: { textAlign: 'center', fontSize: 22, fontWeight: '600', color: colors.ink, fontFamily: serif },
  paragraph: { fontSize: 17, lineHeight: 28, color: colors.ink, fontFamily: serif },
  footer: { gap: 10, marginTop: 24 },
});
