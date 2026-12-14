/** Shared types for the hadith library. Kept separate so client components can
 * import them without pulling the 0.7 MB dataset into their bundle. */

export type HadithCollection = {
  id: string;
  title: string;
  author: string;
  description: string;
  hadithCount: number;
  chapterCount: number;
};

export type HadithChapter = {
  id: string;
  collection: string;
  number: number;
  title: string;
};

export type Hadith = {
  id: string;
  collection: string;
  chapter: number;
  number: number;
  text: string;
};

export type HadithSearchResult = {
  hadith: Hadith;
  collection: HadithCollection;
  chapter: HadithChapter;
};
