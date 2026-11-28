const multer = require('multer');
const path = require('path');
const sharp = require('sharp');
const Media = require('../models/media.model');
const { bufferMatchesName } = require('../utils/fileSignature');
const storage = require('../services/storage.service');

// Define resize presets
const RESIZE_PRESETS = {
  original: null,
  product: { width: 800, height: 800 },
  thumbnail: { width: 300, height: 300 }
};

// Uploads are held in memory, checked, resized if needed, then written to
// the configured storage (local disk or S3-compatible, see storage.service.js)
const memoryStorage = multer.memoryStorage();

// Allowed extensions and the MIME types each may be sent with
const ALLOWED_FILES = {
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.gif': ['image/gif'],
  '.webp': ['image/webp'],
  '.mp4': ['video/mp4'],
  '.mpeg': ['video/mpeg'],
  '.mov': ['video/quicktime'],
  '.webm': ['video/webm'],
  '.pdf': ['application/pdf'],
  '.doc': ['application/msword'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.xls': ['application/vnd.ms-excel'],
  '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
};

// File filter: both the extension and the declared MIME type must be allowed
const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const allowedMimes = ALLOWED_FILES[ext];
  if (allowedMimes && allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type'), false);
  }
};

const upload = multer({
  storage: memoryStorage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB per file (short product videos)
    files: 10
  }
});

// Resize an image buffer to a preset; returns the original buffer when no resize is asked
const processImage = async (buffer, size) => {
  if (!size) return buffer;
  return sharp(buffer)
    .resize(size.width, size.height, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 1 }
    })
    .toBuffer();
};

// @desc    Upload media files
// @route   POST /api/media/upload
// @access  Private
const uploadMedia = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No files uploaded'
      });
    }

    const resizeOption = req.body.resize || 'original';
    if (!RESIZE_PRESETS.hasOwnProperty(resizeOption)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid resize option'
      });
    }

    // Reject the whole batch if any file's contents don't match its extension
    const badFile = req.files.find(file => !bufferMatchesName(file.buffer, file.originalname));
    if (badFile) {
      return res.status(400).json({
        success: false,
        error: `File contents do not match its type: ${path.basename(badFile.originalname)}`
      });
    }

    const mediaItems = await Promise.all(
      req.files.map(async (file) => {
        const size = file.mimetype.startsWith('image/') ? RESIZE_PRESETS[resizeOption] : null;
        const body = size ? await processImage(file.buffer, size) : file.buffer;
        let key = storage.uniqueName(file.originalname);
        if (size) key = key.replace(/(.[a-z0-9]+)$/, `_${size.width}x${size.height}$1`);

        const saved = await storage.save({ key, body, contentType: file.mimetype, visibility: 'public' });

        const media = await Media.create({
          name: file.originalname,
          type: file.mimetype,
          size: body.length,
          url: saved.url,
          storageKey: saved.key,
          createdBy: req.user.id,
          resizeOption: resizeOption
        });

        return media;
      })
    );

    res.status(201).json({
      success: true,
      data: mediaItems
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
};

// @desc    Get all media items
// @route   GET /api/media
// @access  Private
const getMedia = async (req, res) => {
  try {
    const media = await Media.find().sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      media
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
};

// @desc    Delete media item
// @route   DELETE /api/media/:id
// @access  Private
const deleteMedia = async (req, res) => {
  try {
    const media = await Media.findById(req.params.id);

    if (!media) {
      return res.status(404).json({
        success: false,
        error: 'Media not found'
      });
    }

    // Check if user is authorized to delete
    if (media.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to delete this media'
      });
    }

    // Delete the stored file (older records have no storageKey; derive it from the URL)
    const key = media.storageKey || storage.keyFromPublicUrl(media.url)?.key;
    if (key) {
      await storage.remove({ key, visibility: 'public' }).catch(err => console.error('Could not delete stored file:', err.message));
    }

    await media.deleteOne();

    res.status(200).json({
      success: true,
      data: {}
    });
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({
      success: false,
      error: 'Server Error'
    });
  }
};

module.exports = {
  upload,
  uploadMedia,
  getMedia,
  deleteMedia
};