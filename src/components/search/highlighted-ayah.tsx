import { tokenizeAyah } from '@/lib/search-types';

type HighlightedAyahProps = {
  text: string;
  matchedWords?: number[];
  className?: string;
};

/**
 * Renders the original ayah character-for-character. Only matched display words
 * are wrapped in <mark>, so highlighting never rewrites the Quranic text.
 */
export function HighlightedAyah({
  text,
  matchedWords = [],
  className,
}: HighlightedAyahProps) {
  const matched = new Set(matchedWords);
  const tokens = tokenizeAyah(text);

  return (
    <span className={className}>
      {tokens.map((token, index) =>
        token.wordIndex !== null && matched.has(token.wordIndex) ? (
          <mark
            key={`${index}-${token.wordIndex}`}
            className="rounded bg-accent/25 px-0.5 text-inherit shadow-[0_0_0_1px_var(--accent-soft)]"
          >
            {token.text}
          </mark>
        ) : (
          <span key={`${index}-${token.wordIndex ?? 'space'}`}>{token.text}</span>
        ),
      )}
    </span>
  );
}
