import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useShowcase } from '../hooks/useShowcase';
import { getImageUrl } from '../lib/utils';
import { formatMoney } from '../config/brand';

// TikTok-style feed: one video per screen, scroll or swipe to the next.
// The video in view plays (muted until tapped); the others pause.
const VideosPage = () => {
  const { data: videos = [], isLoading, error } = useShowcase('video');
  const [muted, setMuted] = useState(true);

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[60vh] text-gray-500">Loading videos…</div>;
  }
  if (error) {
    return <div className="flex items-center justify-center min-h-[60vh] text-gray-600">Videos could not be loaded. Please try again.</div>;
  }
  if (videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
        <h1 className="text-xl font-semibold text-gray-900 mb-2">No videos yet</h1>
        <p className="text-gray-600 mb-6">Product videos will appear here.</p>
        <Link to="/products" className="bg-primary-500 hover:bg-primary-600 text-white font-medium py-2 px-5 rounded-md">Browse products</Link>
      </div>
    );
  }

  return (
    <div className="bg-black">
      <h1 className="sr-only">Videos</h1>
      <div className="h-[calc(100vh-140px)] md:h-[calc(100vh-120px)] overflow-y-scroll snap-y snap-mandatory">
        {videos.map(video => (
          <VideoSlide key={video._id} video={video} muted={muted} onToggleMute={() => setMuted(m => !m)} />
        ))}
      </div>
    </div>
  );
};

const VideoSlide = ({ video, muted, onToggleMute }) => {
  const ref = useRef(null);

  // Play when at least 60% visible, pause otherwise
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) el.play().catch(() => {});
      else el.pause();
    }, { threshold: 0.6 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const price = video.product
    ? (video.product.specialOfferPrice && video.product.specialOfferPrice < video.product.regularPrice ? video.product.specialOfferPrice : video.product.regularPrice)
    : null;

  return (
    <section className="relative h-full snap-start flex items-center justify-center">
      <video
        ref={ref}
        src={getImageUrl(video.mediaUrl)}
        poster={video.thumbnailUrl ? getImageUrl(video.thumbnailUrl) : undefined}
        className="h-full w-full max-w-md object-contain"
        muted={muted}
        loop
        playsInline
        preload="metadata"
        onClick={onToggleMute}
        aria-label={video.title}
      />
      <button
        type="button"
        onClick={onToggleMute}
        className="absolute top-4 right-4 md:right-[calc(50%-13rem)] bg-black/50 text-white text-sm px-3 py-1 rounded-full"
      >
        {muted ? 'Tap for sound' : 'Mute'}
      </button>
      <div className="absolute bottom-0 inset-x-0 max-w-md mx-auto p-4 bg-gradient-to-t from-black/80 to-transparent text-white space-y-2">
        <h2 className="font-semibold">{video.title}</h2>
        {video.caption && <p className="text-sm text-white/85">{video.caption}</p>}
        {video.product && (
          <Link
            to={`/product/${video.product.slug}`}
            className="flex items-center gap-3 bg-white text-gray-900 rounded-md p-2"
          >
            {video.product.image && <img src={getImageUrl(video.product.image)} alt="" className="w-10 h-10 object-cover rounded" />}
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-medium truncate">{video.product.name}</span>
              {price != null && <span className="block text-xs text-gray-600">{formatMoney(price)}</span>}
            </span>
            <span className="text-sm font-medium text-primary-600 whitespace-nowrap">View product</span>
          </Link>
        )}
      </div>
    </section>
  );
};

export default VideosPage;
