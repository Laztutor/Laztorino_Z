import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Article,
  ArticleComment,
  SiteConfig,
  SortOption,
  StaticPageId,
  StudioTabId,
  ThemeMode,
} from './types/news';
import {
  DEFAULT_BLOGSPOT_ID,
  DEFAULT_BLOGSPOT_TITLE,
  DEFAULT_BLOGSPOT_URL,
  DEFAULT_REMOTE_SERVER_URL,
  DEFAULT_SITE_CONFIG,
  INITIAL_ARTICLES,
  NEWSPULSE_CATEGORIES,
} from './data/initialArticles';
import { INTEGRATED_CHANNELS } from './data/integratedChannels';
import { useSeo } from './hooks/useSeo';
import { Header } from './components/Header';
import { BreakingTicker } from './components/BreakingTicker';
import { LeadStoryHero } from './components/LeadStoryHero';
import { ArticleCard } from './components/ArticleCard';
import { SidebarWidgets } from './components/SidebarWidgets';
import { BuletinHarianHub } from './components/BuletinHarianHub';
import { ArticleReaderView } from './components/ArticleReaderView';
import { StaticPageView } from './components/StaticPageView';
import { BloggerStudioPage } from './components/BloggerStudioPage';
import { Footer } from './components/Footer';

const STORAGE_ARTICLES_KEY = 'newspulse_articles_v2';
const STORAGE_CONFIG_KEY = 'newspulse_config_v2';
const STORAGE_BOOKMARKS_KEY = 'newspulse_bookmarks_v2';
const STORAGE_COMMENTS_KEY = 'newspulse_comments_v2';
const STORAGE_THEME_KEY = 'newspulse_theme';
const STORAGE_AUTO_UPDATE_KEY = 'newspulse_last_auto_update';

function normalizeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;
  cleaned = cleaned.replace(/^(https?):(?!\/\/)/i, '$1://');
  if (!/^https?:\/\//i.test(cleaned)) {
    if (!cleaned.includes('.')) return null;
    cleaned = `https://${cleaned}`;
  }
  try {
    const parsed = new URL(cleaned);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export default function App() {
  const [articles, setArticles] = useState<Article[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ARTICLES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((art: Article) => ({
            ...art,
            author: art.author === 'Raka Mahendra' ? 'Mazroid78' : art.author,
            sourceName:
              art.sourceName === 'Redaksi NewsPulse' ? 'Redaksi News_ARt' : art.sourceName,
            seoTitle:
              typeof art.seoTitle === 'string' && art.seoTitle.endsWith('| NewsPulse')
                ? art.seoTitle.replace(/\| NewsPulse$/, '| News_ARt')
                : art.seoTitle,
          }));
        }
      }
    } catch {
      // fallback to initial
    }
    return INITIAL_ARTICLES;
  });

  const [siteConfig, setSiteConfig] = useState<SiteConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CONFIG_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const validSavedFeedUrl = normalizeHttpUrl(parsed.connectedFeedUrl);
        const validRemoteUrl = normalizeHttpUrl(parsed.remoteServerUrl);
        const migratedName =
          !parsed.siteName || parsed.siteName === 'NewsPulse' ? 'News_ARt' : parsed.siteName;
        const migratedDesc =
          typeof parsed.seoDescription === 'string' && parsed.seoDescription.startsWith('NewsPulse -')
            ? parsed.seoDescription.replace(/^NewsPulse -/, 'News_ARt -')
            : parsed.seoDescription;
        return {
          ...DEFAULT_SITE_CONFIG,
          ...parsed,
          siteName: migratedName,
          seoDescription: migratedDesc || DEFAULT_SITE_CONFIG.seoDescription,
          connectedFeedUrl: validSavedFeedUrl || DEFAULT_BLOGSPOT_URL,
          connectedBlogId: parsed.connectedBlogId || DEFAULT_BLOGSPOT_ID,
          connectedBlogTitle: parsed.connectedBlogTitle || DEFAULT_BLOGSPOT_TITLE,
          remoteServerUrl: validRemoteUrl || DEFAULT_REMOTE_SERVER_URL,
          socialLinks: {
            ...DEFAULT_SITE_CONFIG.socialLinks,
            ...(parsed.socialLinks || {}),
          },
        };
      }
    } catch {
      // fallback to default
    }
    return DEFAULT_SITE_CONFIG;
  });

  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_BOOKMARKS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [comments, setComments] = useState<ArticleComment[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_COMMENTS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [lastAutoUpdateDate, setLastAutoUpdateDate] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_AUTO_UPDATE_KEY);
    } catch {
      return null;
    }
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return 'light';
  });

  const [activeCategory, setActiveCategory] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('terbaru');
  const [showingSavedOnly, setShowingSavedOnly] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [activeStaticPage, setActiveStaticPage] = useState<StaticPageId | null>(null);
  const [isStudioPageOpen, setIsStudioPageOpen] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('menu') === 'studio-blogger';
    } catch {
      return false;
    }
  });
  const [studioTab, setStudioTab] = useState<StudioTabId>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab') as StudioTabId | null;
      if (tab && ['blogspot', 'berita', 'tataletak', 'seo', 'xml'].includes(tab)) {
        return tab;
      }
    } catch {
      // ignore
    }
    return 'blogspot';
  });

  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const slug = params.get('artikel');
      if (slug) {
        const match = INITIAL_ARTICLES.find((a) => a.slug === slug);
        return match ? match.id : null;
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [previewArticle, setPreviewArticle] = useState<Article | null>(null);

  const [isSyncingBlogspot, setIsSyncingBlogspot] = useState(false);
  const [syncNotice, setSyncNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const hasAutoSyncedRef = useRef(false);

  // Sync theme to <html> (.dark and data-theme="dark") and localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
      localStorage.setItem('lentera_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ARTICLES_KEY, JSON.stringify(articles));
    } catch {
      // ignore
    }
  }, [articles]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(siteConfig));
    } catch {
      // ignore
    }
  }, [siteConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BOOKMARKS_KEY, JSON.stringify(bookmarkedIds));
    } catch {
      // ignore
    }
  }, [bookmarkedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COMMENTS_KEY, JSON.stringify(comments));
    } catch {
      // ignore
    }
  }, [comments]);

  // Push portal articles & settings continuously to AI Studio Remote Server
  useEffect(() => {
    const timer = setTimeout(() => {
      void fetch('/api/remote/sync-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articles, siteConfig }),
      }).catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [articles, siteConfig]);

  const handleSyncBlogspot = useCallback(
    async (rawUrl: string, syncMode: 'merge' | 'replace') => {
      const normalized = normalizeHttpUrl(rawUrl);
      if (!normalized) {
        setSyncNotice({
          type: 'error',
          message:
            'Format alamat Blogspot tidak valid. Masukkan alamat lengkap seperti https://gen-z-end-hypen.blogspot.com/',
        });
        return;
      }
      const cleanUrl = normalized;
      setIsSyncingBlogspot(true);
      setSyncNotice(null);

      try {
        const res = await fetch(`/api/feed?url=${encodeURIComponent(cleanUrl)}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Gagal menyinkronkan feed Blogspot.');
        }
        const incoming: Article[] = Array.isArray(data.articles) ? data.articles : [];
        const blogTitle = typeof data.blogTitle === 'string' && data.blogTitle.trim() ? data.blogTitle.trim() : undefined;
        const blogId = typeof data.blogId === 'string' && data.blogId.trim() ? data.blogId.trim() : undefined;

        let nextArticlesSnapshot = articles;

        if (incoming.length > 0) {
          const preparedIncoming = incoming.map((art, index) => ({
            ...art,
            isFeatured: index < 3 ? true : art.isFeatured,
            isTrending: index < 5 ? true : art.isTrending,
          }));

          if (syncMode === 'replace') {
            const customArticles = articles.filter((a) => a.id.startsWith('custom-'));
            const incomingSlugs = new Set(preparedIncoming.map((a) => a.slug));
            const uniqueCustom = customArticles.filter((a) => !incomingSlugs.has(a.slug));
            nextArticlesSnapshot = [...uniqueCustom, ...preparedIncoming];
          } else {
            const existingSlugs = new Set(articles.map((a) => a.slug));
            const fresh = preparedIncoming.filter((a) => !existingSlugs.has(a.slug));
            nextArticlesSnapshot = [...fresh, ...articles];
          }
          setArticles(nextArticlesSnapshot);
        }

        const nowIso = new Date().toISOString();
        const updatedConfig: SiteConfig = {
          ...siteConfig,
          connectedFeedUrl: cleanUrl,
          connectedBlogId: blogId || siteConfig.connectedBlogId,
          connectedBlogTitle: blogTitle || siteConfig.connectedBlogTitle,
          syncMode,
          lastBlogspotSyncAt: nowIso,
        };
        setSiteConfig(updatedConfig);

        await fetch('/api/remote/sync-state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            articles: nextArticlesSnapshot,
            siteConfig: updatedConfig,
          }),
        }).catch(() => {});

        if (incoming.length === 0) {
          setSyncNotice({
            type: 'success',
            message: `Tersinkron dengan ${blogTitle || cleanUrl} (ID: ${blogId || 'Blogspot'}). Blogspot saat ini memiliki 0 artikel terbit; Remote Server AI Studio aktif menyalurkan ${nextArticlesSnapshot.length} berita terkini ke Blogspot Anda.`,
          });
        } else {
          setSyncNotice({
            type: 'success',
            message: `Berhasil menyinkronkan ${incoming.length} berita dua arah antara ${blogTitle || cleanUrl} dan Remote Server AI Studio.`,
          });
        }
      } catch (err) {
        setSyncNotice({
          type: 'error',
          message: err instanceof Error ? err.message : 'Gagal menyinkronkan alamat Blogspot.',
        });
      } finally {
        setIsSyncingBlogspot(false);
      }
    },
    [articles, siteConfig]
  );

  // Auto-sync connected Blogspot address on initial load when enabled
  useEffect(() => {
    if (hasAutoSyncedRef.current) return;
    if (!siteConfig.autoSyncBlogspot || !siteConfig.connectedFeedUrl.trim()) return;
    hasAutoSyncedRef.current = true;
    void handleSyncBlogspot(siteConfig.connectedFeedUrl, siteConfig.syncMode);
  }, [siteConfig.autoSyncBlogspot, siteConfig.connectedFeedUrl, siteConfig.syncMode, handleSyncBlogspot]);

  // Daily Automatic AI News Update when enabled (respects cooldown on quota/rate-limit)
  useEffect(() => {
    if (!siteConfig.autoDailyAiUpdate) return;
    const todayKey = new Date().toISOString().split('T')[0];
    if (lastAutoUpdateDate === todayKey) return;

    const COOLDOWN_KEY = 'newspulse_ai_auto_cooldown_until';
    try {
      const cooldownUntil = Number(localStorage.getItem(COOLDOWN_KEY) || '0');
      if (cooldownUntil > Date.now()) return;
    } catch {
      // ignore storage read error
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/ai-news-update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            channels: INTEGRATED_CHANNELS.slice(0, 5).map((c) => c.name),
            topic: 'Berita terupdate harian Indonesia & dunia',
            count: 4,
          }),
        });
        if (!res.ok) {
          let cooldownMs = 15 * 60 * 1000;
          try {
            const errData = (await res.json()) as { retryAfterSeconds?: number };
            if (typeof errData?.retryAfterSeconds === 'number' && errData.retryAfterSeconds > 0) {
              cooldownMs = Math.max(cooldownMs, errData.retryAfterSeconds * 1000);
            }
          } catch {
            // keep default cooldown
          }
          try {
            localStorage.setItem(COOLDOWN_KEY, String(Date.now() + cooldownMs));
          } catch {
            // ignore
          }
          return;
        }
        const data = await res.json();
        const freshList: Article[] = Array.isArray(data.articles) ? data.articles : [];
        if (!cancelled && freshList.length > 0) {
          setArticles((prev) => {
            const existingSlugs = new Set(prev.map((a) => a.slug));
            const uniqueFresh = freshList.filter((a) => !existingSlugs.has(a.slug));
            return [...uniqueFresh, ...prev];
          });
          setLastAutoUpdateDate(todayKey);
          try {
            localStorage.setItem(STORAGE_AUTO_UPDATE_KEY, todayKey);
            localStorage.removeItem(COOLDOWN_KEY);
          } catch {
            // ignore
          }
        }
      } catch {
        try {
          localStorage.setItem(COOLDOWN_KEY, String(Date.now() + 10 * 60 * 1000));
        } catch {
          // ignore
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [siteConfig.autoDailyAiUpdate, lastAutoUpdateDate]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeCategory, searchQuery, sortBy, showingSavedOnly, siteConfig.postsPerPage]);

  const activeArticle = useMemo(() => {
    if (!selectedArticleId) return null;
    return (
      articles.find((a) => a.id === selectedArticleId) ??
      (previewArticle && previewArticle.id === selectedArticleId ? previewArticle : null)
    );
  }, [articles, selectedArticleId, previewArticle]);

  useSeo(activeArticle, activeCategory, articles, siteConfig);

  const filteredArticles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = articles.filter((item) => {
      if (showingSavedOnly && !bookmarkedIds.includes(item.id)) return false;
      if (!showingSavedOnly && activeCategory !== 'Semua' && item.category !== activeCategory) {
        return false;
      }
      if (query) {
        const haystack =
          `${item.title} ${item.excerpt} ${item.category} ${item.author} ${item.keywords.join(' ')}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'baca-cepat') {
        return a.readTimeMinutes - b.readTimeMinutes;
      }
      if (sortBy === 'terpopuler') {
        const scoreA = (a.isTrending ? 2 : 0) + (a.isFeatured ? 1 : 0);
        const scoreB = (b.isTrending ? 2 : 0) + (b.isFeatured ? 1 : 0);
        if (scoreB !== scoreA) return scoreB - scoreA;
      }
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });
  }, [articles, activeCategory, searchQuery, sortBy, showingSavedOnly, bookmarkedIds]);

  const showHero =
    siteConfig.showHeroLead &&
    !isStudioPageOpen &&
    !activeArticle &&
    !activeStaticPage &&
    !showingSavedOnly &&
    activeCategory === 'Semua' &&
    !searchQuery.trim() &&
    filteredArticles.length > 0;

  const heroArticles = useMemo(() => {
    if (!showHero) return [];
    const featured = filteredArticles.filter((a) => a.isFeatured);
    const remaining = filteredArticles.filter((a) => !a.isFeatured);
    return [...featured, ...remaining].slice(0, 3);
  }, [showHero, filteredArticles]);

  const gridSourceArticles = useMemo(() => {
    if (heroArticles.length === 0) return filteredArticles;
    const heroIds = new Set(heroArticles.map((a) => a.id));
    const nonHero = filteredArticles.filter((a) => !heroIds.has(a.id));
    return nonHero.length > 0 ? nonHero : filteredArticles;
  }, [filteredArticles, heroArticles]);

  const perPage = Math.max(2, siteConfig.postsPerPage || 6);
  const totalPages = Math.max(1, Math.ceil(gridSourceArticles.length / perPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedGridArticles = useMemo(() => {
    const start = (safeCurrentPage - 1) * perPage;
    return gridSourceArticles.slice(start, start + perPage);
  }, [gridSourceArticles, safeCurrentPage, perPage]);

  const trendingArticles = useMemo(() => {
    const flagged = articles.filter((a) => a.isTrending);
    return flagged.length >= 3 ? flagged : articles.slice(0, 5);
  }, [articles]);

  const relatedArticles = useMemo(() => {
    if (!activeArticle) return [];
    const sameCategory = articles.filter(
      (a) => a.id !== activeArticle.id && a.category === activeArticle.category
    );
    const others = articles.filter(
      (a) => a.id !== activeArticle.id && a.category !== activeArticle.category
    );
    return [...sameCategory, ...others].slice(0, 3);
  }, [articles, activeArticle]);

  const handleOpenArticle = (article: Article) => {
    const exists = articles.some((a) => a.id === article.id);
    if (!exists) {
      setPreviewArticle(article);
    } else {
      setPreviewArticle(null);
    }
    setIsStudioPageOpen(false);
    setActiveStaticPage(null);
    setSelectedArticleId(article.id);
    try {
      const nextUrl = `${window.location.pathname}?artikel=${encodeURIComponent(article.slug)}`;
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // ignore
    }
  };

  const handleGoHome = () => {
    setSelectedArticleId(null);
    setPreviewArticle(null);
    setActiveStaticPage(null);
    setIsStudioPageOpen(false);
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch {
      // ignore
    }
  };

  const handleOpenStudio = (tab: StudioTabId = 'blogspot') => {
    setSelectedArticleId(null);
    setPreviewArticle(null);
    setActiveStaticPage(null);
    setStudioTab(tab);
    setIsStudioPageOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      const nextUrl = `${window.location.pathname}?menu=studio-blogger&tab=${encodeURIComponent(tab)}`;
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // ignore
    }
  };

  const handleChangeStudioTab = (tab: StudioTabId) => {
    setStudioTab(tab);
    try {
      const nextUrl = `${window.location.pathname}?menu=studio-blogger&tab=${encodeURIComponent(tab)}`;
      window.history.replaceState(null, '', nextUrl);
    } catch {
      // ignore
    }
  };

  const handleOpenBuletin = () => {
    handleGoHome();
    setShowingSavedOnly(false);
    setActiveCategory('Semua');
    setTimeout(() => {
      document.getElementById('buletin-harian')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const handleOpenStaticPage = (page: StaticPageId) => {
    setSelectedArticleId(null);
    setPreviewArticle(null);
    setIsStudioPageOpen(false);
    setActiveStaticPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleBookmark = (id: string) => {
    setBookmarkedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddComment = (articleId: string, author: string, body: string) => {
    const newComment: ArticleComment = {
      id: `cmt-${Date.now()}`,
      articleId,
      author,
      body,
      createdAt: new Date().toISOString(),
    };
    setComments((prev) => [newComment, ...prev]);
  };

  const handleAddArticle = (article: Article) => {
    setArticles((prev) => [article, ...prev]);
    setActiveCategory('Semua');
    setShowingSavedOnly(false);
  };

  const handleUpdateArticle = (updated: Article) => {
    setArticles((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  };

  const handleDeleteArticle = (id: string) => {
    setArticles((prev) => prev.filter((a) => a.id !== id));
    if (selectedArticleId === id) {
      handleGoHome();
    }
  };

  const handleSetFeatured = (id: string) => {
    setArticles((prev) =>
      prev.map((a) => ({
        ...a,
        isFeatured: a.id === id ? !a.isFeatured : a.isFeatured,
      }))
    );
  };

  const handleMergeFeedArticles = (feedArticles: Article[], sourceUrl?: string) => {
    setArticles((prev) => {
      const existingSlugs = new Set(prev.map((a) => a.slug));
      const fresh = feedArticles.filter((a) => !existingSlugs.has(a.slug));
      return [...fresh, ...prev];
    });
    const validUrl = normalizeHttpUrl(sourceUrl);
    if (validUrl) {
      setSiteConfig((prev) => ({ ...prev, connectedFeedUrl: validUrl }));
    }
  };

  const handleResetDefaults = () => {
    setArticles(INITIAL_ARTICLES);
    setSiteConfig(DEFAULT_SITE_CONFIG);
    setActiveCategory('Semua');
    setShowingSavedOnly(false);
    setSearchQuery('');
    setSyncNotice(null);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--np-bg)] text-[var(--np-text)] transition-colors duration-200">
      <Header
        siteName={siteConfig.siteName}
        connectedFeedUrl={siteConfig.connectedFeedUrl}
        activeCategory={activeCategory}
        activeStaticPage={activeStaticPage}
        isStudioActive={isStudioPageOpen}
        searchQuery={searchQuery}
        theme={theme}
        onSearchChange={setSearchQuery}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onSelectCategory={(cat) => {
          setShowingSavedOnly(false);
          setActiveCategory(cat);
        }}
        onOpenBuletin={handleOpenBuletin}
        onOpenStaticPage={handleOpenStaticPage}
        onOpenStudio={() => handleOpenStudio('blogspot')}
        onGoHome={handleGoHome}
      />

      {siteConfig.showBreakingTicker && !isStudioPageOpen && (
        <BreakingTicker articles={articles} onOpenArticle={handleOpenArticle} />
      )}

      <main className="flex-1">
        {isStudioPageOpen ? (
          <BloggerStudioPage
            articles={articles}
            siteConfig={siteConfig}
            activeTab={studioTab}
            isSyncingBlogspot={isSyncingBlogspot}
            syncNotice={syncNotice}
            onChangeTab={handleChangeStudioTab}
            onBack={handleGoHome}
            onAddArticle={handleAddArticle}
            onUpdateArticle={handleUpdateArticle}
            onDeleteArticle={handleDeleteArticle}
            onSetFeatured={handleSetFeatured}
            onOpenArticle={handleOpenArticle}
            onSyncBlogspot={handleSyncBlogspot}
            onMergeFeedArticles={handleMergeFeedArticles}
            onUpdateConfig={setSiteConfig}
            onResetDefaults={handleResetDefaults}
          />
        ) : activeStaticPage ? (
          <StaticPageView
            pageId={activeStaticPage}
            siteName={siteConfig.siteName}
            onBack={handleGoHome}
          />
        ) : activeArticle ? (
          <ArticleReaderView
            article={activeArticle}
            relatedArticles={relatedArticles}
            siteConfig={siteConfig}
            isBookmarked={bookmarkedIds.includes(activeArticle.id)}
            bookmarkedIds={bookmarkedIds}
            comments={comments.filter((c) => c.articleId === activeArticle.id)}
            onAddComment={handleAddComment}
            onBack={handleGoHome}
            onOpenArticle={handleOpenArticle}
            onToggleBookmark={handleToggleBookmark}
          />
        ) : (
          <>
            {heroArticles.length > 0 && (
              <LeadStoryHero articles={heroArticles} onOpenArticle={handleOpenArticle} />
            )}

            <section
              className="mx-auto max-w-[1280px] px-4 py-8 sm:px-5"
              aria-label="Berita terkini dan bilah samping"
            >
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_340px]">
                <div>
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--np-border)] pb-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="h-6 w-1 rounded-sm bg-[var(--np-primary)] shrink-0"
                        aria-hidden="true"
                      />
                      <h2 className="font-sans text-2xl font-extrabold text-[var(--np-text)]">
                        {showingSavedOnly
                          ? 'Artikel Tersimpan'
                          : activeCategory === 'Semua'
                            ? 'Berita Terkini'
                            : `Kategori ${activeCategory}`}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowingSavedOnly((prev) => !prev)}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                          showingSavedOnly
                            ? 'border-[var(--np-primary)] bg-[var(--np-primary)] text-white'
                            : 'border-[var(--np-border)] bg-[var(--np-bg-soft)] text-[var(--np-text)] hover:border-[var(--np-primary)]'
                        }`}
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                        <span>Tersimpan ({bookmarkedIds.length})</span>
                      </button>

                      <select
                        aria-label="Urutkan berita"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortOption)}
                        className="min-h-[34px] rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-2.5 text-xs font-semibold text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                      >
                        <option value="terbaru">Terbaru</option>
                        <option value="terpopuler">Terpopuler</option>
                        <option value="baca-cepat">Baca Cepat</option>
                      </select>
                    </div>
                  </div>

                  {paginatedGridArticles.length > 0 ? (
                    <>
                      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        {paginatedGridArticles.map((article) => (
                          <ArticleCard
                            key={article.id}
                            article={article}
                            isBookmarked={bookmarkedIds.includes(article.id)}
                            onOpenArticle={handleOpenArticle}
                            onToggleBookmark={handleToggleBookmark}
                          />
                        ))}
                      </div>

                      {totalPages > 1 && (
                        <nav
                          className="mt-10 flex flex-wrap items-center justify-center gap-2.5"
                          aria-label="Navigasi halaman berita"
                        >
                          <button
                            type="button"
                            disabled={safeCurrentPage <= 1}
                            onClick={() => {
                              setCurrentPage((p) => Math.max(1, p - 1));
                              window.scrollTo({ top: 380, behavior: 'smooth' });
                            }}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] px-4 py-2 text-sm font-semibold text-[var(--np-text)] transition-colors hover:border-[var(--np-primary)] hover:bg-[var(--np-primary)] hover:text-white disabled:pointer-events-none disabled:opacity-40"
                          >
                            <ChevronLeft className="h-4 w-4" />
                            <span>Lebih Baru</span>
                          </button>

                          <span className="px-2 font-mono text-xs text-[var(--np-text-muted)] tabular-nums">
                            Halaman {safeCurrentPage} / {totalPages}
                          </span>

                          <button
                            type="button"
                            disabled={safeCurrentPage >= totalPages}
                            onClick={() => {
                              setCurrentPage((p) => Math.min(totalPages, p + 1));
                              window.scrollTo({ top: 380, behavior: 'smooth' });
                            }}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] px-4 py-2 text-sm font-semibold text-[var(--np-text)] transition-colors hover:border-[var(--np-primary)] hover:bg-[var(--np-primary)] hover:text-white disabled:pointer-events-none disabled:opacity-40"
                          >
                            <span>Lebih Lama</span>
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </nav>
                      )}
                    </>
                  ) : (
                    <div className="rounded-[14px] border border-[var(--np-border)] bg-[var(--np-surface)] px-6 py-14 text-center">
                      <p className="font-serif text-xl font-bold text-[var(--np-text)]">
                        {showingSavedOnly
                          ? 'Belum ada artikel yang disimpan'
                          : 'Tidak ditemukan berita yang cocok'}
                      </p>
                      <p className="mx-auto mt-2 max-w-md text-sm text-[var(--np-text-muted)]">
                        {showingSavedOnly
                          ? 'Tekan ikon marka buku pada artikel mana saja untuk menyimpannya ke daftar bacaan Anda.'
                          : 'Coba ubah kata kunci pencarian atau pilih kategori lain untuk melihat liputan terbaru.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setActiveCategory('Semua');
                          setShowingSavedOnly(false);
                        }}
                        className="mt-5 min-h-[40px] rounded-lg bg-[var(--np-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--np-primary-dark)]"
                      >
                        Tampilkan Semua Berita
                      </button>
                    </div>
                  )}
                </div>

                <SidebarWidgets
                  trendingArticles={trendingArticles}
                  allArticles={articles}
                  siteConfig={siteConfig}
                  activeCategory={activeCategory}
                  onSelectCategory={(cat) => {
                    setShowingSavedOnly(false);
                    setActiveCategory(cat);
                  }}
                  onOpenArticle={handleOpenArticle}
                  onOpenBuletin={handleOpenBuletin}
                />
              </div>
            </section>

            {siteConfig.showBuletinHub && (
              <BuletinHarianHub
                autoDailyAiUpdate={siteConfig.autoDailyAiUpdate}
                lastAutoUpdateDate={lastAutoUpdateDate}
                onToggleAutoDaily={(enabled) =>
                  setSiteConfig((prev) => ({ ...prev, autoDailyAiUpdate: enabled }))
                }
                onPublishArticles={(newArticles) =>
                  handleMergeFeedArticles(newArticles, 'Buletin Harian AI')
                }
                onOpenArticle={handleOpenArticle}
              />
            )}
          </>
        )}
      </main>

      <Footer
        siteConfig={siteConfig}
        categories={[...NEWSPULSE_CATEGORIES]}
        onSelectCategory={(cat) => {
          handleGoHome();
          setShowingSavedOnly(false);
          setActiveCategory(cat);
        }}
        onOpenStaticPage={handleOpenStaticPage}
        onOpenStudioTab={handleOpenStudio}
        onOpenBuletin={handleOpenBuletin}
      />
    </div>
  );
}
