// POST { entry_id } -> transcribes the entry's audio with Whisper and stores the transcript.
import { corsHeaders, json } from '../_shared/http.ts';
import { HttpError, userClient } from '../_shared/supabase.ts';
import { transcribeAudio } from '../_shared/ai.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  let entryId: string | undefined;
  let supabase: Awaited<ReturnType<typeof userClient>>['supabase'] | undefined;
  try {
    ({ supabase } = await userClient(req));
    ({ entry_id: entryId } = await req.json());
    if (!entryId) throw new HttpError(400, 'entry_id is required');

    const { data: entry, error } = await supabase
      .from('entries')
      .select('id, audio_path')
      .eq('id', entryId)
      .single();
    if (error || !entry) throw new HttpError(404, 'Entry not found');

    await supabase.from('entries').update({ status: 'transcribing', error: null }).eq('id', entryId);

    const { data: audio, error: dlError } = await supabase.storage.from('audio').download(entry.audio_path);
    if (dlError || !audio) throw new Error(`Could not download audio: ${dlError?.message}`);

    const filename = entry.audio_path.split('/').pop() ?? 'audio.m4a';
    const transcript = await transcribeAudio(audio, filename);

    const title = transcript.split(/[.!?\n]/)[0]?.trim().slice(0, 60) || 'Untitled entry';
    const { data: updated, error: upError } = await supabase
      .from('entries')
      .update({ transcript, title, status: 'transcribed', error: null })
      .eq('id', entryId)
      .select()
      .single();
    if (upError) throw upError;

    return json({ entry: updated });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (supabase && entryId) {
      await supabase.from('entries').update({ status: 'failed', error: message }).eq('id', entryId);
    }
    return json({ error: message }, e instanceof HttpError ? e.status : 500);
  }
});
