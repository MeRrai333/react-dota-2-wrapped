export interface ChapterMeta {
  id: string;
  label: string;
}

export const STORY_CHAPTERS: ChapterMeta[] = [
  { id: 'chapter-cover', label: 'Cover' },
  { id: 'chapter-time', label: 'Time Played' },
  { id: 'chapter-verdict', label: 'Win & Form' },
  { id: 'chapter-signature', label: 'Signature Hero' },
  { id: 'chapter-roster', label: 'Top 5 Heroes' },
  { id: 'chapter-losses', label: 'Tough Matchups' },
  { id: 'chapter-combat', label: 'Combat & Gold' },
  { id: 'chapter-items', label: 'Most Bought Items' },
  { id: 'chapter-records', label: 'Record Breakers' },
  { id: 'chapter-trivia', label: 'Playstyle & Trivia' },
  { id: 'chapter-receipt', label: 'Ride or Die & Recap' },
  { id: 'chapter-export', label: 'Export Image' },
];
