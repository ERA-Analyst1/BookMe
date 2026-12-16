import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import type { BookStyle } from './styles';
import { supabase } from './supabase';

export type EntryStatus = 'uploaded' | 'transcribing' | 'transcribed' | 'failed';
export type BookStatus = 'draft' | 'writing' | 'ready' | 'failed';

export type Entry = {
  id: string;
  title: string | null;
  audio_path: string;
  duration_ms: number | null;
  transcript: string | null;
  status: EntryStatus;
  error: string | null;
  recorded_at: string;
};

export type Book = {
  id: string;
  title: string;
  style: BookStyle;
  status: BookStatus;
  error: string | null;
  created_at: string;
};

export type Chapter = {
  id: string;
  book_id: string;
  position: number;
  title: string;
  content: string;
};

function check<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw new Error(res.error.message);
  return res.data as NonNullable<T>;
}

async function invoke<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) {
    // Surface the function's JSON error message when available.
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      const payload = await ctx.json().catch(() => null);
      if (payload?.error) throw new Error(payload.error);
    }
    throw new Error(error.message);
  }
  return data as T;
}

async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error('Not signed in');
  return data.user.id;
}

// ---------------------------------------------------------------------------
// Entries
// ---------------------------------------------------------------------------

export async function listEntries(): Promise<Entry[]> {
  return check(await supabase.from('entries').select('*').order('recorded_at', { ascending: false }));
}

export async function getEntry(id: string): Promise<Entry> {
  return check(await supabase.from('entries').select('*').eq('id', id).single());
}

/** Uploads a local recording to Supabase Storage, creates the entry, then kicks off transcription. */
export async function createEntryFromRecording(uri: string, durationMs: number): Promise<Entry> {
  const userId = await currentUserId();
  const ext = uri.split('.').pop()?.toLowerCase() || 'm4a';
  const path = `${userId}/${Date.now()}.${ext}`;
  const contentType = ext === 'webm' ? 'audio/webm' : ext === 'wav' ? 'audio/wav' : 'audio/mp4';

  const bytes =
    Platform.OS === 'web' ? await (await fetch(uri)).arrayBuffer() : await new File(uri).arrayBuffer();
  const upload = await supabase.storage.from('audio').upload(path, bytes, { contentType });
  if (upload.error) throw new Error(upload.error.message);

  const entry = check(
    await supabase
      .from('entries')
      .insert({ audio_path: path, duration_ms: Math.round(durationMs) })
      .select()
      .single(),
  ) as Entry;

  return transcribeEntry(entry.id).catch(() => getEntry(entry.id));
}

export async function transcribeEntry(id: string): Promise<Entry> {
  const { entry } = await invoke<{ entry: Entry }>('transcribe', { entry_id: id });
  return entry;
}

export async function getAudioUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from('audio').createSignedUrl(path, 60 * 60);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

export async function deleteEntry(entry: Entry): Promise<void> {
  await supabase.storage.from('audio').remove([entry.audio_path]);
  check(await supabase.from('entries').delete().eq('id', entry.id));
}

// ---------------------------------------------------------------------------
// Books
// ---------------------------------------------------------------------------

export async function listBooks(): Promise<Book[]> {
  return check(await supabase.from('books').select('*').order('created_at', { ascending: false }));
}

export async function getBook(id: string): Promise<{ book: Book; chapters: Chapter[]; entryCount: number }> {
  const book = check(await supabase.from('books').select('*').eq('id', id).single()) as Book;
  const chapters = check(
    await supabase.from('chapters').select('*').eq('book_id', id).order('position'),
  ) as Chapter[];
  const { count } = await supabase
    .from('book_entries')
    .select('entry_id', { count: 'exact', head: true })
    .eq('book_id', id);
  return { book, chapters, entryCount: count ?? 0 };
}

/** Creates a book from entries (in the given order). */
export async function createBook(title: string, style: BookStyle, entryIds: string[]): Promise<Book> {
  const book = check(await supabase.from('books').insert({ title, style }).select().single()) as Book;
  check(
    await supabase
      .from('book_entries')
      .insert(entryIds.map((entry_id, position) => ({ book_id: book.id, entry_id, position }))),
  );
  return book;
}

/**
 * Asks the AI to (re)write every chapter of the book, one entry at a time.
 * `onProgress` is called after each chapter is written.
 */
export async function writeBook(bookId: string, onProgress?: (done: number, total: number) => void): Promise<void> {
  const links = check(
    await supabase.from('book_entries').select('position').eq('book_id', bookId).order('position'),
  ) as { position: number }[];

  check(await supabase.from('books').update({ status: 'writing', error: null }).eq('id', bookId));
  try {
    for (let i = 0; i < links.length; i++) {
      await invoke('write-chapter', { book_id: bookId, position: links[i].position });
      onProgress?.(i + 1, links.length);
    }
    check(await supabase.from('books').update({ status: 'ready' }).eq('id', bookId));
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await supabase.from('books').update({ status: 'failed', error: message }).eq('id', bookId);
    throw e;
  }
}

export async function deleteBook(id: string): Promise<void> {
  check(await supabase.from('books').delete().eq('id', id));
}
