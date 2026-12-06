import { useState, FormEvent } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { StaticPageId } from '../types/news';

interface StaticPageViewProps {
  pageId: StaticPageId;
  siteName: string;
  onBack: () => void;
}

export function StaticPageView({ pageId, siteName, onBack }: StaticPageViewProps) {
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [messageText, setMessageText] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmitContact = (e: FormEvent) => {
    e.preventDefault();
    if (!senderName.trim() || !senderEmail.trim() || !messageText.trim()) return;
    setSubmitted(true);
    setSenderName('');
    setSenderEmail('');
    setMessageText('');
  };

  const titles: Record<StaticPageId, string> = {
    tentang: `Tentang ${siteName}`,
    kontak: `Hubungi Redaksi ${siteName}`,
    privasi: 'Kebijakan Privasi',
    disclaimer: 'Disclaimer Redaksi',
  };

  return (
    <section className="mx-auto max-w-[820px] px-4 py-10 sm:px-5">
      <div className="mb-8 border-b border-[var(--np-border)] pb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[38px] items-center gap-2 text-sm font-semibold text-[var(--np-text-muted)] transition-colors hover:text-[var(--np-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Beranda</span>
        </button>
      </div>

      <article className="rounded-[14px] border border-[var(--np-border)] bg-[var(--np-surface)] p-6 sm:p-8">
        <header className="mb-6 text-center">
          <span className="mb-3 inline-block rounded-full bg-[var(--np-primary)] px-3.5 py-1 text-xs font-bold tracking-wider uppercase text-white">
            Informasi Resmi
          </span>
          <h1 className="font-serif text-3xl font-bold text-[var(--np-text)]">{titles[pageId]}</h1>
        </header>

        {pageId === 'tentang' && (
          <div className="space-y-4 text-[16px] leading-[1.8] text-[var(--np-text)]">
            <p>
              <strong>{siteName}</strong> adalah portal berita dan platform blog editorial modern yang
              menggabungkan kecepatan informasi terkini dengan tata letak bersih, responsif, mode gelap
              nyaman mata, serta struktur SEO terukur.
            </p>
            <p>
              Dilengkapi modul <strong>Buletin Harian &amp; AI News Update</strong>, redaksi dan
              pengelola blog Blogger dapat memantau kanal berita nasional, olahraga dunia, serta tren
              media sosial (Kompas, CNN Indonesia, Detik.com, Politik, Sport Center, Twitter/X, dan
              TikTok) lalu menerbitkannya ke halaman utama maupun mengekspor template XML Blogger secara
              langsung.
            </p>
          </div>
        )}

        {pageId === 'privasi' && (
          <div className="space-y-4 text-[16px] leading-[1.8] text-[var(--np-text)]">
            <p>
              Privasi pembaca adalah prioritas kami. {siteName} menyimpan preferensi tampilan (seperti
              mode terang/gelap, artikel tersimpan, dan komentar lokal) langsung di peramban Anda tanpa
              skrip pelacak iklan pihak ketiga yang membebani perangkat.
            </p>
            <p>
              Alamat surel yang dimasukkan pada formulir Intisari Berita Pagi hanya digunakan untuk
              preferensi langganan buletin harian dan tidak diperjualbelikan kepada pihak eksternal.
            </p>
          </div>
        )}

        {pageId === 'disclaimer' && (
          <div className="space-y-4 text-[16px] leading-[1.8] text-[var(--np-text)]">
            <p>
              Seluruh informasi dan ringkasan berita di {siteName} disajikan untuk tujuan edukasi dan
              informasi publik. Rujukan dari kanal eksternal melalui Buletin Harian maupun Feed RSS
              selalu menyertakan atribusi serta tautan sumber asli agar pembaca dapat memverifikasi
              berita secara langsung.
            </p>
          </div>
        )}

        {pageId === 'kontak' && (
          <div className="space-y-5">
            <p className="text-[15px] leading-relaxed text-[var(--np-text-muted)]">
              Punya masukan redaksi, siaran pers, atau pertanyaan integrasi Blogger XML? Kirimkan pesan
              melalui formulir di bawah ini.
            </p>

            {submitted ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                <div className="flex items-center gap-2 font-semibold">
                  <Check className="h-4 w-4" />
                  <span>Pesan Terkirim</span>
                </div>
                <p className="mt-1 text-xs">
                  Terima kasih telah menghubungi redaksi {siteName}. Tim kami akan meninjau pesan Anda.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitContact} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Nama Anda"
                    className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                    Alamat Email
                  </label>
                  <input
                    type="email"
                    required
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    placeholder="emailanda@gmail.com"
                    className="min-h-[42px] w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] px-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--np-text)]">
                    Pesan / Masukan
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Tulis pesan Anda..."
                    className="w-full rounded-lg border border-[var(--np-border)] bg-[var(--np-bg-soft)] p-3.5 text-sm text-[var(--np-text)] focus:border-[var(--np-primary)] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[42px] rounded-lg bg-[var(--np-primary)] px-6 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--np-primary-dark)]"
                >
                  Kirim Pesan
                </button>
              </form>
            )}
          </div>
        )}
      </article>
    </section>
  );
}
