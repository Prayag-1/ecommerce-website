// Parses a pasted social video link into the pieces the storefront needs.
//
// Run once when an admin saves a showcase item, never at render time: the
// stored result is what the API returns, so the frontend holds no parsing
// logic and a provider URL change cannot break pages that are already live.
//
// Deliberately offline: no network calls, no oEmbed, no API keys. Short links
// (vm.tiktok.com, fb.watch, youtu.be/shortened redirectors) cannot be resolved
// without a request, so those are rejected with a message telling the admin to
// paste the full link instead of guessing at an id.

const PROVIDERS = ['youtube', 'tiktok', 'instagram', 'facebook'];

// Vertical players get a 9:16 frame, landscape gets 16:9. Getting this wrong
// is what makes an embed look pasted on: a Reel in a 16:9 box sits in black bars.
const PORTRAIT = 'portrait';
const LANDSCAPE = 'landscape';

const clean = (url) => String(url || '').trim();

/** YouTube ids are 11 chars of [A-Za-z0-9_-]. */
const isYouTubeId = (id) => /^[A-Za-z0-9_-]{11}$/.test(id);

function parseYouTube(u) {
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  if (!['youtube.com', 'youtube-nocookie.com', 'youtu.be'].includes(host)) return null;

  let id = null;
  let orientation = LANDSCAPE;

  if (host === 'youtu.be') {
    id = u.pathname.slice(1).split('/')[0];
  } else {
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts[0] === 'watch') {
      id = u.searchParams.get('v');
    } else if (parts[0] === 'shorts') {
      id = parts[1];
      orientation = PORTRAIT; // Shorts are vertical by definition
    } else if (parts[0] === 'embed' || parts[0] === 'live' || parts[0] === 'v') {
      id = parts[1];
    }
  }

  if (!id || !isYouTubeId(id)) return null;

  return {
    provider: 'youtube',
    externalId: id,
    orientation,
    // nocookie: YouTube sets no tracking cookie until the viewer presses play
    embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`,
    // Predictable thumbnail, no API key needed. hqdefault always exists.
    posterUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    watchUrl: `https://www.youtube.com/watch?v=${id}`,
  };
}

function parseTikTok(u) {
  const host = u.hostname.replace(/^www\./, '');
  if (!host.endsWith('tiktok.com')) return null;

  // vm.tiktok.com/XXXX and tiktok.com/t/XXXX are redirect shorteners; the
  // numeric id only exists after following them, which needs a network call.
  if (host.startsWith('vm.') || host.startsWith('vt.') || u.pathname.startsWith('/t/')) {
    return { error: 'Short TikTok links cannot be read. Open the video on TikTok, copy the full link from the address bar, and paste that instead.' };
  }

  const m = u.pathname.match(/\/video\/(\d{6,})/);
  if (!m) return null;
  const id = m[1];

  return {
    provider: 'tiktok',
    externalId: id,
    orientation: PORTRAIT,
    embedUrl: `https://www.tiktok.com/embed/v2/${id}`,
    posterUrl: '', // TikTok exposes no thumbnail without oEmbed; admin supplies one
    watchUrl: clean(u.href),
  };
}

function parseInstagram(u) {
  const host = u.hostname.replace(/^www\./, '');
  if (host !== 'instagram.com' && !host.endsWith('.instagram.com')) return null;

  const m = u.pathname.match(/\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/);
  if (!m) return null;
  const kind = m[1] === 'reels' ? 'reel' : m[1];
  const code = m[2];

  return {
    provider: 'instagram',
    externalId: code,
    // Reels and IGTV are vertical; a /p/ post can be either, so assume square-ish
    orientation: kind === 'p' ? LANDSCAPE : PORTRAIT,
    embedUrl: `https://www.instagram.com/${kind}/${code}/embed/captioned/`,
    posterUrl: '', // requires an access token; admin supplies one
    watchUrl: `https://www.instagram.com/${kind}/${code}/`,
  };
}

function parseFacebook(u) {
  const host = u.hostname.replace(/^(www|web|m)\./, '');
  if (host === 'fb.watch') {
    return { error: 'Short fb.watch links cannot be read. Open the video on Facebook, copy the full link, and paste that instead.' };
  }
  if (host !== 'facebook.com') return null;

  const reel = u.pathname.match(/\/reel\/(\d+)/);
  const videos = u.pathname.match(/\/videos\/(\d+)/);
  const watchId = u.pathname.startsWith('/watch') ? u.searchParams.get('v') : null;
  const id = reel?.[1] || videos?.[1] || watchId;
  if (!id) return null;

  const canonical = reel
    ? `https://www.facebook.com/reel/${id}`
    : `https://www.facebook.com/watch/?v=${id}`;

  return {
    provider: 'facebook',
    externalId: id,
    orientation: reel ? PORTRAIT : LANDSCAPE,
    embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(canonical)}&show_text=false`,
    posterUrl: '',
    watchUrl: canonical,
  };
}

/**
 * Parse a social video URL.
 *
 * @param {string} url
 * @returns {{provider, externalId, orientation, embedUrl, posterUrl, watchUrl}}
 * @throws {Error} with a message written for the admin, not the developer
 */
function parseExternalVideo(url) {
  const raw = clean(url);
  if (!raw) throw new Error('Paste a video link first.');

  let u;
  try {
    u = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
  } catch {
    throw new Error('That does not look like a web address. Paste the whole link, starting with https://');
  }

  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw new Error('Only http and https links can be used.');
  }

  for (const parse of [parseYouTube, parseTikTok, parseInstagram, parseFacebook]) {
    const result = parse(u);
    if (result?.error) throw new Error(result.error);
    if (result) return result;
  }

  throw new Error('Only YouTube, TikTok, Instagram and Facebook video links are supported. Check the link points at a single video.');
}

module.exports = { parseExternalVideo, PROVIDERS, PORTRAIT, LANDSCAPE };
