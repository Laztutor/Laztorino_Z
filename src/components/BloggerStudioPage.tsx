import { useEffect, useMemo, useState, FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FilePlus2,
  Globe,
  LayoutGrid,
  Loader2,
  Pencil,
  RefreshCw,
  RotateCcw,
  Server,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { Article, GroundingCitation, SiteConfig, StudioTabId } from '../types/news';
import {
  DEFAULT_BLOGSPOT_URL,
  DEFAULT_REMOTE_SERVER_URL,
  NEWSPULSE_CATEGORIES,
} from '../data/initialArticles';
import { INTEGRATED_CHANNELS } from '../data/integratedChannels';
import { estimateReadTime, formatIndonesianDate, slugifyTitle } from '../utils/formatters';
import { buildHomeJsonLd } from '../hooks/useSeo';
import {
  generateBloggerPostsImportXml,
  generateBloggerXmlTemplate,
  generateStandaloneGadgetHtml,
} from '../utils/bloggerXmlGenerator';

interface BloggerStudioPageProps {
  articles: Article[];
  siteConfig: SiteConfig;
  activeTab: StudioTabId;
  isSyncingBlogspot: boolean;
  syncNotice: { type: 'success' | 'error'; message: string } | null;
  onChangeTab: (tab: StudioTabId) => void;
  onBack: () => void;
  onAddArticle: (article: Article) => void;
  onUpdateArticle: (article: Article) => void;
  onDeleteArticle: (id: string) => void;
  onSetFeatured: (id: string) => void;
  onOpenArticle: (article: Article) => void;
  onSyncBlogspot: (url: string, syncMode: 'merge' | 'replace') => Promise<void>;
  onMergeFeedArticles: (feedArticles: Article[], sourceUrl: string) => void;
  onUpdateConfig: (updated: SiteConfig) => void;
  onResetDefaults: () => void;
}

const STUDIO_MENU: Array<{
  id: StudioTabId;
  label: string;
  desc: string;
  icon: typeof Globe;
}> = [
  {
    id: 'blogspot',
    label: 'Alamat Blogspot & Sinkron',
    desc: 'Hubungkan URL Blogger & sinkron otomatis',
    icon: Globe,
  },
  {
    id: 'berita',
    label: 'Tulis & Edit Berita',
    desc: 'Buat, sunting, atau atur berita utama',
    icon: FilePlus2,
  },
  {
    id: 'tataletak',
    label: 'Tata Letak & Link Sosial',
    desc: 'Samakan modul tampilan & tautan Blogger',
    icon: LayoutGrid,
  },
  {
    id: 'seo',
    label: 'SEO, SERP & Schema.org',
    desc: 'Judul, deskripsi meta & pratinjau Google',
    icon: SlidersHorizontal,
  },
  {
    id: 'xml',
    label: 'Template XML Blogger',
    desc: 'Ekspor script XML sinkron dengan setting',
    icon: FileCode2,
  },
];

export function BloggerStudioPage({
  articles,
  siteConfig,
  activeTab,
  isSyncingBlogspot,
  syncNotice,
  onChangeTab,
  onBack,
  onAddArticle,
  onUpdateArticle,
  onDeleteArticle,
  onSetFeatured,
  onOpenArticle,
  onSyncBlogspot,
  onMergeFeedArticles,
  onUpdateConfig,
  onResetDefaults,
}: BloggerStudioPageProps) {
  // Blogspot URL form state
  const [feedUrl, setFeedUrl] = useState(siteConfig.connectedFeedUrl || DEFAULT_BLOGSPOT_URL);
  const [syncModeInput, setSyncModeInput] = useState<'merge' | 'replace'>(
    siteConfig.syncMode || 'merge'
  );

  useEffect(() => {
    setFeedUrl(siteConfig.connectedFeedUrl || '');
    setSyncModeInput(siteConfig.syncMode || 'merge');
  }, [siteConfig.connectedFeedUrl, siteConfig.syncMode]);

  // Article editor form state (Create + Edit)
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Teknologi');
  const [author, setAuthor] = useState('Redaksi');
  const [imageUrl, setImageUrl] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [pullQuote, setPullQuote] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [keywordsText, setKeywordsText] = useState('Berita, Terkini');
  const [isFeaturedInput, setIsFeaturedInput] = useState(false);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);

  // Generate AI Update News auto-fill state
  const [aiPromptTopic, setAiPromptTopic] = useState('');
  const [aiSourceChannel, setAiSourceChannel] = useState('Kompas');
  const [isGeneratingDraft, setIsGeneratingDraft] = useState(false);
  const [aiDraftNotice, setAiDraftNotice] = useState<string | null>(null);
  const [aiDraftError, setAiDraftError] = useState<string | null>(null);
  const [aiDraftCitations, setAiDraftCitations] = useState<GroundingCitation[]>([]);

  // JSON Import state
  const [jsonInput, setJsonInput] = useState('');
  const [jsonNotice, setJsonNotice] = useState<string | null>(null);

  // XML Template & Remote Server copy state
  const [copiedXml, setCopiedXml] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copiedArticleId, setCopiedArticleId] = useState<string | null>(null);
  const [isCheckingRemote, setIsCheckingRemote] = useState(false);
  const [remoteDiagnostic, setRemoteDiagnostic] = useState<{
    mode: 'public' | 'private-dev' | 'not-deployed' | 'unreachable';
    reachable: boolean;
    message: string;
  } | null>(null);

  const bloggerXml = useMemo(
    () => generateBloggerXmlTemplate(siteConfig, articles),
    [siteConfig, articles]
  );

  const standaloneGadgetHtml = useMemo(
    () => generateStandaloneGadgetHtml(siteConfig, articles),
    [siteConfig, articles]
  );

  const effectiveRemoteBase = useMemo(() => {
    const raw = (siteConfig.remoteServerUrl || DEFAULT_REMOTE_SERVER_URL).trim();
    return raw.replace(/\/$/, '');
  }, [siteConfig.remoteServerUrl]);

  const checkRemoteStatus = async (urlToCheck: string) => {
    setIsCheckingRemote(true);
    try {
      const res = await fetch(
        `/api/remote/status?checkRemote=1&remoteUrl=${encodeURIComponent(urlToCheck)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        remoteCheck?: {
          mode: 'public' | 'private-dev' | 'not-deployed' | 'unreachable';
          reachable: boolean;
          message: string;
        } | null;
      };
      if (data.remoteCheck) {
        setRemoteDiagnostic(data.remoteCheck);
      }
    } catch {
      // ignore probe failure
    } finally {
      setIsCheckingRemote(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'blogspot') {
      void checkRemoteStatus(effectiveRemoteBase);
    }
  }, [activeTab, effectiveRemoteBase]);

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleCopyBloggerHtml = async (article: Article) => {
    const absImage =
      article.imageUrl && article.imageUrl.startsWith('/')
        ? `${effectiveRemoteBase}${article.imageUrl}`
        : article.imageUrl;
    const htmlParts = [
      absImage
        ? `<figure style="margin:0 0 18px 0;"><img src="${absImage}" alt="${article.title.replace(/"/g, '&quot;')}" style="width:100%;border-radius:12px;" /></figure>`
        : '',
      `<p><strong>${article.excerpt}</strong></p>`,
      ...article.content.map((p) => `<p>${p}</p>`),
      article.pullQuote
        ? `<blockquote style="border-left:4px solid #dc2626;padding:12px 18px;margin:18px 0;background:#f7f8fa;font-style:italic;">"${article.pullQuote}"</blockquote>`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(htmlParts);
      setCopiedArticleId(article.id);
      setTimeout(() => setCopiedArticleId(null), 2200);
    } catch {
      setCopiedArticleId(null);
    }
  };

  const resetEditorForm = () => {
    setEditingArticleId(null);
    setTitle('');
    setCategory('Teknologi');
    setAuthor('Redaksi');
    setImageUrl('');
    setExcerpt('');
    setBodyText('');
    setPullQuote('');
    setSeoTitle('');
    setSeoDescription('');
    setKeywordsText('Berita, Terkini');
    setIsFeaturedInput(false);
  };

  const handleGenerateAiDraft = async () => {
    setAiDraftError(null);
    setAiDraftNotice(null);

    if (!aiPromptTopic.trim() && !aiSourceChannel) {
      setAiDraftError('Isi topik berita atau pilih sumber kanal terlebih dahulu.');
      return;
    }

    setIsGeneratingDraft(true);
    try {
      const response = await fetch('/api/ai-draft-article', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: aiPromptTopic.trim(),
          channel: aiSourceChannel,
        }),
      });
      const rawBody = await response.text();
      let data: {
        error?: string;
        errorCode?: string;
        draft?: {
          title?: string;
          category?: string;
          author?: string;
          imageUrl?: string;
          excerpt?: string;
          paragraphs?: string[];
          pullQuote?: string;
          seoTitle?: string;
          seoDescription?: string;
          keywords?: string[];
        };
        citations?: GroundingCitation[];
      } = {};
      try {
        data = JSON.parse(rawBody) as typeof data;
      } catch {
        data = {};
      }

      if (!response.ok) {
        const msg = (data.error || '').trim();
        if (
          response.status === 429 ||
          data.errorCode === 'RESOURCE_EXHAUSTED' ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.startsWith('{')
        ) {
          throw new Error(
            msg && !msg.startsWith('{')
              ? msg
              : 'Kuota atau batas permintaan Gemini API saat ini telah tercapai (429 RESOURCE_EXHAUSTED). Silakan tunggu beberapa saat sebelum mencoba lagi, atau periksa paket & penagihan API key di Settings > Secrets.'
          );
        }
        throw new Error(msg || 'Gagal mengisi form dengan Generate AI Update News.');
      }

      const draft = data.draft || {};

      if (draft.title) setTitle(draft.title);
      if (draft.category) setCategory(draft.category);
      if (draft.author) setAuthor(draft.author);
      if (draft.imageUrl) setImageUrl(draft.imageUrl);
      if (draft.excerpt) setExcerpt(draft.excerpt);
      if (Array.isArray(draft.paragraphs) && draft.paragraphs.length > 0) {
        setBodyText(draft.paragraphs.join('\n\n'));
      }
      if (draft.pullQuote) setPullQuote(draft.pullQuote);
      if (draft.seoTitle) setSeoTitle(draft.seoTitle);
      if (draft.seoDescription) setSeoDescription(draft.seoDescription);
      if (Array.isArray(draft.keywords) && draft.keywords.length > 0) {
        setKeywordsText(draft.keywords.join(', '));
      }

      const webCitations: GroundingCitation[] = Array.isArray(data.citations) ? data.citations : [];
      setAiDraftCitations(webCitations);
      setAiDraftNotice(
        'Seluruh kolom form berita telah diisi otomatis oleh AI Update News. Silakan tinjau atau langsung terbitkan.'
      );
    } catch (err) {
      const errText =
        err instanceof Error ? err.message : 'Terjadi kendala saat menjalankan AI Update News.';
      setAiDraftError(
        errText.trim().startsWith('{')
          ? 'Kuota atau batas permintaan Gemini API saat ini sedang penuh (429). Silakan tunggu sebentar atau periksa API key di Settings > Secrets.'
          : errText
      );
    } finally {
      setIsGeneratingDraft(false);
    }
  };

  const handleStartEdit = (article: Article) => {
    setEditingArticleId(article.id);
    setTitle(article.title);
    setCategory(article.category);
    setAuthor(article.author);
    setImageUrl(article.imageUrl || '');
    setExcerpt(article.excerpt);
    setBodyText(article.content.join('\n\n'));
    setPullQuote(article.pullQuote || '');
    setSeoTitle(article.seoTitle || '');
    setSeoDescription(article.seoDescription || '');
    setKeywordsText(article.keywords.join(', '));
    setIsFeaturedInput(Boolean(article.isFeatured));
    setPublishNotice(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitArticle = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !bodyText.trim()) return;

    const paragraphs = bodyText
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);

    const cleanTitle = title.trim();
    const cleanExcerpt =
      excerpt.trim() ||
      (paragraphs[0] && paragraphs[0].length > 150
        ? `${paragraphs[0].slice(0, 147)}...`
        : paragraphs[0] || cleanTitle);

    const existing = editingArticleId
      ? articles.find((a) => a.id === editingArticleId)
      : undefined;

    const preparedArticle: Article = {
      id: existing ? existing.id : `custom-${Date.now()}`,
      slug: slugifyTitle(cleanTitle),
      title: cleanTitle,
      excerpt: cleanExcerpt,
      content: paragraphs.length > 0 ? paragraphs : [cleanExcerpt],
      pullQuote: pullQuote.trim() || undefined,
      category: category.trim() || 'Nasional',
      author: author.trim() || 'Redaksi',
      authorRole: existing?.authorRole || 'Redaktur News_ARt',
      publishedAt: existing?.publishedAt || new Date().toISOString(),
      readTimeMinutes: estimateReadTime(paragraphs),
      imageUrl: imageUrl.trim() || existing?.imageUrl,
      imageCaption: existing?.imageCaption,
      isFeatured: isFeaturedInput,
      isTrending: existing?.isTrending ?? true,
      externalUrl: existing?.externalUrl,
      sourceName: existing?.sourceName || siteConfig.siteName,
      seoTitle: seoTitle.trim() || `${cleanTitle} | ${siteConfig.siteName}`,
      seoDescription: seoDescription.trim() || cleanExcerpt,
      keywords: keywordsText
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
    };

    if (existing) {
      onUpdateArticle(preparedArticle);
      setPublishNotice('Perubahan berita berhasil disimpan.');
    } else {
      onAddArticle(preparedArticle);
      setPublishNotice('Berita baru berhasil diterbitkan ke halaman utama.');
    }

    resetEditorForm();
    setTimeout(() => setPublishNotice(null), 3500);
  };

  const handleBlogspotSyncSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!feedUrl.trim()) return;
    await onSyncBlogspot(feedUrl.trim(), syncModeInput);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ siteConfig, articles }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugifyTitle(siteConfig.siteName)}-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadBloggerPostsXml = () => {
    const atomXml = generateBloggerPostsImportXml(articles, siteConfig);
    const blob = new Blob([atomXml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugifyTitle(siteConfig.siteName)}-postingan-blogger.xml`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadSampleJson = () => {
    setJsonNotice(null);
    const sample = [
      {
        title: 'Tren Baru K-Pop & Ekonomi Kreatif Anak Muda di Asia Tenggara',
        category: 'Hiburan',
        author: 'Redaksi Gen Z',
        imageUrl: '/src/assets/images/news_sustainable_coffee_1796480566554.jpg',
        excerpt:
          'Kolaborasi musik digital dan komunitas penggemar mendorong pertumbuhan merchandise serta konser interaktif.',
        content: [
          'Komunitas penggemar generasi muda kini menjadi penggerak utama ekosistem kreatif digital di Asia Tenggara, mulai dari proyek amal hingga konten editorial mandiri.',
          'Berbagai pengelola blog dan portal berita turut menyesuaikan format penyajian yang lebih visual, cepat dibaca, dan ramah perangkat seluler.',
        ],
        pullQuote:
          'Kreativitas komunitas digital membuka peluang ekonomi baru bagi penulis muda dan pengelola media.',
        keywords: ['Gen Z', 'Hiburan', 'Ekonomi Kreatif'],
      },
    ];
    setJsonInput(JSON.stringify(sample, null, 2));
  };

  const handleUploadJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setJsonNotice(null);
    try {
      const text = await file.text();
      setJsonInput(text);
      setJsonNotice(`File "${file.name}" siap diimpor. Klik tombol Impor JSON untuk memproses.`);
    } catch {
      setJsonNotice('Gagal membaca file JSON tersebut.');
    } finally {
      e.target.value = '';
    }
  };

  const normalizeImportedJsonArticles = (parsed: unknown): Article[] => {
    const obj = parsed as {
      articles?: unknown[];
      feed?: {
        entry?: Array<{
          title?: { $t?: string };
          content?: { $t?: string };
          summary?: { $t?: string };
          published?: { $t?: string };
          author?: Array<{ name?: { $t?: string } }>;
          category?: Array<{ term?: string }>;
          media$thumbnail?: { url?: string };
        }>;
      };
    };

    if (obj?.feed?.entry && Array.isArray(obj.feed.entry)) {
      return obj.feed.entry.map((entry, idx) => {
        const titleText = entry.title?.$t?.trim() || `Artikel Blogger ${idx + 1}`;
        const rawHtml = entry.content?.$t || entry.summary?.$t || '';
        const plain = rawHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        const paragraphs = plain ? [plain] : [titleText];
        const categoryName = entry.category?.[0]?.term?.trim() || 'Nasional';
        return {
          id: `json-imp-${Date.now()}-${idx}`,
          slug: slugifyTitle(titleText),
          title: titleText,
          excerpt: plain.length > 155 ? `${plain.slice(0, 152)}...` : plain || titleText,
          content: paragraphs,
          category: categoryName,
          author: entry.author?.[0]?.name?.$t?.trim() || 'Redaksi',
          publishedAt: entry.published?.$t || new Date().toISOString(),
          readTimeMinutes: estimateReadTime(paragraphs),
          imageUrl: entry.media$thumbnail?.url?.replace(/\/s\d+(-c)?\//, '/s800/'),
          sourceName: siteConfig.siteName,
          seoTitle: `${titleText} | ${siteConfig.siteName}`,
          seoDescription: plain.slice(0, 155) || titleText,
          keywords: [categoryName, 'Blogger'],
        };
      });
    }

    const rawList = Array.isArray(parsed) ? parsed : Array.isArray(obj?.articles) ? obj.articles : [];
    return rawList
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => {
        const titleText =
          typeof item.title === 'string' && item.title.trim()
            ? item.title.trim()
            : `Artikel Impor ${idx + 1}`;
        const rawContent = item.content ?? item.paragraphs ?? item.body ?? item.text;
        const paragraphs = Array.isArray(rawContent)
          ? rawContent.map((p) => String(p).trim()).filter(Boolean)
          : typeof rawContent === 'string' && rawContent.trim()
            ? rawContent
                .split(/\n+/)
                .map((p) => p.trim())
                .filter(Boolean)
            : [typeof item.excerpt === 'string' && item.excerpt.trim() ? item.excerpt.trim() : titleText];

        const excerptText =
          typeof item.excerpt === 'string' && item.excerpt.trim()
            ? item.excerpt.trim()
            : paragraphs[0].length > 155
              ? `${paragraphs[0].slice(0, 152)}...`
              : paragraphs[0];

        const categoryName =
          typeof item.category === 'string' && item.category.trim() ? item.category.trim() : 'Nasional';
        const authorName =
          typeof item.author === 'string' && item.author.trim() ? item.author.trim() : 'Redaksi';

        return {
          id:
            typeof item.id === 'string' && item.id.trim()
              ? item.id.trim()
              : `json-imp-${Date.now()}-${idx}`,
          slug:
            typeof item.slug === 'string' && item.slug.trim()
              ? item.slug.trim()
              : slugifyTitle(titleText),
          title: titleText,
          excerpt: excerptText,
          content: paragraphs,
          pullQuote: typeof item.pullQuote === 'string' ? item.pullQuote.trim() || undefined : undefined,
          category: categoryName,
          author: authorName,
          authorRole: typeof item.authorRole === 'string' ? item.authorRole : 'Kontributor',
          publishedAt:
            typeof item.publishedAt === 'string' && !Number.isNaN(Date.parse(item.publishedAt))
              ? item.publishedAt
              : new Date().toISOString(),
          readTimeMinutes:
            typeof item.readTimeMinutes === 'number' && item.readTimeMinutes > 0
              ? item.readTimeMinutes
              : estimateReadTime(paragraphs),
          imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl.trim() || undefined : undefined,
          externalUrl:
            typeof item.externalUrl === 'string' ? item.externalUrl.trim() || undefined : undefined,
          isFeatured: Boolean(item.isFeatured),
          isTrending: item.isTrending !== undefined ? Boolean(item.isTrending) : true,
          sourceName:
            typeof item.sourceName === 'string' ? item.sourceName : siteConfig.siteName,
          seoTitle:
            typeof item.seoTitle === 'string' && item.seoTitle.trim()
              ? item.seoTitle.trim()
              : `${titleText} | ${siteConfig.siteName}`,
          seoDescription:
            typeof item.seoDescription === 'string' && item.seoDescription.trim()
              ? item.seoDescription.trim()
              : excerptText,
          keywords: Array.isArray(item.keywords)
            ? item.keywords.map((k) => String(k).trim()).filter(Boolean)
            : [categoryName, 'Berita'],
        };
      });
  };

  const handleImportJson = () => {
    setJsonNotice(null);
    if (!jsonInput.trim()) {
      setJsonNotice('Tempel teks JSON atau unggah file .json terlebih dahulu.');
      return;
    }
    try {
      const parsed = JSON.parse(jsonInput) as { siteConfig?: Partial<SiteConfig> };
      const normalizedArticles = normalizeImportedJsonArticles(parsed);
      if (normalizedArticles.length === 0) {
        setJsonNotice(
          'Format JSON tidak berisi daftar artikel yang valid. Klik "Muat Contoh JSON" untuk melihat formatnya.'
        );
        return;
      }
      onMergeFeedArticles(normalizedArticles, '');
      if (parsed && !Array.isArray(parsed) && parsed.siteConfig) {
        const nextCfg = { ...siteConfig, ...parsed.siteConfig };
        if (
          !nextCfg.connectedFeedUrl ||
          !/^https?:\/\//i.test(nextCfg.connectedFeedUrl.trim())
        ) {
          nextCfg.connectedFeedUrl = siteConfig.connectedFeedUrl;
        }
        onUpdateConfig(nextCfg);
      }
      setJsonInput('');
      setJsonNotice(
        `${normalizedArticles.length} artikel dari JSON berhasil digabungkan & otomatis dikirim ke Remote Server AI Studio. Anda juga bisa mengunduh XML Postingan Blogger untuk diimpor ke Setelan Blogger.`
      );
    } catch {
      setJsonNotice('Teks JSON tidak valid. Periksa kembali tanda kurung kurawal { } dan tanda kutip.');
    }
  };

  const handleCopyXml = async () => {
    try {
      await navigator.clipboard.writeText(bloggerXml);
      setCopiedXml(true);
      setTimeout(() => setCopiedXml(false), 2500);
    } catch {
      setCopiedXml(false);
    }
  };

  const handleDownloadXml = () => {
    const blob = new Blob([bloggerXml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugifyTitle(siteConfig.siteName)}-blogger-template.xml`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const normalizedBlogspotOrigin = useMemo(() => {
    const raw = (siteConfig.connectedFeedUrl || '').trim();
    if (!raw) return '';
    try {
      const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      return u.origin;
    } catch {
      return '';
    }
  }, [siteConfig.connectedFeedUrl]);

  const previewSchema = JSON.stringify(
    buildHomeJsonLd(articles, siteConfig, window.location.origin + window.location.pathname),
    null,
    2
  );

  return (
    <section
      className="mx-auto max-w-[1280px] px-4 py-8 sm:px-5"
      aria-label="Halaman khusus Studio Blogger"
    >
      {/* Top Bar */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-[14px] border border-[var(--np-border)] bg-[var(--np-surface)] p-5 sm:flex-row sm:items-center">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--np-primary)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Preview Web Utama</span>
          </button>
          <h1 className="font-serif text-2xl font-bold text-[var(--np-text)] sm:text-3xl">
            Studio Blogger &amp; Pusat Pengaturan Terintegrasi
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[var(--np-text-muted)]">
            Semua menu dan formulir terpisah untuk menyinkronkan alamat Blogspot Anda, mengedit berita,
            menyamakan tata letak, dan menghasilkan Template XML Blogger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {siteConfig.connectedFeedUrl && (
            <button
              type="button"
              disabled={isSyncingBlogspot}
              onClick={() => onSyncBlogspot(siteConfig.connectedFeedUrl, siteConfig.syncMode)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-4 py-2 text-xs font-semibold text-[var(--np-text)] transition-colors hover:border-[var(--np-primary)] hover:text-[var(--np-primary)] disabled:opacity-60 whitespace-nowrap"
            >
              {isSyncingBlogspot ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>Sinkronkan Blogspot</span>
            </button>
          )}
          {normalizedBlogspotOrigin && (
            <a
              href={normalizedBlogspotOrigin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--np-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--np-primary-dark)] whitespace-nowrap"
            >
              <span>Buka Blogspot</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      {syncNotice && (
        <div
          role={syncNotice.type === 'error' ? 'alert' : 'status'}
          className={`mb-6 rounded-[14px] border px-4 py-3 text-xs font-medium ${
            syncNotice.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
          }`}
        >
          {syncNotice.message}
        </div>
      )}

      {/* Main Dedicated Workspace: Left Menu Navigation + Right Form Area */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
        {/* Left Dedicated Menu */}
        <aside className="space-y-3">
          <nav
            className="flex flex-row gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
            aria-label="Menu Form Studio Blogger"
          >
            {STUDIO_MENU.map(({ id, label, desc, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeTab(id)}
                  className={`flex min-w-[210px] items-start gap-3 rounded-[14px] border p-3.5 text-left transition-all lg:min-w-0 lg:w-full ${
                    isActive
                      ? 'border-[var(--np-primary)] bg-[var(--np-primary)] text-white shadow-sm'
                      : 'border-[var(--np-border)] bg-[var(--np-surface)] text-[var(--np-text)] hover:border-[var(--np-primary)]'
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-[var(--np-primary)]'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold leading-snug">{label}</p>
                    <p
                      className={`mt-0.5 text-[11px] leading-snug ${
                        isActive ? 'text-white/85' : 'text-[var(--np-text-muted)]'
                      }`}
                    >
                      {desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Status Ringkas Sinkronisasi */}
          <div className="hidden rounded-[14px] border border-[var(--np-border)] bg-[var(--np-bg-soft)] p-4 text-xs lg:block">
            <p className="font-bold text-[var(--np-text)]">Status Integrasi Blogger</p>
            <dl className="mt-2.5 space-y-2 text-[var(--np-text-muted)]">
              <div>
                <dt className="text-[11px]">Alamat Blogspot:</dt>
                <dd className="mt-0.5 truncate font-mono text-[11px] font-semibold text-[var(--np-text)]">
                  {siteConfig.connectedFeedUrl || 'Belum dihubungkan'}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt>Auto-Sinkron:</dt>
                <dd className="font-semibold text-[var(--np-text)]">
                  {siteConfig.autoSyncBlogspot ? 'Aktif' : 'Manual'}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt>Total Berita:</dt>
                <dd className="font-mono font-semibold text-[var(--np-text)]">{articles.length}</dd>
              </div>
              {siteConfig.lastBlogspotSyncAt && (
                <div>
                  <dt className="text-[11px]">Sinkron Terakhir:</dt>
                  <dd className="font-semibold text-[var(--np-text)]">
                    {formatIndonesianDate(siteConfig.lastBlogspotSyncAt)}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </aside>

        {/* Right Form Panel */}
        <div className="rounded-[14px] border border-[var(--np-border)] bg-[var(--np-surface)] p-5 sm:p-7">
          {/* TAB 1: BLOGSPOT CONNECTION & AUTO SYNC */}
          {activeTab === 'blogspot' && (
            <div className="space-y-8">
              <div>
                <h2 className="font-serif text-xl font-bold text-[var(--np-text)]">
                  Hubungkan Alamat Blogspot &amp; Sinkronisasi Otomatis
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--np-text-muted)]">
                  Masukkan alamat Blogspot Anda (contoh:{' '}
                  <code className="font-mono">https://namabloganda.blogspot.com</code> atau domain
                  custom Blogger). Berita dari feed Blogspot Anda akan otomatis masuk ke Breaking
                  Ticker, Hero 3-Berita, dan Grid Berita utama.
                </p>

                <form
                  onSubmit={handleBlogspotSyncSubmit}
                  className="mt-5 space-y-4 rounded-[14px] border border-[var(--np-border)] bg-[var(--np-bg-soft)] p-5"
                >
                  <div>
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="blogspot-url-input"
                        className="block text-xs font-bold text-[var(--np-text)]"
                      >
                        Alamat Blogspot / Blogger atau URL Feed RSS *
                      </label>
                      <button
                        type="button"
                        onClick={() => setFeedUrl(DEFAULT_BLOGSPOT_URL)}
                        className="text-[11px] font-semibold text-[var(--np-primary)] hover:underline"
                      >
                        Gunakan {DEFAULT_BLOGSPOT_URL}
                      </button>
                    </div>
                    <input
                      id="blogspot-url-input"
                      type="text"
                      inputMode="url"
                      required
                      value={feedUrl}
                      onChange={(e) => setFeedUrl(e.target.value)}
                      placeholder="https://gen-z-end-hypen.blogspot.com/"
                      className="min-h-[44px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] px-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="sync-mode-select"
                        className="mb-1.5 block text-xs font-bold text-[var(--np-text)]"
                      >
                        Mode Sinkronisasi Berita
                      </label>
                      <select
                        id="sync-mode-select"
                        value={syncModeInput}
                        onChange={(e) => {
                          const mode = e.target.value as 'merge' | 'replace';
                          setSyncModeInput(mode);
                          onUpdateConfig({ ...siteConfig, syncMode: mode });
                        }}
                        className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] px-3 text-xs font-semibold text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                      >
                        <option value="replace">
                          Tampilkan Penuh Berita Blogspot Saya (Ganti Contoh)
                        </option>
                        <option value="merge">
                          Gabungkan Berita Blogspot + Berita Lokal/AI
                        </option>
                      </select>
                    </div>

                    <div className="flex items-end">
                      <label className="flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] px-3.5 text-xs font-semibold text-[var(--np-text)]">
                        <span>Auto-Sinkron Saat Web Dibuka</span>
                        <input
                          type="checkbox"
                          checked={siteConfig.autoSyncBlogspot}
                          onChange={(e) =>
                            onUpdateConfig({ ...siteConfig, autoSyncBlogspot: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#dc2626]"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={isSyncingBlogspot}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--np-primary)] px-6 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--np-primary-dark)] disabled:opacity-60"
                    >
                      {isSyncingBlogspot ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      <span>
                        {isSyncingBlogspot
                          ? 'Menyinkronkan Blogspot...'
                          : 'Simpan & Sinkronkan Dua Arah'}
                      </span>
                    </button>

                    {siteConfig.connectedFeedUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setFeedUrl('');
                          onUpdateConfig({
                            ...siteConfig,
                            connectedFeedUrl: '',
                            connectedBlogId: undefined,
                            connectedBlogTitle: undefined,
                            lastBlogspotSyncAt: undefined,
                          });
                        }}
                        className="min-h-[44px] rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] px-4 py-2 text-xs font-semibold text-[var(--np-text-muted)] hover:text-[var(--np-primary)]"
                      >
                        Putuskan Koneksi Blogspot
                      </button>
                    )}
                  </div>
                </form>
              </div>

              {/* Remote Server AI Studio Bridge untuk Blogspot */}
              <div className="rounded-[14px] border border-[var(--np-primary)]/35 bg-[var(--np-bg-soft)] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Server className="h-4 w-4 text-[var(--np-primary)]" />
                      <h3 className="font-sans text-sm font-extrabold text-[var(--np-text)]">
                        AI Studio sebagai Remote Server Blogspot
                      </h3>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--np-text-muted)]">
                      Pilih cara pemasangan ke{' '}
                      <strong className="text-[var(--np-text)]">
                        {siteConfig.connectedBlogTitle || normalizedBlogspotOrigin || 'Blogspot Anda'}
                      </strong>{' '}
                      di bawah agar berita, kategori, dan tata letak langsung tampil di Blogspot.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isCheckingRemote}
                      onClick={() => void checkRemoteStatus(effectiveRemoteBase)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--np-border)] bg-[var(--np-surface)] px-3 py-1 text-[11px] font-semibold text-[var(--np-text)] hover:border-[var(--np-primary)]"
                    >
                      {isCheckingRemote ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3 w-3" />
                      )}
                      <span>Cek Status URL Publik</span>
                    </button>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold text-white ${
                        remoteDiagnostic?.reachable ? 'bg-emerald-600' : 'bg-amber-600'
                      }`}
                    >
                      {remoteDiagnostic?.reachable ? 'Publik Online' : 'Perlu Widget Mandiri / Deploy'}
                    </span>
                  </div>
                </div>

                {remoteDiagnostic && (
                  <div
                    className={`mt-3 rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${
                      remoteDiagnostic.reachable
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                        : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
                    }`}
                  >
                    <strong>Status URL Remote ({remoteDiagnostic.mode}):</strong>{' '}
                    {remoteDiagnostic.message}
                  </div>
                )}

                <div className="mt-4">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="remote-server-url-input"
                      className="text-xs font-bold text-[var(--np-text)]"
                    >
                      Alamat URL Remote Server AI Studio
                    </label>
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateConfig({ ...siteConfig, remoteServerUrl: DEFAULT_REMOTE_SERVER_URL })
                        }
                        className="font-semibold text-[var(--np-primary)] hover:underline"
                      >
                        Pakai URL Shared Publik (ais-pre)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateConfig({ ...siteConfig, remoteServerUrl: window.location.origin })
                        }
                        className="font-semibold text-[var(--np-accent)] hover:underline"
                      >
                        Pakai Origin Saat Ini
                      </button>
                    </div>
                  </div>
                  <input
                    id="remote-server-url-input"
                    type="text"
                    inputMode="url"
                    value={siteConfig.remoteServerUrl || DEFAULT_REMOTE_SERVER_URL}
                    onChange={(e) =>
                      onUpdateConfig({ ...siteConfig, remoteServerUrl: e.target.value })
                    }
                    className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] px-3.5 font-mono text-xs text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  />
                </div>

                {/* Widget Mandiri (Langsung Jalan di Tema Apapun Tanpa Deploy) */}
                <div className="mt-4 rounded-lg border-2 border-emerald-500/40 bg-[var(--np-surface)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="inline-block rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        Solusi Instan — Langsung Tampil Sekarang
                      </span>
                      <h4 className="mt-1 text-xs font-extrabold text-[var(--np-text)]">
                        Kode Gadget Berita Mandiri (Berfungsi di Tema Contempo &amp; Tanpa Perlu Deploy)
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyText('standalone-gadget', standaloneGadgetHtml)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      {copiedKey === 'standalone-gadget' ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedKey === 'standalone-gadget'
                          ? 'Widget Mandiri Disalin!'
                          : 'Salin Widget Mandiri'}
                      </span>
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--np-text-muted)]">
                    Sudah memuat seluruh berita terbaru + filter kategori (Politik, Ekonomi,
                    Teknologi, Olahraga, Hiburan, Kesehatan) + pembaca artikel di tempat. Tempel
                    di <strong>Blogger → Tata Letak → Tambahkan Gadget → HTML/JavaScript</strong>{' '}
                    (di bagian Utama/Body atau Sidebar, <strong>bukan</strong> di dalam isi Postingan).
                  </p>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[var(--np-text)]">
                        Endpoint JSON Berita (CORS Aktif)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText('json-ep', `${effectiveRemoteBase}/api/remote/posts`)
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--np-primary)] hover:underline"
                      >
                        {copiedKey === 'json-ep' ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedKey === 'json-ep' ? 'Disalin' : 'Salin'}</span>
                      </button>
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-[var(--np-text-muted)]">
                      {effectiveRemoteBase}/api/remote/posts
                    </p>
                  </div>

                  <div className="rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[var(--np-text)]">
                        Endpoint RSS Feed XML Remote
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText('rss-ep', `${effectiveRemoteBase}/api/remote/rss.xml`)
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--np-primary)] hover:underline"
                      >
                        {copiedKey === 'rss-ep' ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedKey === 'rss-ep' ? 'Disalin' : 'Salin'}</span>
                      </button>
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-[var(--np-text-muted)]">
                      {effectiveRemoteBase}/api/remote/rss.xml
                    </p>
                  </div>
                </div>

                <div className="mt-3 rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--np-text)]">
                      Kode Gadget Remote Live (Khusus setelah klik Share/Deploy App AI Studio)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          'widget-code',
                          `<div id="newspulse-remote-portal"></div>\n<script src="${effectiveRemoteBase}/api/remote/widget.js" async="async"></script>`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded bg-[var(--np-primary)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--np-primary-dark)]"
                    >
                      {copiedKey === 'widget-code' ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedKey === 'widget-code' ? 'Kode Disalin!' : 'Salin Kode Widget'}</span>
                    </button>
                  </div>
                  <pre className="mt-2 overflow-x-auto rounded bg-[#0b0f19] p-2.5 font-mono text-[11px] text-slate-200">
{`<div id="newspulse-remote-portal"></div>
<script src="${effectiveRemoteBase}/api/remote/widget.js" async="async"></script>`}
                  </pre>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] p-3.5">
                  <div className="text-xs text-[var(--np-text-muted)]">
                    <strong className="text-[var(--np-text)]">
                      Ingin Tampilan Menu Lengkap (Beranda, Politik, Ekonomi, Teknologi, Olahraga, Hiburan, Kesehatan, Buletin Harian, Tentang, Kontak) di Blogspot?
                    </strong>{' '}
                    Pasang script XML di tab <strong>Template XML Blogger</strong> ke{' '}
                    <strong>Blogger → Tema → Edit HTML</strong> dan impor file dari tombol{' '}
                    <strong>Unduh XML Postingan Blogger</strong>.
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeTab('xml')}
                    className="shrink-0 rounded-lg bg-[var(--np-text)] px-3.5 py-2 text-xs font-semibold text-[var(--np-bg)] hover:opacity-90"
                  >
                    Buka Template XML Blogger
                  </button>
                </div>
              </div>

              {/* System Link Blogger Terintegrasi */}
              {normalizedBlogspotOrigin && (
                <div className="rounded-[14px] border border-[var(--np-border)] p-5">
                  <h3 className="font-sans text-sm font-extrabold text-[var(--np-text)]">
                    Tautan Sistem Blogger Terintegrasi ({siteConfig.connectedBlogTitle || normalizedBlogspotOrigin})
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      { label: 'Beranda Blogspot', href: normalizedBlogspotOrigin },
                      {
                        label: 'JSON Feed Blogspot',
                        href: `${normalizedBlogspotOrigin}/feeds/posts/default?alt=json`,
                      },
                      {
                        label: 'Kelola Postingan Blogger',
                        href: siteConfig.connectedBlogId
                          ? `https://www.blogger.com/blog/posts/${siteConfig.connectedBlogId}`
                          : 'https://www.blogger.com/',
                      },
                      {
                        label: 'Edit HTML Tema XML',
                        href: siteConfig.connectedBlogId
                          ? `https://www.blogger.com/blog/themes/edit/${siteConfig.connectedBlogId}`
                          : 'https://www.blogger.com/',
                      },
                    ].map((linkItem) => (
                      <a
                        key={linkItem.label}
                        href={linkItem.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--np-text)] transition-colors hover:border-[var(--np-primary)] hover:text-[var(--np-primary)]"
                      >
                        <span>{linkItem.label}</span>
                        <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Backup JSON Export/Import & Blogger Import Guide */}
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="rounded-[14px] border border-[var(--np-border)] p-5">
                    <h4 className="font-sans text-sm font-extrabold text-[var(--np-text)]">
                      Ekspor Data (JSON) &amp; Konten Postingan Blogger (.xml)
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--np-text-muted)]">
                      Unduh paket cadangan JSON atau ekspor seluruh berita menjadi file Atom XML
                      khusus untuk menu <strong>Blogger → Setelan → Impor Konten</strong>.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={handleExportJson}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-4 py-2 text-xs font-semibold text-[var(--np-text)] transition-colors hover:border-[var(--np-primary)] hover:text-[var(--np-primary)]"
                      >
                        <Download className="h-4 w-4" />
                        <span>Unduh Paket JSON</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadBloggerPostsXml}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[var(--np-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--np-primary-dark)]"
                      >
                        <Download className="h-4 w-4" />
                        <span>Unduh XML Postingan Blogger</span>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-[14px] border border-[var(--np-border)] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-sans text-sm font-extrabold text-[var(--np-text)]">
                        Impor Artikel dari JSON
                      </h4>
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <label className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[var(--np-primary)] hover:underline">
                          <Upload className="h-3 w-3" />
                          <span>Unggah .json</span>
                          <input
                            type="file"
                            accept=".json,application/json"
                            onChange={handleUploadJsonFile}
                            className="sr-only"
                          />
                        </label>
                        <span className="text-[var(--np-border)]" aria-hidden="true">
                          |
                        </span>
                        <button
                          type="button"
                          onClick={handleLoadSampleJson}
                          className="font-semibold text-[var(--np-accent)] hover:underline"
                        >
                          Muat Contoh JSON
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={4}
                      value={jsonInput}
                      onChange={(e) => setJsonInput(e.target.value)}
                      placeholder='Tempel array JSON, format {"articles": [...]}, atau Blogger JSON Feed di sini...'
                      className="mt-2.5 w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] p-2.5 font-mono text-xs text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                    />
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleImportJson}
                        className="min-h-[38px] rounded-lg bg-[var(--np-text)] px-4 py-1.5 text-xs font-semibold text-[var(--np-bg)] transition-opacity hover:opacity-90"
                      >
                        Impor JSON
                      </button>
                      {jsonNotice && (
                        <span className="text-xs leading-relaxed text-emerald-700 dark:text-emerald-300">
                          {jsonNotice}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Panduan Lengkap Pemasangan Artikel JSON ke Blogger */}
                <div className="rounded-[14px] border border-[var(--np-border)] bg-[var(--np-bg-soft)] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-sans text-sm font-extrabold text-[var(--np-text)]">
                      Petunjuk Pemasangan Artikel dari JSON ke Blogger Anda
                    </h4>
                    <a
                      href={
                        siteConfig.connectedBlogId
                          ? `https://www.blogger.com/blog/settings/other/${siteConfig.connectedBlogId}`
                          : 'https://www.blogger.com/'
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--np-primary)] hover:underline"
                    >
                      <span>Buka Menu Setelan Impor Konten Blogger</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>

                  <ol className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--np-text-muted)]">
                    <li>
                      <strong className="text-[var(--np-text)]">1. Impor JSON di Sini:</strong>{' '}
                      Klik <em>Unggah .json</em> atau tempel teks JSON artikel Anda (boleh klik{' '}
                      <em>Muat Contoh JSON</em> sebagai patokan), lalu tekan{' '}
                      <strong>Impor JSON</strong>. Artikel otomatis masuk ke portal News_ARt dan
                      Remote Server AI Studio.
                    </li>
                    <li>
                      <strong className="text-[var(--np-text)]">
                        2. Cara Otomatis (Via Widget JS / Template XML):
                      </strong>{' '}
                      Jika Blogspot Anda sudah memasang <em>Kode Gadget HTML/JavaScript</em> di
                      menu <strong>Blogger → Tata Letak</strong> atau memakai skrip di tab{' '}
                      <strong>Template XML Blogger</strong>, semua artikel JSON tadi{' '}
                      <strong>langsung tampil otomatis</strong> di Blogspot Anda tanpa langkah
                      tambahan.
                    </li>
                    <li>
                      <strong className="text-[var(--np-text)]">
                        3. Cara Permanen (Masuk Sebagai Postingan Asli Blogger):
                      </strong>{' '}
                      Klik tombol <strong>Unduh XML Postingan Blogger</strong> di sebelah kiri atas,
                      lalu buka dashboard Blogger Anda → <strong>Setelan → Kelola Blog → Impor Konten</strong>{' '}
                      dan unggah file <code className="font-mono">.xml</code> tersebut agar seluruh
                      artikel JSON terbit menjadi postingan asli di daftar pos Blogspot.
                    </li>
                  </ol>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CREATE & EDIT ARTICLES */}
          {activeTab === 'berita' && (
            <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
              <form onSubmit={handleSubmitArticle} className="space-y-4 xl:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--np-border)] pb-3">
                  <h2 className="font-serif text-xl font-bold text-[var(--np-text)]">
                    {editingArticleId ? 'Edit Berita Terpilih' : 'Tulis Berita Baru'}
                  </h2>
                  {editingArticleId && (
                    <button
                      type="button"
                      onClick={resetEditorForm}
                      className="text-xs font-semibold text-[var(--np-primary)] hover:underline"
                    >
                      + Beralih ke Berita Baru
                    </button>
                  )}
                </div>

                {/* Menu Tambahan: Generate AI Update News (Auto-Isi Seluruh Form) */}
                <div className="rounded-[14px] border border-[var(--np-primary)]/35 bg-[var(--np-bg-soft)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[var(--np-primary)]" aria-hidden="true" />
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--np-primary)]">
                        Menu Tambahan: Generate AI Update News
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--np-text-muted)]">
                      Isi otomatis seluruh kolom form di bawah
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <label htmlFor="ai-draft-channel" className="sr-only">
                        Sumber Kanal Berita
                      </label>
                      <select
                        id="ai-draft-channel"
                        value={aiSourceChannel}
                        onChange={(e) => setAiSourceChannel(e.target.value)}
                        className="min-h-[40px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] px-3 text-xs font-semibold text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                      >
                        <option value="">Semua Kanal Umum</option>
                        {INTEGRATED_CHANNELS.map((ch) => (
                          <option key={ch.id} value={ch.name}>
                            {ch.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-7">
                      <label htmlFor="ai-draft-topic" className="sr-only">
                        Topik atau kata kunci berita
                      </label>
                      <input
                        id="ai-draft-topic"
                        type="text"
                        value={aiPromptTopic}
                        onChange={(e) => setAiPromptTopic(e.target.value)}
                        placeholder="Topik berita terbaru (opsional, misal: Transportasi, Ekonomi...)"
                        className="min-h-[40px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] px-3 text-xs text-[var(--np-text)] placeholder:text-[var(--np-text-muted)] focus:border-[var(--np-primary)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={isGeneratingDraft}
                      onClick={handleGenerateAiDraft}
                      className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[var(--np-primary)] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--np-primary-dark)] disabled:opacity-60"
                    >
                      {isGeneratingDraft ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {isGeneratingDraft
                          ? 'Mengisi Form Berita dengan AI...'
                          : 'Generate AI Update News (Isi Form)'}
                      </span>
                    </button>

                    {aiDraftCitations.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--np-text-muted)]">
                        <span>Rujukan:</span>
                        {aiDraftCitations.slice(0, 2).map((cite, idx) => (
                          <a
                            key={`${cite.uri}-${idx}`}
                            href={cite.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-[var(--np-accent)] hover:underline"
                          >
                            <span className="max-w-[130px] truncate">{cite.title}</span>
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>

                  {aiDraftError && (
                    <p
                      role="alert"
                      className="mt-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                    >
                      {aiDraftError}
                    </p>
                  )}

                  {aiDraftNotice && !aiDraftError && (
                    <p className="mt-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                      {aiDraftNotice}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                    Judul Artikel *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Inovasi Transportasi Cerdas di Kota Sekunder"
                    className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                      Kategori
                    </label>
                    <input
                      type="text"
                      list="newspulse-categories-list"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      placeholder="Politik, Ekonomi, Teknologi..."
                      className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                    />
                    <datalist id="newspulse-categories-list">
                      {NEWSPULSE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                      Nama Penulis
                    </label>
                    <input
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                    URL Gambar Utama (Opsional)
                  </label>
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... atau /src/assets/images/..."
                    className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                    Ringkasan Singkat (Tampil di Kartu Grid)
                  </label>
                  <input
                    type="text"
                    value={excerpt}
                    onChange={(e) => setExcerpt(e.target.value)}
                    placeholder="Ringkasan 1–2 kalimat..."
                    className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                    Isi Berita / Paragraf *
                  </label>
                  <textarea
                    required
                    rows={6}
                    value={bodyText}
                    onChange={(e) => setBodyText(e.target.value)}
                    placeholder="Tulis isi artikel di sini. Pisahkan paragraf dengan Enter..."
                    className="w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] p-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                    Kutipan Sorotan / Pull Quote (Opsional)
                  </label>
                  <input
                    type="text"
                    value={pullQuote}
                    onChange={(e) => setPullQuote(e.target.value)}
                    placeholder="Kalimat kutipan penting yang disorot di tengah artikel..."
                    className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                      Judul SEO (Opsional)
                    </label>
                    <input
                      type="text"
                      value={seoTitle}
                      onChange={(e) => setSeoTitle(e.target.value)}
                      placeholder="Otomatis dari judul jika kosong"
                      className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                      Kata Kunci (Pisahkan koma)
                    </label>
                    <input
                      type="text"
                      value={keywordsText}
                      onChange={(e) => setKeywordsText(e.target.value)}
                      className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                    Deskripsi SEO (Opsional)
                  </label>
                  <input
                    type="text"
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    placeholder="Otomatis dari ringkasan jika kosong (maksimal 160 karakter)"
                    className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[var(--np-text)]">
                  <input
                    type="checkbox"
                    checked={isFeaturedInput}
                    onChange={(e) => setIsFeaturedInput(e.target.checked)}
                    className="h-4 w-4 accent-[#dc2626]"
                  />
                  <span>Tampilkan di Slot Berita Utama (Hero)</span>
                </label>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="submit"
                    className="min-h-[42px] rounded-lg bg-[var(--np-primary)] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--np-primary-dark)]"
                  >
                    {editingArticleId ? 'Simpan Perubahan Berita' : 'Terbitkan ke News_ARt'}
                  </button>
                  {editingArticleId && (
                    <button
                      type="button"
                      onClick={resetEditorForm}
                      className="min-h-[42px] rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-4 py-2 text-xs font-semibold text-[var(--np-text)]"
                    >
                      Batal Edit
                    </button>
                  )}
                  {publishNotice && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <Check className="h-4 w-4" />
                      {publishNotice}
                    </span>
                  )}
                </div>
              </form>

              {/* Article List for Editing / Managing */}
              <div className="space-y-3 border-t border-[var(--np-border)] pt-6 xl:col-span-5 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-6">
                <div className="flex items-center justify-between">
                  <h3 className="font-sans text-base font-extrabold text-[var(--np-text)]">
                    Kelola Daftar Berita ({articles.length})
                  </h3>
                  <button
                    type="button"
                    onClick={onResetDefaults}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--np-text-muted)] hover:text-[var(--np-primary)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Bawaan</span>
                  </button>
                </div>

                <div className="max-h-[620px] divide-y divide-[var(--np-border)] overflow-y-auto rounded-[14px] border border-[var(--np-border)]">
                  {articles.map((item) => {
                    const isEditingThis = editingArticleId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`flex items-start justify-between gap-2 p-3.5 transition-colors ${
                          isEditingThis ? 'bg-[#dc2626]/5 dark:bg-[#ef4444]/10' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-[var(--np-primary)]">
                            {item.category}
                            {item.isFeatured ? ' · Hero Utama' : ''}
                          </p>
                          <button
                            type="button"
                            onClick={() => onOpenArticle(item)}
                            className="mt-0.5 block truncate text-left text-xs font-semibold text-[var(--np-text)] hover:text-[var(--np-primary)]"
                          >
                            {item.title}
                          </button>
                          <p className="mt-0.5 text-[11px] text-[var(--np-text-muted)]">
                            {item.author} · {formatIndonesianDate(item.publishedAt)}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopyBloggerHtml(item)}
                            title="Salin HTML Siap Tempel ke Blogger"
                            aria-label={`Salin HTML Blogger untuk ${item.title}`}
                            className="rounded p-1.5 text-[var(--np-text-muted)] transition-colors hover:bg-[var(--np-bg-soft)] hover:text-emerald-600"
                          >
                            {copiedArticleId === item.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(item)}
                            title="Edit Berita"
                            aria-label={`Edit ${item.title}`}
                            className="rounded p-1.5 text-[var(--np-text-muted)] transition-colors hover:bg-[var(--np-bg-soft)] hover:text-[var(--np-accent)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSetFeatured(item.id)}
                            title="Toggle Hero Utama"
                            aria-label={`Atur ${item.title} sebagai berita utama`}
                            className={`rounded p-1.5 transition-colors ${
                              item.isFeatured
                                ? 'text-amber-500'
                                : 'text-[var(--np-text-muted)] hover:bg-[var(--np-bg-soft)]'
                            }`}
                          >
                            <Star className={`h-3.5 w-3.5 ${item.isFeatured ? 'fill-current' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteArticle(item.id)}
                            title="Hapus Berita"
                            aria-label={`Hapus ${item.title}`}
                            className="rounded p-1.5 text-[var(--np-text-muted)] transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: LAYOUT & SOCIAL LINKS UNIFIED WITH BLOGGER */}
          {activeTab === 'tataletak' && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-6">
                <div>
                  <h2 className="font-serif text-xl font-bold text-[var(--np-text)]">
                    Tata Letak Halaman &amp; Modul Berita
                  </h2>
                  <p className="mt-1 text-xs text-[var(--np-text-muted)]">
                    Setiap pengaturan di sini langsung diterapkan ke preview web sekaligus ke script
                    Template XML Blogger.
                  </p>
                </div>

                <div className="divide-y divide-[var(--np-border)] rounded-[14px] border border-[var(--np-border)]">
                  {(
                    [
                      ['showBreakingTicker', 'Tampilkan Breaking News Ticker'],
                      ['showHeroLead', 'Tampilkan Hero 3 Berita Utama (2fr 1fr)'],
                      ['showTrendingSidebar', 'Tampilkan Sidebar Populer Minggu Ini'],
                      ['showNewsletterBox', 'Tampilkan Widget Intisari Berita Pagi'],
                      ['showBuletinHub', 'Tampilkan Buletin Harian (7 Kanal + AI)'],
                      ['showReadingProgress', 'Tampilkan Bilah Progres Membaca'],
                      ['showDropCaps', 'Aktifkan Huruf Awal Editorial (Drop Cap)'],
                      ['autoDailyAiUpdate', 'Auto-Update Berita AI Setiap Hari'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex cursor-pointer items-center justify-between px-4 py-3 text-sm"
                    >
                      <span className="text-[var(--np-text)]">{label}</span>
                      <input
                        type="checkbox"
                        checked={siteConfig[key]}
                        onChange={(e) =>
                          onUpdateConfig({ ...siteConfig, [key]: e.target.checked })
                        }
                        className="h-4 w-4 accent-[#dc2626]"
                      />
                    </label>
                  ))}
                </div>

                <div>
                  <label
                    htmlFor="posts-per-page-select"
                    className="mb-1.5 block text-xs font-bold text-[var(--np-text)]"
                  >
                    Jumlah Kartu Berita per Halaman Grid
                  </label>
                  <select
                    id="posts-per-page-select"
                    value={siteConfig.postsPerPage}
                    onChange={(e) =>
                      onUpdateConfig({ ...siteConfig, postsPerPage: Number(e.target.value) })
                    }
                    className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  >
                    <option value={4}>4 Kartu / Halaman</option>
                    <option value={6}>6 Kartu / Halaman (Standar)</option>
                    <option value={8}>8 Kartu / Halaman</option>
                    <option value={10}>10 Kartu / Halaman</option>
                    <option value={12}>12 Kartu / Halaman</option>
                  </select>
                </div>
              </div>

              <div className="space-y-4 lg:col-span-6">
                <div>
                  <h3 className="font-serif text-xl font-bold text-[var(--np-text)]">
                    Link Media Sosial &amp; Sistem Blogger
                  </h3>
                  <p className="mt-1 text-xs text-[var(--np-text-muted)]">
                    Tautan di bawah otomatis menyamakan link tombol <strong>Ikuti Kami</strong> di
                    Sidebar, Footer, dan file Template XML Blogger.
                  </p>
                </div>

                {(
                  [
                    ['facebook', 'URL Halaman Facebook'],
                    ['twitter', 'URL Akun Twitter / X'],
                    ['instagram', 'URL Akun Instagram'],
                    ['youtube', 'URL Kanal YouTube'],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                      {label}
                    </label>
                    <input
                      type="text"
                      inputMode="url"
                      value={siteConfig.socialLinks[field]}
                      onChange={(e) =>
                        onUpdateConfig({
                          ...siteConfig,
                          socialLinks: {
                            ...siteConfig.socialLinks,
                            [field]: e.target.value,
                          },
                        })
                      }
                      placeholder={`https://...`}
                      className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: SEO & SCHEMA.ORG */}
          {activeTab === 'seo' && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-6">
                <h2 className="font-serif text-xl font-bold text-[var(--np-text)]">
                  Identitas Portal &amp; Meta SEO
                </h2>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                    Nama Situs / Portal Blogger
                  </label>
                  <input
                    type="text"
                    value={siteConfig.siteName}
                    onChange={(e) =>
                      onUpdateConfig({ ...siteConfig, siteName: e.target.value })
                    }
                    className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                    Tagline Portal (Tampil di Footer &amp; Template XML)
                  </label>
                  <textarea
                    rows={2}
                    value={siteConfig.tagline}
                    onChange={(e) =>
                      onUpdateConfig({ ...siteConfig, tagline: e.target.value })
                    }
                    className="w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] p-3 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-semibold text-[var(--np-text)]">
                    <span>Deskripsi Meta SEO</span>
                    <span className="font-mono text-[11px] tabular-nums text-[var(--np-text-muted)]">
                      {siteConfig.seoDescription.length}/160 kar
                    </span>
                  </label>
                  <textarea
                    rows={3}
                    value={siteConfig.seoDescription}
                    onChange={(e) =>
                      onUpdateConfig({ ...siteConfig, seoDescription: e.target.value })
                    }
                    className="w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] p-3 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-3 pt-2 text-xs">
                  <a
                    href="/sitemap.xml"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3 py-2 font-semibold text-[var(--np-text)] hover:border-[var(--np-primary)]"
                  >
                    <span>Buka Sitemap.xml</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href="/robots.txt"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3 py-2 font-semibold text-[var(--np-text)] hover:border-[var(--np-primary)]"
                  >
                    <span>Buka Robots.txt</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              <div className="space-y-5 lg:col-span-6">
                <div>
                  <h3 className="font-sans text-sm font-extrabold text-[var(--np-text)]">
                    Pratinjau Cuplikan Pencarian Google (SERP)
                  </h3>
                  <div className="mt-2.5 rounded-[14px] border border-[var(--np-border)] bg-[var(--np-bg-soft)] p-4">
                    <p className="text-xs text-[var(--np-text-muted)]">
                      {normalizedBlogspotOrigin || window.location.origin}
                    </p>
                    <p className="mt-1 text-base font-bold text-[var(--np-accent)]">
                      {siteConfig.siteName} – Portal Berita Terupdate &amp; Terkini
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--np-text-muted)]">
                      {siteConfig.seoDescription}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <Code2 className="h-4 w-4 text-[var(--np-primary)]" />
                    <h3 className="font-sans text-sm font-extrabold text-[var(--np-text)]">
                      Struktur Schema.org JSON-LD Aktif
                    </h3>
                  </div>
                  <pre className="mt-2 max-h-64 overflow-auto rounded-[14px] border border-[var(--np-border)] bg-[#0b0f19] p-4 font-mono text-[11px] leading-relaxed text-slate-200">
                    {previewSchema}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: TEMPLATE XML BLOGGER */}
          {activeTab === 'xml' && (
            <div className="space-y-4">
              <div className="flex flex-col justify-between gap-4 rounded-[14px] border border-[var(--np-border)] bg-[var(--np-bg-soft)] p-5 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-serif text-xl font-bold text-[var(--np-text)]">
                    Script Template XML Blogger ({siteConfig.siteName})
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--np-text-muted)]">
                    XML di bawah otomatis mengikuti seluruh pengaturan Tata Letak, Tautan Sosial,
                    Buletin Harian, dan Identitas yang Anda atur di Studio Blogger. Tempel ke menu{' '}
                    <strong>Blogger → Tema → Edit HTML</strong> atau unggah via <strong>Pulihkan</strong>.
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyXml}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--np-border)] bg-[var(--np-surface)] px-4 py-2 text-xs font-semibold text-[var(--np-text)] transition-colors hover:border-[var(--np-primary)] hover:text-[var(--np-primary)]"
                  >
                    {copiedXml ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>{copiedXml ? 'XML Disalin!' : 'Salin Script XML'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadXml}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--np-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--np-primary-dark)]"
                  >
                    <Download className="h-4 w-4" />
                    <span>Unduh .xml</span>
                  </button>
                </div>
              </div>

              <pre className="max-h-[540px] overflow-auto rounded-[14px] border border-[var(--np-border)] bg-[#0b0f19] p-4 font-mono text-[11px] leading-relaxed text-slate-200">
                {bloggerXml}
              </pre>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
