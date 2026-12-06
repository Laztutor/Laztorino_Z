import { useEffect, useState, FormEvent } from 'react';
import { ArrowLeft, Bookmark, Check, ExternalLink, MessageSquare, Share2 } from 'lucide-react';
import { Article, ArticleComment, SiteConfig } from '../types/news';
import { formatIndonesianDate } from '../utils/formatters';
import { MediaFrame } from './MediaFrame';
import { ArticleCard } from './ArticleCard';

interface ArticleReaderViewProps {
  article: Article;
  relatedArticles: Article[];
  siteConfig: SiteConfig;
  isBookmarked: boolean;
  bookmarkedIds: string[];
  comments: ArticleComment[];
  onAddComment: (articleId: string, author: string, body: string) => void;
  onBack: () => void;
  onOpenArticle: (article: Article) => void;
  onToggleBookmark: (id: string) => void;
}

export function ArticleReaderView({
  article,
  relatedArticles,
  siteConfig,
  isBookmarked,
  bookmarkedIds,
  comments,
  onAddComment,
  onBack,
  onOpenArticle,
  onToggleBookmark,
}: ArticleReaderViewProps) {
  const [readProgress, setReadProgress] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentBody, setCommentBody] = useState('');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [article.id]);

  useEffect(() => {
    if (!siteConfig.showReadingProgress) return;

    const handleScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setReadProgress(100);
        return;
      }
      const progress = Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100));
      setReadProgress(progress);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [article.id, siteConfig.showReadingProgress]);

  const shareUrl = `${window.location.origin}${window.location.pathname}?artikel=${encodeURIComponent(article.slug)}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleCommentSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    onAddComment(article.id, commentAuthor.trim() || 'Pembaca News_ARt', commentBody.trim());
    setCommentAuthor('');
    setCommentBody('');
  };

  return (
    <div className="relative">
      {siteConfig.showReadingProgress && (
        <div
          className="fixed top-0 right-0 left-0 z-50 h-1 bg-transparent"
          role="progressbar"
          aria-valuenow={Math.round(readProgress)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progres membaca"
        >
          <div
            className="h-full bg-[var(--np-primary)] transition-transform duration-100"
            style={{ width: `${readProgress}%` }}
          />
        </div>
      )}

      {/* Post Page Container matching .post-page (820px max-width) */}
      <article className="mx-auto max-w-[820px] px-4 pt-8 pb-12 sm:px-5">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--np-border)] pb-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[38px] items-center gap-2 text-sm font-semibold text-[var(--np-text-muted)] transition-colors hover:text-[var(--np-primary)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleBookmark(article.id)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              isBookmarked
                ? 'border-[var(--np-primary)] bg-[var(--np-primary)] text-white'
                : 'border-[var(--np-border)] bg-[var(--np-bg-soft)] text-[var(--np-text)] hover:border-[var(--np-primary)]'
            }`}
            aria-pressed={isBookmarked}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
            <span>{isBookmarked ? 'Tersimpan' : 'Simpan'}</span>
          </button>
        </div>

        {/* Centered Post Header matching PDF */}
        <header className="mb-8 text-center">
          <span className="mb-4 inline-block rounded-full bg-[var(--np-primary)] px-3.5 py-1 text-xs font-bold tracking-wider uppercase text-white">
            {article.category}
          </span>

          <h1 className="font-serif text-3xl leading-[1.2] font-bold text-[var(--np-text)] sm:text-[38px]">
            {article.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm text-[var(--np-text-muted)]">
            <span className="font-semibold text-[var(--np-text)]">Oleh {article.author}</span>
            <span aria-hidden="true">•</span>
            <time dateTime={article.publishedAt}>{formatIndonesianDate(article.publishedAt)}</time>
            <span aria-hidden="true">•</span>
            <span>{comments.length} Komentar</span>
            {article.externalUrl && (
              <>
                <span aria-hidden="true">•</span>
                <a
                  href={article.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--np-accent)] hover:underline"
                >
                  <span>Sumber</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </>
            )}
          </div>
        </header>

        {/* 16:9 Featured Image */}
        {article.imageUrl && (
          <figure className="mb-8 overflow-hidden rounded-[14px] shadow-[0_4px_20px_rgba(0,0,0,0.08)]">
            <MediaFrame
              src={article.imageUrl}
              alt={article.title}
              category={article.category}
              title={article.title}
              className="aspect-[16/9] w-full"
            />
            {article.imageCaption && (
              <figcaption className="bg-[var(--np-bg-soft)] px-4 py-2.5 text-xs italic text-[var(--np-text-muted)]">
                {article.imageCaption}
              </figcaption>
            )}
          </figure>
        )}

        {/* Post Content */}
        <div className="space-y-5 text-[17px] leading-[1.8] text-[var(--np-text)]">
          {article.content.map((paragraph, index) => (
            <div key={index}>
              <p className={index === 0 && siteConfig.showDropCaps ? 'editorial-dropcap' : ''}>
                {paragraph}
              </p>

              {index === 1 && article.pullQuote && (
                <blockquote className="my-6 rounded-r-[14px] border-l-4 border-[var(--np-primary)] bg-[var(--np-bg-soft)] px-6 py-4 font-serif text-lg italic text-[var(--np-text)]">
                  “{article.pullQuote}”
                </blockquote>
              )}
            </div>
          ))}
        </div>

        {/* Share Buttons matching NewsPulse PDF (.share-buttons) */}
        <div className="my-8 flex flex-wrap items-center gap-2.5 rounded-[14px] bg-[var(--np-bg-soft)] p-5">
          <span className="mr-1 text-xs font-bold uppercase tracking-wider text-[var(--np-text-muted)]">
            Bagikan:
          </span>
          <a
            href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-[#1877f2] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            Facebook
          </a>
          <a
            href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(article.title)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-[#1da1f2] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            Twitter / X
          </a>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`${article.title} ${shareUrl}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-[#16a34a] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            WhatsApp
          </a>
          <a
            href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(article.title)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-[#0284c7] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            Telegram
          </a>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] px-3.5 py-2 text-[13px] font-semibold text-[var(--np-text)] transition-colors hover:border-[var(--np-primary)]"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
            <span>{copiedLink ? 'Disalin' : 'Salin Tautan'}</span>
          </button>
        </div>

        {/* Comments Widget matching PDF */}
        <section
          className="mt-8 rounded-[14px] border border-[var(--np-border)] bg-[var(--np-surface)] p-5 sm:p-6"
          aria-label="Komentar pembaca"
        >
          <h3 className="mb-4 inline-flex items-center gap-2 border-b-2 border-[var(--np-primary)] pb-2 font-sans text-base font-extrabold text-[var(--np-text)]">
            <MessageSquare className="h-4 w-4 text-[var(--np-primary)]" />
            <span>Komentar ({comments.length})</span>
          </h3>

          <form onSubmit={handleCommentSubmit} className="space-y-3">
            <input
              type="text"
              value={commentAuthor}
              onChange={(e) => setCommentAuthor(e.target.value)}
              placeholder="Nama Anda (opsional)"
              className="min-h-[40px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] placeholder:text-[var(--np-text-muted)] focus:border-[var(--np-primary)] focus:outline-none"
            />
            <textarea
              required
              rows={3}
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder="Tulis tanggapan atau komentar Anda mengenai berita ini..."
              className="w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] p-3.5 text-sm text-[var(--np-text)] placeholder:text-[var(--np-text-muted)] focus:border-[var(--np-primary)] focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[var(--np-primary)] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--np-primary-dark)]"
            >
              Kirim Komentar
            </button>
          </form>

          <div className="mt-6 divide-y divide-[var(--np-border)]">
            {comments.length === 0 ? (
              <p className="py-4 text-center text-sm text-[var(--np-text-muted)]">
                Jadilah yang pertama memberikan tanggapan untuk berita ini.
              </p>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className="py-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--np-text)]">{comment.author}</span>
                    <span className="text-[var(--np-text-muted)]">
                      {formatIndonesianDate(comment.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--np-text-muted)]">
                    {comment.body}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </article>

      {/* Related Articles */}
      {relatedArticles.length > 0 && (
        <section
          className="border-t border-[var(--np-border)] bg-[var(--np-bg-soft)] py-12"
          aria-label="Berita terkait"
        >
          <div className="mx-auto max-w-[1280px] px-4 sm:px-5">
            <div className="mb-6 flex items-center gap-3 border-b-2 border-[var(--np-border)] pb-3">
              <span className="h-6 w-1 rounded-sm bg-[var(--np-primary)]" aria-hidden="true" />
              <h2 className="font-sans text-2xl font-extrabold text-[var(--np-text)]">
                Berita Terkait Lainnya
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {relatedArticles.slice(0, 3).map((item) => (
                <ArticleCard
                  key={item.id}
                  article={item}
                  isBookmarked={bookmarkedIds.includes(item.id)}
                  onOpenArticle={onOpenArticle}
                  onToggleBookmark={onToggleBookmark}
                />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
