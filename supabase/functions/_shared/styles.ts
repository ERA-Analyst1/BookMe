export type BookStyle = 'puranic' | 'quranic' | 'biblical' | 'modern_novel' | 'memoir';

const RESPECT =
  'This is an original, personal literary work only inspired by the cadence of a tradition. ' +
  'Never quote, invent, or attribute verses to real scripture, never claim divine revelation, ' +
  'and stay respectful of the tradition.';

export const STYLE_PROMPTS: Record<BookStyle, string> = {
  puranic:
    'Write in the style of the Sanskrit Puranas: an epic, devotional narrative voice, often framed as a ' +
    'sage (sūta) recounting the tale to listeners. Use cosmic and mythic imagery, dharma and karma as ' +
    'themes, numbered sections called "Adhyāya", occasional Sanskrit terms with gentle context, and ' +
    'a closing reflection (phalashruti) on the merit of hearing the story. ' + RESPECT,
  quranic:
    'Write in a reflective style inspired by classical Arabic / Quranic literary cadence: short, ' +
    'rhythmic, numbered verses (āyāt-like lines), parallelism, signs in nature, patience, gratitude ' +
    'and mercy as themes, and a contemplative, dignified tone. ' + RESPECT,
  biblical:
    'Write in a style inspired by the King James Bible: numbered verses, archaic diction (thee, thou, ' +
    'and it came to pass), parallelism, parable-like episodes and a solemn, lyrical voice. ' + RESPECT,
  modern_novel:
    'Write as a contemporary literary novel: third-person close point of view, vivid scenes, sensory ' +
    'detail, natural dialogue reconstructed from the journal, and a clear emotional arc within the chapter.',
  memoir:
    'Write as a first-person memoir: honest, warm and reflective, blending the moment as lived with ' +
    'the wisdom of looking back. Preserve the author\'s voice and real details; do not invent major events.',
};

export const STYLE_LABELS: Record<BookStyle, string> = {
  puranic: 'Puranic (Sanskrit)',
  quranic: 'Quranic-inspired',
  biblical: 'Biblical',
  modern_novel: 'Modern Novel',
  memoir: 'Memoir',
};
