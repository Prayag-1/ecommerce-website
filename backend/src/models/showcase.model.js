const mongoose = require('mongoose');

// Stories (Instagram-style, shown as circles on the homepage) and short
// videos (TikTok-style feed at /videos).
//
// Two sources:
//   source: 'upload'   - a file from this store's media library (mediaUrl)
//   source: 'external'  - a link to YouTube, TikTok, Instagram or Facebook.
//                         The link is parsed ONCE on save by
//                         utils/externalVideo.js, and provider, externalId,
//                         embedUrl, posterUrl and orientation are stored here.
//                         The storefront renders those fields and does no
//                         parsing of its own.
const showcaseSchema = new mongoose.Schema({
  kind: {
    type: String,
    enum: ['story', 'video'],
    required: true,
    index: true
  },
  title: {
    type: String,
    trim: true,
    maxlength: 120,
    required: [true, 'A title is required']
  },
  caption: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ''
  },
  // Where the content comes from.
  source: {
    type: String,
    enum: ['upload', 'external'],
    default: 'upload',
    required: true,
    index: true
  },

  // --- source: 'upload' ---
  mediaType: {
    type: String,
    enum: ['image', 'video'],
    required: function () { return this.source === 'upload'; }
  },
  mediaUrl: {
    type: String,
    required: [function () { return this.source === 'upload'; }, 'An image or video is required'],
    trim: true,
    default: ''
  },

  // --- source: 'external' --- all derived from externalUrl on save
  provider: {
    type: String,
    enum: ['youtube', 'tiktok', 'instagram', 'facebook', null],
    default: null
  },
  // The link the admin pasted, kept so it can be shown and re-parsed later
  externalUrl: { type: String, trim: true, default: '' },
  // The provider's own id for the video
  externalId: { type: String, trim: true, default: '' },
  // The src for the player iframe
  embedUrl: { type: String, trim: true, default: '' },
  // Poster shown before play. Auto-filled for YouTube; for the others the
  // admin uploads one, because those providers expose no public thumbnail.
  posterUrl: { type: String, trim: true, default: '' },
  // Decides whether the player gets a 9:16 or 16:9 frame. Getting this wrong
  // is what makes an embed look pasted on, so it is stored, not guessed.
  orientation: {
    type: String,
    enum: ['portrait', 'landscape'],
    default: 'portrait'
  },
  // Optional cover image (story circle / video poster)
  thumbnailUrl: {
    type: String,
    trim: true,
    default: ''
  },
  // Optional: the product this story/video is about
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  order: {
    type: Number,
    default: 0
  },
  // Optional: hide automatically after this date (e.g. a 24-hour story)
  expiresAt: {
    type: Date,
    default: null
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, { timestamps: true });

showcaseSchema.index({ kind: 1, isActive: 1, order: 1 });

// The image the storefront should show before play, whatever the source.
showcaseSchema.virtual('coverUrl').get(function () {
  if (this.thumbnailUrl) return this.thumbnailUrl;
  if (this.source === 'external') return this.posterUrl || '';
  return this.mediaType === 'image' ? this.mediaUrl : '';
});

showcaseSchema.set('toJSON', { virtuals: true });
showcaseSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Showcase', showcaseSchema);
