// Stories and short videos
const mongoose = require('mongoose');
const Showcase = require('../models/showcase.model');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const catchAsync = require('../utils/catchAsync');
const { parseExternalVideo } = require('../utils/externalVideo');

const KINDS = ['story', 'video'];
const PRODUCT_FIELDS = 'name slug images regularPrice specialOfferPrice status approvalStatus';

// Only media from this store's own uploads (local /uploads or the configured
// cloud storage URL) or https links may be used
const isAllowedMediaUrl = (url) => {
  const u = String(url || '').trim();
  if (!u) return false;
  if (u.startsWith('/uploads/')) return !u.includes('..');
  return /^https:\/\/[^\s"'<>]+$/i.test(u);
};

// Fields an admin may set
const pickFields = (body) => {
  const out = {};
  for (const key of ['kind', 'title', 'caption', 'mediaType', 'mediaUrl', 'thumbnailUrl', 'isActive', 'order', 'expiresAt', 'source', 'externalUrl']) {
    if (body[key] !== undefined) out[key] = body[key];
  }
  // provider, externalId, embedUrl, posterUrl and orientation are derived from
  // externalUrl on save and are never accepted from the client.
  for (const derived of ['provider', 'externalId', 'embedUrl', 'posterUrl', 'orientation']) {
    delete out[derived];
  }
  if (body.product !== undefined) {
    out.product = body.product && mongoose.Types.ObjectId.isValid(body.product) ? body.product : null;
  }
  if (out.expiresAt === '') out.expiresAt = null;
  if (out.order !== undefined) out.order = Number(out.order) || 0;
  return out;
};

// For source:'external', parse the pasted link and fill the derived fields.
// Throws ApiError(400) with the parser's own admin-facing message.
const applyExternal = (data, existing = {}) => {
  const url = data.externalUrl ?? existing.externalUrl;
  try {
    const v = parseExternalVideo(url);
    data.provider = v.provider;
    data.externalId = v.externalId;
    data.embedUrl = v.embedUrl;
    data.orientation = v.orientation;
    data.externalUrl = v.watchUrl;
    // Keep an admin-supplied thumbnail; otherwise use the provider's poster.
    data.posterUrl = v.posterUrl;
    // An external item has no uploaded file.
    data.mediaUrl = '';
    data.mediaType = undefined;
  } catch (err) {
    throw new ApiError(400, err.message);
  }
  const thumbnailUrl = data.thumbnailUrl ?? existing.thumbnailUrl;
  if (thumbnailUrl && !isAllowedMediaUrl(thumbnailUrl)) {
    throw new ApiError(400, 'Choose a cover image from the media library (or an https link)');
  }
  // Providers other than YouTube give us no poster, so without a cover image
  // the card would be a blank box. Say so rather than shipping an empty tile.
  if (!thumbnailUrl && !data.posterUrl) {
    throw new ApiError(400, `${data.provider} does not provide a thumbnail. Add a cover image for this video.`);
  }
  return data;
};

const validateMedia = (data, existing = {}) => {
  const mediaUrl = data.mediaUrl ?? existing.mediaUrl;
  const thumbnailUrl = data.thumbnailUrl ?? existing.thumbnailUrl;
  if (!isAllowedMediaUrl(mediaUrl)) {
    throw new ApiError(400, 'Choose an image or video from the media library (or an https link)');
  }
  if (thumbnailUrl && !isAllowedMediaUrl(thumbnailUrl)) {
    throw new ApiError(400, 'The cover image must come from the media library (or an https link)');
  }
  const kind = data.kind ?? existing.kind;
  if (!KINDS.includes(kind)) throw new ApiError(400, 'Kind must be "story" or "video"');
  const mediaType = data.mediaType ?? existing.mediaType;
  if (kind === 'video' && mediaType !== 'video') {
    throw new ApiError(400, 'Items in the video feed need a video file');
  }
};

// Hide products that customers cannot buy
const publicProduct = (p) => (p && p.status === 'active' && p.approvalStatus === 'approved')
  ? { _id: p._id, name: p.name, slug: p.slug, image: p.images?.[0] || '', regularPrice: p.regularPrice, specialOfferPrice: p.specialOfferPrice }
  : null;

// @desc    Active stories or videos for the storefront
// @route   GET /api/showcase?kind=story|video
// @access  Public
exports.getPublicShowcase = catchAsync(async (req, res) => {
  const kind = KINDS.includes(req.query.kind) ? req.query.kind : 'story';
  const now = new Date();
  const items = await Showcase.find({
    kind,
    isActive: true,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }]
  })
    .sort({ order: 1, createdAt: -1 })
    .limit(50)
    .populate('product', PRODUCT_FIELDS)
    .lean();

  res.status(200).json(new ApiResponse(200, items.map(i => ({
    _id: i._id,
    kind: i.kind,
    title: i.title,
    caption: i.caption,
    mediaType: i.mediaType,
    mediaUrl: i.mediaUrl,
    thumbnailUrl: i.thumbnailUrl,
    product: publicProduct(i.product),
    createdAt: i.createdAt
  })), 'Showcase items'));
});

// @desc    All stories and videos (admin)
// @route   GET /api/showcase/admin
// @access  Private/Admin
exports.getAdminShowcase = catchAsync(async (req, res) => {
  const filter = KINDS.includes(req.query.kind) ? { kind: req.query.kind } : {};
  const items = await Showcase.find(filter)
    .sort({ kind: 1, order: 1, createdAt: -1 })
    .populate('product', 'name slug');
  res.status(200).json(new ApiResponse(200, items, 'Showcase items'));
});

// @route   POST /api/showcase
// @access  Private/Admin
exports.createShowcase = catchAsync(async (req, res) => {
  const data = pickFields(req.body || {});
  if (data.source === 'external') applyExternal(data);
  else validateMedia(data);
  const item = await Showcase.create({ ...data, createdBy: req.user._id });
  res.status(201).json(new ApiResponse(201, item, 'Saved'));
});

// @route   PUT /api/showcase/:id
// @access  Private/Admin
exports.updateShowcase = catchAsync(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw new ApiError(404, 'Not found');
  const item = await Showcase.findById(req.params.id);
  if (!item) throw new ApiError(404, 'Not found');
  const data = pickFields(req.body || {});
  // The source may be switched on an existing item, so decide from the
  // incoming value when given, otherwise from what is stored.
  const source = data.source ?? item.source;
  if (source === 'external') {
    data.source = 'external';
    applyExternal(data, item);
  } else {
    data.source = 'upload';
    validateMedia(data, item);
    // Leaving stale external fields behind would make the storefront try to
    // embed a video this item no longer points at.
    Object.assign(data, { provider: null, externalUrl: '', externalId: '', embedUrl: '', posterUrl: '' });
  }
  Object.assign(item, data);
  await item.save();
  res.status(200).json(new ApiResponse(200, item, 'Saved'));
});

// @route   DELETE /api/showcase/:id
// @access  Private/Admin
exports.deleteShowcase = catchAsync(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw new ApiError(404, 'Not found');
  const item = await Showcase.findByIdAndDelete(req.params.id);
  if (!item) throw new ApiError(404, 'Not found');
  res.status(200).json(new ApiResponse(200, {}, 'Deleted'));
});
