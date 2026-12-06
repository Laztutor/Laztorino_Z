import { useEffect, useState } from 'react';
import { ChevronUp, ExternalLink } from 'lucide-react';
import { SiteConfig, StaticPageId, StudioTabId } from '../types/news';

interface FooterProps {
  siteConfig: SiteConfig;
  categories: string[];
  onSelectCategory: (cat: string) => void;
  onOpenStaticPage: (page: StaticPageId) => void;
  onOpenStudioTab: (tab: StudioTabId) => void;
  onOpenBuletin: () => void;
}

export function Footer({
  siteConfig,
  categories,
  onSelectCategory,
  onOpenStaticPage,
  onOpenStudioTab,
  onOpenBuletin,
}: FooterProps) {
  const [showBackTop, setShowBackTop] = useState(false);

  const splitIndex =
    siteConfig.siteName.toLowerCase() === 'news_art' ||
    siteConfig.siteName.toLowerCase() === 'newspulse'
      ? 4
      : Math.ceil(siteConfig.siteName.length / 2);
  const brandFirst = siteConfig.siteName.slice(0, splitIndex);
  const brandSecond = siteConfig.siteName.slice(splitIndex);

  let connectedOrigin = '';
  if (siteConfig.connectedFeedUrl) {
    try {
      const u = new URL(
        /^https?:\/\//i.test(siteConfig.connectedFeedUrl)
          ? siteConfig.connectedFeedUrl
          : `https://${siteConfig.connectedFeedUrl}`
      );
      connectedOrigin = u.origin;
    } catch {
      connectedOrigin = '';
    }
  }

  useEffect(() => {
    const onScroll = () => {
      setShowBackTop(window.scrollY > 400);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <footer className="mt-14 border-t border-[var(--np-border)] bg-[var(--np-bg-soft)] pt-12 pb-6">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-5">
          <div className="mb-8 grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
            <div>
              <h3 className="font-serif text-2xl font-black text-[var(--np-text)]">
                {brandFirst}
                <span className="text-[var(--np-primary)]">{brandSecond}</span>
              </h3>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--np-text-muted)]">
                {siteConfig.tagline}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => onOpenStudioTab('blogspot')}
                  className="font-semibold text-[var(--np-primary)] hover:underline"
                >
                  Alamat Blogspot
                </button>
                <span className="text-[var(--np-border)]" aria-hidden="true">
                  •
                </span>
                <button
                  type="button"
                  onClick={() => onOpenStudioTab('berita')}
                  className="font-semibold text-[var(--np-text)] hover:text-[var(--np-primary)]"
                >
                  Tulis &amp; Edit Berita
                </button>
                <span className="text-[var(--np-border)]" aria-hidden="true">
                  •
                </span>
                <button
                  type="button"
                  onClick={() => onOpenStudioTab('tataletak')}
                  className="font-semibold text-[var(--np-text)] hover:text-[var(--np-primary)]"
                >
                  Tata Letak
                </button>
                <span className="text-[var(--np-border)]" aria-hidden="true">
                  •
                </span>
                <button
                  type="button"
                  onClick={() => onOpenStudioTab('xml')}
                  className="font-semibold text-[var(--np-text)] hover:text-[var(--np-primary)]"
                >
                  Script XML
                </button>
              </div>

              {connectedOrigin && (
                <a
                  href={connectedOrigin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--np-accent)] hover:underline"
                >
                  <span>Terhubung dengan {connectedOrigin}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            <div>
              <h3 className="mb-4 font-sans text-base font-bold text-[var(--np-text)]">Kategori</h3>
              <ul className="space-y-2 text-sm text-[var(--np-text-muted)]">
                {categories.slice(0, 6).map((cat) => (
                  <li key={cat}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="transition-colors hover:text-[var(--np-primary)]"
                    >
                      {cat}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="mb-4 font-sans text-base font-bold text-[var(--np-text)]">Informasi</h3>
              <ul className="space-y-2 text-sm text-[var(--np-text-muted)]">
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenStaticPage('tentang')}
                    className="transition-colors hover:text-[var(--np-primary)]"
                  >
                    Tentang Kami
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenStaticPage('kontak')}
                    className="transition-colors hover:text-[var(--np-primary)]"
                  >
                    Kontak
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenStaticPage('privasi')}
                    className="transition-colors hover:text-[var(--np-primary)]"
                  >
                    Kebijakan Privasi
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenStaticPage('disclaimer')}
                    className="transition-colors hover:text-[var(--np-primary)]"
                  >
                    Disclaimer
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenBuletin}
                    className="transition-colors hover:text-[var(--np-primary)]"
                  >
                    Buletin Harian
                  </button>
                </li>
                <li>
                  <a
                    href="/sitemap.xml"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-[var(--np-primary)]"
                  >
                    Sitemap XML
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="mb-4 font-sans text-base font-bold text-[var(--np-text)]">
                Ikuti Kami
              </h3>
              <ul className="space-y-2 text-sm text-[var(--np-text-muted)]">
                <li>
                  <a
                    href={siteConfig.socialLinks.facebook || 'https://www.facebook.com/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-[var(--np-primary)]"
                  >
                    Facebook
                  </a>
                </li>
                <li>
                  <a
                    href={siteConfig.socialLinks.twitter || 'https://x.com/explore'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-[var(--np-primary)]"
                  >
                    Twitter / X
                  </a>
                </li>
                <li>
                  <a
                    href={siteConfig.socialLinks.instagram || 'https://www.instagram.com/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-[var(--np-primary)]"
                  >
                    Instagram
                  </a>
                </li>
                <li>
                  <a
                    href={siteConfig.socialLinks.youtube || 'https://www.youtube.com/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-[var(--np-primary)]"
                  >
                    YouTube
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-[var(--np-border)] pt-5 text-center text-[13px] text-[var(--np-text-muted)]">
            © 2026 {siteConfig.siteName}. All Rights Reserved. Terintegrasi dengan Blogger &amp; AI
            News Update.
          </div>
        </div>
      </footer>

      {showBackTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Kembali ke atas"
          className="fixed right-6 bottom-6 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--np-primary)] text-white shadow-[0_12px_32px_rgba(0,0,0,0.25)] transition-transform hover:-translate-y-1 hover:bg-[var(--np-primary-dark)]"
        >
          <ChevronUp className="h-5 w-5" />
        </button>
      )}
    </>
  );
}
