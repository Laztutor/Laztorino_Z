import { Article } from '../types/news';
import { formatIndonesianDate } from '../utils/formatters';
import { MediaFrame } from './MediaFrame';

interface LeadStoryHeroProps {
  articles: Article[];
  onOpenArticle: (article: Article) => void;
}

export function LeadStoryHero({ articles, onOpenArticle }: LeadStoryHeroProps) {
  if (articles.length === 0) return null;

  const mainArticle = articles[0];
  const sideArticles = articles.slice(1, 3);

  return (
    <section className="mx-auto max-w-[1280px] px-4 pt-8 pb-4 sm:px-5" aria-label="Sorotan utama hari ini">
      <div
        className={`grid grid-cols-1 gap-5 ${
          sideArticles.length > 0 ? 'lg:grid-cols-3' : 'lg:grid-cols-1'
        }`}
      >
        {/* Main Hero Card (2fr) */}
        <article
          onClick={() => onOpenArticle(mainArticle)}
          className={`group relative cursor-pointer overflow-hidden rounded-[14px] shadow-[0_4px_20px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(0,0,0,0.16)] ${
            sideArticles.length > 0 ? 'lg:col-span-2' : ''
          } min-h-[340px] sm:min-h-[440px] lg:min-h-[500px]`}
        >
          <MediaFrame
            src={mainArticle.imageUrl}
            alt={mainArticle.title}
            category={mainArticle.category}
            title={mainArticle.title}
            className="absolute inset-0 h-full w-full"
            imgClassName="transition-transform duration-500 group-hover:scale-105"
            hideFallbackText
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent transition-opacity"
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full min-h-[340px] flex-col justify-end p-6 text-white sm:min-h-[440px] lg:min-h-[500px]">
            <span className="mb-3 inline-block w-fit rounded-full bg-[var(--np-primary)] px-3 py-1 text-[11px] font-bold tracking-wider uppercase text-white">
              {mainArticle.category}
            </span>
            <h1 className="font-serif text-2xl font-bold leading-tight text-white sm:text-[28px] lg:text-[32px]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenArticle(mainArticle);
                }}
                className="text-left hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                {mainArticle.title}
              </button>
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[13px] text-white/85">
              <time dateTime={mainArticle.publishedAt}>
                {formatIndonesianDate(mainArticle.publishedAt)}
              </time>
              <span aria-hidden="true">•</span>
              <span>{mainArticle.author}</span>
            </div>
          </div>
        </article>

        {/* Side 2 Hero Cards (1fr) */}
        {sideArticles.length > 0 && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-1 lg:grid-rows-2">
            {sideArticles.map((item) => (
              <article
                key={item.id}
                onClick={() => onOpenArticle(item)}
                className="group relative min-h-[210px] cursor-pointer overflow-hidden rounded-[14px] shadow-[0_4px_20px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(0,0,0,0.16)] lg:min-h-[240px]"
              >
                <MediaFrame
                  src={item.imageUrl}
                  alt={item.title}
                  category={item.category}
                  title={item.title}
                  className="absolute inset-0 h-full w-full"
                  imgClassName="transition-transform duration-500 group-hover:scale-105"
                  hideFallbackText
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent"
                  aria-hidden="true"
                />
                <div className="relative z-10 flex h-full min-h-[210px] flex-col justify-end p-5 text-white lg:min-h-[240px]">
                  <span className="mb-2.5 inline-block w-fit rounded-full bg-[var(--np-primary)] px-3 py-1 text-[11px] font-bold tracking-wider uppercase text-white">
                    {item.category}
                  </span>
                  <h2 className="font-serif text-lg font-bold leading-snug text-white">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenArticle(item);
                      }}
                      className="text-left hover:underline"
                    >
                      {item.title}
                    </button>
                  </h2>
                  <div className="mt-2 text-xs text-white/85">
                    <time dateTime={item.publishedAt}>
                      {formatIndonesianDate(item.publishedAt)}
                    </time>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
