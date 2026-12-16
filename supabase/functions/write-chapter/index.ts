// POST { book_id, position } -> rewrites the journal entry at `position` of the book into a chapter
// in the book's chosen style, and upserts it into `chapters`.
// The client calls this once per entry so each request stays well within Edge Function time limits.
import { corsHeaders, json } from '../_shared/http.ts';
import { HttpError, userClient } from '../_shared/supabase.ts';
import { chat, WRITER_MODEL } from '../_shared/ai.ts';
import { STYLE_PROMPTS, type BookStyle } from '../_shared/styles.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { supabase, userId } = await userClient(req);
    const { book_id: bookId, position } = await req.json();
    if (!bookId || typeof position !== 'number') throw new HttpError(400, 'book_id and position are required');

    const { data: book, error: bookError } = await supabase
      .from('books')
      .select('id, title, style')
      .eq('id', bookId)
      .single();
    if (bookError || !book) throw new HttpError(404, 'Book not found');

    const { data: link, error: linkError } = await supabase
      .from('book_entries')
      .select('entry_id, entries(transcript, recorded_at)')
      .eq('book_id', bookId)
      .eq('position', position)
      .single();
    if (linkError || !link) throw new HttpError(404, 'No entry at that position');

    const entry = link.entries as unknown as { transcript: string | null; recorded_at: string } | null;
    if (!entry?.transcript) throw new HttpError(400, 'Entry has no transcript yet');

    const { data: previous } = await supabase
      .from('chapters')
      .select('title, content')
      .eq('book_id', bookId)
      .eq('position', position - 1)
      .maybeSingle();

    const system =
      `You are the ghostwriter of "${book.title}", a book written from a person's voice journal. ` +
      STYLE_PROMPTS[book.style as BookStyle] +
      ' Turn the journal entry into one polished chapter (roughly 600-1200 words). Keep the real people, ' +
      'feelings and events from the entry. Respond ONLY with JSON: {"title": string, "content": string}. ' +
      'Use blank lines between paragraphs in "content". Do not include the chapter title inside "content".';

    const user = [
      `Chapter number: ${position + 1}`,
      `Journal date: ${new Date(entry.recorded_at).toDateString()}`,
      previous
        ? `Previous chapter "${previous.title}" ended with:\n${previous.content.slice(-1200)}`
        : 'This is the first chapter of the book.',
      `Journal entry transcript:\n"""\n${entry.transcript}\n"""`,
    ].join('\n\n');

    const raw = await chat(
      [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      { json: true },
    );

    let parsed: { title?: string; content?: string };
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = { title: `Chapter ${position + 1}`, content: raw };
    }
    if (!parsed.content) throw new Error('Writer model returned an empty chapter');

    const { data: chapter, error: upsertError } = await supabase
      .from('chapters')
      .upsert(
        {
          book_id: bookId,
          user_id: userId,
          entry_id: link.entry_id,
          position,
          title: parsed.title?.trim() || `Chapter ${position + 1}`,
          content: parsed.content.trim(),
          model: WRITER_MODEL,
        },
        { onConflict: 'book_id,position' },
      )
      .select()
      .single();
    if (upsertError) throw upsertError;

    return json({ chapter });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return json({ error: message }, e instanceof HttpError ? e.status : 500);
  }
});
