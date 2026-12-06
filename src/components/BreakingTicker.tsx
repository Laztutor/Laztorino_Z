import { Zap } from 'lucide-react';
import { Article } from '../types/news';

interface BreakingTickerProps {
  articles: Article[];
  onOpenArticle: (article: Article) => void;
}

export function BreakingTicker({ articles, onOpenArticle }: BreakingTickerProps) {
  const tickerItems = articles.slice(0, 6);
  if (tickerItems.length === 0) return null;

  return (
    <div className="bg-[var(--np-primary)] py-2.5 text-white overflow-hidden" role="region" aria-label="Berita breaking terkini">
      <div className="mx-auto flex max-w-[1280px] items-center gap-4 px-4 sm:px-5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold tracking-wider uppercase text-[var(--np-primary)] shrink-0">
          <Zap className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          <span>Breaking</span>
        </span>

        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="np-ticker-track">
            {[...tickerItems, ...tickerItems].map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() => onOpenArticle(item)}
                className="text-left text-sm font-medium text-white hover:underline whitespace-nowrap shrink-0"
              >
                {item.title}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
