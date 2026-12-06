import { useState, FormEvent } from 'react';
import { Check } from 'lucide-react';
import { Article, SiteConfig } from '../types/news';
import { formatIndonesianDate } from '../utils/formatters';

interface SidebarWidgetsProps {
  trendingArticles: Article[];
  allArticles: Article[];
  siteConfig: SiteConfig;
  activeCategory: string;
  onSelectCategory: (cat: string) => void;
  onOpenArticle: (article: Article) => void;
  onOpenBuletin: () => void;
}

const ORDERED_SIDEBAR_CATEGORIES = [
  'Politik',
  'Ekonomi',
  'Teknologi',
  'Olahraga',
  'Hiburan',
  'Kesehatan',
  'Nasional',
];

export function SidebarWidgets({
  trendingArticles,
  allArticles,
  siteConfig,
  activeCategory,
  onSelectCategory,
  onOpenArticle,
  onOpenBuletin,
}: SidebarWidgetsProps) {
  const [email, setEmail] = useState('');
  const [subscribedEmail, setSubscribedEmail] = useState<string | null>(() => {
    try {
      return (
        localStorage.getItem('newspulse_newsletter_email') ||
        localStorage.getItem('lentera_newsletter_email')
      );
    } catch {
      return null;
    }
  });

  const categoryCounts = ORDERED_SIDEBAR_CATEGORIES.map((cat) => ({
    name: cat,
    count: allArticles.filter((a) => a.category.toLowerCase() === cat.toLowerCase()).length,
  }));

  const handleSubscribe = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes('@')) return;
    try {
      localStorage.setItem('newspulse_newsletter_email', cleaned);
    } catch {
      // ignore storage errors
    }
    setSubscribedEmail(cleaned);
    setEmail('');
  };

  return (
    <aside className="flex flex-col gap-7" aria-label="Bilah samping News_ARt">
      {/* Widget 1: Populer Minggu Ini */}
      {siteConfig.showTrendingSidebar && (
        <div className="rounded-[14px] border border-[var(--np-border)] bg-[var(--np-surface)] p-5">
          <h3 className="mb-4 inline-block border-b-2 border-[var(--np-primary)] pb-2 font-sans text-base font-extrabold text-[var(--np-text)]">
            Populer Minggu Ini
          </h3>
          <div className="divide-y divide-[var(--np-border)]">
            {trendingArticles.slice(0, 5).map((item, idx) => (
              <article key={item.id} className="flex gap-3 py-3 first:pt-1 last:pb-1">
                <div
                  className="min-w-[32px] font-serif text-[28px] leading-none font-black text-[var(--np-primary)] opacity-40 tabular-nums"
                  aria-hidden="true"
                >
                  {String(idx + 1).padStart(2, '0')}
                </div>
                <div className="min-w-0">
                  <h4 className="font-sans text-sm leading-[1.4] font-semibold text-[var(--np-text)]">
                    <button
                      type="button"
                      onClick={() => onOpenArticle(item)}
                      className="text-left transition-colors hover:text-[var(--np-primary)]"
                    >
                      {item.title}
                    </button>
                  </h4>
                  <time
                    dateTime={item.publishedAt}
                    className="mt-1 block text-xs text-[var(--np-text-muted)]"
                  >
                    {formatIndonesianDate(item.publishedAt)}
                  </time>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Widget 2: Kategori */}
      <div className="rounded-[14px] border border-[var(--np-border)] bg-[var(--np-surface)] p-5">
        <h3 className="mb-4 inline-block border-b-2 border-[var(--np-primary)] pb-2 font-sans text-base font-extrabold text-[var(--np-text)]">
          Kategori
        </h3>
        <ul className="divide-y divide-[var(--np-border)] text-sm">
          {categoryCounts.map((cat) => {
            const isSelected = activeCategory === cat.name;
            return (
              <li
                key={cat.name}
                className="flex items-center justify-between py-2.5 first:pt-1 last:pb-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat.name);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`font-medium transition-colors ${
                    isSelected
                      ? 'font-bold text-[var(--np-primary)]'
                      : 'text-[var(--np-text)] hover:text-[var(--np-primary)]'
                  }`}
                >
                  {cat.name}
                </button>
                <span className="rounded-xl bg-[var(--np-bg-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--np-text-muted)] tabular-nums">
                  {cat.count}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Widget 3: Intisari Berita Pagi */}
      {siteConfig.showNewsletterBox && (
        <div className="rounded-[14px] border border-[var(--np-border)] bg-[var(--np-surface)] p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="mb-3 inline-block border-b-2 border-[var(--np-primary)] pb-2 font-sans text-base font-extrabold text-[var(--np-text)]">
              Intisari Berita Pagi
            </h3>
            {siteConfig.showBuletinHub && (
              <button
                type="button"
                onClick={onOpenBuletin}
                className="mb-3 text-xs font-semibold text-[var(--np-primary)] hover:underline"
              >
                7 Kanal AI
              </button>
            )}
          </div>
          <p className="text-xs leading-relaxed text-[var(--np-text-muted)]">
            Dapatkan ringkasan lima laporan utama dan analisis ekonomi-teknologi pilihan langsung di
            kotak masuk Anda setiap pukul 07.00 WIB.
          </p>

          {subscribedEmail ? (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
              <div className="flex items-center gap-1.5 font-semibold">
                <Check className="h-4 w-4 shrink-0" />
                <span>Langganan Aktif</span>
              </div>
              <p className="mt-1 opacity-90">
                Terdaftar ke <span className="font-mono">{subscribedEmail}</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem('newspulse_newsletter_email');
                  localStorage.removeItem('lentera_newsletter_email');
                  setSubscribedEmail(null);
                }}
                className="mt-2 font-medium underline underline-offset-4 hover:opacity-80"
              >
                Ganti alamat surel
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubscribe} className="mt-4 space-y-2.5">
              <label htmlFor="sidebar-newsletter-email" className="sr-only">
                Email pribadi Anda
              </label>
              <input
                id="sidebar-newsletter-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="emailanda@gmail.com"
                className="min-h-[40px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3 text-xs text-[var(--np-text)] placeholder:text-[var(--np-text-muted)] focus:border-[var(--np-primary)] focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-[40px] w-full rounded-lg bg-[var(--np-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--np-primary-dark)]"
              >
                Langganan Gratis
              </button>
            </form>
          )}
        </div>
      )}

      {/* Widget 4: Ikuti Kami (Synced from Studio Blogger) */}
      <div className="rounded-[14px] border border-[var(--np-border)] bg-[var(--np-surface)] p-5">
        <h3 className="mb-4 inline-block border-b-2 border-[var(--np-primary)] pb-2 font-sans text-base font-extrabold text-[var(--np-text)]">
          Ikuti Kami
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <a
            href={siteConfig.socialLinks.facebook || 'https://www.facebook.com/'}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-[#1877f2] px-3 py-2.5 text-center text-[13px] font-semibold text-white transition-all hover:-translate-y-0.5 hover:opacity-90"
          >
            Facebook
          </a>
          <a
            href={siteConfig.socialLinks.twitter || 'https://x.com/explore'}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-[#1da1f2] px-3 py-2.5 text-center text-[13px] font-semibold text-white transition-all hover:-translate-y-0.5 hover:opacity-90"
          >
            Twitter / X
          </a>
          <a
            href={siteConfig.socialLinks.instagram || 'https://www.instagram.com/'}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] px-3 py-2.5 text-center text-[13px] font-semibold text-white transition-all hover:-translate-y-0.5 hover:opacity-90"
          >
            Instagram
          </a>
          <a
            href={siteConfig.socialLinks.youtube || 'https://www.youtube.com/'}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-[#ff0000] px-3 py-2.5 text-center text-[13px] font-semibold text-white transition-all hover:-translate-y-0.5 hover:opacity-90"
          >
            YouTube
          </a>
        </div>
      </div>
    </aside>
  );
}
