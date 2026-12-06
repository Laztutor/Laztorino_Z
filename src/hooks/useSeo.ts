import { useEffect } from 'react';
import { Article, SiteConfig } from '../types/news';

function upsertMeta(attrName: 'name' | 'property', attrValue: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(url: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function safeResolveImageUrl(imageUrl?: string): string | null {
  if (!imageUrl || !imageUrl.trim()) return null;
  try {
    return new URL(imageUrl.trim(), window.location.origin).toString();
  } catch {
    return null;
  }
}

export function buildArticleJsonLd(article: Article, siteConfig: SiteConfig, pageUrl: string) {
  const resolvedImage = safeResolveImageUrl(article.imageUrl);
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: article.seoTitle || article.title,
    description: article.seoDescription || article.excerpt,
    datePublished: article.publishedAt,
    dateModified: article.publishedAt,
    articleSection: article.category,
    keywords: article.keywords.join(', '),
    inLanguage: 'id-ID',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': pageUrl,
    },
    author: {
      '@type': 'Person',
      name: article.author,
    },
    publisher: {
      '@type': 'Organization',
      name: siteConfig.siteName,
    },
    ...(resolvedImage ? { image: [resolvedImage] } : {}),
  };
}

export function buildHomeJsonLd(articles: Article[], siteConfig: SiteConfig, pageUrl: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${siteConfig.siteName} – Portal Berita & Blogger Terkini`,
    description: siteConfig.seoDescription,
    url: pageUrl,
    inLanguage: 'id-ID',
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: articles.slice(0, 6).map((item, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: `${window.location.origin}/?artikel=${encodeURIComponent(item.slug)}`,
        name: item.title,
      })),
    },
  };
}

export function useSeo(
  activeArticle: Article | null,
  activeCategory: string,
  articles: Article[],
  siteConfig: SiteConfig
) {
  useEffect(() => {
    const baseUrl = window.location.origin + window.location.pathname;
    const currentUrl = activeArticle
      ? `${baseUrl}?artikel=${encodeURIComponent(activeArticle.slug)}`
      : activeCategory !== 'Semua'
        ? `${baseUrl}?topik=${encodeURIComponent(activeCategory)}`
        : baseUrl;

    const title = activeArticle
      ? activeArticle.seoTitle || `${activeArticle.title} – ${siteConfig.siteName}`
      : activeCategory !== 'Semua'
        ? `${activeCategory} – ${siteConfig.siteName}`
        : `${siteConfig.siteName} – Portal Berita & Blogger Terkini`;

    const description = activeArticle
      ? activeArticle.seoDescription || activeArticle.excerpt
      : siteConfig.seoDescription;

    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:type', activeArticle ? 'article' : 'website');
    upsertMeta('property', 'og:site_name', siteConfig.siteName);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', currentUrl);
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertCanonical(currentUrl);

    const schemaData = activeArticle
      ? buildArticleJsonLd(activeArticle, siteConfig, currentUrl)
      : buildHomeJsonLd(articles, siteConfig, currentUrl);

    let script = document.getElementById('schema-dynamic') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'schema-dynamic';
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(schemaData, null, 2);
  }, [activeArticle, activeCategory, articles, siteConfig]);
}
