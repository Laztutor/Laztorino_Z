import { useState, FormEvent } from 'react';
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Rss,
} from 'lucide-react';
import { INTEGRATED_CHANNELS } from '../data/integratedChannels';
import { Article, GroundingCitation } from '../types/news';
import { formatIndonesianDate } from '../utils/formatters';

interface BuletinHarianHubProps {
  autoDailyAiUpdate: boolean;
  lastAutoUpdateDate: string | null;
  onToggleAutoDaily: (enabled: boolean) => void;
  onPublishArticles: (newArticles: Article[]) => void;
  onOpenArticle: (article: Article) => void;
}

export function BuletinHarianHub({
  autoDailyAiUpdate,
  lastAutoUpdateDate,
  onToggleAutoDaily,
  onPublishArticles,
  onOpenArticle,
}: BuletinHarianHubProps) {
  const [selectedChannelIds, setSelectedChannelIds] = useState<string[]>([
    'kompas',
    'cnn-indonesia',
    'detik',
    'politik-indonesia',
  ]);
  const [topicInput, setTopicInput] = useState('');
  const [updateCount, setUpdateCount] = useState<number>(4);
  const [isGenerating, setIsGenerating] = useState(false);
  const [rssLoadingId, setRssLoadingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [generatedUpdates, setGeneratedUpdates] = useState<Article[]>([]);
  const [citations, setCitations] = useState<GroundingCitation[]>([]);
  const [publishedIds, setPublishedIds] = useState<string[]>([]);

  const toggleChannel = (id: string) => {
    setSelectedChannelIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllChannels = () => {
    setSelectedChannelIds(INTEGRATED_CHANNELS.map((c) => c.id));
  };

  const clearChannels = () => {
    setSelectedChannelIds([]);
  };

  const handleGenerateAiNews = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const channelNames = INTEGRATED_CHANNELS.filter((c) =>
      selectedChannelIds.includes(c.id)
    ).map((c) => c.name);

    if (channelNames.length === 0 && !topicInput.trim()) {
      setErrorMessage('Pilih minimal satu kanal berita atau isi kata kunci topik terlebih dahulu.');
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch('/api/ai-news-update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channels: channelNames,
          topic: topicInput.trim(),
          count: updateCount,
        }),
      });

      const rawBody = await response.text();
      let data: {
        error?: string;
        errorCode?: string;
        articles?: Article[];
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
              : 'Kuota atau batas permintaan Gemini API saat ini telah tercapai (429 RESOURCE_EXHAUSTED). Tunggu beberapa saat sebelum mencoba lagi, gunakan tombol RSS langsung pada daftar kanal di samping (tanpa kuota AI), atau periksa paket API key di Settings > Secrets.'
          );
        }
        throw new Error(msg || 'Gagal memperbarui berita dengan AI.');
      }

      const items: Article[] = Array.isArray(data.articles) ? data.articles : [];
      const webCitations: GroundingCitation[] = Array.isArray(data.citations) ? data.citations : [];

      setGeneratedUpdates(items);
      setCitations(webCitations);
      setStatusMessage(
        `${items.length} pembaruan berita terkini berhasil disusun untuk Buletin Harian News_ARt.`
      );
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Terjadi kendala saat menghubungi layanan AI.';
      setErrorMessage(
        errText.trim().startsWith('{')
          ? 'Kuota atau batas permintaan Gemini API saat ini sedang penuh (429). Silakan tunggu sebentar atau gunakan tombol RSS langsung pada daftar kanal.'
          : errText
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePullChannelRss = async (channelId: string, rssUrl: string, channelName: string) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setRssLoadingId(channelId);
    try {
      const res = await fetch(`/api/feed?url=${encodeURIComponent(rssUrl)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Gagal mengambil feed ${channelName}.`);
      }
      const fetched: Article[] = Array.isArray(data.articles) ? data.articles.slice(0, 4) : [];
      if (fetched.length === 0) {
        throw new Error(`Tidak ada item berita ditemukan dari RSS ${channelName}.`);
      }
      setGeneratedUpdates(fetched);
      setCitations([]);
      setStatusMessage(`${fetched.length} berita terbaru dari RSS ${channelName} siap diterbitkan.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menarik RSS kanal.');
    } finally {
      setRssLoadingId(null);
    }
  };

  const handlePublishSingle = (article: Article) => {
    if (publishedIds.includes(article.id)) return;
    onPublishArticles([article]);
    setPublishedIds((prev) => [...prev, article.id]);
  };

  const handlePublishAll = () => {
    const unpublished = generatedUpdates.filter((a) => !publishedIds.includes(a.id));
    if (unpublished.length === 0) return;
    onPublishArticles(unpublished);
    setPublishedIds((prev) => [...prev, ...unpublished.map((a) => a.id)]);
    setStatusMessage(
      `${unpublished.length} artikel berhasil diterbitkan ke Breaking Ticker, Hero, dan Grid Berita.`
    );
  };

  return (
    <section
      id="buletin-harian"
      className="mx-auto max-w-[1280px] px-4 py-10 sm:px-5"
      aria-label="Buletin Harian dan Generator AI News Update"
    >
      <div className="border-t-2 border-[var(--np-border)] pt-10">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex items-start gap-3">
            <span className="mt-1 h-8 w-1 rounded-sm bg-[var(--np-primary)] shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold tracking-wider uppercase text-[var(--np-primary)]">
                Buletin Harian Terintegrasi
              </p>
              <h2 className="mt-1 font-sans text-2xl font-extrabold text-[var(--np-text)]">
                Kanal Berita Nasional, Dunia &amp; AI News Update Harian
              </h2>
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--np-text)]">
            <input
              type="checkbox"
              checked={autoDailyAiUpdate}
              onChange={(e) => onToggleAutoDaily(e.target.checked)}
              className="h-4 w-4 accent-[#dc2626]"
            />
            <span>Auto-Update Berita Setiap Hari</span>
            {lastAutoUpdateDate && (
              <span className="font-mono text-[11px] font-normal text-[var(--np-text-muted)]">
                ({lastAutoUpdateDate})
              </span>
            )}
          </label>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: 7 Integrated News & Social Links */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[14px] border border-[var(--np-border)] bg-[var(--np-surface)]">
              <div className="flex items-center justify-between border-b border-[var(--np-border)] px-5 py-4">
                <h3 className="font-sans text-base font-extrabold text-[var(--np-text)]">
                  Link Portal &amp; Kanal Terintegrasi
                </h3>
                <span className="rounded-full bg-[var(--np-bg-soft)] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--np-text-muted)]">
                  {INTEGRATED_CHANNELS.length} kanal
                </span>
              </div>

              <div className="divide-y divide-[var(--np-border)]">
                {INTEGRATED_CHANNELS.map((channel, idx) => {
                  const isChecked = selectedChannelIds.includes(channel.id);
                  const isPulling = rssLoadingId === channel.id;

                  return (
                    <div
                      key={channel.id}
                      className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[var(--np-bg-soft)] sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="pt-0.5 font-serif text-lg font-black tabular-nums text-[var(--np-primary)] opacity-50">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--np-text-muted)]">
                            <span className="font-bold text-[var(--np-primary)]">
                              {channel.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[11px]">{channel.domainLabel}</span>
                          </div>
                          <a
                            href={channel.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1.5 font-sans text-[15px] font-bold text-[var(--np-text)] transition-colors hover:text-[var(--np-primary)]"
                          >
                            <span>{channel.name}</span>
                            <ExternalLink className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                          </a>
                          <p className="mt-0.5 text-xs leading-relaxed text-[var(--np-text-muted)]">
                            {channel.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 pl-7 sm:pl-0">
                        {channel.rssUrl && (
                          <button
                            type="button"
                            disabled={isPulling}
                            onClick={() =>
                              handlePullChannelRss(channel.id, channel.rssUrl!, channel.name)
                            }
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--np-text)] transition-colors hover:border-[var(--np-primary)] hover:text-[var(--np-primary)] disabled:opacity-60 whitespace-nowrap shrink-0"
                            title={`Ambil RSS langsung dari ${channel.name}`}
                          >
                            {isPulling ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Rss className="h-3.5 w-3.5" />
                            )}
                            <span>RSS</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => toggleChannel(channel.id)}
                          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            isChecked
                              ? 'border-[var(--np-primary)] bg-[var(--np-primary)] text-white'
                              : 'border-[var(--np-border)] bg-[var(--np-surface)] text-[var(--np-text-muted)] hover:border-[var(--np-primary)] hover:text-[var(--np-primary)]'
                          }`}
                          aria-pressed={isChecked}
                        >
                          {isChecked && <Check className="h-3.5 w-3.5" />}
                          <span>{isChecked ? 'Dipilih' : 'Pilih'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Generate AI News Update Form & Output */}
          <div className="space-y-6 lg:col-span-6">
            <form
              onSubmit={handleGenerateAiNews}
              className="rounded-[14px] border border-[var(--np-border)] bg-[var(--np-surface)] p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--np-border)] pb-4">
                <div>
                  <h3 className="font-sans text-base font-extrabold text-[var(--np-text)]">
                    Generate AI News Update
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--np-text-muted)]">
                    Rangkum berita terkini dari kanal terpilih dan terbitkan langsung ke Blogger &amp; Grid.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={selectAllChannels}
                    className="font-semibold text-[var(--np-primary)] hover:underline"
                  >
                    Pilih Semua
                  </button>
                  <span className="text-[var(--np-border)]" aria-hidden="true">
                    /
                  </span>
                  <button
                    type="button"
                    onClick={clearChannels}
                    className="font-medium text-[var(--np-text-muted)] hover:text-[var(--np-text)]"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <span className="mb-2 block text-xs font-semibold text-[var(--np-text)]">
                  Sumber Kanal Aktif ({selectedChannelIds.length} dipilih)
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {INTEGRATED_CHANNELS.map((channel) => {
                    const checked = selectedChannelIds.includes(channel.id);
                    return (
                      <label
                        key={channel.id}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                          checked
                            ? 'border-[var(--np-primary)] bg-[#dc2626]/5 text-[var(--np-text)] dark:bg-[#ef4444]/10'
                            : 'border-[var(--np-border)] bg-[var(--np-bg-soft)] text-[var(--np-text-muted)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleChannel(channel.id)}
                          className="h-4 w-4 accent-[#dc2626]"
                        />
                        <span className="truncate">{channel.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-8">
                  <label
                    htmlFor="ai-news-topic"
                    className="mb-1 block text-xs font-semibold text-[var(--np-text)]"
                  >
                    Fokus Topik / Kata Kunci (Opsional)
                  </label>
                  <input
                    id="ai-news-topic"
                    type="text"
                    value={topicInput}
                    onChange={(e) => setTopicInput(e.target.value)}
                    placeholder="Misal: Politik Nasional, Liga Champions, Tren X..."
                    className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] placeholder:text-[var(--np-text-muted)] focus:border-[var(--np-primary)] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label
                    htmlFor="ai-news-count"
                    className="mb-1 block text-xs font-semibold text-[var(--np-text)]"
                  >
                    Jumlah Berita
                  </label>
                  <select
                    id="ai-news-count"
                    value={updateCount}
                    onChange={(e) => setUpdateCount(Number(e.target.value))}
                    className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  >
                    <option value={3}>3 Berita</option>
                    <option value={4}>4 Berita</option>
                    <option value={5}>5 Berita</option>
                    <option value={6}>6 Berita</option>
                  </select>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="submit"
                  disabled={isGenerating}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--np-primary)] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--np-primary-dark)] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {isGenerating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  <span>
                    {isGenerating ? 'Menyusun Berita Terkini...' : 'Generate AI News Update'}
                  </span>
                </button>

                {generatedUpdates.length > 0 && (
                  <button
                    type="button"
                    onClick={handlePublishAll}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--np-text)] transition-colors hover:border-[var(--np-primary)] hover:text-[var(--np-primary)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Terbitkan Semua ke Grid</span>
                  </button>
                )}
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs leading-relaxed text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                >
                  {errorMessage}
                </div>
              )}

              {statusMessage && !errorMessage && (
                <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs leading-relaxed text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                  {statusMessage}
                </div>
              )}
            </form>

            {generatedUpdates.length > 0 && (
              <div className="overflow-hidden rounded-[14px] border border-[var(--np-border)] bg-[var(--np-surface)]">
                <div className="flex items-center justify-between border-b border-[var(--np-border)] px-5 py-3.5">
                  <h4 className="font-sans text-sm font-extrabold text-[var(--np-text)]">
                    Hasil Pembaruan Berita ({generatedUpdates.length})
                  </h4>
                  <span className="text-xs text-[var(--np-text-muted)]">
                    Siap dibaca atau diterbitkan
                  </span>
                </div>

                <div className="divide-y divide-[var(--np-border)]">
                  {generatedUpdates.map((item) => {
                    const isPublished = publishedIds.includes(item.id);
                    return (
                      <article key={item.id} className="p-5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--np-text-muted)]">
                          <span className="font-bold text-[var(--np-primary)]">
                            {item.sourceName || item.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <time dateTime={item.publishedAt}>
                            {formatIndonesianDate(item.publishedAt)}
                          </time>
                        </div>

                        <h5 className="mt-1.5 font-sans text-base font-bold leading-snug text-[var(--np-text)]">
                          <button
                            type="button"
                            onClick={() => onOpenArticle(item)}
                            className="text-left transition-colors hover:text-[var(--np-primary)]"
                          >
                            {item.title}
                          </button>
                        </h5>

                        <p className="mt-1.5 text-sm leading-relaxed text-[var(--np-text-muted)]">
                          {item.excerpt}
                        </p>

                        <div className="mt-3.5 flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onOpenArticle(item)}
                            className="inline-flex min-h-[34px] items-center gap-1 text-xs font-semibold text-[var(--np-primary)] hover:underline"
                          >
                            <span>Baca Ringkasan Lengkap</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handlePublishSingle(item)}
                            disabled={isPublished}
                            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                              isPublished
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'border-[var(--np-border)] bg-[var(--np-bg-soft)] text-[var(--np-text)] hover:border-[var(--np-primary)] hover:text-[var(--np-primary)]'
                            }`}
                          >
                            {isPublished ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>Terbit di Grid</span>
                              </>
                            ) : (
                              <>
                                <Plus className="h-3.5 w-3.5" />
                                <span>Terbitkan ke Grid</span>
                              </>
                            )}
                          </button>

                          {item.externalUrl && (
                            <a
                              href={item.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[34px] items-center gap-1 text-xs text-[var(--np-text-muted)] hover:text-[var(--np-text)]"
                            >
                              <span>Sumber</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                {citations.length > 0 && (
                  <div className="border-t border-[var(--np-border)] bg-[var(--np-bg-soft)] px-5 py-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--np-text-muted)]">
                      Rujukan Web Terverifikasi
                    </p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                      {citations.map((cite, idx) => (
                        <a
                          key={`${cite.uri}-${idx}`}
                          href={cite.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--np-accent)] hover:underline"
                        >
                          <span className="max-w-[200px] truncate">{cite.title}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
