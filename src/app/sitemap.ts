import type { MetadataRoute } from 'next';
import { getHadithChapters, getHadithCollections } from '@/lib/hadith';
import { MUSHAF_PAGE_COUNT } from '@/lib/mushaf';
import { surahs } from '@/lib/quran';
import { siteUrl } from '@/lib/site';
import { surahAudioReciters } from '@/lib/surah-audio';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: siteUrl,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${siteUrl}/search`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${siteUrl}/wird`,
      changeFrequency: 'daily',
      priority: 0.8,
    },
    {
      url: `${siteUrl}/reciters`,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${siteUrl}/khatmah`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${siteUrl}/prayer`,
      changeFrequency: 'daily',
      priority: 0.7,
    },
    {
      url: `${siteUrl}/hadith`,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${siteUrl}/adhkar`,
      changeFrequency: 'daily',
      priority: 0.8,
    },
    {
      url: `${siteUrl}/tarteel`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    ...getHadithCollections().flatMap((collection) => [
      {
        url: `${siteUrl}/hadith/${collection.id}`,
        changeFrequency: 'monthly' as const,
        priority: 0.7,
      },
      ...getHadithChapters(collection.id).map((chapter) => ({
        url: `${siteUrl}/hadith/${collection.id}/${chapter.number}`,
        changeFrequency: 'monthly' as const,
        priority: 0.65,
      })),
    ]),
    ...surahAudioReciters.map((reciter) => ({
      url: `${siteUrl}/reciters/${reciter.id}`,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
    ...surahs.map((surah) => ({
      url: `${siteUrl}/surah/${surah.number}`,
      changeFrequency: 'monthly' as const,
      priority: 0.9,
    })),
    ...Array.from({ length: MUSHAF_PAGE_COUNT }, (_, index) => ({
      url: `${siteUrl}/mushaf/${index + 1}`,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
    ...Array.from({ length: MUSHAF_PAGE_COUNT }, (_, index) => ({
      url: `${siteUrl}/mushaf/tajweed/${index + 1}`,
      changeFrequency: 'monthly' as const,
      priority: 0.75,
    })),
  ];
}
