const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseExternalVideo } = require('../../src/utils/externalVideo.js');

const ok = (url, expect) => {
  const r = parseExternalVideo(url);
  for (const [k, v] of Object.entries(expect)) {
    assert.equal(r[k], v, `${url} -> ${k}`);
  }
};
const fails = (url, re) => assert.throws(() => parseExternalVideo(url), re, url);

test('youtube: every common url shape', () => {
  const ID = 'dQw4w9WgXcQ';
  for (const u of [
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}&t=42s`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abc`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
    `www.youtube.com/watch?v=${ID}`,
  ]) ok(u, { provider: 'youtube', externalId: ID, orientation: 'landscape' });
});

test('youtube shorts are portrait', () => {
  ok('https://www.youtube.com/shorts/dQw4w9WgXcQ', { provider: 'youtube', orientation: 'portrait' });
});

test('youtube embed is nocookie and poster is predictable', () => {
  const r = parseExternalVideo('https://youtu.be/dQw4w9WgXcQ');
  assert.match(r.embedUrl, /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
  assert.equal(r.posterUrl, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
});

test('youtube: bad ids rejected', () => {
  fails('https://www.youtube.com/watch?v=short', /Only YouTube/);
  fails('https://www.youtube.com/', /Only YouTube/);
  fails('https://www.youtube.com/@somechannel', /Only YouTube/);
});

test('tiktok full links parse, portrait', () => {
  ok('https://www.tiktok.com/@someone/video/7234567890123456789',
     { provider: 'tiktok', externalId: '7234567890123456789', orientation: 'portrait' });
  ok('https://tiktok.com/@a.b_c/video/1234567890?is_from_webapp=1',
     { provider: 'tiktok', externalId: '1234567890' });
});

test('tiktok short links give an admin-readable error', () => {
  fails('https://vm.tiktok.com/ZMabcdef/', /full link/);
  fails('https://www.tiktok.com/t/ZMabcdef/', /full link/);
});

test('instagram reels and posts', () => {
  ok('https://www.instagram.com/reel/Cx1y2Z3aBcD/', { provider: 'instagram', externalId: 'Cx1y2Z3aBcD', orientation: 'portrait' });
  ok('https://instagram.com/reels/Cx1y2Z3aBcD/', { provider: 'instagram', orientation: 'portrait' });
  ok('https://www.instagram.com/tv/Cx1y2Z3aBcD/', { orientation: 'portrait' });
  ok('https://www.instagram.com/p/Cx1y2Z3aBcD/', { orientation: 'landscape' });
});

test('instagram embed url shape', () => {
  const r = parseExternalVideo('https://www.instagram.com/reel/Cx1y2Z3aBcD/');
  assert.equal(r.embedUrl, 'https://www.instagram.com/reel/Cx1y2Z3aBcD/embed/captioned/');
});

test('facebook reels, videos and watch', () => {
  ok('https://www.facebook.com/reel/1234567890', { provider: 'facebook', externalId: '1234567890', orientation: 'portrait' });
  ok('https://www.facebook.com/watch/?v=1234567890', { provider: 'facebook', orientation: 'landscape' });
  ok('https://www.facebook.com/someone/videos/1234567890', { provider: 'facebook', externalId: '1234567890' });
  fails('https://fb.watch/abc123/', /full link/);
});

test('facebook embed encodes the canonical url', () => {
  const r = parseExternalVideo('https://www.facebook.com/reel/1234567890');
  assert.match(r.embedUrl, /plugins\/video\.php\?href=https%3A%2F%2Fwww\.facebook\.com%2Freel%2F1234567890/);
});

test('rubbish input gets a message an admin can act on', () => {
  fails('', /Paste a video link/);
  fails('not a url at all', /Only YouTube|whole link/);
  fails('https://vimeo.com/123456', /Only YouTube, TikTok, Instagram and Facebook/);
  fails('javascript:alert(1)', /Only http and https|whole link/);
});

test('no provider returns a poster except youtube', () => {
  assert.equal(parseExternalVideo('https://www.tiktok.com/@a/video/123456').posterUrl, '');
  assert.equal(parseExternalVideo('https://www.instagram.com/reel/Cx1y2Z3aBcD/').posterUrl, '');
  assert.notEqual(parseExternalVideo('https://youtu.be/dQw4w9WgXcQ').posterUrl, '');
});
