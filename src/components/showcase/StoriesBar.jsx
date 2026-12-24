import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useShowcase } from '../../hooks/useShowcase';
import { getImageUrl } from '../../lib/utils';
import ExternalEmbed from './ExternalEmbed';

const IMAGE_SECONDS = 5;

// Instagram-style stories: a row of circles; tapping one opens a full-screen
// viewer that moves on by itself (images after 5 s, videos when they end).
const StoriesBar = () => {
  const { data: stories = [] } = useShowcase('story');
  const [openIndex, setOpenIndex] = useState(null);
  const [seen, setSeen] = useState(() => {
    try { return JSON.parse(localStorage.getItem('seenStories') || '[]'); } catch { return []; }
  });

  const markSeen = useCallback((id) => {
    setSeen(prev => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id].slice(-200);
      try { localStorage.setItem('seenStories', JSON.stringify(next)); } catch { /* storage may be unavailable */ }
      return next;
    });
  }, []);

  if (stories.length === 0) return null;

  return (
    <section className="bg-white border-b border-gray-100" aria-label="Stories">
      <div className="md:page-wrap py-4 flex gap-4 overflow-x-auto scrollbar-hide">
        {stories.map((story, index) => {
          const cover = getImageUrl(
            story.thumbnailUrl
            || (story.source === 'external' ? story.posterUrl : '')
            || (story.mediaType === 'image' ? story.mediaUrl : '')
          );
          const isSeen = seen.includes(story._id);
          return (
            <button
              key={story._id}
              type="button"
              onClick={() => setOpenIndex(index)}
              className="flex flex-col items-center gap-1 flex-shrink-0 w-20 focus:outline-none"
              aria-label={`Open story: ${story.title}`}
            >
              <span className={`p-[3px] rounded-full ${isSeen ? 'bg-gray-300' : 'bg-primary-500'}`}>
                <span className="block w-16 h-16 rounded-full border-2 border-white overflow-hidden bg-gray-100">
                  {cover ? (
                    <img src={cover} alt="" className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    story.source === 'external'
                      ? <span className="block w-full h-full bg-gradient-to-br from-primary-700 to-primary-500" />
                      : <video src={getImageUrl(story.mediaUrl)} className="w-full h-full object-cover" muted playsInline preload="metadata" />
                  )}
                </span>
              </span>
              <span className="text-xs text-gray-700 truncate w-full text-center">{story.title}</span>
            </button>
          );
        })}
      </div>

      {openIndex !== null && (
        <StoryViewer
          stories={stories}
          startIndex={openIndex}
          onSeen={markSeen}
          onClose={() => setOpenIndex(null)}
        />
      )}
    </section>
  );
};

const StoryViewer = ({ stories, startIndex, onSeen, onClose }) => {
  const [index, setIndex] = useState(startIndex);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const videoRef = useRef(null);
  const story = stories[index];

  const next = useCallback(() => {
    if (index < stories.length - 1) { setIndex(i => i + 1); setProgress(0); } else { onClose(); }
  }, [index, stories.length, onClose]);
  const prev = useCallback(() => {
    if (index > 0) { setIndex(i => i - 1); setProgress(0); }
  }, [index]);

  useEffect(() => { onSeen(story._id); }, [story._id, onSeen]);

  // Images advance on a timer; videos report their own progress
  useEffect(() => {
    // External stories never auto-advance: the provider's iframe reports no
    // progress, so a timer would cut the video off mid-play.
    if (story.source === 'external') return undefined;
    if (story.mediaType !== 'image' || paused) return undefined;
    const started = Date.now() - progress * IMAGE_SECONDS * 1000;
    const timer = setInterval(() => {
      const p = (Date.now() - started) / (IMAGE_SECONDS * 1000);
      if (p >= 1) { clearInterval(timer); next(); } else { setProgress(p); }
    }, 50);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only when the story or pause state changes
  }, [index, paused, story.mediaType, story.source, next]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (paused) v.pause(); else v.play().catch(() => {});
  }, [paused, index]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; };
  }, [next, prev, onClose]);

  return (
    <div className="fixed inset-0 z-[100] bg-black flex items-center justify-center" role="dialog" aria-modal="true" aria-label={story.title}>
      <div className="relative w-full h-full max-w-md mx-auto bg-black">
        {/* Progress bars */}
        <div className="absolute top-2 left-2 right-2 z-20 flex gap-1">
          {stories.map((s, i) => (
            <div key={s._id} className="h-1 flex-1 bg-gray-500 rounded overflow-hidden">
              <div className="h-full bg-white" style={{ width: `${i < index ? 100 : i === index ? Math.round(progress * 100) : 0}%` }} />
            </div>
          ))}
        </div>
        <div className="absolute top-5 left-3 right-3 z-20 flex items-center justify-between text-white">
          <span className="text-sm font-medium drop-shadow">{story.title}</span>
          <button type="button" onClick={onClose} className="p-2 text-2xl leading-none" aria-label="Close stories">×</button>
        </div>

        {story.source === 'external' ? (
          <div className="w-full h-full flex items-center justify-center">
            <ExternalEmbed key={story._id} item={story} rounded={false} autoFrame />
          </div>
        ) : story.mediaType === 'video' ? (
          <video
            key={story._id}
            ref={videoRef}
            src={getImageUrl(story.mediaUrl)}
            poster={story.thumbnailUrl ? getImageUrl(story.thumbnailUrl) : undefined}
            className="w-full h-full object-contain"
            autoPlay
            playsInline
            onTimeUpdate={(e) => e.currentTarget.duration && setProgress(e.currentTarget.currentTime / e.currentTarget.duration)}
            onEnded={next}
          />
        ) : (
          <img key={story._id} src={getImageUrl(story.mediaUrl)} alt={story.title} className="w-full h-full object-contain" />
        )}

        {/* Tap left/right to move, hold to pause */}
        <button type="button" className="absolute inset-y-0 left-0 w-1/3 z-10" aria-label="Previous story" onClick={prev}
          onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)} />
        <button type="button" className="absolute inset-y-0 right-0 w-2/3 z-10" aria-label="Next story" onClick={next}
          onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)} />

        {(story.caption || story.product) && (
          <div className="absolute bottom-0 inset-x-0 z-20 p-4 bg-gray-950 text-white space-y-3">
            {story.caption && <p className="text-sm">{story.caption}</p>}
            {story.product && (
              <Link to={`/product/${story.product.slug}`} onClick={onClose}
                className="block text-center bg-white text-gray-900 font-medium py-2 rounded-md">
                View {story.product.name}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default StoriesBar;
