const mongoose = require('mongoose');

// Stories (Instagram-style, shown as circles on the homepage) and short
// videos (TikTok-style feed at /videos). Media files are uploaded through the
// media library; this stores where they are and what they link to.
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
  mediaType: {
    type: String,
    enum: ['image', 'video'],
    required: true
  },
  mediaUrl: {
    type: String,
    required: [true, 'An image or video is required'],
    trim: true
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

module.exports = mongoose.model('Showcase', showcaseSchema);
