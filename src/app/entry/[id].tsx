import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Badge, Button, Card, colors, formatDate, formatDuration } from '@/components/ui';
import { deleteEntry, getAudioUrl, getEntry, transcribeEntry, type Entry } from '@/lib/api';

function AudioPlayer({ url }: { url: string }) {
  const player = useAudioPlayer(url);
  const status = useAudioPlayerStatus(player);
  return (
    <Button
      variant="secondary"
      title={status.playing ? '⏸  Pause' : '▶️  Play recording'}
      onPress={() => {
        if (status.playing) player.pause();
        else {
          if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration)) player.seekTo(0);
          player.play();
        }
      }}
    />
  );
}

export default function EntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [entry, setEntry] = useState<Entry | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const e = await getEntry(id);
    setEntry(e);
    setAudioUrl(await getAudioUrl(e.audio_path).catch(() => null));
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load().catch((e) => Alert.alert('Error', String(e)));
    }, [load]),
  );

  const retry = async () => {
    setBusy(true);
    try {
      setEntry(await transcribeEntry(id));
    } catch (e) {
      Alert.alert('Transcription failed', e instanceof Error ? e.message : String(e));
      await load();
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    if (!entry) return;
    Alert.alert('Delete entry?', 'The recording and transcript will be permanently deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteEntry(entry);
          router.back();
        },
      },
    ]);
  };

  if (!entry) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: formatDate(entry.recorded_at) }} />
      <Text style={styles.title}>{entry.title || 'Untitled entry'}</Text>
      <View style={styles.row}>
        <Text style={styles.meta}>{formatDuration(entry.duration_ms)}</Text>
        <Badge label={entry.status} tone={entry.status === 'transcribed' ? 'ok' : entry.status === 'failed' ? 'error' : 'warn'} />
      </View>

      {audioUrl ? <AudioPlayer url={audioUrl} /> : null}

      <Card>
        {entry.transcript ? (
          <Text style={styles.transcript} selectable>
            {entry.transcript}
          </Text>
        ) : (
          <Text style={styles.meta}>
            {entry.status === 'failed' ? `Transcription failed: ${entry.error ?? 'unknown error'}` : 'Transcribing…'}
          </Text>
        )}
      </Card>

      {entry.status !== 'transcribed' ? (
        <Button title="Retry transcription" onPress={retry} loading={busy} />
      ) : null}
      <Button title="Delete entry" variant="danger" onPress={remove} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 16, gap: 14 },
  title: { fontSize: 22, fontWeight: '700', color: colors.ink },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  meta: { color: colors.muted, fontSize: 14 },
  transcript: { fontSize: 16, lineHeight: 24, color: colors.ink },
});
