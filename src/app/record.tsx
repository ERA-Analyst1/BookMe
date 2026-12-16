import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, colors, formatDuration } from '@/components/ui';
import { createEntryFromRecording } from '@/lib/api';

export default function RecordScreen() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const [permitted, setPermitted] = useState<boolean | null>(null);
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const status = await AudioModule.requestRecordingPermissionsAsync();
      setPermitted(status.granted);
      if (status.granted) await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
    })();
  }, []);

  const start = async () => {
    setRecordedUri(null);
    await recorder.prepareToRecordAsync();
    recorder.record();
  };

  const stop = async () => {
    const elapsed = state.durationMillis;
    await recorder.stop();
    setDurationMs(elapsed);
    setRecordedUri(recorder.uri);
  };

  const save = async () => {
    if (!recordedUri) return;
    setSaving(true);
    try {
      const entry = await createEntryFromRecording(recordedUri, durationMs);
      router.replace({ pathname: '/entry/[id]', params: { id: entry.id } });
    } catch (e) {
      Alert.alert('Could not save entry', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  if (permitted === false) {
    return (
      <View style={styles.container}>
        <Text style={styles.hint}>Microphone access is needed to record journal entries. Enable it in Settings.</Text>
      </View>
    );
  }

  const recording = state.isRecording;
  return (
    <View style={styles.container}>
      <Text style={styles.timer}>{formatDuration(recording ? state.durationMillis : durationMs)}</Text>
      <Text style={styles.hint}>
        {recording
          ? 'Listening… tell us about your day.'
          : recordedUri
            ? 'Recording ready. Save it to transcribe and keep it in your journal.'
            : 'Tap the button and start speaking.'}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={recording ? 'Stop recording' : 'Start recording'}
        onPress={recording ? stop : start}
        disabled={saving || permitted === null}
        style={[styles.mic, recording && styles.micActive]}>
        <View style={recording ? styles.stopIcon : styles.recIcon} />
      </Pressable>

      {recordedUri && !recording ? (
        <View style={styles.actions}>
          <Button title="Save & transcribe" onPress={save} loading={saving} />
          <Button title="Discard and re-record" variant="secondary" onPress={start} disabled={saving} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 24, backgroundColor: colors.paper },
  timer: { fontSize: 56, fontWeight: '200', color: colors.ink, fontVariant: ['tabular-nums'] },
  hint: { fontSize: 15, color: colors.muted, textAlign: 'center' },
  mic: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: colors.accent,
  },
  micActive: { backgroundColor: '#F9DEDC', borderColor: colors.danger },
  recIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.danger },
  stopIcon: { width: 38, height: 38, borderRadius: 6, backgroundColor: colors.danger },
  actions: { alignSelf: 'stretch', gap: 10 },
});
