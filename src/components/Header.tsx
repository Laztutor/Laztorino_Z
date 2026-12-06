import { useState, FormEvent } from 'react';
import { ExternalLink, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { StaticPageId, ThemeMode } from '../types/news';

interface HeaderProps {
  siteName: string;
  connectedFeedUrl: string;
  activeCategory: string;
  activeStaticPage: StaticPageId | null;
  isStudioActive: boolean;
  searchQuery: string;
  theme: ThemeMode;
  onSearchChange: (q: string) => void;
  onToggleTheme: () => void;
  onSelectCategory: (category: string) => void;
  onOpenBuletin: () => void;
  onOpenStaticPage: (page: StaticPageId) => void;
  onOpenStudio: () => void;
  onGoHome: () => void;
}

const NAV_CATEGORIES = [
  'Beranda',
  'Politik',
  'Ekonomi',
  'Teknologi',
  'Olahraga',
  'Hiburan',
  'Kesehatan',
  'Buletin Harian',
];

export function Header({
  siteName,
  connectedFeedUrl,
  activeCategory,
  activeStaticPage,
  isStudioActive,
  searchQuery,
  theme,
  onSearchChange,
  onToggleTheme,
  onSelectCategory,
  onOpenBuletin,
  onOpenStaticPage,
  onOpenStudio,
  onGoHome,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const splitIndex =
    siteName.toLowerCase() === 'news_art' || siteName.toLowerCase() === 'newspulse'
      ? 4
      : Math.ceil(siteName.length / 2);
  const brandFirst = siteName.slice(0, splitIndex);
  const brandSecond = siteName.slice(splitIndex);

  let connectedOrigin = '';
  if (connectedFeedUrl) {
    try {
      const u = new URL(
        /^https?:\/\//i.test(connectedFeedUrl) ? connectedFeedUrl : `https://${connectedFeedUrl}`
      );
      connectedOrigin = u.origin;
    } catch {
      connectedOrigin = '';
    }
  }

  const handleNavClick = (item: string) => {
    if (item === 'Buletin Harian') {
      onOpenBuletin();
    } else if (item === 'Beranda') {
      onGoHome();
      onSelectCategory('Semua');
    } else {
      onGoHome();
      onSelectCategory(item);
    }
    setMobileMenuOpen(false);
  };

  const handleStaticClick = (page: StaticPageId) => {
    onOpenStaticPage(page);
    setMobileMenuOpen(false);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    onGoHome();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--np-border)] bg-[var(--np-surface)]/95 backdrop-blur-md transition-colors">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-5">
        <div className="flex items-center justify-between gap-4 py-3.5">
          {/* Logo wordmark */}
          <a
            href="#beranda"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('Beranda');
            }}
            className="font-serif text-2xl font-black tracking-tight text-[var(--np-text)] whitespace-nowrap shrink-0 sm:text-[28px]"
          >
            {brandFirst}
            <span className="text-[var(--np-primary)]">{brandSecond}</span>
          </a>

          {/* Header Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <form
              onSubmit={handleSearchSubmit}
              className="hidden items-center rounded-full border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-4 py-1.5 transition-all focus-within:border-[var(--np-primary)] focus-within:ring-2 focus-within:ring-[#dc2626]/15 md:flex"
            >
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onGoHome();
                  onSearchChange(e.target.value);
                }}
                placeholder="Cari berita..."
                aria-label="Cari berita"
                className="w-44 bg-transparent text-sm text-[var(--np-text)] placeholder:text-[var(--np-text-muted)] focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="p-0.5 text-[var(--np-text-muted)] hover:text-[var(--np-primary)]"
                  aria-label="Hapus pencarian"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  className="p-0.5 text-[var(--np-text-muted)] hover:text-[var(--np-primary)]"
                  aria-label="Cari"
                >
                  <Search className="h-4 w-4" />
                </button>
              )}
            </form>

            {connectedOrigin && (
              <a
                href={connectedOrigin}
                target="_blank"
                rel="noopener noreferrer"
                title={`Buka ${connectedOrigin}`}
                className="hidden h-10 items-center gap-1.5 rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3 text-xs font-semibold text-[var(--np-text)] transition-colors hover:border-[var(--np-primary)] hover:text-[var(--np-primary)] lg:inline-flex whitespace-nowrap shrink-0"
              >
                <span>Blogspot</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--np-border)] bg-[var(--np-bg-soft)] text-[var(--np-text)] transition-all hover:border-[var(--np-primary)] hover:bg-[var(--np-primary)] hover:text-white shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="h-[18px] w-[18px]" />
              ) : (
                <Moon className="h-[18px] w-[18px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenStudio();
                setMobileMenuOpen(false);
              }}
              aria-current={isStudioActive ? 'page' : undefined}
              className={`inline-flex h-10 items-center rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:px-4 sm:text-[13px] ${
                isStudioActive
                  ? 'bg-[var(--np-text)] text-[var(--np-bg)]'
                  : 'bg-[var(--np-primary)] text-white hover:bg-[var(--np-primary-dark)]'
              }`}
            >
              Studio Blogger
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={mobileMenuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--np-border)] bg-[var(--np-bg-soft)] text-[var(--np-text)] transition-colors hover:border-[var(--np-primary)] hover:bg-[var(--np-primary)] hover:text-white md:hidden shrink-0"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <nav
        className="hidden border-t border-[var(--np-border)] bg-[var(--np-bg-soft)] md:block"
        aria-label="Navigasi kategori utama"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-5">
          <ul className="flex items-center gap-1 overflow-x-auto py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {NAV_CATEGORIES.map((item) => {
              const isActive =
                !isStudioActive &&
                !activeStaticPage &&
                ((item === 'Beranda' && activeCategory === 'Semua') || activeCategory === item);
              return (
                <li key={item} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => handleNavClick(item)}
                    className={`block rounded-lg px-4 py-2 text-sm font-medium transition-all whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[var(--np-primary)] text-white shadow-xs'
                        : 'text-[var(--np-text)] hover:bg-[var(--np-primary)] hover:text-white'
                    }`}
                  >
                    {item}
                  </button>
                </li>
              );
            })}
            <li className="shrink-0">
              <button
                type="button"
                onClick={() => handleStaticClick('tentang')}
                className={`block rounded-lg px-4 py-2 text-sm font-medium transition-all whitespace-nowrap shrink-0 ${
                  !isStudioActive && activeStaticPage === 'tentang'
                    ? 'bg-[var(--np-primary)] text-white shadow-xs'
                    : 'text-[var(--np-text)] hover:bg-[var(--np-primary)] hover:text-white'
                }`}
              >
                Tentang
              </button>
            </li>
            <li className="shrink-0">
              <button
                type="button"
                onClick={() => handleStaticClick('kontak')}
                className={`block rounded-lg px-4 py-2 text-sm font-medium transition-all whitespace-nowrap shrink-0 ${
                  !isStudioActive && activeStaticPage === 'kontak'
                    ? 'bg-[var(--np-primary)] text-white shadow-xs'
                    : 'text-[var(--np-text)] hover:bg-[var(--np-primary)] hover:text-white'
                }`}
              >
                Kontak
              </button>
            </li>
          </ul>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <nav
          className="border-t border-[var(--np-border)] bg-[var(--np-surface)] px-4 py-4 md:hidden"
          aria-label="Navigasi seluler"
        >
          <form
            onSubmit={handleSearchSubmit}
            className="mb-3 flex items-center rounded-full border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 py-2"
          >
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                onGoHome();
                onSearchChange(e.target.value);
              }}
              placeholder="Cari berita..."
              aria-label="Cari berita"
              className="flex-1 bg-transparent text-sm text-[var(--np-text)] placeholder:text-[var(--np-text-muted)] focus:outline-none"
            />
            <Search className="h-4 w-4 text-[var(--np-text-muted)]" />
          </form>

          <ul className="divide-y divide-[var(--np-border)]">
            {NAV_CATEGORIES.map((item) => {
              const isActive =
                !isStudioActive &&
                !activeStaticPage &&
                ((item === 'Beranda' && activeCategory === 'Semua') || activeCategory === item);
              return (
                <li key={item}>
                  <button
                    type="button"
                    onClick={() => handleNavClick(item)}
                    className={`w-full px-3 py-3 text-left text-sm font-medium transition-colors ${
                      isActive ? 'font-bold text-[var(--np-primary)]' : 'text-[var(--np-text)]'
                    }`}
                  >
                    {item}
                  </button>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                onClick={() => handleStaticClick('tentang')}
                className={`w-full px-3 py-3 text-left text-sm font-medium ${
                  !isStudioActive && activeStaticPage === 'tentang'
                    ? 'font-bold text-[var(--np-primary)]'
                    : 'text-[var(--np-text)]'
                }`}
              >
                Tentang
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => handleStaticClick('kontak')}
                className={`w-full px-3 py-3 text-left text-sm font-medium ${
                  !isStudioActive && activeStaticPage === 'kontak'
                    ? 'font-bold text-[var(--np-primary)]'
                    : 'text-[var(--np-text)]'
                }`}
              >
                Kontak
              </button>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
