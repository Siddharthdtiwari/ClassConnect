// Opens documents inside the app. The screen that shows them is DocViewerHost (mounted once in the root layout).
type Opener = (doc: { url: string; title?: string }) => void;
let opener: Opener | null = null;
export function registerDocOpener(fn: Opener | null) { opener = fn; }

/** Open a PDF, Drive/Docs link, YouTube video, image or web page in the in-app viewer. */
export function openDoc(url: string | undefined | null, title?: string) {
  if (!url || typeof url !== 'string' || !/^https?:\/\//i.test(url)) return false;
  if (opener) { opener({ url, title }); return true; }
  return false;
}

/** How to show a link: the URL to load in the WebView, plus what kind of thing it is. */
export function resolveDoc(raw: string): { src: string; kind: 'pdf' | 'drive' | 'video' | 'image' | 'page'; original: string } {
  let u: URL;
  try { u = new URL(raw); } catch { return { src: raw, kind: 'page', original: raw }; }
  const host = u.hostname.replace(/^www\./, '');
  const path = u.pathname;

  // Google Drive file: .../file/d/ID/view  or  open?id=ID  ->  /preview (works inside a WebView, no sign-in for shared files)
  if (host === 'drive.google.com') {
    const m = path.match(/\/file\/d\/([^/]+)/) || null;
    const id = m ? m[1] : u.searchParams.get('id');
    if (id) return { src: `https://drive.google.com/file/d/${id}/preview`, kind: 'drive', original: raw };
  }
  // Google Docs / Sheets / Slides
  if (host === 'docs.google.com') {
    const m = path.match(/^\/(document|spreadsheets|presentation)\/d\/([^/]+)/);
    if (m) return { src: `https://docs.google.com/${m[1]}/d/${m[2]}/preview`, kind: 'drive', original: raw };
  }
  // YouTube
  if (host === 'youtu.be' || host.endsWith('youtube.com')) {
    const id = host === 'youtu.be' ? path.slice(1) : u.searchParams.get('v') || (path.startsWith('/embed/') ? path.split('/')[2] : '') || (path.startsWith('/shorts/') ? path.split('/')[2] : '');
    if (id) return { src: `https://www.youtube.com/embed/${id}?playsinline=1`, kind: 'video', original: raw };
  }
  if (/\.(png|jpe?g|gif|webp)$/i.test(path)) return { src: raw, kind: 'image', original: raw };
  // PDFs (including the website's own receipt / report / fee-summary PDFs): Android's WebView cannot draw a PDF, so use Google's viewer.
  if (/\.pdf$/i.test(path) || /\/public\/(receipt|report|fee-summary)\//.test(path) || /\/raw\/upload\//.test(path)) {
    return { src: `https://docs.google.com/gview?embedded=1&url=${encodeURIComponent(raw)}`, kind: 'pdf', original: raw };
  }
  return { src: raw, kind: 'page', original: raw };
}
