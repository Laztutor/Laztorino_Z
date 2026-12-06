import { INTEGRATED_CHANNELS } from '../data/integratedChannels';
import { Article, SiteConfig } from '../types/news';

function escapeXmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface CompactBlogPost {
  title: string;
  url: string;
  img: string;
  cat: string;
  date: string;
  author: string;
  excerpt: string;
  content: string[];
  pullQuote?: string;
}

function buildCompactSnapshot(articles: Article[], remoteBase: string): CompactBlogPost[] {
  return articles
    .filter((art) => Boolean(art.title && art.title.trim()))
    .slice(0, 16)
    .map((art) => {
      const absImg =
        art.imageUrl && art.imageUrl.startsWith('/')
          ? `${remoteBase}${art.imageUrl}`
          : art.imageUrl || '';
      return {
        title: art.title.trim(),
        url: art.externalUrl || `${remoteBase}/?artikel=${encodeURIComponent(art.slug)}`,
        img: absImg,
        cat: art.category || 'Berita',
        date: art.publishedAt || new Date().toISOString(),
        author: art.author || 'Redaksi News_ARt',
        excerpt: art.excerpt || '',
        content: Array.isArray(art.content) && art.content.length > 0 ? art.content.slice(0, 8) : [art.excerpt || art.title],
        pullQuote: art.pullQuote || undefined,
      };
    });
}

export function generateBloggerPostsImportXml(
  articles: Article[],
  siteConfig: SiteConfig
): string {
  const remoteBase = (
    siteConfig.remoteServerUrl ||
    'https://ais-pre-gzavp7hoeaue2n5scjt3w7-903693277809.asia-northeast1.run.app'
  ).replace(/\/$/, '');
  const nowIso = new Date().toISOString();
  const blogTitle = escapeXmlText(siteConfig.connectedBlogTitle || siteConfig.siteName || 'News_ARt');

  const entriesXml = articles
    .filter((art) => Boolean(art.title && art.title.trim()))
    .map((art, index) => {
      const absImage =
        art.imageUrl && art.imageUrl.startsWith('/')
          ? `${remoteBase}${art.imageUrl}`
          : art.imageUrl;
      const bodyHtml = [
        absImage
          ? `<p><img src="${absImage}" alt="${escapeXmlText(art.title)}" style="max-width:100%;height:auto;border-radius:10px;" /></p>`
          : '',
        art.excerpt ? `<p><strong>${escapeXmlText(art.excerpt)}</strong></p>` : '',
        ...art.content.map((p) => `<p>${escapeXmlText(p)}</p>`),
        art.pullQuote
          ? `<blockquote style="border-left:4px solid #dc2626;padding:12px 16px;margin:16px 0;background:#f7f8fa;font-style:italic;">"${escapeXmlText(art.pullQuote)}"</blockquote>`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const publishedIso = !Number.isNaN(Date.parse(art.publishedAt))
        ? new Date(art.publishedAt).toISOString()
        : nowIso;
      const labels = Array.from(
        new Set([art.category, ...(art.keywords || [])].map((v) => v.trim()).filter(Boolean))
      ).slice(0, 5);

      const categoryTags = labels
        .map(
          (lbl) =>
            `    <category scheme="http://www.blogger.com/atom/ns#" term="${escapeXmlText(lbl)}"/>`
        )
        .join('\n');

      return `  <entry>
    <id>tag:blogger.com,1999:blog-${escapeXmlText(siteConfig.connectedBlogId || '2880996949604830325')}.post-${index + 1}-${Date.now()}</id>
    <published>${escapeXmlText(publishedIso)}</published>
    <updated>${escapeXmlText(nowIso)}</updated>
    <category scheme="http://schemas.google.com/g/2005#kind" term="http://schemas.google.com/blogger/2008/kind#post"/>
${categoryTags}
    <title type="text">${escapeXmlText(art.title)}</title>
    <content type="html">${escapeXmlText(bodyHtml)}</content>
    <author>
      <name>${escapeXmlText(art.author || 'Redaksi News_ARt')}</name>
    </author>
  </entry>`;
    })
    .join('\n');

  return `<?xml version='1.0' encoding='UTF-8'?>
<feed xmlns='http://www.w3.org/2005/Atom' xmlns:gd='http://schemas.google.com/g/2005'>
  <id>tag:blogger.com,1999:blog-${escapeXmlText(siteConfig.connectedBlogId || '2880996949604830325')}</id>
  <updated>${escapeXmlText(nowIso)}</updated>
  <title type='text'>${blogTitle}</title>
  <generator version='7.00' uri='https://www.blogger.com'>Blogger</generator>
${entriesXml}
</feed>`;
}

export function generateStandaloneGadgetHtml(
  siteConfig: SiteConfig,
  articles: Article[]
): string {
  const remoteBase = (
    siteConfig.remoteServerUrl ||
    'https://ais-pre-gzavp7hoeaue2n5scjt3w7-903693277809.asia-northeast1.run.app'
  ).replace(/\/$/, '');
  const snapshot = buildCompactSnapshot(articles, remoteBase);
  const safeJson = JSON.stringify(snapshot).replace(/<\//g, '<\\/');
  const safeSiteName = escapeHtmlAttr(siteConfig.siteName || 'News_ARt');

  return `<div id="newsart-standalone-gadget"></div>
<script>
(function(){
  var ROOT = document.getElementById('newsart-standalone-gadget');
  if(!ROOT) return;
  var REMOTE_BASE = ${JSON.stringify(remoteBase)};
  var EMBEDDED = ${safeJson};
  var activeCat = 'Semua';

  function el(tag, cls, txt){
    var n = document.createElement(tag);
    if(cls) n.className = cls;
    if(txt !== undefined && txt !== null) n.textContent = String(txt);
    return n;
  }
  function fmtDate(iso){
    try{ return new Date(iso).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}); }
    catch(e){ return ''; }
  }
  function openReader(art){
    var existing = document.getElementById('newsart-gadget-modal');
    if(existing) existing.remove();
    var overlay = el('div');
    overlay.id = 'newsart-gadget-modal';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.72);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;';
    var box = el('div');
    box.style.cssText = 'max-width:740px;width:100%;max-height:90vh;overflow-y:auto;background:#ffffff;color:#0f172a;border-radius:16px;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,0.35);font-family:Inter,system-ui,sans-serif;position:relative;';
    var topBar = el('div');
    topBar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;';
    var cat = el('span','',art.cat || 'Berita');
    cat.style.cssText = 'background:#dc2626;color:#fff;font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;text-transform:uppercase;';
    var closeBtn = el('button','','Tutup ✕');
    closeBtn.type = 'button';
    closeBtn.style.cssText = 'border:1px solid #e2e8f0;background:#f8fafc;color:#0f172a;border-radius:8px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;';
    closeBtn.onclick = function(){ overlay.remove(); };
    topBar.appendChild(cat);
    topBar.appendChild(closeBtn);
    box.appendChild(topBar);
    var h2 = el('h2','',art.title);
    h2.style.cssText = 'margin:0 0 10px;font-size:24px;line-height:1.25;font-weight:800;color:#0f172a;';
    box.appendChild(h2);
    var meta = el('p','',(art.author || 'Redaksi') + ' • ' + fmtDate(art.date));
    meta.style.cssText = 'margin:0 0 16px;font-size:12px;color:#64748b;';
    box.appendChild(meta);
    if(art.img){
      var im = document.createElement('img');
      im.src = art.img;
      im.alt = art.title;
      im.onerror = function(){ im.style.display = 'none'; };
      im.style.cssText = 'width:100%;max-height:340px;object-fit:cover;border-radius:12px;margin-bottom:16px;';
      box.appendChild(im);
    }
    (art.content && art.content.length ? art.content : [art.excerpt || art.title]).forEach(function(p){
      var pEl = el('p','',p);
      pEl.style.cssText = 'margin:0 0 14px;font-size:15px;line-height:1.75;color:#1e293b;';
      box.appendChild(pEl);
    });
    if(art.pullQuote){
      var bq = el('blockquote','','"' + art.pullQuote + '"');
      bq.style.cssText = 'border-left:4px solid #dc2626;background:#f8fafc;padding:12px 16px;margin:16px 0;font-style:italic;color:#0f172a;border-radius:0 10px 10px 0;';
      box.appendChild(bq);
    }
    overlay.onclick = function(ev){ if(ev.target === overlay) overlay.remove(); };
    overlay.appendChild(box);
    document.body.appendChild(overlay);
  }

  function renderWidget(allItems){
    ROOT.textContent = '';
    var wrap = el('div');
    wrap.style.cssText = 'font-family:Inter,system-ui,sans-serif;border:1px solid #e5e7eb;border-radius:14px;padding:18px;background:#ffffff;color:#0f172a;margin:16px auto;max-width:1200px;box-sizing:border-box;';
    var hdr = el('div');
    hdr.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:2px solid #dc2626;padding-bottom:10px;margin-bottom:14px;';
    var titleEl = el('h3','','${safeSiteName} — Portal Berita Terkini');
    titleEl.style.cssText = 'margin:0;font-size:18px;font-weight:800;color:#0f172a;';
    hdr.appendChild(titleEl);
    var cats = ['Semua','Politik','Ekonomi','Teknologi','Olahraga','Hiburan','Kesehatan'];
    var nav = el('div');
    nav.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
    cats.forEach(function(c){
      var btn = el('button','',c);
      btn.type = 'button';
      var isAct = activeCat === c;
      btn.style.cssText = 'border:1px solid ' + (isAct ? '#dc2626' : '#e2e8f0') + ';background:' + (isAct ? '#dc2626' : '#f8fafc') + ';color:' + (isAct ? '#ffffff' : '#334155') + ';padding:5px 11px;border-radius:999px;font-size:12px;font-weight:600;cursor:pointer;';
      btn.onclick = function(){ activeCat = c; renderWidget(allItems); };
      nav.appendChild(btn);
    });
    hdr.appendChild(nav);
    wrap.appendChild(hdr);

    var filtered = allItems.filter(function(item){
      if(activeCat === 'Semua') return true;
      return String(item.cat || '').toLowerCase() === activeCat.toLowerCase();
    });
    if(filtered.length === 0) filtered = allItems;

    var grid = el('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px;';
    filtered.slice(0, 8).forEach(function(art){
      var card = el('article');
      card.style.cssText = 'border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;background:#f8fafc;display:flex;flex-direction:column;';
      if(art.img){
        var im = document.createElement('img');
        im.src = art.img;
        im.alt = art.title;
        im.loading = 'lazy';
        im.onerror = function(){ im.style.display = 'none'; };
        im.style.cssText = 'width:100%;height:145px;object-fit:cover;display:block;';
        card.appendChild(im);
      }
      var body = el('div');
      body.style.cssText = 'padding:13px;display:flex;flex-direction:column;gap:8px;flex:1;';
      var tag = el('span','',art.cat || 'Berita');
      tag.style.cssText = 'display:inline-block;width:fit-content;background:#dc2626;color:#fff;font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;text-transform:uppercase;';
      var tLink = el('a','',art.title);
      tLink.href = art.isNative && art.url ? art.url : '#';
      tLink.style.cssText = 'font-size:14px;font-weight:700;line-height:1.4;color:#0f172a;text-decoration:none;';
      tLink.onclick = function(ev){
        if(!art.isNative){ ev.preventDefault(); openReader(art); }
      };
      var ex = el('p','',art.excerpt || '');
      ex.style.cssText = 'margin:0;font-size:12px;color:#475569;line-height:1.5;';
      var meta = el('div','',(art.author || 'Redaksi') + ' • ' + fmtDate(art.date));
      meta.style.cssText = 'margin-top:auto;padding-top:8px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;';
      body.appendChild(tag);
      body.appendChild(tLink);
      body.appendChild(ex);
      body.appendChild(meta);
      card.appendChild(body);
      grid.appendChild(card);
    });
    wrap.appendChild(grid);
    ROOT.appendChild(wrap);
  }

  function mergeLists(nativeList, remoteList, snapshotList){
    var seen = {};
    var out = [];
    nativeList.concat(remoteList).concat(snapshotList).forEach(function(item){
      if(!item || !item.title || !String(item.title).trim()) return;
      var k = String(item.title).trim().toLowerCase();
      if(seen[k]) return;
      seen[k] = true;
      out.push(item);
    });
    return out;
  }

  renderWidget(EMBEDDED);

  var nativeReq = fetch('/feeds/posts/default?alt=json&max-results=12')
    .then(function(r){ return r.json(); })
    .then(function(d){
      return ((d.feed && d.feed.entry) || []).map(function(e){
        var t = e.title && e.title.$t ? e.title.$t.trim() : '';
        if(!t) return null;
        var l = e.link && e.link.find(function(x){ return x.rel === 'alternate'; });
        var th = e.media$thumbnail ? e.media$thumbnail.url.replace(/s\\d+(-c)?/,'s800') : '';
        if(!th && e.content && e.content.$t){
          var m = e.content.$t.match(/<img[^>]+src=["']([^"']+)["']/);
          th = m ? m[1] : '';
        }
        return {
          title: t,
          url: l ? l.href : '#',
          img: th,
          cat: e.category && e.category[0] ? e.category[0].term : 'Berita',
          date: e.published ? e.published.$t : new Date().toISOString(),
          author: e.author && e.author[0] ? e.author[0].name.$t : 'Redaksi',
          excerpt: e.summary ? e.summary.$t : '',
          isNative: true
        };
      }).filter(Boolean);
    })
    .catch(function(){ return []; });

  var remoteReq = (REMOTE_BASE && REMOTE_BASE.indexOf('ais-dev-') === -1)
    ? fetch(REMOTE_BASE + '/api/remote/posts?limit=16')
        .then(function(r){ return r.ok ? r.json() : null; })
        .then(function(p){
          return ((p && p.articles) || []).map(function(a){
            return {
              title: a.title,
              url: a.externalUrl || '',
              img: a.imageUrl || '',
              cat: a.category || 'Berita',
              date: a.publishedAt,
              author: a.author || 'Redaksi',
              excerpt: a.excerpt || '',
              content: a.content || [a.excerpt || a.title],
              pullQuote: a.pullQuote
            };
          });
        })
        .catch(function(){ return []; })
    : Promise.resolve([]);

  Promise.all([nativeReq, remoteReq]).then(function(res){
    renderWidget(mergeLists(res[0], res[1], EMBEDDED));
  });
})();
</script>`;
}

export function generateBloggerXmlTemplate(
  siteConfig: SiteConfig,
  articles: Article[] = []
): string {
  const safeName = escapeXmlText(siteConfig.siteName || 'News_ARt');
  const splitIdx =
    safeName.toLowerCase() === 'news_art' || safeName.toLowerCase() === 'newspulse'
      ? 4
      : Math.ceil(safeName.length / 2);
  const firstWord = safeName.slice(0, splitIdx);
  const secondWord = safeName.slice(splitIdx);

  const fbUrl = escapeXmlText(siteConfig.socialLinks?.facebook || '#');
  const twUrl = escapeXmlText(siteConfig.socialLinks?.twitter || 'https://x.com/explore');
  const igUrl = escapeXmlText(siteConfig.socialLinks?.instagram || '#');
  const ytUrl = escapeXmlText(siteConfig.socialLinks?.youtube || '#');

  const channelLinksHtml = INTEGRATED_CHANNELS.map(
    (ch) =>
      `        <a class='buletin-chip' href='${escapeXmlText(ch.url)}' rel='noopener noreferrer' target='_blank'>${escapeXmlText(ch.name)}</a>`
  ).join('\n');

  const dropCapCss = siteConfig.showDropCaps
    ? `.post-content p:first-of-type::first-letter{font-family:'Playfair Display',serif;font-size:3.2rem;font-weight:700;line-height:.85;float:left;margin-right:12px;margin-top:4px;color:var(--primary)}`
    : '';

  const readingProgressCss = siteConfig.showReadingProgress
    ? `.read-progress{position:fixed;top:0;left:0;height:3px;background:var(--primary);width:0%;z-index:999;transition:width .1s linear}`
    : '';

  const tickerMarkup = siteConfig.showBreakingTicker
    ? `  <!-- BREAKING NEWS TICKER -->
  <div class='ticker'>
    <div class='container'>
      <div class='ticker-wrap'>
        <span class='ticker-label'>Breaking</span>
        <div class='ticker-content' id='tickerContent'>
          <span>Memuat berita terkini...</span>
        </div>
      </div>
    </div>
  </div>`
    : '';

  const heroMarkup = siteConfig.showHeroLead
    ? `            <!-- HERO SECTION -->
            <section class='hero'>
              <div class='container'>
                <div class='hero-grid' id='heroGrid'>
                  <!-- Diisi otomatis via JSON Feed Blogger, Remote Server & Snapshot -->
                </div>
              </div>
            </section>`
    : '';

  const buletinMarkup = siteConfig.showBuletinHub
    ? `                <div class='buletin-bar' id='buletin-harian'>
                  <span class='buletin-bar-title'>Buletin Harian:</span>
${channelLinksHtml}
                </div>`
    : `<div id='buletin-harian'></div>`;

  const popularWidgetMarkup = siteConfig.showTrendingSidebar
    ? `                    <div class='widget'>
                      <h3 class='widget-title'>Populer Minggu Ini</h3>
                      <div id='popularPosts'>
                        <b:loop index='i' values='data:posts' var='post'>
                          <b:if cond='data:i lt 5 and data:post.title != &quot;&quot;'>
                            <div class='popular-item'>
                              <div class='num'>0<b:eval expr='data:i + 1'/></div>
                              <div class='info'>
                                <h4><a expr:href='data:post.url'><data:post.title/></a></h4>
                                <div class='date'><data:post.date/></div>
                              </div>
                            </div>
                          </b:if>
                        </b:loop>
                      </div>
                    </div>`
    : '';

  const newsletterWidgetMarkup = siteConfig.showNewsletterBox
    ? `                    <div class='widget'>
                      <h3 class='widget-title'>Intisari Berita Pagi</h3>
                      <p style='font-size:13px;color:var(--text-muted);margin-bottom:12px'>Dapatkan ringkasan lima laporan utama setiap pukul 07.00 WIB.</p>
                      <form action='https://feedburner.google.com/fb/a/mailverify' method='post' target='_blank' style='display:flex;flex-direction:column;gap:8px'>
                        <input name='email' placeholder='emailanda@gmail.com' required='required' style='padding:10px 12px;border-radius:8px;border:1px solid var(--border);background:var(--bg-soft);color:var(--text);font-size:13px' type='email'/>
                        <button style='padding:10px;border-radius:8px;border:none;background:var(--primary);color:#fff;font-weight:700;font-size:13px;cursor:pointer' type='submit'>Langganan Gratis</button>
                      </form>
                    </div>`
    : '';

  const readingProgressMarkup = siteConfig.showReadingProgress
    ? `  <div class='read-progress' id='readProgress'></div>`
    : '';

  const readingProgressScript = siteConfig.showReadingProgress
    ? `  (function(){
    var bar=document.getElementById('readProgress');
    if(!bar)return;
    window.addEventListener('scroll',function(){
      var h=document.documentElement.scrollHeight-window.innerHeight;
      bar.style.width=(h>0?Math.min(100,(window.scrollY/h)*100):0)+'%';
    },{passive:true});
  })();`
    : '';

  const connectedFeedComment = siteConfig.connectedFeedUrl
    ? `  // Terhubung dengan alamat Blogger: ${siteConfig.connectedFeedUrl}`
    : '';
  const remoteBase = (
    siteConfig.remoteServerUrl ||
    'https://ais-pre-gzavp7hoeaue2n5scjt3w7-903693277809.asia-northeast1.run.app'
  ).replace(/\/$/, '');
  const escapedRemoteBase = escapeXmlText(remoteBase);
  const compactSnapshotJson = JSON.stringify(buildCompactSnapshot(articles, remoteBase)).replace(
    /<\//g,
    '<\\/'
  );

  return `<?xml version="1.0" encoding="UTF-8" ?>
<!DOCTYPE html>
<html b:version='2' class='v2' expr:dir='data:blog.languageDirection' expr:lang='data:blog.locale'
  xmlns='http://www.w3.org/1999/xhtml'
  xmlns:b='http://www.google.com/2005/gml/b'
  xmlns:data='http://www.google.com/2005/gml/data'
  xmlns:expr='http://www.google.com/2005/gml/expr'>
<head>
  <meta charset='UTF-8'/>
  <meta content='width=device-width, initial-scale=1, shrink-to-fit=no' name='viewport'/>
  <meta content='IE=edge' http-equiv='X-UA-Compatible'/>

  <!-- SEO Meta (Sinkron dari Studio Blogger) -->
  <b:if cond='data:blog.pageType == &quot;index&quot;'>
    <title><data:blog.pageTitle/> - Berita Terupdate &amp; Terkini</title>
    <meta expr:content='data:blog.metaDescription' name='description'/>
  <b:else/>
    <title><data:blog.pageName/> | <data:blog.title/></title>
    <meta expr:content='data:blog.metaDescription' name='description'/>
  </b:if>

  <!-- Open Graph -->
  <meta expr:content='data:blog.title' property='og:site_name'/>
  <meta content='website' property='og:type'/>
  <meta expr:content='data:blog.url' property='og:url'/>
  <b:if cond='data:blog.pageType == &quot;item&quot;'>
    <meta expr:content='data:blog.pageName' property='og:title'/>
    <meta expr:content='data:blog.metaDescription' property='og:description'/>
  <b:else/>
    <meta expr:content='data:blog.title' property='og:title'/>
    <meta expr:content='data:blog.metaDescription' property='og:description'/>
  </b:if>

  <!-- Twitter Card -->
  <meta content='summary_large_image' name='twitter:card'/>
  <meta expr:content='data:blog.pageName' name='twitter:title'/>

  <!-- Favicon & Fonts -->
  <link expr:href='data:blog.blogspotFaviconUrl' rel='icon' type='image/x-icon'/>
  <link href='https://fonts.googleapis.com' rel='preconnect'/>
  <link crossorigin='anonymous' href='https://fonts.gstatic.com' rel='preconnect'/>
  <link href='https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&amp;family=Playfair+Display:wght@700;900&amp;display=swap' rel='stylesheet'/>

  <!-- JSON-LD Schema -->
  <script type='application/ld+json'>
  {
    &quot;@context&quot;: &quot;https://schema.org&quot;,
    &quot;@type&quot;: &quot;NewsMediaOrganization&quot;,
    &quot;name&quot;: &quot;<data:blog.title/>&quot;,
    &quot;url&quot;: &quot;<data:blog.homepageUrl/>&quot;,
    &quot;logo&quot;: {
      &quot;@type&quot;: &quot;ImageObject&quot;,
      &quot;url&quot;: &quot;<data:blog.blogspotFaviconUrl/>&quot;
    }
  }
  </script>

  <b:skin><![CDATA[
/* ============================================
   ${safeName} - Modern News Blogger Template
   Dihasilkan otomatis dari Studio Blogger
   ============================================ */
:root{
  --bg:#ffffff;
  --bg-soft:#f7f8fa;
  --surface:#ffffff;
  --text:#0f172a;
  --text-muted:#64748b;
  --border:#e5e7eb;
  --primary:#dc2626;
  --primary-dark:#b91c1c;
  --accent:#2563eb;
  --shadow:0 4px 20px rgba(0,0,0,.06);
  --shadow-hover:0 12px 32px rgba(0,0,0,.12);
  --radius:14px;
  --transition:.3s cubic-bezier(.4,0,.2,1);
  --max-width:1280px;
}
[data-theme="dark"]{
  --bg:#0b0f19;
  --bg-soft:#111827;
  --surface:#1a1f2e;
  --text:#f1f5f9;
  --text-muted:#94a3b8;
  --border:#2a3344;
  --primary:#ef4444;
  --primary-dark:#dc2626;
  --accent:#60a5fa;
  --shadow:0 4px 20px rgba(0,0,0,.3);
  --shadow-hover:0 12px 32px rgba(0,0,0,.5);
}
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{font-family:'Inter',system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--text);line-height:1.6;transition:background var(--transition),color var(--transition);overflow-x:hidden}
a{color:inherit;text-decoration:none;transition:color var(--transition)}
img{max-width:100%;display:block;height:auto}
ul{list-style:none}
h1,h2,h3,h4{font-family:'Playfair Display',serif;line-height:1.2;color:var(--text)}
.container{max-width:var(--max-width);margin:0 auto;padding:0 20px}
${readingProgressCss}

/* HEADER */
.site-header{background:var(--surface);border-bottom:1px solid var(--border);position:sticky;top:0;z-index:100;backdrop-filter:blur(12px);transition:all var(--transition)}
.header-top{display:flex;align-items:center;justify-content:space-between;padding:14px 0;gap:20px}
.logo{font-family:'Playfair Display',serif;font-weight:900;font-size:28px;color:var(--text);letter-spacing:-.5px}
.logo span{color:var(--primary)}
.header-actions{display:flex;align-items:center;gap:10px}
.search-box{display:flex;align-items:center;background:var(--bg-soft);border:1px solid var(--border);border-radius:30px;padding:8px 16px;transition:all var(--transition)}
.search-box:focus-within{border-color:var(--primary);box-shadow:0 0 0 3px rgba(220,38,38,.1)}
.search-box input{background:transparent;border:none;outline:none;color:var(--text);font-size:14px;width:180px}
.search-box button{background:none;border:none;cursor:pointer;color:var(--text-muted);padding:0 4px}
.icon-btn{width:42px;height:42px;border-radius:50%;background:var(--bg-soft);border:1px solid var(--border);cursor:pointer;display:flex;align-items:center;justify-content:center;color:var(--text);transition:all var(--transition)}
.icon-btn:hover{background:var(--primary);color:#fff;border-color:var(--primary);transform:translateY(-2px)}
.menu-toggle{display:none}
.main-nav{background:var(--bg-soft);border-top:1px solid var(--border)}
.nav-list{display:flex;align-items:center;gap:4px;padding:10px 0;overflow-x:auto}
.nav-list::-webkit-scrollbar{display:none}
.nav-list li a{display:block;padding:8px 14px;font-weight:500;font-size:14px;border-radius:8px;white-space:nowrap;transition:all var(--transition)}
.nav-list li a:hover,.nav-list li a.active{background:var(--primary);color:#fff}

/* TICKER */
.ticker{background:var(--primary);color:#fff;padding:10px 0;overflow:hidden}
.ticker-wrap{display:flex;align-items:center;gap:16px}
.ticker-label{background:#fff;color:var(--primary);padding:4px 12px;border-radius:20px;font-weight:700;font-size:12px;text-transform:uppercase;letter-spacing:.5px;flex-shrink:0}
.ticker-content{display:flex;gap:40px;animation:ticker 32s linear infinite;white-space:nowrap}
.ticker-content:hover{animation-play-state:paused}
.ticker-content a{font-size:14px;font-weight:500}
.ticker-content a:hover{text-decoration:underline}
@keyframes ticker{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}

/* HERO */
.hero{padding:36px 0 24px}
.hero-grid{display:grid;grid-template-columns:2fr 1fr;gap:20px}
.hero-main,.hero-side .hero-item{position:relative;border-radius:var(--radius);overflow:hidden;box-shadow:var(--shadow);background-size:cover;background-position:center;transition:transform var(--transition),box-shadow var(--transition)}
.hero-main{min-height:480px}
.hero-side{display:grid;grid-template-rows:1fr 1fr;gap:20px}
.hero-side .hero-item{min-height:230px}
.hero-item{background:linear-gradient(135deg,#1e293b,#0f172a);display:flex;flex-direction:column;justify-content:flex-end;padding:24px;color:#fff;position:relative;background-size:cover;background-position:center}
.hero-item::before{content:'';position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.88) 0%,rgba(0,0,0,.25) 60%,transparent 100%);z-index:1}
.hero-item>*{position:relative;z-index:2}
.hero-item:hover{transform:translateY(-4px);box-shadow:var(--shadow-hover)}
.hero-item .category-tag{background:var(--primary);padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;margin-bottom:12px;display:inline-block;width:fit-content}
.hero-item h2{font-size:28px;margin-bottom:8px;color:#fff}
.hero-side .hero-item h2{font-size:18px}
.hero-item .meta{font-size:13px;opacity:.9}

/* BULETIN HARIAN BAR */
.buletin-bar{background:var(--bg-soft);border:1px solid var(--border);border-radius:var(--radius);padding:16px 20px;margin-bottom:28px;display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.buletin-bar-title{font-size:13px;font-weight:700;color:var(--primary);margin-right:6px;text-transform:uppercase;letter-spacing:.4px}
.buletin-chip{background:var(--surface);border:1px solid var(--border);padding:6px 12px;border-radius:8px;font-size:12px;font-weight:600;transition:all var(--transition)}
.buletin-chip:hover{border-color:var(--primary);color:var(--primary)}

/* MAIN & GRID */
.main-wrap{padding:24px 0 40px}
.content-grid{display:grid;grid-template-columns:1fr 340px;gap:40px}
.section-title{display:flex;align-items:center;gap:12px;margin-bottom:24px;padding-bottom:12px;border-bottom:2px solid var(--border)}
.section-title h2{font-size:24px;font-family:'Inter',sans-serif;font-weight:800}
.section-title::before{content:'';width:4px;height:24px;background:var(--primary);border-radius:2px}
.news-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:24px}
.news-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);overflow:hidden;transition:all var(--transition);display:flex;flex-direction:column}
.news-card:hover{transform:translateY(-6px);box-shadow:var(--shadow-hover);border-color:var(--primary)}
.news-card .thumb{position:relative;overflow:hidden;aspect-ratio:16/10;background:linear-gradient(135deg,#1e293b,#334155)}
.news-card .thumb img{width:100%;height:100%;object-fit:cover;transition:transform .6s ease}
.news-card:hover .thumb img{transform:scale(1.08)}
.news-card .category-tag{position:absolute;top:12px;left:12px;background:var(--primary);color:#fff;padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px}
.news-card .card-body{padding:18px;flex:1;display:flex;flex-direction:column}
.news-card h3{font-family:'Inter',sans-serif;font-size:17px;font-weight:700;line-height:1.35;margin-bottom:10px;color:var(--text);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.news-card h3 a:hover{color:var(--primary)}
.news-card .excerpt{font-size:14px;color:var(--text-muted);margin-bottom:14px;flex:1;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.news-card .meta{display:flex;align-items:center;gap:12px;font-size:12px;color:var(--text-muted);padding-top:12px;border-top:1px solid var(--border)}
.news-card .meta .author{font-weight:600;color:var(--text)}
.news-card .meta .dot{width:3px;height:3px;background:var(--text-muted);border-radius:50%}

/* MODAL READER */
.np-modal-backdrop{position:fixed;inset:0;background:rgba(15,23,42,.75);z-index:9999;display:none;align-items:center;justify-content:center;padding:18px}
.np-modal-backdrop.open{display:flex}
.np-modal{background:var(--surface);color:var(--text);max-width:760px;width:100%;max-height:90vh;overflow-y:auto;border-radius:16px;padding:28px;border:1px solid var(--border);box-shadow:var(--shadow-hover)}
.np-modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}
.np-modal-close{border:1px solid var(--border);background:var(--bg-soft);color:var(--text);padding:6px 14px;border-radius:8px;font-weight:700;font-size:13px;cursor:pointer}
.np-modal h2{font-size:28px;margin-bottom:10px}
.np-modal .np-modal-meta{font-size:13px;color:var(--text-muted);margin-bottom:18px}
.np-modal img{width:100%;max-height:360px;object-fit:cover;border-radius:12px;margin-bottom:18px}
.np-modal p{font-size:16px;line-height:1.8;margin-bottom:14px}
.np-modal blockquote{border-left:4px solid var(--primary);padding:12px 18px;background:var(--bg-soft);font-style:italic;border-radius:0 10px 10px 0;margin:16px 0}

/* SIDEBAR */
.sidebar{display:flex;flex-direction:column;gap:30px}
.widget{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:20px}
.widget-title{font-family:'Inter',sans-serif;font-size:16px;font-weight:800;margin-bottom:16px;padding-bottom:10px;border-bottom:2px solid var(--primary);display:inline-block}
.popular-item{display:flex;gap:12px;padding:10px 0;border-bottom:1px solid var(--border)}
.popular-item:last-child{border-bottom:none}
.popular-item .num{font-family:'Playfair Display',serif;font-size:28px;font-weight:900;color:var(--primary);opacity:.4;line-height:1;min-width:32px}
.popular-item .info h4{font-family:'Inter',sans-serif;font-size:14px;font-weight:600;line-height:1.4;margin-bottom:4px}
.popular-item .info h4 a:hover{color:var(--primary)}
.popular-item .info .date{font-size:12px;color:var(--text-muted)}
.category-list li{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border);font-size:14px}
.category-list li:last-child{border-bottom:none}
.category-list li a:hover{color:var(--primary)}
.category-list li span{background:var(--bg-soft);padding:2px 10px;border-radius:12px;font-size:12px;font-weight:600}
.social-widget{display:flex;flex-wrap:wrap;gap:8px}
.social-widget a{flex:1;min-width:calc(50% - 4px);padding:10px;border-radius:8px;text-align:center;font-size:13px;font-weight:600;color:#fff;transition:all var(--transition)}
.social-widget a:hover{transform:translateY(-2px);opacity:.9}
.social-fb{background:#1877f2}
.social-tw{background:#1da1f2}
.social-ig{background:linear-gradient(45deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)}
.social-yt{background:#ff0000}

/* POST PAGE */
.post-page{max-width:820px;margin:0 auto}
.post-header{margin-bottom:30px;text-align:center}
.post-header .category-tag{background:var(--primary);color:#fff;padding:4px 14px;border-radius:20px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;display:inline-block;margin-bottom:16px}
.post-header h1{font-size:38px;margin-bottom:16px;line-height:1.2}
.post-meta{display:flex;align-items:center;justify-content:center;gap:16px;color:var(--text-muted);font-size:14px;flex-wrap:wrap}
.post-meta .author{font-weight:600;color:var(--text)}
.post-featured-img{border-radius:var(--radius);overflow:hidden;margin-bottom:30px;box-shadow:var(--shadow)}
.post-content{font-size:17px;line-height:1.8;color:var(--text)}
.post-content p{margin-bottom:20px}
${dropCapCss}
.post-content blockquote{border-left:4px solid var(--primary);padding:16px 24px;margin:24px 0;background:var(--bg-soft);border-radius:0 var(--radius) var(--radius) 0;font-style:italic;font-size:18px}
.share-buttons{display:flex;gap:10px;margin:30px 0;padding:20px;background:var(--bg-soft);border-radius:var(--radius);flex-wrap:wrap}
.share-buttons a{padding:8px 16px;border-radius:8px;font-size:13px;font-weight:600;color:#fff}
.pagination{display:flex;justify-content:center;gap:10px;margin:40px 0}
.pagination a{padding:10px 20px;border-radius:8px;background:var(--surface);border:1px solid var(--border);font-weight:600;font-size:14px;transition:all var(--transition)}
.pagination a:hover{background:var(--primary);color:#fff;border-color:var(--primary)}

/* FOOTER */
.site-footer{background:var(--bg-soft);border-top:1px solid var(--border);padding:50px 0 20px;margin-top:60px}
.footer-grid{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:40px;margin-bottom:30px}
.footer-col h3{font-family:'Inter',sans-serif;font-size:16px;font-weight:700;margin-bottom:16px}
.footer-col p,.footer-col a{font-size:14px;color:var(--text-muted);line-height:1.8}
.footer-col ul li{margin-bottom:8px}
.footer-col ul li a:hover{color:var(--primary)}
.footer-bottom{text-align:center;padding-top:20px;border-top:1px solid var(--border);font-size:13px;color:var(--text-muted)}
.back-top{position:fixed;bottom:24px;right:24px;width:48px;height:48px;border-radius:50%;background:var(--primary);color:#fff;border:none;cursor:pointer;display:none;align-items:center;justify-content:center;box-shadow:var(--shadow-hover);z-index:99;transition:all var(--transition)}
.back-top.show{display:flex}

@media (max-width:1024px){
  .content-grid{grid-template-columns:1fr}
  .footer-grid{grid-template-columns:1fr 1fr}
}
@media (max-width:768px){
  .hero-grid{grid-template-columns:1fr}
  .hero-side{grid-template-columns:1fr 1fr;grid-template-rows:none}
  .hero-main{min-height:340px}
  .hero-side .hero-item{min-height:200px}
  .hero-item h2{font-size:22px}
  .news-grid{grid-template-columns:1fr}
  .search-box{display:none}
  .menu-toggle{display:flex}
  .main-nav{position:fixed;top:0;right:-100%;width:280px;height:100vh;background:var(--surface);flex-direction:column;padding:80px 20px 20px;transition:right var(--transition);box-shadow:-4px 0 20px rgba(0,0,0,.1);z-index:200}
  .main-nav.open{right:0}
  .nav-list{flex-direction:column;align-items:stretch;gap:0}
  .nav-list li a{padding:14px 16px;border-bottom:1px solid var(--border)}
  .post-header h1{font-size:28px}
  .footer-grid{grid-template-columns:1fr;gap:30px}
  .logo{font-size:22px}
}
@media (max-width:480px){
  .hero-side{grid-template-columns:1fr}
  .header-actions{gap:6px}
  .icon-btn{width:38px;height:38px}
}
  ]]></b:skin>

  <b:template-skin><![CDATA[
body{min-width:0}
  ]]></b:template-skin>
</head>
<body>
${readingProgressMarkup}
  <!-- HEADER -->
  <header class='site-header'>
    <div class='container'>
      <div class='header-top'>
        <a class='logo' expr:href='data:blog.homepageUrl'>
          ${firstWord}<span>${secondWord}</span>
        </a>
        <div class='header-actions'>
          <form class='search-box' expr:action='data:blog.searchUrl' method='get'>
            <input name='q' placeholder='Cari berita...' type='text'/>
            <button aria-label='Search' type='submit'>
              <svg fill='none' height='18' stroke='currentColor' stroke-width='2' viewBox='0 0 24 24' width='18'><circle cx='11' cy='11' r='8'/><path d='m21 21-4.35-4.35'/></svg>
            </button>
          </form>
          <button aria-label='Toggle Dark Mode' class='icon-btn' id='themeToggle' type='button'>
            <svg fill='none' height='20' id='iconSun' stroke='currentColor' stroke-width='2' style='display:none' viewBox='0 0 24 24' width='20'><circle cx='12' cy='12' r='4'/><path d='M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41'/></svg>
            <svg fill='none' height='20' id='iconMoon' stroke='currentColor' stroke-width='2' viewBox='0 0 24 24' width='20'><path d='M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'/></svg>
          </button>
          <button aria-label='Menu' class='icon-btn menu-toggle' id='menuToggle' type='button'>
            <svg fill='none' height='22' stroke='currentColor' stroke-width='2' viewBox='0 0 24 24' width='22'><path d='M3 12h18M3 6h18M3 18h18'/></svg>
          </button>
        </div>
      </div>
    </div>
    <nav class='main-nav' id='mainNav'>
      <div class='container'>
        <ul class='nav-list'>
          <li><a class='active' expr:href='data:blog.homepageUrl'>Beranda</a></li>
          <li><a href='/search/label/Politik'>Politik</a></li>
          <li><a href='/search/label/Ekonomi'>Ekonomi</a></li>
          <li><a href='/search/label/Teknologi'>Teknologi</a></li>
          <li><a href='/search/label/Olahraga'>Olahraga</a></li>
          <li><a href='/search/label/Hiburan'>Hiburan</a></li>
          <li><a href='/search/label/Kesehatan'>Kesehatan</a></li>
          <li><a href='#buletin-harian'>Buletin Harian</a></li>
          <li><a href='#tentang-kami' id='navTentang'>Tentang</a></li>
          <li><a href='#kontak-redaksi' id='navKontak'>Kontak</a></li>
        </ul>
      </div>
    </nav>
  </header>

${tickerMarkup}

  <!-- MAIN -->
  <main>
    <b:section class='main' id='main' showaddelement='no'>
      <b:widget id='Blog1' locked='true' title='Blog Posts' type='Blog' version='2'>
        <b:widget-settings>
          <b:widget-setting name='showDateHeader'>false</b:widget-setting>
          <b:widget-setting name='style.textColor'>#0f172a</b:widget-setting>
        </b:widget-settings>
        <b:includable id='main'>
          <!-- HOMEPAGE / LABEL / SEARCH -->
          <b:if cond='data:blog.pageType == &quot;index&quot;'>
${heroMarkup}

            <!-- NEWS GRID & BULETIN HARIAN -->
            <section class='main-wrap'>
              <div class='container'>
${buletinMarkup}

                <div class='content-grid'>
                  <div class='content-main'>
                    <div class='section-title'>
                      <h2 id='gridSectionTitle'>Berita Terkini</h2>
                    </div>
                    <div class='news-grid' id='newsGrid'>
                      <b:loop values='data:posts' var='post'>
                        <b:if cond='data:post.title != &quot;&quot;'>
                          <article class='news-card'>
                            <a class='thumb' expr:href='data:post.url'>
                              <b:if cond='data:post.featuredImage'>
                                <img expr:alt='data:post.title' expr:src='resizeImage(data:post.featuredImage, 640, &quot;16:10&quot;)'/>
                              </b:if>
                              <b:if cond='data:post.labels'>
                                <span class='category-tag'><data:post.labels.first.name/></span>
                              </b:if>
                            </a>
                            <div class='card-body'>
                              <h3><a expr:href='data:post.url'><data:post.title/></a></h3>
                              <p class='excerpt'><data:post.snippets.short/></p>
                              <div class='meta'>
                                <span class='author'><data:post.author/></span>
                                <span class='dot'/>
                                <span><data:post.date/></span>
                              </div>
                            </div>
                          </article>
                        </b:if>
                      </b:loop>
                    </div>

                    <div class='pagination'>
                      <b:if cond='data:olderPageUrl'>
                        <a expr:href='data:olderPageUrl'>&#8592; Lebih Lama</a>
                      </b:if>
                      <b:if cond='data:newerPageUrl'>
                        <a expr:href='data:newerPageUrl'>Lebih Baru &#8594;</a>
                      </b:if>
                    </div>
                  </div>

                  <!-- SIDEBAR -->
                  <aside class='sidebar'>
${popularWidgetMarkup}

                    <div class='widget'>
                      <h3 class='widget-title'>Kategori</h3>
                      <ul class='category-list'>
                        <li><a href='/search/label/Politik'>Politik</a><span>Rubrik</span></li>
                        <li><a href='/search/label/Ekonomi'>Ekonomi</a><span>Rubrik</span></li>
                        <li><a href='/search/label/Teknologi'>Teknologi</a><span>Rubrik</span></li>
                        <li><a href='/search/label/Olahraga'>Olahraga</a><span>Rubrik</span></li>
                        <li><a href='/search/label/Hiburan'>Hiburan</a><span>Rubrik</span></li>
                        <li><a href='/search/label/Kesehatan'>Kesehatan</a><span>Rubrik</span></li>
                      </ul>
                    </div>

${newsletterWidgetMarkup}

                    <div class='widget'>
                      <h3 class='widget-title'>Ikuti Kami</h3>
                      <div class='social-widget'>
                        <a class='social-fb' href='${fbUrl}' rel='noopener noreferrer' target='_blank'>Facebook</a>
                        <a class='social-tw' href='${twUrl}' rel='noopener noreferrer' target='_blank'>Twitter / X</a>
                        <a class='social-ig' href='${igUrl}' rel='noopener noreferrer' target='_blank'>Instagram</a>
                        <a class='social-yt' href='${ytUrl}' rel='noopener noreferrer' target='_blank'>YouTube</a>
                      </div>
                    </div>
                  </aside>
                </div>
              </div>
            </section>

          <!-- SINGLE POST PAGE -->
          <b:elseif cond='data:blog.pageType == &quot;item&quot;'/>
            <section class='main-wrap'>
              <div class='container'>
                <b:loop values='data:posts' var='post'>
                  <article class='post-page'>
                    <header class='post-header'>
                      <b:if cond='data:post.labels'>
                        <a class='category-tag' expr:href='data:post.labels.first.url'><data:post.labels.first.name/></a>
                      </b:if>
                      <h1><data:post.title/></h1>
                      <div class='post-meta'>
                        <span class='author'>Oleh <data:post.author/></span>
                        <span>&#8226;</span>
                        <span><data:post.date/></span>
                        <span>&#8226;</span>
                        <span><data:post.numComments/> Komentar</span>
                      </div>
                    </header>

                    <b:if cond='data:post.featuredImage'>
                      <div class='post-featured-img'>
                        <img expr:alt='data:post.title' expr:src='resizeImage(data:post.featuredImage, 1200, &quot;16:9&quot;)'/>
                      </div>
                    </b:if>

                    <div class='post-content'>
                      <data:post.body/>
                    </div>

                    <div class='share-buttons'>
                      <a class='social-fb' expr:href='&quot;https://www.facebook.com/sharer/sharer.php?u=&quot; + data:post.url' rel='nofollow' target='_blank'>Facebook</a>
                      <a class='social-tw' expr:href='&quot;https://twitter.com/intent/tweet?url=&quot; + data:post.url + &quot;&amp;text=&quot; + data:post.title' rel='nofollow' target='_blank'>Twitter</a>
                      <a expr:href='&quot;https://wa.me/?text=&quot; + data:post.title + &quot; &quot; + data:post.url' rel='nofollow' style='background:#16a34a' target='_blank'>WhatsApp</a>
                      <a expr:href='&quot;https://t.me/share/url?url=&quot; + data:post.url + &quot;&amp;text=&quot; + data:post.title' rel='nofollow' style='background:#0284c7' target='_blank'>Telegram</a>
                    </div>

                    <div class='widget' style='margin-top:30px'>
                      <h3 class='widget-title'>Komentar</h3>
                      <b:include data='post' name='comments'/>
                    </div>
                  </article>
                </b:loop>
              </div>
            </section>

          <!-- STATIC / OTHER PAGES -->
          <b:else/>
            <section class='main-wrap'>
              <div class='container'>
                <b:loop values='data:posts' var='post'>
                  <article class='post-page'>
                    <header class='post-header'>
                      <h1><data:post.title/></h1>
                    </header>
                    <div class='post-content'>
                      <data:post.body/>
                    </div>
                  </article>
                </b:loop>
              </div>
            </section>
          </b:if>
        </b:includable>

        <b:includable id='comments' var='post'>
          <div id='comments'>
            <b:if cond='data:post.allowComments'>
              <b:include data='post' name='threaded_comments'/>
            </b:if>
          </div>
        </b:includable>

        <b:includable id='threaded_comments' var='post'>
          <p style='padding:20px;text-align:center;color:var(--text-muted)'>
            Sistem komentar Blogger aktif.
          </p>
        </b:includable>
      </b:widget>
    </b:section>
  </main>

  <!-- MODAL BACA ARTIKEL / TENTANG / KONTAK -->
  <div class='np-modal-backdrop' id='npModalBackdrop'>
    <div class='np-modal' id='npModalBox'>
      <div class='np-modal-head'>
        <span class='category-tag' id='npModalCat' style='background:var(--primary);color:#fff;padding:4px 12px;border-radius:20px;font-size:11px;font-weight:700;text-transform:uppercase'>Berita</span>
        <button class='np-modal-close' id='npModalClose' type='button'>Tutup &#10005;</button>
      </div>
      <h2 id='npModalTitle'>Judul</h2>
      <div class='np-modal-meta' id='npModalMeta'/>
      <img alt='' id='npModalImg' style='display:none'/>
      <div id='npModalBody'/>
    </div>
  </div>

  <!-- FOOTER -->
  <footer class='site-footer'>
    <div class='container'>
      <div class='footer-grid'>
        <div class='footer-col'>
          <h3 style='font-family:Playfair Display,serif;font-size:24px'>${firstWord}<span style='color:var(--primary)'>${secondWord}</span></h3>
          <p style='margin-top:12px'>${escapeXmlText(siteConfig.tagline)}</p>
        </div>
        <div class='footer-col'>
          <h3>Kategori</h3>
          <ul>
            <li><a href='/search/label/Politik'>Politik</a></li>
            <li><a href='/search/label/Ekonomi'>Ekonomi</a></li>
            <li><a href='/search/label/Teknologi'>Teknologi</a></li>
            <li><a href='/search/label/Olahraga'>Olahraga</a></li>
          </ul>
        </div>
        <div class='footer-col'>
          <h3>Informasi</h3>
          <ul>
            <li><a href='#buletin-harian'>Buletin Harian</a></li>
            <li><a href='#tentang-kami' id='footerTentang'>Tentang Kami</a></li>
            <li><a href='#kontak-redaksi' id='footerKontak'>Kontak Redaksi</a></li>
          </ul>
        </div>
        <div class='footer-col'>
          <h3>Ikuti Kami</h3>
          <ul>
            <li><a href='${fbUrl}' rel='noopener noreferrer' target='_blank'>Facebook</a></li>
            <li><a href='${twUrl}' rel='noopener noreferrer' target='_blank'>Twitter / X</a></li>
            <li><a href='${igUrl}' rel='noopener noreferrer' target='_blank'>Instagram</a></li>
            <li><a href='${ytUrl}' rel='noopener noreferrer' target='_blank'>YouTube</a></li>
          </ul>
        </div>
      </div>
      <div class='footer-bottom'>
        &#169; 2026 <data:blog.title/>. All Rights Reserved. Powered by Blogger &amp; ${safeName}.
      </div>
    </div>
  </footer>

  <!-- BACK TO TOP -->
  <button aria-label='Back to top' class='back-top' id='backTop' type='button'>
    <svg fill='none' height='20' stroke='currentColor' stroke-width='2.5' viewBox='0 0 24 24' width='20'><path d='M18 15l-6-6-6 6'/></svg>
  </button>

  <!-- JAVASCRIPT -->
  <script>
  //<![CDATA[
${connectedFeedComment}
  (function(){
    const root=document.documentElement;
    const toggle=document.getElementById('themeToggle');
    const sun=document.getElementById('iconSun');
    const moon=document.getElementById('iconMoon');
    const saved=localStorage.getItem('theme');
    const prefersDark=window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme=saved||(prefersDark?'dark':'light');
    applyTheme(theme);
    function applyTheme(t){
      root.setAttribute('data-theme',t);
      if(t==='dark'){sun.style.display='block';moon.style.display='none'}
      else{sun.style.display='none';moon.style.display='block'}
    }
    if(toggle){
      toggle.addEventListener('click',function(){
        const cur=root.getAttribute('data-theme');
        const next=cur==='dark'?'light':'dark';
        localStorage.setItem('theme',next);
        applyTheme(next);
      });
    }
  })();

  (function(){
    const btn=document.getElementById('menuToggle');
    const nav=document.getElementById('mainNav');
    if(btn&&nav){
      btn.addEventListener('click',function(){nav.classList.toggle('open')});
      document.addEventListener('click',function(e){
        if(!nav.contains(e.target)&&!btn.contains(e.target))nav.classList.remove('open');
      });
    }
  })();

  (function(){
    const btn=document.getElementById('backTop');
    window.addEventListener('scroll',function(){
      if(btn)btn.classList.toggle('show',window.scrollY>400);
    });
    if(btn){
      btn.addEventListener('click',function(){window.scrollTo({top:0,behavior:'smooth'})});
    }
  })();

${readingProgressScript}

  // Sinkronisasi Multi-Sumber: Blogspot Feed + Remote Server + Snapshot Terintegrasi
  (function(){
    const REMOTE_BASE='${escapedRemoteBase}';
    const SNAPSHOT_POSTS=${compactSnapshotJson};
    const SITE_NAME='${safeName}';
    const SITE_TAGLINE=${JSON.stringify(siteConfig.tagline || '')};
    const hero=document.getElementById('heroGrid');
    const ticker=document.getElementById('tickerContent');
    const newsGrid=document.getElementById('newsGrid');
    const popularEl=document.getElementById('popularPosts');
    const gridTitleEl=document.getElementById('gridSectionTitle');

    const modalBackdrop=document.getElementById('npModalBackdrop');
    const modalClose=document.getElementById('npModalClose');
    const modalCat=document.getElementById('npModalCat');
    const modalTitle=document.getElementById('npModalTitle');
    const modalMeta=document.getElementById('npModalMeta');
    const modalImg=document.getElementById('npModalImg');
    const modalBody=document.getElementById('npModalBody');

    function closeModal(){ if(modalBackdrop) modalBackdrop.classList.remove('open'); }
    if(modalClose) modalClose.addEventListener('click', closeModal);
    if(modalBackdrop) modalBackdrop.addEventListener('click', function(e){ if(e.target===modalBackdrop) closeModal(); });

    function openArticleModal(art){
      if(!modalBackdrop) return;
      if(modalCat) modalCat.textContent=art.cat||'Berita';
      if(modalTitle) modalTitle.textContent=art.title||'';
      if(modalMeta) modalMeta.textContent=(art.author||'Redaksi')+' • '+formatDate(art.date);
      if(modalImg){
        if(art.img){
          modalImg.src=art.img;
          modalImg.alt=art.title||'';
          modalImg.style.display='block';
          modalImg.onerror=function(){modalImg.style.display='none';};
        } else {
          modalImg.style.display='none';
        }
      }
      if(modalBody){
        modalBody.textContent='';
        var paras=(art.content&&art.content.length)?art.content:[art.excerpt||art.title];
        paras.forEach(function(txt){
          var p=document.createElement('p');
          p.textContent=txt;
          modalBody.appendChild(p);
        });
        if(art.pullQuote){
          var bq=document.createElement('blockquote');
          bq.textContent='"'+art.pullQuote+'"';
          modalBody.appendChild(bq);
        }
      }
      modalBackdrop.classList.add('open');
    }

    function openStaticModal(kind){
      if(kind==='tentang'){
        openArticleModal({
          cat:'Tentang Redaksi',
          title:'Tentang '+SITE_NAME,
          author:'Tim Redaksi '+SITE_NAME,
          date:new Date().toISOString(),
          content:[
            SITE_TAGLINE||'Portal berita independen yang menyajikan kabar terupdate dari berbagai kanal nasional dan internasional.',
            'Portal ini terhubung langsung dengan Studio Blogger untuk pembaruan berita harian, rubrik kategori, dan buletin informasi otomatis.'
          ]
        });
      } else {
        openArticleModal({
          cat:'Kontak Redaksi',
          title:'Hubungi Redaksi '+SITE_NAME,
          author:'Meja Redaksi',
          date:new Date().toISOString(),
          content:[
            'Untuk rilis pers, kerja sama media, atau klarifikasi berita, silakan hubungi tim redaksi melalui formulir komentar resmi atau saluran media sosial yang tertera pada bilah sisi dan footer.',
            'Alamat Blog Terhubung: '+window.location.origin
          ]
        });
      }
    }

    ['navTentang','footerTentang'].forEach(function(id){
      var n=document.getElementById(id);
      if(n) n.addEventListener('click',function(e){e.preventDefault();openStaticModal('tentang');});
    });
    ['navKontak','footerKontak'].forEach(function(id){
      var n=document.getElementById(id);
      if(n) n.addEventListener('click',function(e){e.preventDefault();openStaticModal('kontak');});
    });

    function el(tag,cls,txt){
      var n=document.createElement(tag);
      if(cls)n.className=cls;
      if(txt!==undefined&&txt!==null)n.textContent=String(txt);
      return n;
    }
    function formatDate(iso){
      try{return new Date(iso).toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'});}
      catch(e){return '';}
    }
    function bindArticleLink(anchor, art){
      if(art.isNative && art.url && art.url!=='#'){
        anchor.href=art.url;
      } else {
        anchor.href='#baca';
        anchor.addEventListener('click',function(e){
          e.preventDefault();
          openArticleModal(art);
        });
      }
    }

    function getActiveLabelFilter(){
      var m=window.location.pathname.match(/\\/search\\/label\\/([^/?#]+)/i);
      return m ? decodeURIComponent(m[1]).trim() : '';
    }

    function renderAll(allList){
      if(!allList||!allList.length)return;
      var activeLabel=getActiveLabelFilter();
      var displayList=allList;
      if(activeLabel){
        var filtered=allList.filter(function(item){
          return String(item.cat||'').toLowerCase()===activeLabel.toLowerCase();
        });
        if(filtered.length>0) displayList=filtered;
        if(gridTitleEl) gridTitleEl.textContent='Rubrik '+activeLabel;
      }

      if(hero){
        hero.textContent='';
        var heroPool=displayList.length>=3?displayList:allList;
        var main=heroPool[0];
        var mainA=el('a','hero-main hero-item');
        bindArticleLink(mainA, main);
        if(main.img)mainA.style.backgroundImage="url('"+main.img+"')";
        mainA.appendChild(el('span','category-tag',main.cat||'Berita'));
        mainA.appendChild(el('h2','',main.title));
        mainA.appendChild(el('div','meta',formatDate(main.date)+' • '+(main.author||'Redaksi')));
        hero.appendChild(mainA);
        var side=el('div','hero-side');
        heroPool.slice(1,3).forEach(function(p){
          var sa=el('a','hero-item');
          bindArticleLink(sa, p);
          if(p.img)sa.style.backgroundImage="url('"+p.img+"')";
          sa.appendChild(el('span','category-tag',p.cat||'Berita'));
          sa.appendChild(el('h2','',p.title));
          sa.appendChild(el('div','meta',formatDate(p.date)));
          side.appendChild(sa);
        });
        hero.appendChild(side);
      }

      if(ticker){
        ticker.textContent='';
        allList.slice(0,8).concat(allList.slice(0,8)).forEach(function(p){
          var a=el('a','',p.title);
          bindArticleLink(a, p);
          ticker.appendChild(a);
        });
      }

      if(newsGrid && newsGrid.querySelectorAll('.news-card').length < 3){
        newsGrid.textContent='';
        displayList.slice(0,12).forEach(function(p){
          var card=el('article','news-card');
          var thumb=el('a','thumb');
          bindArticleLink(thumb, p);
          if(p.img){
            var im=document.createElement('img');
            im.src=p.img;
            im.alt=p.title;
            im.loading='lazy';
            im.onerror=function(){im.style.display='none';};
            thumb.appendChild(im);
          }
          thumb.appendChild(el('span','category-tag',p.cat||'Berita'));
          var body=el('div','card-body');
          var h3=el('h3');
          var ta=el('a','',p.title);
          bindArticleLink(ta, p);
          h3.appendChild(ta);
          body.appendChild(h3);
          body.appendChild(el('p','excerpt',p.excerpt||''));
          var meta=el('div','meta');
          meta.appendChild(el('span','author',p.author||'Redaksi'));
          meta.appendChild(el('span','dot'));
          meta.appendChild(el('span','',formatDate(p.date)));
          body.appendChild(meta);
          card.appendChild(thumb);
          card.appendChild(body);
          newsGrid.appendChild(card);
        });
      }

      if(popularEl && popularEl.querySelectorAll('.popular-item').length < 3){
        popularEl.textContent='';
        allList.slice(0,5).forEach(function(p,idx){
          var row=el('div','popular-item');
          row.appendChild(el('div','num','0'+(idx+1)));
          var info=el('div','info');
          var h4=el('h4');
          var pa=el('a','',p.title);
          bindArticleLink(pa, p);
          h4.appendChild(pa);
          info.appendChild(h4);
          info.appendChild(el('div','date',formatDate(p.date)));
          row.appendChild(info);
          popularEl.appendChild(row);
        });
      }
    }

    function mapBloggerEntries(entries){
      return entries.map(function(entry){
        var rawTitle=entry.title&&entry.title.$t?entry.title.$t.trim():'';
        if(!rawTitle)return null;
        var thumb=entry.media$thumbnail?entry.media$thumbnail.url.replace(/s\\d+(-c)?/,'s800'):null;
        if(!thumb&&entry.content&&entry.content.$t){
          var m=entry.content.$t.match(/<img[^>]+src=["']([^"']+)["']/);
          thumb=m?m[1]:null;
        }
        var l=entry.link&&entry.link.find(function(x){return x.rel==='alternate'});
        return {
          title:rawTitle,
          url:l?l.href:'#',
          img:thumb,
          cat:entry.category&&entry.category[0]?entry.category[0].term:'Berita',
          date:entry.published?entry.published.$t:new Date().toISOString(),
          author:entry.author&&entry.author[0]?entry.author[0].name.$t:'Redaksi',
          excerpt:entry.summary?entry.summary.$t:'',
          isNative:true
        };
      }).filter(Boolean);
    }

    function mergeAll(nativeList, remoteList, snapshotList){
      var seen={};
      var out=[];
      nativeList.concat(remoteList).concat(snapshotList).forEach(function(item){
        if(!item||!item.title||!String(item.title).trim())return;
        var k=String(item.title).trim().toLowerCase();
        if(seen[k])return;
        seen[k]=true;
        out.push(item);
      });
      return out;
    }

    renderAll(SNAPSHOT_POSTS);

    var nativeReq=fetch('/feeds/posts/default?alt=json&max-results=12')
      .then(function(r){return r.json()})
      .then(function(data){return mapBloggerEntries((data.feed&&data.feed.entry)||[]);})
      .catch(function(){return [];});

    var remoteReq=(REMOTE_BASE&&REMOTE_BASE.indexOf('ais-dev-')===-1)
      ? fetch(REMOTE_BASE+'/api/remote/posts?limit=16')
          .then(function(r){return r.ok?r.json():null})
          .then(function(payload){
            return ((payload&&payload.articles)||[]).map(function(a){
              return {
                title:a.title,
                url:a.externalUrl||'',
                img:a.imageUrl||null,
                cat:a.category||'Berita',
                date:a.publishedAt,
                author:a.author||'Redaksi',
                excerpt:a.excerpt||'',
                content:a.content||[a.excerpt||a.title],
                pullQuote:a.pullQuote
              };
            });
          })
          .catch(function(){return [];})
      : Promise.resolve([]);

    Promise.all([nativeReq, remoteReq]).then(function(res){
      var merged=mergeAll(res[0], res[1], SNAPSHOT_POSTS);
      if(merged.length)renderAll(merged);
    });
  })();
  //]]>
  </script>
</body>
</html>`;
}
