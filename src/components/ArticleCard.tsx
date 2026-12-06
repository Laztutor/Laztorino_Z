import { Bookmark } from 'lucide-react';
import { Article } from '../types/news';
import { formatIndonesianDate } from '../utils/formatters';
import { MediaFrame } from './MediaFrame';

interface ArticleCardProps {
  article: Article;
  isBookmarked: boolean;
  onOpenArticle: (article: Article) => void;
  onToggleBookmark: (id: string) => void;
}

export function ArticleCard({
  article,
  isBookmarked,
  onOpenArticle,
  onToggleBookmark,
}: ArticleCardProps) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[14px] border border-[var(--np-border)] bg-[var(--np-surface)] transition-all duration-300 hover:-translate-y-1.5 hover:border-[var(--np-primary)] hover:shadow-[0_12px_32px_rgba(0,0,0,0.12)] dark:hover:shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
      <div
        onClick={() => onOpenArticle(article)}
        className="relative cursor-pointer overflow-hidden bg-[var(--np-bg-soft)]"
      >
        <MediaFrame
          src={article.imageUrl}
          alt={article.title}
          category={article.category}
          title={article.title}
          className="aspect-[16/10] w-full"
          imgClassName="transition-transform duration-500 group-hover:scale-105"
        />
        <span className="absolute top-3 left-3 z-10 rounded-full bg-[var(--np-primary)] px-3 py-1 text-[11px] font-bold tracking-wider uppercase text-white shadow-xs">
          {article.category}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-[18px]">
        <h3 className="line-clamp-2 font-sans text-[17px] font-bold leading-[1.35] text-[var(--np-text)]">
          <button
            type="button"
            onClick={() => onOpenArticle(article)}
            className="text-left transition-colors hover:text-[var(--np-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--np-primary)]"
          >
            {article.title}
          </button>
        </h3>

        <p className="mt-2.5 mb-3.5 line-clamp-2 flex-1 text-sm leading-relaxed text-[var(--np-text-muted)]">
          {article.excerpt}
        </p>

        <div className="flex items-center justify-between gap-2 border-t border-[var(--np-border)] pt-3 text-xs text-[var(--np-text-muted)]">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate font-semibold text-[var(--np-text)]">{article.author}</span>
            <span className="h-1 w-1 rounded-full bg-[var(--np-text-muted)] shrink-0" aria-hidden="true" />
            <time dateTime={article.publishedAt} className="shrink-0">
              {formatIndonesianDate(article.publishedAt)}
            </time>
          </div>

          <button
            type="button"
            onClick={() => onToggleBookmark(article.id)}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors ${
              isBookmarked
                ? 'text-[var(--np-primary)]'
                : 'text-[var(--np-text-muted)] hover:bg-[var(--np-bg-soft)] hover:text-[var(--np-text)]'
            }`}
            aria-label={isBookmarked ? 'Hapus dari tersimpan' : 'Simpan artikel'}
            aria-pressed={isBookmarked}
          >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>
    </article>
  );
}
