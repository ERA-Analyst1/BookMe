import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, colors, formatDate } from '@/components/ui';
import { createBook, listEntries, writeBook, type Entry } from '@/lib/api';
import { STYLES, type BookStyle } from '@/lib/styles';

export default function NewBookScreen() {
  const [title, setTitle] = useState('');
  const [style, setStyle] = useState<BookStyle>('memoir');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [progress, setProgress] = useState<string | null>(null);

  useEffect(() => {
    listEntries()
      .then((all) => setEntries(all.filter((e) => e.status === 'transcribed')))
      .catch((e) => Alert.alert('Error', String(e)));
  }, []);

  // Chapters follow the chronological order of the journal.
  const ordered = useMemo(
    () =>
      entries
        .filter((e) => selected.includes(e.id))
        .sort((a, b) => a.recorded_at.localeCompare(b.recorded_at))
        .map((e) => e.id),
    [entries, selected],
  );

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const create = async () => {
    if (!title.trim()) return Alert.alert('Give your book a title');
    if (ordered.length === 0) return Alert.alert('Select at least one journal entry');
    try {
      setProgress('Creating book…');
      const book = await createBook(title.trim(), style, ordered);
      setProgress(`Writing chapter 1 of ${ordered.length}…`);
      await writeBook(book.id, (done, total) =>
        setProgress(done < total ? `Writing chapter ${done + 1} of ${total}…` : 'Binding your book…'),
      );
      router.replace({ pathname: '/book/[id]', params: { id: book.id } });
    } catch (e) {
      Alert.alert('Could not write the book', e instanceof Error ? e.message : String(e));
    } finally {
      setProgress(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.section}>Title</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. The Year I Found Myself"
        placeholderTextColor={colors.muted}
        value={title}
        onChangeText={setTitle}
      />

      <Text style={styles.section}>Writing style</Text>
      {STYLES.map((s) => (
        <Pressable key={s.id} onPress={() => setStyle(s.id)}>
          <Card style={[styles.option, style === s.id && styles.optionSelected]}>
            <Text style={styles.optionTitle}>
              {style === s.id ? '● ' : '○ '}
              {s.label}
            </Text>
            <Text style={styles.optionBody}>{s.description}</Text>
          </Card>
        </Pressable>
      ))}

      <Text style={styles.section}>Journal entries ({selected.length} selected)</Text>
      {entries.length === 0 ? (
        <Text style={styles.optionBody}>No transcribed entries yet. Record a few journal entries first.</Text>
      ) : (
        <>
          <Button
            variant="secondary"
            title={selected.length === entries.length ? 'Clear selection' : 'Select all'}
            onPress={() => setSelected(selected.length === entries.length ? [] : entries.map((e) => e.id))}
          />
          {entries.map((e) => (
            <Pressable key={e.id} onPress={() => toggle(e.id)}>
              <Card style={[styles.option, selected.includes(e.id) && styles.optionSelected]}>
                <Text style={styles.optionTitle}>
                  {selected.includes(e.id) ? '☑ ' : '☐ '}
                  {e.title || 'Untitled entry'}
                </Text>
                <Text style={styles.optionBody}>{formatDate(e.recorded_at)}</Text>
              </Card>
            </Pressable>
          ))}
        </>
      )}

      <View style={{ height: 8 }} />
      <Button title={progress ?? 'Write my book'} onPress={create} loading={false} disabled={!!progress} />
      {progress ? <Text style={styles.progress}>AI is writing — this can take a minute.</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10, paddingBottom: 48 },
  section: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', marginTop: 12 },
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
  option: { gap: 4 },
  optionSelected: { borderColor: colors.accent, borderWidth: 2, backgroundColor: '#FFF9F1' },
  optionTitle: { fontSize: 16, fontWeight: '600', color: colors.ink },
  optionBody: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  progress: { textAlign: 'center', color: colors.muted, fontSize: 13 },
});
