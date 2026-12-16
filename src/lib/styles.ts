export type BookStyle = 'puranic' | 'quranic' | 'biblical' | 'modern_novel' | 'memoir';

export const STYLES: { id: BookStyle; label: string; description: string }[] = [
  {
    id: 'puranic',
    label: 'Puranic (Sanskrit)',
    description: 'Epic, devotional tale told by a sage, in Adhyāyas, with dharma and karma at its heart.',
  },
  {
    id: 'quranic',
    label: 'Quranic-inspired',
    description: 'Short, rhythmic, numbered verses reflecting on signs, patience and mercy.',
  },
  {
    id: 'biblical',
    label: 'Biblical',
    description: 'King James cadence: numbered verses, parables and "it came to pass".',
  },
  {
    id: 'modern_novel',
    label: 'Modern Novel',
    description: 'Contemporary literary fiction with vivid scenes and dialogue.',
  },
  {
    id: 'memoir',
    label: 'Memoir',
    description: 'Honest, warm first-person reflection in your own voice.',
  },
];

export const styleLabel = (id: BookStyle) => STYLES.find((s) => s.id === id)?.label ?? id;
