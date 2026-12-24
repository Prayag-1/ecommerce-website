import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { getImageUrl } from '../../lib/utils';

// Plays a linked YouTube / TikTok / Instagram / Facebook video inside the store.
//
// Facade pattern, on purpose: until someone presses play this renders only an
// image and a button. The provider's iframe is mounted on the first tap, which
// means
//   - no third-party script, cookie or tracker loads on page view,
//   - a page with twelve videos costs one image each, not twelve embeds,
//   - the grid can be styled to match the store, because at rest it is ours.
//
// The frame uses the stored `orientation` rather than guessing: a 9:16 Reel in
// a 16:9 box sits in black bars, which is what makes an embed look pasted on.
//
// Once playing, the provider's own interface takes over inside the iframe.
// YouTube's nocookie player is close to plain; TikTok and Instagram draw their
// own captions, avatar and buttons, and that cannot be restyled from outside.

const PROVIDER_LABEL = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  facebook: 'Facebook',
};

// Only these hosts may ever be framed. The URL is built server-side, but a
// stored document could be edited directly in the database, so the storefront
// refuses anything it does not recognise instead of framing it.
const ALLOWED_EMBED_HOSTS = [
  'www.youtube-nocookie.com',
  'www.youtube.com',
  'www.tiktok.com',
  'www.instagram.com',
  'www.facebook.com',
];

const isSafeEmbedUrl = (url) => {
  try {
    const u = new URL(String(url));
    return u.protocol === 'https:' && ALLOWED_EMBED_HOSTS.includes(u.hostname);
  } catch {
    return false;
  }
};

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="w-7 h-7 translate-x-[2px]" fill="currentColor">
    <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.14-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
  </svg>
);

const ExternalEmbed = ({ item, className = '', rounded = true, autoFrame = false }) => {
  const [playing, setPlaying] = useState(autoFrame);

  const poster = getImageUrl(item.thumbnailUrl || item.posterUrl || '');
  const portrait = item.orientation !== 'landscape';
  const label = PROVIDER_LABEL[item.provider] || 'Video';
  const safe = isSafeEmbedUrl(item.embedUrl);

  const shape = [
    portrait ? 'aspect-[9/16]' : 'aspect-video',
    rounded ? 'rounded-lg' : '',
    'relative overflow-hidden bg-gray-100 w-full',
  ].join(' ');

  if (!safe) {
    return (
      <div className={`${shape} ${className} flex items-center justify-center`}>
        <p className="text-sm text-gray-500 px-4 text-center">This video is unavailable.</p>
      </div>
    );
  }

  if (playing) {
    return (
      <div className={`${shape} ${className}`}>
        <iframe
          src={`${item.embedUrl}${item.embedUrl.includes('?') ? '&' : '?'}autoplay=1`}
          title={item.title || label}
          className="absolute inset-0 w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      className={`${shape} ${className} group block text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2`}
      aria-label={item.title ? `Play: ${item.title}` : `Play ${label} video`}
    >
      {poster ? (
        <img
          src={poster}
          alt=""
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          loading="lazy"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-primary-700 to-primary-500" />
      )}

      {/* Darkened toward the bottom so white text stays readable on any poster */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

      <span className="absolute inset-0 flex items-center justify-center">
        <span className="flex items-center justify-center w-14 h-14 rounded-full bg-white/95 text-primary-600 shadow-lg transition-transform duration-200 group-hover:scale-110 group-active:scale-95">
          <PlayIcon />
        </span>
      </span>

      {item.title && (
        <span className="absolute left-3 right-3 bottom-3 text-white">
          <span className="block text-sm font-medium leading-snug line-clamp-2 drop-shadow">{item.title}</span>
          <span className="block text-[11px] text-white/70 mt-0.5">{label}</span>
        </span>
      )}
      {!item.title && (
        <span className="absolute right-3 bottom-3 text-[11px] text-white/80">{label}</span>
      )}
    </button>
  );
};

ExternalEmbed.propTypes = {
  item: PropTypes.shape({
    title: PropTypes.string,
    provider: PropTypes.string,
    embedUrl: PropTypes.string,
    posterUrl: PropTypes.string,
    thumbnailUrl: PropTypes.string,
    orientation: PropTypes.string,
  }).isRequired,
  className: PropTypes.string,
  rounded: PropTypes.bool,
  // Skip the poster and mount the iframe immediately (full-screen viewers)
  autoFrame: PropTypes.bool,
};

export default ExternalEmbed;
