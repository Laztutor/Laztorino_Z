import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, type GenerateContentResponse } from '@google/genai';
import { INITIAL_ARTICLES } from './src/data/initialArticles.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY belum tersedia di Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ParsedGeminiError {
  statusCode: number;
  errorCode: string;
  message: string;
  retryAfterSeconds?: number;
}

function parseGeminiApiError(err: unknown, fallbackMessage: string): ParsedGeminiError {
  const rawMessage = err instanceof Error ? err.message : String(err ?? fallbackMessage);
  const statusHint =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : undefined;

  let apiCode: number | undefined = statusHint;
  let apiStatus = '';
  let innerMessage = rawMessage;
  let retryAfterSeconds: number | undefined;

  const jsonStart = rawMessage.indexOf('{');
  const jsonEnd = rawMessage.lastIndexOf('}');
  if (jsonStart !== -1 && jsonEnd > jsonStart) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart, jsonEnd + 1)) as {
        error?: {
          code?: number;
          status?: string;
          message?: string;
          details?: Array<{ retryDelay?: string }>;
        };
      };
      if (parsed?.error) {
        if (typeof parsed.error.code === 'number') apiCode = parsed.error.code;
        if (typeof parsed.error.status === 'string') apiStatus = parsed.error.status;
        if (typeof parsed.error.message === 'string') innerMessage = parsed.error.message;
        const retryDetail = parsed.error.details?.find((d) => typeof d?.retryDelay === 'string');
        if (retryDetail?.retryDelay) {
          const secMatch = retryDetail.retryDelay.match(/(\d+(?:\.\d+)?)/);
          if (secMatch) retryAfterSeconds = Math.ceil(Number(secMatch[1]));
        }
      }
    } catch {
      // keep rawMessage
    }
  }

  if (retryAfterSeconds === undefined) {
    const retryMatch = innerMessage.match(/retry in\s+(\d+(?:\.\d+)?)\s*s/i);
    if (retryMatch) {
      retryAfterSeconds = Math.ceil(Number(retryMatch[1]));
    }
  }

  const upper = `${rawMessage} ${apiStatus} ${innerMessage}`.toUpperCase();

  if (rawMessage.includes('GEMINI_API_KEY')) {
    return {
      statusCode: 500,
      errorCode: 'MISSING_API_KEY',
      message: 'API key Gemini belum diatur. Silakan periksa panel Settings > Secrets.',
    };
  }

  if (apiCode === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA') || upper.includes('RATE')) {
    const waitHint = retryAfterSeconds
      ? ` Silakan coba lagi sekitar ${retryAfterSeconds} detik lagi.`
      : ' Silakan tunggu beberapa saat sebelum mencoba lagi.';
    return {
      statusCode: 429,
      errorCode: 'RESOURCE_EXHAUSTED',
      retryAfterSeconds,
      message: `Kuota atau batas permintaan Gemini API saat ini telah tercapai (429 RESOURCE_EXHAUSTED).${waitHint} Anda tetap dapat mengambil berita terbaru lewat tombol RSS langsung di Buletin Harian, atau periksa paket & penagihan API key di Settings > Secrets.`,
    };
  }

  if (apiCode === 403 || upper.includes('PERMISSION_DENIED') || upper.includes('API_KEY_INVALID') || (apiCode === 400 && upper.includes('API KEY'))) {
    return {
      statusCode: 403,
      errorCode: 'PERMISSION_DENIED',
      message:
        'Akses Gemini API ditolak atau API key tidak valid. Periksa kembali API key Anda di panel Settings > Secrets.',
    };
  }

  if (apiCode === 503 || upper.includes('UNAVAILABLE') || upper.includes('OVERLOADED')) {
    return {
      statusCode: 503,
      errorCode: 'SERVICE_UNAVAILABLE',
      message: 'Server Gemini sedang sibuk sementara. Silakan coba beberapa saat lagi.',
    };
  }

  return {
    statusCode: apiCode && apiCode >= 400 && apiCode < 600 ? apiCode : 500,
    errorCode: apiStatus || 'GEMINI_ERROR',
    message: innerMessage && !innerMessage.trim().startsWith('{') ? innerMessage : fallbackMessage,
  };
}

function isRetryableGeminiError(parsed: ParsedGeminiError): boolean {
  return parsed.statusCode === 429 || parsed.statusCode === 503;
}

const AI_CACHE_TTL_MS = 10 * 60 * 1000;
const aiResponseCache = new Map<string, { expiresAt: number; payload: unknown }>();

function getAiCache<T>(key: string): T | null {
  const entry = aiResponseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    aiResponseCache.delete(key);
    return null;
  }
  return entry.payload as T;
}

function setAiCache(key: string, payload: unknown): void {
  if (aiResponseCache.size >= 40) {
    const oldestKey = aiResponseCache.keys().next().value;
    if (oldestKey) aiResponseCache.delete(oldestKey);
  }
  aiResponseCache.set(key, {
    expiresAt: Date.now() + AI_CACHE_TTL_MS,
    payload,
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateNewsWithResilience(
  ai: GoogleGenAI,
  options: {
    prompt: string;
    systemInstruction: string;
  }
): Promise<{ response: GenerateContentResponse; modelUsed: string }> {
  const attempts: Array<{
    model: string;
    thinkingLevel: ThinkingLevel;
    useSearch: boolean;
    delayBeforeMs: number;
  }> = [
    {
      model: 'gemini-4-hydrogen',
      thinkingLevel: ThinkingLevel.LOW,
      useSearch: true,
      delayBeforeMs: 0,
    },
    {
      model: 'gemini-3.1-flash-lite',
      thinkingLevel: ThinkingLevel.MINIMAL,
      useSearch: true,
      delayBeforeMs: 1200,
    },
    {
      model: 'gemini-3.1-flash-lite',
      thinkingLevel: ThinkingLevel.MINIMAL,
      useSearch: false,
      delayBeforeMs: 1800,
    },
  ];

  let lastError: unknown;

  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    if (attempt.delayBeforeMs > 0) {
      await sleep(attempt.delayBeforeMs);
    }

    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: options.prompt,
        config: {
          ...(attempt.useSearch ? { tools: [{ googleSearch: {} }] } : {}),
          thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
          systemInstruction: options.systemInstruction,
        },
      });
      return { response, modelUsed: attempt.model };
    } catch (err) {
      lastError = err;
      const parsed = parseGeminiApiError(err, 'Gagal menghubungi Gemini API.');

      // If error is non-retryable and not a tool incompatibility on fallback, abort early
      if (!isRetryableGeminiError(parsed) && !(attempt.useSearch && parsed.statusCode === 400)) {
        throw err;
      }

      // If retryDelay is short (<= 4s), honor it before next attempt
      if (
        i < attempts.length - 1 &&
        parsed.retryAfterSeconds &&
        parsed.retryAfterSeconds > 0 &&
        parsed.retryAfterSeconds <= 4
      ) {
        await sleep(parsed.retryAfterSeconds * 1000);
      }
    }
  }

  throw lastError;
}

interface NormalizedFeedArticle {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string[];
  category: string;
  author: string;
  publishedAt: string;
  readTimeMinutes: number;
  imageUrl?: string;
  externalUrl?: string;
  sourceName: string;
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractParagraphsFromHtml(html: string): string[] {
  const blocks = html
    .split(/<\/p>|<br\s*\/?>\s*<br\s*\/?>/gi)
    .map((chunk) => stripHtml(chunk))
    .filter((text) => text.length > 25);

  if (blocks.length > 0) {
    return blocks.slice(0, 10);
  }
  const plain = stripHtml(html);
  return plain ? [plain] : ['Ringkasan artikel ini tersedia melalui tautan sumber resmi.'];
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 80) || 'artikel-feed';
}

function estimateReadTime(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(2, Math.ceil(words / 190));
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function getXmlTagValue(block: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(regex);
  return match ? decodeXmlEntities(match[1]) : '';
}

function extractFirstImageFromHtml(html: string): string | undefined {
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (!match || !match[1]) return undefined;
  return match[1].replace(/\/s\d+(-c)?\//, '/s800/');
}

function extractBloggerBlogId(rawId?: string): string | undefined {
  if (!rawId) return undefined;
  const match = rawId.match(/blog-(\d+)/i);
  return match ? match[1] : undefined;
}

function parseBloggerJson(
  data: unknown,
  sourceUrl: string
): { blogTitle: string; blogId?: string; totalResults: number; articles: NormalizedFeedArticle[] } | null {
  const root = data as {
    feed?: {
      id?: { $t?: string };
      title?: { $t?: string };
      openSearch$totalResults?: { $t?: string };
      entry?: Array<{
        id?: { $t?: string };
        title?: { $t?: string };
        published?: { $t?: string };
        updated?: { $t?: string };
        summary?: { $t?: string };
        content?: { $t?: string };
        author?: Array<{ name?: { $t?: string } }>;
        category?: Array<{ term?: string }>;
        link?: Array<{ rel?: string; href?: string }>;
        media$thumbnail?: { url?: string };
      }>;
    };
  };

  if (!root?.feed) {
    return null;
  }

  const entries = root.feed.entry ?? [];
  const sourceName = root.feed.title?.$t?.trim() || new URL(sourceUrl).hostname;
  const blogId = extractBloggerBlogId(root.feed.id?.$t);
  const totalResults = Number(root.feed.openSearch$totalResults?.$t ?? entries.length) || entries.length;

  const articles = entries.slice(0, 24).map((entry, idx) => {
    const title = entry.title?.$t?.trim() || `Artikel ${idx + 1}`;
    const rawHtml = entry.content?.$t || entry.summary?.$t || '';
    const plain = stripHtml(rawHtml);
    const excerpt = plain.length > 155 ? `${plain.slice(0, 152).trim()}...` : plain || title;
    const paragraphs = extractParagraphsFromHtml(rawHtml);
    const altLink = entry.link?.find((l) => l.rel === 'alternate')?.href;
    const rawThumb = entry.media$thumbnail?.url;
    const normalizedThumb = rawThumb
      ? rawThumb.replace(/\/s\d+(-c)?\//, '/s800/').replace(/=s\d+(-c)?/, '=s800')
      : extractFirstImageFromHtml(rawHtml);
    const category = entry.category?.[0]?.term?.trim() || 'Nasional';
    const author = entry.author?.[0]?.name?.$t?.trim() || sourceName;
    const publishedAt = entry.published?.$t || entry.updated?.$t || new Date().toISOString();
    const keywords = (entry.category ?? [])
      .map((c) => c.term?.trim())
      .filter((t): t is string => Boolean(t))
      .slice(0, 5);

    return {
      id: `feed-${slugify(title)}-${idx}`,
      slug: slugify(title),
      title,
      excerpt,
      content: paragraphs,
      category,
      author,
      publishedAt,
      readTimeMinutes: estimateReadTime(paragraphs.join(' ')),
      imageUrl: normalizedThumb,
      externalUrl: altLink,
      sourceName,
      seoTitle: `${title} | ${sourceName}`,
      seoDescription: excerpt,
      keywords: keywords.length > 0 ? keywords : [category, 'Blogger'],
    };
  });

  return { blogTitle: sourceName, blogId, totalResults, articles };
}

function parseRssOrAtomXml(
  xml: string,
  sourceUrl: string
): { blogTitle: string; blogId?: string; totalResults: number; articles: NormalizedFeedArticle[] } {
  const hostname = new URL(sourceUrl).hostname;
  const channelTitle = stripHtml(getXmlTagValue(xml, 'title')) || hostname;
  const feedIdTag = getXmlTagValue(xml, 'id');
  const blogId = extractBloggerBlogId(feedIdTag);
  const isAtom = /<entry[\s>]/i.test(xml);
  const itemMatches = xml.match(isAtom ? /<entry[\s\S]*?<\/entry>/gi : /<item[\s\S]*?<\/item>/gi) ?? [];

  const articles = itemMatches.slice(0, 24).map((itemXml, idx) => {
    const title = stripHtml(getXmlTagValue(itemXml, 'title')) || `Artikel ${idx + 1}`;
    const rawBody =
      getXmlTagValue(itemXml, 'content:encoded') ||
      getXmlTagValue(itemXml, 'content') ||
      getXmlTagValue(itemXml, 'description') ||
      getXmlTagValue(itemXml, 'summary');
    const plain = stripHtml(rawBody);
    const excerpt = plain.length > 155 ? `${plain.slice(0, 152).trim()}...` : plain || title;
    const paragraphs = extractParagraphsFromHtml(rawBody);

    let link = getXmlTagValue(itemXml, 'link');
    if (!link) {
      const atomLinkMatch = itemXml.match(/<link[^>]*href=["']([^"']+)["'][^>]*>/i);
      link = atomLinkMatch ? atomLinkMatch[1] : '';
    }

    const mediaMatch =
      itemXml.match(/<media:content[^>]*url=["']([^"']+)["']/i) ||
      itemXml.match(/<enclosure[^>]*url=["']([^"']+)["'][^>]*type=["']image\//i) ||
      itemXml.match(/<media:thumbnail[^>]*url=["']([^"']+)["']/i);
    const imageUrl = mediaMatch?.[1] || extractFirstImageFromHtml(rawBody);

    const author =
      stripHtml(getXmlTagValue(itemXml, 'dc:creator')) ||
      stripHtml(getXmlTagValue(itemXml, 'author')) ||
      stripHtml(getXmlTagValue(itemXml, 'name')) ||
      channelTitle;

    const categoryMatch = itemXml.match(/<category[^>]*term=["']([^"']+)["']/i);
    const category =
      (categoryMatch ? decodeXmlEntities(categoryMatch[1]) : stripHtml(getXmlTagValue(itemXml, 'category'))) ||
      'Nasional';

    const pubDate =
      getXmlTagValue(itemXml, 'pubDate') ||
      getXmlTagValue(itemXml, 'published') ||
      getXmlTagValue(itemXml, 'updated') ||
      new Date().toISOString();

    const parsedDate = Number.isNaN(Date.parse(pubDate)) ? new Date().toISOString() : new Date(pubDate).toISOString();

    return {
      id: `feed-${slugify(title)}-${idx}`,
      slug: slugify(title),
      title,
      excerpt,
      content: paragraphs,
      category,
      author,
      publishedAt: parsedDate,
      readTimeMinutes: estimateReadTime(paragraphs.join(' ')),
      imageUrl,
      externalUrl: link || undefined,
      sourceName: channelTitle,
      seoTitle: `${title} | ${channelTitle}`,
      seoDescription: excerpt,
      keywords: [category, 'Blogger', 'Berita'],
    };
  });

  return { blogTitle: channelTitle, blogId, totalResults: articles.length, articles };
}

async function fetchExternalFeed(rawUrl: string): Promise<{
  sourceUrl: string;
  blogTitle: string;
  blogId?: string;
  totalResults: number;
  emptyFeed: boolean;
  articles: NormalizedFeedArticle[];
}> {
  const trimmed = rawUrl.trim().replace(/\s+/g, '');
  if (!trimmed) {
    throw new Error('Alamat Blogspot atau URL Feed RSS belum diisi.');
  }
  const fixedProto = trimmed.replace(/^(https?):(?!\/\/)/i, '$1://');
  const normalizedInput = /^https?:\/\//i.test(fixedProto) ? fixedProto : `https://${fixedProto}`;

  let parsed: URL;
  try {
    parsed = new URL(normalizedInput);
  } catch {
    throw new Error(
      `Format URL tidak valid ("${rawUrl}"). Contoh yang benar: https://gen-z-end-hypen.blogspot.com/`
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Hanya protokol HTTP dan HTTPS yang didukung.');
  }
  if (!parsed.hostname.includes('.') || isBlockedHostname(parsed.hostname)) {
    throw new Error(
      'Alamat domain tidak valid atau host lokal tidak diperbolehkan. Gunakan domain Blogspot/RSS publik.'
    );
  }

  const candidateUrls: string[] = [];
  if (parsed.pathname === '/' || parsed.pathname === '') {
    const base = `${parsed.origin}`;
    candidateUrls.push(`${base}/feeds/posts/default?alt=json&max-results=24`);
    candidateUrls.push(`${base}/feeds/posts/default`);
    candidateUrls.push(`${base}/rss.xml`);
    candidateUrls.push(`${base}/feed`);
  } else {
    candidateUrls.push(parsed.toString());
  }

  let lastError = 'Gagal mengambil feed dari URL tersebut.';
  for (const targetUrl of candidateUrls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(targetUrl, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json, application/atom+xml, application/rss+xml, application/xml, text/xml;q=0.9',
          'User-Agent': 'News_ARt-RemoteSync/1.0',
        },
      });
      clearTimeout(timer);

      if (!response.ok) {
        lastError = `Server merespons dengan status ${response.status}.`;
        continue;
      }

      const contentType = response.headers.get('content-type') || '';
      const rawText = await response.text();

      if (contentType.includes('json') || rawText.trim().startsWith('{')) {
        const json = JSON.parse(rawText);
        const parsedFeed = parseBloggerJson(json, targetUrl);
        if (parsedFeed) {
          return {
            sourceUrl: targetUrl,
            blogTitle: parsedFeed.blogTitle,
            blogId: parsedFeed.blogId,
            totalResults: parsedFeed.totalResults,
            emptyFeed: parsedFeed.articles.length === 0,
            articles: parsedFeed.articles,
          };
        }
      }

      if (rawText.includes('<feed') || rawText.includes('<rss') || rawText.includes('<entry') || rawText.includes('<item')) {
        const parsedFeed = parseRssOrAtomXml(rawText, targetUrl);
        return {
          sourceUrl: targetUrl,
          blogTitle: parsedFeed.blogTitle,
          blogId: parsedFeed.blogId,
          totalResults: parsedFeed.totalResults,
          emptyFeed: parsedFeed.articles.length === 0,
          articles: parsedFeed.articles,
        };
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Koneksi gagal.';
    }
  }

  throw new Error(lastError);
}

interface RemotePortalState {
  articles: NormalizedFeedArticle[];
  siteConfig: {
    siteName: string;
    tagline: string;
    seoDescription: string;
    connectedFeedUrl: string;
    connectedBlogId?: string;
    connectedBlogTitle?: string;
    remoteServerUrl?: string;
    showBreakingTicker?: boolean;
    showHeroLead?: boolean;
    showTrendingSidebar?: boolean;
    showBuletinHub?: boolean;
    socialLinks?: Record<string, string>;
  };
  updatedAt: string;
}

const REMOTE_STATE_DIR = path.resolve(__dirname, '.data');
const REMOTE_STATE_FILE = path.join(REMOTE_STATE_DIR, 'remote-portal-state.json');

const SEEDED_ARTICLES: NormalizedFeedArticle[] = INITIAL_ARTICLES.map((item) => ({
  id: item.id,
  slug: item.slug,
  title: item.title,
  excerpt: item.excerpt,
  content: item.content,
  category: item.category,
  author: item.author,
  publishedAt: item.publishedAt,
  readTimeMinutes: item.readTimeMinutes,
  imageUrl: item.imageUrl,
  externalUrl: item.externalUrl,
  sourceName: item.sourceName || 'News_ARt',
  seoTitle: item.seoTitle,
  seoDescription: item.seoDescription,
  keywords: item.keywords,
}));

const DEFAULT_REMOTE_STATE: RemotePortalState = {
  articles: SEEDED_ARTICLES,
  siteConfig: {
    siteName: 'News_ARt',
    tagline:
      'Portal berita terupdate dan terkini. Menyajikan informasi terpercaya, cepat, dan mendalam dari berbagai penjuru dunia.',
    seoDescription:
      'News_ARt - Portal berita terupdate dan terkini terintegrasi dengan Blogspot Gen Z - ENHYPEN.',
    connectedFeedUrl: 'https://gen-z-end-hypen.blogspot.com/',
    connectedBlogId: '2880996949604830325',
    connectedBlogTitle: 'Gen Z - ENHYPEN',
    remoteServerUrl: process.env.APP_URL || '',
    showBreakingTicker: true,
    showHeroLead: true,
    showTrendingSidebar: true,
    showBuletinHub: true,
    socialLinks: {
      facebook: 'https://www.facebook.com/',
      twitter: 'https://x.com/explore',
      instagram: 'https://www.instagram.com/',
      youtube: 'https://www.youtube.com/',
    },
  },
  updatedAt: new Date().toISOString(),
};

function loadRemotePortalState(): RemotePortalState {
  try {
    if (fs.existsSync(REMOTE_STATE_FILE)) {
      const raw = fs.readFileSync(REMOTE_STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<RemotePortalState>;
      if (parsed && typeof parsed === 'object') {
        const rawArticles =
          Array.isArray(parsed.articles) && parsed.articles.length > 0
            ? parsed.articles
            : SEEDED_ARTICLES;
        const loadedArticles = rawArticles.map((art) => ({
          ...art,
          author: art.author === 'Raka Mahendra' ? 'Mazroid78' : art.author,
        }));
        const rawConfig: Partial<RemotePortalState['siteConfig']> = parsed.siteConfig ?? {};
        const migratedSiteName =
          !rawConfig.siteName || rawConfig.siteName === 'NewsPulse'
            ? 'News_ARt'
            : rawConfig.siteName;
        return {
          articles: loadedArticles,
          siteConfig: {
            ...DEFAULT_REMOTE_STATE.siteConfig,
            ...rawConfig,
            siteName: migratedSiteName,
          },
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        };
      }
    }
  } catch {
    // fallback to default state
  }
  return DEFAULT_REMOTE_STATE;
}

function saveRemotePortalState(state: RemotePortalState): void {
  try {
    if (!fs.existsSync(REMOTE_STATE_DIR)) {
      fs.mkdirSync(REMOTE_STATE_DIR, { recursive: true });
    }
    fs.writeFileSync(REMOTE_STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch {
    // ignore filesystem errors in ephemeral envs
  }
}

function resolveRequestBaseUrl(req: express.Request): string {
  const configured = process.env.APP_URL;
  const host = req.get('host');
  const proto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
  if (host && !host.startsWith('localhost:') && !host.startsWith('127.0.0.1:')) {
    return `${proto}://${host}`.replace(/\/$/, '');
  }
  if (configured && configured !== 'MY_APP_URL') {
    return configured.replace(/\/$/, '');
  }
  return `http://localhost:${PORT}`;
}

function toAbsoluteUrl(maybeRelative: string | undefined, baseUrl: string): string | undefined {
  if (!maybeRelative) return undefined;
  if (/^https?:\/\//i.test(maybeRelative)) return maybeRelative;
  if (maybeRelative.startsWith('/')) return `${baseUrl}${maybeRelative}`;
  return `${baseUrl}/${maybeRelative}`;
}

function escapeRssXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'lentera-warta' });
  });

  app.get('/api/feed', async (req, res) => {
    const urlParam = typeof req.query.url === 'string' ? req.query.url : '';
    if (!urlParam.trim()) {
      res.status(400).json({ error: 'Parameter url wajib diisi.' });
      return;
    }

    try {
      const result = await fetchExternalFeed(urlParam);
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Tidak dapat memproses feed.';
      res.status(422).json({ error: message });
    }
  });

  app.post('/api/ai-news-update', async (req, res) => {
    try {
      const body = req.body as {
        channels?: unknown;
        topic?: unknown;
        count?: unknown;
      };

      const selectedChannels = Array.isArray(body?.channels)
        ? body.channels.filter((c): c is string => typeof c === 'string' && c.trim().length > 0).slice(0, 7)
        : [];
      const customTopic = typeof body?.topic === 'string' ? body.topic.trim().slice(0, 160) : '';
      const requestedCount = typeof body?.count === 'number' ? Math.min(7, Math.max(1, Math.round(body.count))) : 4;

      if (selectedChannels.length === 0 && !customTopic) {
        res.status(400).json({ error: 'Pilih minimal satu kanal berita atau masukkan topik pencarian.' });
        return;
      }

      const cacheKey = `news-update:${[...selectedChannels].sort().join('|').toLowerCase()}:${customTopic.toLowerCase()}:${requestedCount}`;
      const cachedPayload = getAiCache<{
        articles: NormalizedFeedArticle[];
        citations: Array<{ title: string; uri: string }>;
        generatedAt: string;
        modelUsed?: string;
      }>(cacheKey);

      if (cachedPayload) {
        res.json({ ...cachedPayload, cached: true });
        return;
      }

      const ai = getGeminiClient();
      const channelListText =
        selectedChannels.length > 0
          ? selectedChannels.join(', ')
          : 'Kompas, CNN Indonesia, Detik.com, Berita Politik Indonesia, Sport Center Dunia, Twitter/X, TikTok';

      const prompt = [
        `Cari berita dan perkembangan TERKINI hari ini (${new Date().toISOString().split('T')[0]}) dari kanal/topik berikut: ${channelListText}.`,
        customTopic ? `Fokus topik tambahan dari pengguna: "${customTopic}".` : '',
        `Susun tepat ${requestedCount} laporan berita ringkas dan faktual dalam bahasa Indonesia editorial jurnalistik.`,
        `Keluarkan hasil HANYA dalam format JSON valid dengan struktur:`,
        `{"items":[{"title":"Judul berita faktual","channelName":"Nama sumber/kanal (misal Kompas, CNN Indonesia, Detik.com, Politik Indonesia, Sport Center Dunia, Twitter/X, atau TikTok)","category":"Nasional|Politik|Olahraga|Tren Sosial|Teknologi|Ekonomi","excerpt":"Ringkasan 1-2 kalimat maksimal 150 karakter","paragraphs":["Paragraf 1 lengkap dan informatif","Paragraf 2 konteks dan perkembangan terbaru"],"sourceUrl":"URL sumber berita jika tersedia dari hasil pencarian","keywords":["kata1","kata2"]}]}`,
      ]
        .filter(Boolean)
        .join('\n');

      const { response, modelUsed } = await generateNewsWithResilience(ai, {
        prompt,
        systemInstruction:
          'Anda adalah editor berita senior portal News_ARt. Ringkas berita terbaru yang faktual dan padat (2 paragraf ringkas per item) dalam Bahasa Indonesia jernih. Selalu keluarkan JSON valid sesuai skema tanpa teks pengantar tambahan.',
      });

      const rawText = (response.text ?? '').trim();
      const groundingChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];

      const citations: Array<{ title: string; uri: string }> = [];
      for (const chunk of groundingChunks) {
        const web = (chunk as { web?: { uri?: string; title?: string } }).web;
        if (web?.uri) {
          citations.push({
            title: web.title?.trim() || new URL(web.uri).hostname,
            uri: web.uri,
          });
        }
      }

      let parsedItems: Array<{
        title?: string;
        channelName?: string;
        category?: string;
        excerpt?: string;
        paragraphs?: string[];
        sourceUrl?: string;
        keywords?: string[];
      }> = [];

      const jsonBlockMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
      const candidateJson = jsonBlockMatch ? jsonBlockMatch[1].trim() : rawText;

      try {
        const parsed = JSON.parse(candidateJson) as { items?: typeof parsedItems };
        if (Array.isArray(parsed?.items)) {
          parsedItems = parsed.items;
        } else if (Array.isArray(parsed)) {
          parsedItems = parsed as typeof parsedItems;
        }
      } catch {
        const startIdx = rawText.indexOf('{');
        const endIdx = rawText.lastIndexOf('}');
        if (startIdx !== -1 && endIdx > startIdx) {
          try {
            const sliced = JSON.parse(rawText.slice(startIdx, endIdx + 1)) as { items?: typeof parsedItems };
            if (Array.isArray(sliced?.items)) {
              parsedItems = sliced.items;
            }
          } catch {
            // fallback below if model returned prose instead of JSON
          }
        }
      }

      if (parsedItems.length === 0 && rawText.length > 30) {
        const cleanParagraphs = rawText
          .replace(/```[\s\S]*?```/g, '')
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter((p) => p.length > 20)
          .slice(0, 5);
        parsedItems = [
          {
            title: customTopic
              ? `Rangkuman Berita Terkini: ${customTopic}`
              : `Ikhtisar Update Berita (${selectedChannels.slice(0, 3).join(', ')})`,
            channelName: selectedChannels[0] || 'Buletin AI',
            category: 'Terkini',
            excerpt: (cleanParagraphs[0] || rawText).slice(0, 150),
            paragraphs: cleanParagraphs.length > 0 ? cleanParagraphs : [rawText],
            sourceUrl: citations[0]?.uri,
            keywords: selectedChannels.slice(0, 4),
          },
        ];
      }

      const nowIso = new Date().toISOString();
      const articles: NormalizedFeedArticle[] = parsedItems.map((item, idx) => {
        const title = item.title?.trim() || `Pembaruan Berita ${idx + 1}`;
        const paragraphs = Array.isArray(item.paragraphs) && item.paragraphs.length > 0
          ? item.paragraphs.map((p) => String(p).trim()).filter(Boolean)
          : [item.excerpt?.trim() || title];
        const excerpt =
          item.excerpt?.trim() ||
          (paragraphs[0].length > 152 ? `${paragraphs[0].slice(0, 149)}...` : paragraphs[0]);
        const channelName = item.channelName?.trim() || selectedChannels[0] || 'Buletin Harian AI';
        const category = item.category?.trim() || 'Terkini';
        const fallbackCitation = citations[idx % Math.max(1, citations.length)]?.uri;
        const sourceUrl = item.sourceUrl?.trim() || fallbackCitation;

        return {
          id: `ai-${slugify(title)}-${Date.now()}-${idx}`,
          slug: slugify(title),
          title,
          excerpt,
          content: paragraphs,
          category,
          author: `AI News Update · ${channelName}`,
          publishedAt: nowIso,
          readTimeMinutes: estimateReadTime(paragraphs.join(' ')),
          externalUrl: sourceUrl && /^https?:\/\//i.test(sourceUrl) ? sourceUrl : undefined,
          sourceName: channelName,
          seoTitle: `${title} | ${channelName}`,
          seoDescription: excerpt,
          keywords:
            Array.isArray(item.keywords) && item.keywords.length > 0
              ? item.keywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 5)
              : [category, channelName, 'Update Terkini'],
        };
      });

      const payload = {
        articles,
        citations: citations.slice(0, 8),
        generatedAt: nowIso,
        modelUsed,
      };
      setAiCache(cacheKey, payload);
      res.json(payload);
    } catch (err) {
      const parsedErr = parseGeminiApiError(err, 'Gagal menghasilkan AI News Update.');
      res.status(parsedErr.statusCode).json({
        error: parsedErr.message,
        errorCode: parsedErr.errorCode,
        retryAfterSeconds: parsedErr.retryAfterSeconds,
      });
    }
  });

  app.post('/api/ai-draft-article', async (req, res) => {
    try {
      const body = req.body as {
        topic?: unknown;
        channel?: unknown;
      };

      const customTopic = typeof body?.topic === 'string' ? body.topic.trim().slice(0, 220) : '';
      const selectedChannel =
        typeof body?.channel === 'string' ? body.channel.trim().slice(0, 80) : '';

      if (!customTopic && !selectedChannel) {
        res.status(400).json({
          error: 'Masukkan topik/kata kunci atau pilih sumber kanal berita terlebih dahulu.',
        });
        return;
      }

      const draftCacheKey = `ai-draft:${selectedChannel.toLowerCase()}:${customTopic.toLowerCase()}`;
      const cachedDraft = getAiCache<{
        draft: Record<string, unknown>;
        citations: Array<{ title: string; uri: string }>;
        modelUsed?: string;
      }>(draftCacheKey);

      if (cachedDraft) {
        res.json({ ...cachedDraft, cached: true });
        return;
      }

      const ai = getGeminiClient();
      const todayStr = new Date().toISOString().split('T')[0];

      const prompt = [
        `Cari perkembangan berita TERKINI hari ini (${todayStr})`,
        selectedChannel ? `dari atau terkait kanal "${selectedChannel}"` : '',
        customTopic ? `mengenai topik: "${customTopic}"` : 'yang paling menonjol hari ini',
        `.`,
        `Susun SATU naskah artikel berita jurnalistik lengkap dan siap terbit dalam Bahasa Indonesia untuk portal News_ARt.`,
        `Keluarkan HANYA JSON valid dengan struktur persis berikut:`,
        `{`,
        `  "title": "Judul berita menarik, faktual, maksimal 90 karakter",`,
        `  "category": "Politik|Ekonomi|Teknologi|Olahraga|Hiburan|Kesehatan|Nasional",`,
        `  "author": "Nama jurnalis atau Redaksi News_ARt",`,
        `  "excerpt": "Ringkasan padat 1-2 kalimat untuk tampilan kartu grid (maksimal 155 karakter)",`,
        `  "paragraphs": [`,
        `    "Paragraf pembuka (lead) lengkap dengan fakta utama dan konteks terkini.",`,
        `    "Paragraf kedua berisi data pendukung, latar belakang, atau kronologi.",`,
        `    "Paragraf ketiga berisi dampak kebijakan, reaksi pihak terkait, atau tren lanjutan.",`,
        `    "Paragraf penutup berisi prospek ke depan."`,
        `  ],`,
        `  "pullQuote": "Satu kalimat kutipan sorotan atau poin utama yang kuat",`,
        `  "seoTitle": "Judul SEO optimal | News_ARt",`,
        `  "seoDescription": "Deskripsi meta SEO jelas maksimal 155 karakter",`,
        `  "keywords": ["kata kunci 1", "kata kunci 2", "kata kunci 3", "kata kunci 4"]`,
        `}`,
      ]
        .filter(Boolean)
        .join('\n');

      const { response, modelUsed } = await generateNewsWithResilience(ai, {
        prompt,
        systemInstruction:
          'Anda adalah redaktur pelaksana portal berita News_ARt. Susun satu artikel berita faktual yang ringkas dan padat (maksimal 4 paragraf) dalam Bahasa Indonesia menjadi format JSON valid tanpa teks pengantar atau markdown tambahan.',
      });

      const rawText = (response.text ?? '').trim();
      const groundingChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];

      const citations: Array<{ title: string; uri: string }> = [];
      for (const chunk of groundingChunks) {
        const web = (chunk as { web?: { uri?: string; title?: string } }).web;
        if (web?.uri) {
          citations.push({
            title: web.title?.trim() || new URL(web.uri).hostname,
            uri: web.uri,
          });
        }
      }

      let parsed: {
        title?: string;
        category?: string;
        author?: string;
        excerpt?: string;
        paragraphs?: string[];
        pullQuote?: string;
        seoTitle?: string;
        seoDescription?: string;
        keywords?: string[];
      } = {};

      const jsonBlockMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
      const candidateJson = jsonBlockMatch ? jsonBlockMatch[1].trim() : rawText;

      try {
        parsed = JSON.parse(candidateJson) as typeof parsed;
      } catch {
        const startIdx = rawText.indexOf('{');
        const endIdx = rawText.lastIndexOf('}');
        if (startIdx !== -1 && endIdx > startIdx) {
          try {
            parsed = JSON.parse(rawText.slice(startIdx, endIdx + 1)) as typeof parsed;
          } catch {
            // fallback below
          }
        }
      }

      const cleanTitle =
        parsed.title?.trim() ||
        (customTopic
          ? `Laporan Terkini: ${customTopic}`
          : `Update Berita Terkini ${selectedChannel || 'Hari Ini'}`);

      const paragraphs =
        Array.isArray(parsed.paragraphs) && parsed.paragraphs.length > 0
          ? parsed.paragraphs.map((p) => String(p).trim()).filter(Boolean)
          : rawText
              .replace(/```[\s\S]*?```/g, '')
              .split(/\n{2,}/)
              .map((p) => p.trim())
              .filter((p) => p.length > 20)
              .slice(0, 4);

      const safeParagraphs =
        paragraphs.length > 0
          ? paragraphs
          : [`Perkembangan terbaru terkait ${customTopic || selectedChannel || 'isu terkini'} hari ini.`];

      const cleanExcerpt =
        parsed.excerpt?.trim() ||
        (safeParagraphs[0].length > 152
          ? `${safeParagraphs[0].slice(0, 149)}...`
          : safeParagraphs[0]);

      const category = parsed.category?.trim() || 'Nasional';

      const categoryImageMap: Record<string, string> = {
        Ekonomi: '/src/assets/images/hero_digital_economy_1796480563569.jpg',
        Teknologi: '/src/assets/images/news_ai_research_1796480565616.jpg',
        Kesehatan: '/src/assets/images/news_ai_research_1796480565616.jpg',
        Politik: '/src/assets/images/news_urban_transit_1796480565912.jpg',
        Hiburan: '/src/assets/images/news_sustainable_coffee_1796480566554.jpg',
        Olahraga: '/src/assets/images/news_coastal_climate_1796480566497.jpg',
        Nasional: '/src/assets/images/news_creative_architecture_1796480566265.jpg',
      };

      const imageUrl =
        categoryImageMap[category] || '/src/assets/images/hero_digital_economy_1796480563569.jpg';

      const draftPayload = {
        draft: {
          title: cleanTitle,
          category,
          author:
            parsed.author?.trim() ||
            (selectedChannel ? `Redaksi · ${selectedChannel}` : 'Redaksi News_ARt'),
          imageUrl,
          excerpt: cleanExcerpt,
          paragraphs: safeParagraphs,
          pullQuote:
            parsed.pullQuote?.trim() ||
            safeParagraphs[0],
          seoTitle: parsed.seoTitle?.trim() || `${cleanTitle} | News_ARt`,
          seoDescription: parsed.seoDescription?.trim() || cleanExcerpt,
          keywords:
            Array.isArray(parsed.keywords) && parsed.keywords.length > 0
              ? parsed.keywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 5)
              : [category, selectedChannel || 'Berita Terkini', 'News_ARt'],
        },
        citations: citations.slice(0, 6),
        modelUsed,
      };
      setAiCache(draftCacheKey, draftPayload);
      res.json(draftPayload);
    } catch (err) {
      const parsedErr = parseGeminiApiError(err, 'Gagal menyusun draf berita dengan AI.');
      res.status(parsedErr.statusCode).json({
        error: parsedErr.message,
        errorCode: parsedErr.errorCode,
        retryAfterSeconds: parsedErr.retryAfterSeconds,
      });
    }
  });

  let remotePortalState = loadRemotePortalState();

  const applyRemoteCors = (_req: express.Request, res: express.Response, next: express.NextFunction) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (_req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };

  app.use('/api/remote', applyRemoteCors);

  app.post('/api/remote/sync-state', (req, res) => {
    try {
      const body = req.body as {
        articles?: unknown;
        siteConfig?: Record<string, unknown>;
      };

      const incomingArticles = Array.isArray(body?.articles)
        ? (body.articles as NormalizedFeedArticle[])
            .filter((item) => item && typeof item.title === 'string' && item.title.trim().length > 0)
            .slice(0, 60)
            .map((item) => ({
              id: String(item.id || slugify(item.title)),
              slug: String(item.slug || slugify(item.title)),
              title: String(item.title).trim().slice(0, 220),
              excerpt: String(item.excerpt || item.title).trim().slice(0, 320),
              content: Array.isArray(item.content)
                ? item.content.map((p) => String(p)).slice(0, 20)
                : [String(item.excerpt || item.title)],
              category: String(item.category || 'Nasional').trim().slice(0, 50),
              author: String(item.author || 'Redaksi News_ARt').trim().slice(0, 80),
              publishedAt: String(item.publishedAt || new Date().toISOString()),
              readTimeMinutes: Number(item.readTimeMinutes) || 3,
              imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : undefined,
              externalUrl: typeof item.externalUrl === 'string' ? item.externalUrl : undefined,
              sourceName: String(item.sourceName || 'News_ARt'),
              seoTitle: String(item.seoTitle || item.title),
              seoDescription: String(item.seoDescription || item.excerpt || item.title),
              keywords: Array.isArray(item.keywords)
                ? item.keywords.map((k) => String(k)).slice(0, 8)
                : ['Berita'],
            }))
        : remotePortalState.articles;

      const cfg = body?.siteConfig || {};
      remotePortalState = {
        articles: incomingArticles,
        siteConfig: {
          ...remotePortalState.siteConfig,
          siteName: typeof cfg.siteName === 'string' && cfg.siteName.trim() ? cfg.siteName.trim() : remotePortalState.siteConfig.siteName,
          tagline: typeof cfg.tagline === 'string' ? cfg.tagline : remotePortalState.siteConfig.tagline,
          seoDescription: typeof cfg.seoDescription === 'string' ? cfg.seoDescription : remotePortalState.siteConfig.seoDescription,
          connectedFeedUrl:
            typeof cfg.connectedFeedUrl === 'string'
              ? cfg.connectedFeedUrl.trim()
              : remotePortalState.siteConfig.connectedFeedUrl,
          connectedBlogId:
            typeof cfg.connectedBlogId === 'string'
              ? cfg.connectedBlogId.trim()
              : remotePortalState.siteConfig.connectedBlogId,
          connectedBlogTitle:
            typeof cfg.connectedBlogTitle === 'string'
              ? cfg.connectedBlogTitle.trim()
              : remotePortalState.siteConfig.connectedBlogTitle,
          remoteServerUrl:
            typeof cfg.remoteServerUrl === 'string'
              ? cfg.remoteServerUrl.trim()
              : remotePortalState.siteConfig.remoteServerUrl,
          showBreakingTicker:
            typeof cfg.showBreakingTicker === 'boolean'
              ? cfg.showBreakingTicker
              : remotePortalState.siteConfig.showBreakingTicker,
          showHeroLead:
            typeof cfg.showHeroLead === 'boolean'
              ? cfg.showHeroLead
              : remotePortalState.siteConfig.showHeroLead,
          showTrendingSidebar:
            typeof cfg.showTrendingSidebar === 'boolean'
              ? cfg.showTrendingSidebar
              : remotePortalState.siteConfig.showTrendingSidebar,
          showBuletinHub:
            typeof cfg.showBuletinHub === 'boolean'
              ? cfg.showBuletinHub
              : remotePortalState.siteConfig.showBuletinHub,
        },
        updatedAt: new Date().toISOString(),
      };

      saveRemotePortalState(remotePortalState);

      res.json({
        ok: true,
        articleCount: remotePortalState.articles.length,
        connectedFeedUrl: remotePortalState.siteConfig.connectedFeedUrl,
        updatedAt: remotePortalState.updatedAt,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal menyimpan state remote server.',
      });
    }
  });

  app.get('/api/remote/status', async (req, res) => {
    const baseUrl = resolveRequestBaseUrl(req);
    const shouldCheckBlogspot = req.query.checkBlogspot === '1';
    const shouldCheckRemote = req.query.checkRemote === '1';
    const targetRemoteUrl =
      typeof req.query.remoteUrl === 'string' && req.query.remoteUrl.trim()
        ? req.query.remoteUrl.trim().replace(/\/$/, '')
        : (remotePortalState.siteConfig.remoteServerUrl || baseUrl).replace(/\/$/, '');

    let blogspotStatus: {
      reachable: boolean;
      blogTitle?: string;
      blogId?: string;
      totalResults?: number;
      error?: string;
    } | null = null;

    if (shouldCheckBlogspot && remotePortalState.siteConfig.connectedFeedUrl) {
      try {
        const feedResult = await fetchExternalFeed(remotePortalState.siteConfig.connectedFeedUrl);
        blogspotStatus = {
          reachable: true,
          blogTitle: feedResult.blogTitle,
          blogId: feedResult.blogId,
          totalResults: feedResult.totalResults,
        };
      } catch (err) {
        blogspotStatus = {
          reachable: false,
          error: err instanceof Error ? err.message : 'Tidak dapat menjangkau Blogspot.',
        };
      }
    }

    let remoteCheck: {
      url: string;
      mode: 'public' | 'private-dev' | 'not-deployed' | 'unreachable';
      reachable: boolean;
      httpStatus?: number;
      message: string;
    } | null = null;

    if (shouldCheckRemote) {
      if (targetRemoteUrl.includes('ais-dev-')) {
        remoteCheck = {
          url: targetRemoteUrl,
          mode: 'private-dev',
          reachable: false,
          httpStatus: 302,
          message:
            'URL ais-dev- adalah preview privat AI Studio (memerlukan login). Blogspot publik tidak dapat memuat script dari URL ini. Gunakan Widget Mandiri atau klik Share/Deploy App lalu pakai URL ais-pre-.',
        };
      } else {
        try {
          const probe = await fetch(`${targetRemoteUrl}/api/remote/posts?limit=1`, {
            redirect: 'manual',
            signal: AbortSignal.timeout(4500),
          });
          const ct = probe.headers.get('content-type') || '';
          if (probe.ok && ct.includes('application/json')) {
            remoteCheck = {
              url: targetRemoteUrl,
              mode: 'public',
              reachable: true,
              httpStatus: probe.status,
              message: 'Remote Server publik aktif (200 OK) dan siap menyalurkan berita otomatis ke Blogspot.',
            };
          } else if (probe.status === 404) {
            remoteCheck = {
              url: targetRemoteUrl,
              mode: 'not-deployed',
              reachable: false,
              httpStatus: 404,
              message:
                'URL Shared Publik (ais-pre-) belum di-Deploy di AI Studio (HTTP 404). Gunakan Widget Mandiri / Template XML agar berita langsung muncul di Blogspot sekarang, atau klik Share / Deploy App di AI Studio terlebih dahulu.',
            };
          } else {
            remoteCheck = {
              url: targetRemoteUrl,
              mode: probe.status === 302 ? 'private-dev' : 'unreachable',
              reachable: false,
              httpStatus: probe.status,
              message: `Remote Server merespons HTTP ${probe.status}. Gunakan Widget Mandiri atau Template XML untuk sinkronisasi instan ke Blogspot.`,
            };
          }
        } catch {
          remoteCheck = {
            url: targetRemoteUrl,
            mode: 'unreachable',
            reachable: false,
            message:
              'Remote Server publik belum dapat dijangkau. Gunakan Widget Mandiri / Template XML Blogger untuk hasil langsung.',
          };
        }
      }
    }

    res.json({
      status: 'online',
      role: 'blogspot-remote-server',
      remoteServerUrl: baseUrl,
      blogspotUrl: remotePortalState.siteConfig.connectedFeedUrl,
      blogId: remotePortalState.siteConfig.connectedBlogId || '2880996949604830325',
      blogTitle: remotePortalState.siteConfig.connectedBlogTitle || 'Gen Z - ENHYPEN',
      articleCount: remotePortalState.articles.length,
      updatedAt: remotePortalState.updatedAt,
      endpoints: {
        postsJson: `${baseUrl}/api/remote/posts`,
        rssXml: `${baseUrl}/api/remote/rss.xml`,
        widgetScript: `${baseUrl}/api/remote/widget.js`,
      },
      blogspotCheck: blogspotStatus,
      remoteCheck,
    });
  });

  app.get('/api/remote/posts', (req, res) => {
    const baseUrl = resolveRequestBaseUrl(req);
    const categoryFilter = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
    const queryFilter = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 16));

    const filtered = remotePortalState.articles
      .filter((item) => {
        if (categoryFilter && categoryFilter !== 'semua' && item.category.toLowerCase() !== categoryFilter) {
          return false;
        }
        if (queryFilter) {
          const hay = `${item.title} ${item.excerpt} ${item.category} ${item.author}`.toLowerCase();
          if (!hay.includes(queryFilter)) return false;
        }
        return true;
      })
      .slice(0, limit)
      .map((item) => ({
        ...item,
        imageUrl: toAbsoluteUrl(item.imageUrl, baseUrl),
        portalUrl: `${baseUrl}/?artikel=${encodeURIComponent(item.slug)}`,
      }));

    res.json({
      remoteServerUrl: baseUrl,
      blogspotUrl: remotePortalState.siteConfig.connectedFeedUrl,
      blogId: remotePortalState.siteConfig.connectedBlogId,
      blogTitle: remotePortalState.siteConfig.connectedBlogTitle,
      siteConfig: remotePortalState.siteConfig,
      total: filtered.length,
      updatedAt: remotePortalState.updatedAt,
      articles: filtered,
    });
  });

  app.get('/api/remote/rss.xml', (req, res) => {
    const baseUrl = resolveRequestBaseUrl(req);
    const itemsXml = remotePortalState.articles
      .slice(0, 24)
      .map((item) => {
        const link = item.externalUrl || `${baseUrl}/?artikel=${encodeURIComponent(item.slug)}`;
        const pubDate = new Date(item.publishedAt || Date.now()).toUTCString();
        return `    <item>
      <title>${escapeRssXml(item.title)}</title>
      <link>${escapeRssXml(link)}</link>
      <guid isPermaLink="false">${escapeRssXml(item.id)}</guid>
      <category>${escapeRssXml(item.category)}</category>
      <author>${escapeRssXml(item.author)}</author>
      <pubDate>${escapeRssXml(pubDate)}</pubDate>
      <description>${escapeRssXml(item.excerpt)}</description>
    </item>`;
      })
      .join('\n');

    res.type('application/rss+xml; charset=utf-8').send(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeRssXml(remotePortalState.siteConfig.siteName)} — Remote Server Feed</title>
    <link>${escapeRssXml(baseUrl)}</link>
    <description>${escapeRssXml(remotePortalState.siteConfig.seoDescription)}</description>
    <language>id-ID</language>
    <lastBuildDate>${escapeRssXml(new Date().toUTCString())}</lastBuildDate>
${itemsXml}
  </channel>
</rss>`);
  });

  app.get('/api/remote/widget.js', (req, res) => {
    const baseUrl = resolveRequestBaseUrl(req);
    const js = `(function(){
  var REMOTE_BASE = ${JSON.stringify(baseUrl)};
  function fmtDate(iso){
    try{ return new Date(iso).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}); }
    catch(e){ return ''; }
  }
  function el(tag, cls, txt){
    var node = document.createElement(tag);
    if(cls) node.className = cls;
    if(txt !== undefined && txt !== null) node.textContent = String(txt);
    return node;
  }
  function safeUrl(u){
    if(!u) return '#';
    return /^https?:\\/\\//i.test(u) ? u : REMOTE_BASE + (u.charAt(0)==='/' ? u : '/' + u);
  }
  function renderStandalone(container, articles, siteConfig){
    container.textContent = '';
    var wrap = el('div');
    wrap.style.cssText = 'font-family:Inter,system-ui,sans-serif;border:1px solid #e5e7eb;border-radius:14px;padding:20px;background:#fff;color:#0f172a;margin:20px 0;';
    var header = el('div');
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:2px solid #dc2626;padding-bottom:10px;margin-bottom:16px;flex-wrap:wrap;';
    var hTitle = el('h3', '', (siteConfig && siteConfig.siteName ? siteConfig.siteName : 'News_ARt') + ' — Update Berita Terkini');
    hTitle.style.cssText = 'margin:0;font-size:18px;font-weight:800;color:#0f172a;';
    var srcLink = el('a', '', 'Buka Portal Lengkap');
    srcLink.href = REMOTE_BASE;
    srcLink.target = '_blank';
    srcLink.rel = 'noopener noreferrer';
    srcLink.style.cssText = 'font-size:12px;font-weight:700;color:#dc2626;text-decoration:none;';
    header.appendChild(hTitle);
    header.appendChild(srcLink);
    wrap.appendChild(header);

    var grid = el('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px;';
    articles.slice(0, 8).forEach(function(art){
      var card = el('article');
      card.style.cssText = 'border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;background:#f7f8fa;display:flex;flex-direction:column;';
      if(art.imageUrl){
        var img = document.createElement('img');
        img.src = safeUrl(art.imageUrl);
        img.alt = art.title || '';
        img.loading = 'lazy';
        img.style.cssText = 'width:100%;height:150px;object-fit:cover;display:block;';
        card.appendChild(img);
      }
      var body = el('div');
      body.style.cssText = 'padding:14px;display:flex;flex-direction:column;gap:8px;flex:1;';
      var tag = el('span', '', art.category || 'Berita');
      tag.style.cssText = 'display:inline-block;width:fit-content;background:#dc2626;color:#fff;font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;text-transform:uppercase;';
      var titleA = el('a', '', art.title);
      titleA.href = art.externalUrl || art.portalUrl || REMOTE_BASE;
      titleA.target = '_blank';
      titleA.rel = 'noopener noreferrer';
      titleA.style.cssText = 'font-size:14px;font-weight:700;line-height:1.4;color:#0f172a;text-decoration:none;';
      var ex = el('p', '', art.excerpt || '');
      ex.style.cssText = 'margin:0;font-size:12px;color:#64748b;line-height:1.5;';
      var meta = el('div', '', (art.author || 'Redaksi') + ' • ' + fmtDate(art.publishedAt));
      meta.style.cssText = 'margin-top:auto;padding-top:8px;border-top:1px solid #e5e7eb;font-size:11px;color:#64748b;';
      body.appendChild(tag);
      body.appendChild(titleA);
      body.appendChild(ex);
      body.appendChild(meta);
      card.appendChild(body);
      grid.appendChild(card);
    });
    wrap.appendChild(grid);
    container.appendChild(wrap);
  }

  fetch(REMOTE_BASE + '/api/remote/posts?limit=16')
    .then(function(r){ return r.json(); })
    .then(function(payload){
      var articles = (payload && payload.articles) || [];
      if(!articles.length) return;
      var standalone = document.getElementById('newsart-remote-portal') || document.getElementById('newspulse-remote-portal');
      if(standalone){
        renderStandalone(standalone, articles, payload.siteConfig);
      }
      var tickerEl = document.getElementById('tickerContent');
      if(tickerEl && (tickerEl.children.length === 0 || tickerEl.textContent.indexOf('Memuat berita') !== -1)){
        tickerEl.textContent = '';
        articles.concat(articles).forEach(function(art){
          var a = el('a', '', art.title);
          a.href = art.externalUrl || art.portalUrl || REMOTE_BASE;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          tickerEl.appendChild(a);
        });
      }
      var heroEl = document.getElementById('heroGrid');
      if(heroEl && heroEl.children.length === 0 && articles.length >= 1){
        heroEl.textContent = '';
        var main = articles[0];
        var mainA = el('a', 'hero-main hero-item');
        mainA.href = main.externalUrl || main.portalUrl || REMOTE_BASE;
        mainA.target = '_blank';
        mainA.rel = 'noopener noreferrer';
        if(main.imageUrl) mainA.style.backgroundImage = "url('" + safeUrl(main.imageUrl) + "')";
        mainA.appendChild(el('span', 'category-tag', main.category || 'Berita'));
        mainA.appendChild(el('h2', '', main.title));
        mainA.appendChild(el('div', 'meta', fmtDate(main.publishedAt) + ' • ' + (main.author || 'Redaksi')));
        heroEl.appendChild(mainA);
        var side = el('div', 'hero-side');
        articles.slice(1,3).forEach(function(art){
          var sa = el('a', 'hero-item');
          sa.href = art.externalUrl || art.portalUrl || REMOTE_BASE;
          sa.target = '_blank';
          sa.rel = 'noopener noreferrer';
          if(art.imageUrl) sa.style.backgroundImage = "url('" + safeUrl(art.imageUrl) + "')";
          sa.appendChild(el('span', 'category-tag', art.category || 'Berita'));
          sa.appendChild(el('h2', '', art.title));
          sa.appendChild(el('div', 'meta', fmtDate(art.publishedAt)));
          side.appendChild(sa);
        });
        heroEl.appendChild(side);
      }
      var newsGridEl = document.getElementById('newsGrid');
      if(newsGridEl && newsGridEl.querySelectorAll('.news-card').length === 0){
        newsGridEl.textContent = '';
        articles.slice(0, 8).forEach(function(art){
          var card = el('article', 'news-card');
          var thumb = el('a', 'thumb');
          thumb.href = art.externalUrl || art.portalUrl || REMOTE_BASE;
          thumb.target = '_blank';
          thumb.rel = 'noopener noreferrer';
          if(art.imageUrl){
            var im = document.createElement('img');
            im.src = safeUrl(art.imageUrl);
            im.alt = art.title || '';
            im.loading = 'lazy';
            thumb.appendChild(im);
          }
          thumb.appendChild(el('span', 'category-tag', art.category || 'Berita'));
          var cb = el('div', 'card-body');
          var h3 = el('h3');
          var ta = el('a', '', art.title);
          ta.href = art.externalUrl || art.portalUrl || REMOTE_BASE;
          ta.target = '_blank';
          ta.rel = 'noopener noreferrer';
          h3.appendChild(ta);
          cb.appendChild(h3);
          cb.appendChild(el('p', 'excerpt', art.excerpt || ''));
          var meta = el('div', 'meta');
          meta.appendChild(el('span', 'author', art.author || 'Redaksi'));
          meta.appendChild(el('span', 'dot'));
          meta.appendChild(el('span', '', fmtDate(art.publishedAt)));
          cb.appendChild(meta);
          card.appendChild(thumb);
          card.appendChild(cb);
          newsGridEl.appendChild(card);
        });
      }
      var popEl = document.getElementById('popularPosts');
      if(popEl && popEl.querySelectorAll('.popular-item').length === 0){
        popEl.textContent = '';
        articles.slice(0, 5).forEach(function(art, idx){
          var row = el('div', 'popular-item');
          row.appendChild(el('div', 'num', '0' + (idx + 1)));
          var info = el('div', 'info');
          var h4 = el('h4');
          var pa = el('a', '', art.title);
          pa.href = art.externalUrl || art.portalUrl || REMOTE_BASE;
          pa.target = '_blank';
          pa.rel = 'noopener noreferrer';
          h4.appendChild(pa);
          info.appendChild(h4);
          info.appendChild(el('div', 'date', fmtDate(art.publishedAt)));
          row.appendChild(info);
          popEl.appendChild(row);
        });
      }
    })
    .catch(function(){});
})();`;

    res.type('application/javascript; charset=utf-8').send(js);
  });

  // ============================================
  // BLOGGER API V3 (GOOGLE ADMIN ACCOUNT SYNC)
  // ============================================
  const extractBearerToken = (req: express.Request): string | null => {
    const authHeader = req.headers.authorization;
    if (!authHeader || typeof authHeader !== 'string') return null;
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    return match && match[1].trim() ? match[1].trim() : null;
  };

  const isValidBloggerId = (id: string): boolean => /^[0-9a-zA-Z_-]{1,64}$/.test(id);

  const parseBloggerApiError = (
    status: number,
    payload: unknown
  ): { statusCode: number; errorCode: string; message: string } => {
    const errObj = (payload as { error?: { message?: string; status?: string; errors?: Array<{ reason?: string; message?: string }> } })?.error;
    const rawMsg = errObj?.message || '';
    const reasons = (errObj?.errors || []).map((e) => e.reason || '').join(' ');
    const upper = `${rawMsg} ${reasons} ${errObj?.status || ''}`.toUpperCase();

    if (upper.includes('SERVICE_DISABLED') || upper.includes('HAS NOT BEEN USED IN PROJECT') || upper.includes('ACCESSNOTCONFIGURED')) {
      return {
        statusCode: 403,
        errorCode: 'BLOGGER_API_DISABLED',
        message:
          'Blogger API v3 belum diaktifkan di proyek Google Cloud Anda (gen-lang-client-0569236310). Aktifkan Blogger API di Google Cloud Console lalu coba sinkronkan kembali.',
      };
    }

    if (status === 401 || upper.includes('UNAUTHENTICATED') || upper.includes('INVALID CREDENTIALS')) {
      return {
        statusCode: 401,
        errorCode: 'UNAUTHENTICATED',
        message: 'Sesi masuk Google Admin Blogger telah berakhir. Silakan masuk kembali dengan Google.',
      };
    }

    if (
      status === 403 &&
      (upper.includes('INSUFFICIENT') || upper.includes('SCOPE') || upper.includes('PERMISSION'))
    ) {
      return {
        statusCode: 403,
        errorCode: 'INSUFFICIENT_SCOPE',
        message:
          'Akun Google Anda belum memberikan izin penuh untuk mengelola Blogger, atau akun tersebut bukan Admin dari blog tujuan. Silakan masuk ulang dan pastikan izin akses Blogger disetujui.',
      };
    }

    return {
      statusCode: status >= 400 && status < 600 ? status : 500,
      errorCode: errObj?.status || 'BLOGGER_API_ERROR',
      message: rawMsg || `Gagal menghubungi Blogger API (HTTP ${status}).`,
    };
  };

  app.get('/api/blogger/blogs', async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Token akses Google Blogger diperlukan.', errorCode: 'UNAUTHENTICATED' });
      return;
    }
    try {
      const apiRes = await fetch('https://www.googleapis.com/blogger/v3/users/self/blogs', {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(10000),
      });
      const data = (await apiRes.json().catch(() => ({}))) as {
        items?: Array<{
          id?: string;
          name?: string;
          url?: string;
          status?: string;
          posts?: { totalItems?: number };
        }>;
      };
      if (!apiRes.ok) {
        const parsed = parseBloggerApiError(apiRes.status, data);
        res.status(parsed.statusCode).json({ error: parsed.message, errorCode: parsed.errorCode });
        return;
      }
      const blogs = (data.items || []).map((b) => ({
        id: String(b.id || ''),
        name: String(b.name || 'Blog Tanpa Nama'),
        url: String(b.url || ''),
        status: String(b.status || 'LIVE'),
        totalPosts: Number(b.posts?.totalItems || 0),
      }));
      res.json({ blogs });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal mengambil daftar blog dari akun Google.',
      });
    }
  });

  app.get('/api/blogger/blogs/:blogId/posts', async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Token akses Google Blogger diperlukan.', errorCode: 'UNAUTHENTICATED' });
      return;
    }
    const { blogId } = req.params;
    if (!isValidBloggerId(blogId)) {
      res.status(400).json({ error: 'ID Blog Blogger tidak valid.' });
      return;
    }
    try {
      const apiRes = await fetch(
        `https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(blogId)}/posts?fetchImages=true&maxResults=25&status=live&status=draft`,
        {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(12000),
        }
      );
      const data = (await apiRes.json().catch(() => ({}))) as {
        items?: Array<{
          id?: string;
          title?: string;
          content?: string;
          published?: string;
          updated?: string;
          url?: string;
          status?: string;
          labels?: string[];
          author?: { displayName?: string };
          images?: Array<{ url?: string }>;
        }>;
      };
      if (!apiRes.ok) {
        const parsed = parseBloggerApiError(apiRes.status, data);
        res.status(parsed.statusCode).json({ error: parsed.message, errorCode: parsed.errorCode });
        return;
      }

      const rawItems = data.items || [];
      const posts = rawItems.map((p) => {
        const plain = stripHtml(p.content || '');
        const cleanTitle = (p.title || '').trim();
        const paragraphs = extractParagraphsFromHtml(p.content || '');
        const thumb = p.images?.[0]?.url || extractFirstImageFromHtml(p.content || '');
        const category = p.labels?.[0]?.trim() || 'Nasional';
        const excerpt = plain.length > 155 ? `${plain.slice(0, 152).trim()}...` : plain || cleanTitle || 'Postingan Blogger';

        return {
          id: String(p.id || ''),
          title: cleanTitle,
          url: String(p.url || ''),
          status: String(p.status || 'LIVE'),
          published: String(p.published || p.updated || new Date().toISOString()),
          labels: Array.isArray(p.labels) ? p.labels : [],
          authorName: p.author?.displayName || 'Admin Blogger',
          article: cleanTitle
            ? {
                id: `blogger-api-${p.id}`,
                slug: slugify(cleanTitle),
                title: cleanTitle,
                excerpt,
                content: paragraphs,
                category,
                author: p.author?.displayName || 'Admin Blogger',
                publishedAt: p.published || p.updated || new Date().toISOString(),
                readTimeMinutes: estimateReadTime(paragraphs.join(' ')),
                imageUrl: thumb,
                externalUrl: p.url || undefined,
                sourceName: 'Blogger Admin API',
                seoTitle: `${cleanTitle} | News_ARt`,
                seoDescription: excerpt,
                keywords: p.labels && p.labels.length > 0 ? p.labels.slice(0, 5) : [category, 'Blogger'],
              }
            : null,
        };
      });

      res.json({ posts });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal membaca daftar postingan Blogger.',
      });
    }
  });

  app.post('/api/blogger/blogs/:blogId/posts', async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Token akses Google Blogger diperlukan.', errorCode: 'UNAUTHENTICATED' });
      return;
    }
    const { blogId } = req.params;
    if (!isValidBloggerId(blogId)) {
      res.status(400).json({ error: 'ID Blog Blogger tidak valid.' });
      return;
    }

    const body = req.body as {
      title?: unknown;
      contentHtml?: unknown;
      labels?: unknown;
      isDraft?: unknown;
    };

    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    const contentHtml = typeof body?.contentHtml === 'string' ? body.contentHtml.trim() : '';
    const labels = Array.isArray(body?.labels)
      ? body.labels.map((l) => String(l).trim()).filter(Boolean).slice(0, 10)
      : [];
    const isDraft = Boolean(body?.isDraft);

    if (!title || !contentHtml) {
      res.status(400).json({ error: 'Judul dan isi artikel HTML wajib tersedia untuk diterbitkan ke Blogspot.' });
      return;
    }

    try {
      const endpoint = `https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(blogId)}/posts${isDraft ? '?isDraft=true' : ''}`;
      const apiRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          kind: 'blogger#post',
          title,
          content: contentHtml,
          labels,
        }),
        signal: AbortSignal.timeout(15000),
      });
      const data = (await apiRes.json().catch(() => ({}))) as {
        id?: string;
        title?: string;
        url?: string;
        status?: string;
      };
      if (!apiRes.ok) {
        const parsed = parseBloggerApiError(apiRes.status, data);
        res.status(parsed.statusCode).json({ error: parsed.message, errorCode: parsed.errorCode });
        return;
      }
      res.json({
        post: {
          id: data.id,
          title: data.title,
          url: data.url,
          status: data.status || (isDraft ? 'DRAFT' : 'LIVE'),
        },
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal menerbitkan artikel ke Blogger.',
      });
    }
  });

  app.post('/api/blogger/blogs/:blogId/posts/:postId/publish', async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Token akses Google Blogger diperlukan.', errorCode: 'UNAUTHENTICATED' });
      return;
    }
    const { blogId, postId } = req.params;
    if (!isValidBloggerId(blogId) || !isValidBloggerId(postId)) {
      res.status(400).json({ error: 'ID Blog atau Postingan tidak valid.' });
      return;
    }
    try {
      const apiRes = await fetch(
        `https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(blogId)}/posts/${encodeURIComponent(postId)}/publish`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(12000),
        }
      );
      const data = await apiRes.json().catch(() => ({}));
      if (!apiRes.ok) {
        const parsed = parseBloggerApiError(apiRes.status, data);
        res.status(parsed.statusCode).json({ error: parsed.message, errorCode: parsed.errorCode });
        return;
      }
      res.json({ post: data });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal menerbitkan draf postingan Blogger.',
      });
    }
  });

  app.delete('/api/blogger/blogs/:blogId/posts/:postId', async (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Token akses Google Blogger diperlukan.', errorCode: 'UNAUTHENTICATED' });
      return;
    }
    const { blogId, postId } = req.params;
    if (!isValidBloggerId(blogId) || !isValidBloggerId(postId)) {
      res.status(400).json({ error: 'ID Blog atau Postingan tidak valid.' });
      return;
    }
    try {
      const apiRes = await fetch(
        `https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(blogId)}/posts/${encodeURIComponent(postId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(12000),
        }
      );
      if (!apiRes.ok) {
        const data = await apiRes.json().catch(() => ({}));
        const parsed = parseBloggerApiError(apiRes.status, data);
        res.status(parsed.statusCode).json({ error: parsed.message, errorCode: parsed.errorCode });
        return;
      }
      res.json({ ok: true, deletedId: postId });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal menghapus postingan Blogger.',
      });
    }
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveRequestBaseUrl(req);
    res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolveRequestBaseUrl(req);
    const today = new Date().toISOString().split('T')[0];
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>hourly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
