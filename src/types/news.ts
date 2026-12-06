export interface Article {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string[];
  pullQuote?: string;
  category: string;
  author: string;
  authorRole?: string;
  publishedAt: string;
  readTimeMinutes: number;
  imageUrl?: string;
  imageCaption?: string;
  isFeatured?: boolean;
  isTrending?: boolean;
  externalUrl?: string;
  sourceName?: string;
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
}

export interface ArticleComment {
  id: string;
  articleId: string;
  author: string;
  body: string;
  createdAt: string;
}

export interface SocialLinksConfig {
  facebook: string;
  twitter: string;
  instagram: string;
  youtube: string;
}

export interface SiteConfig {
  siteName: string;
  tagline: string;
  seoDescription: string;
  connectedFeedUrl: string;
  connectedBlogId?: string;
  connectedBlogTitle?: string;
  remoteServerUrl?: string;
  autoSyncBlogspot: boolean;
  syncMode: 'merge' | 'replace';
  lastBlogspotSyncAt?: string;
  postsPerPage: number;
  showBreakingTicker: boolean;
  showHeroLead: boolean;
  showTrendingSidebar: boolean;
  showNewsletterBox: boolean;
  showBuletinHub: boolean;
  showReadingProgress: boolean;
  showDropCaps: boolean;
  autoDailyAiUpdate: boolean;
  socialLinks: SocialLinksConfig;
}

export interface IntegratedChannel {
  id: string;
  name: string;
  category: string;
  description: string;
  url: string;
  domainLabel: string;
  rssUrl?: string;
}

export interface GroundingCitation {
  title: string;
  uri: string;
}

export type ThemeMode = 'light' | 'dark';

export type SortOption = 'terbaru' | 'terpopuler' | 'baca-cepat';

export type StaticPageId = 'tentang' | 'kontak' | 'privasi' | 'disclaimer';

export type StudioTabId = 'blogspot' | 'berita' | 'tataletak' | 'seo' | 'xml';
