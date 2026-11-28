const fs = require('fs');
const path = require('path');

// First bytes ("magic numbers") expected for each allowed extension
const startsWith = (buf, bytes, offset = 0) => bytes.every((b, i) => buf[offset + i] === b);
const SIGNATURE_CHECKS = {
  '.jpg': buf => startsWith(buf, [0xFF, 0xD8, 0xFF]),
  '.jpeg': buf => startsWith(buf, [0xFF, 0xD8, 0xFF]),
  '.png': buf => startsWith(buf, [0x89, 0x50, 0x4E, 0x47]),
  '.gif': buf => startsWith(buf, [0x47, 0x49, 0x46, 0x38]),
  '.webp': buf => startsWith(buf, [0x52, 0x49, 0x46, 0x46]) && startsWith(buf, [0x57, 0x45, 0x42, 0x50], 8),
  '.mp4': buf => startsWith(buf, [0x66, 0x74, 0x79, 0x70], 4),
  '.mov': buf => startsWith(buf, [0x66, 0x74, 0x79, 0x70], 4) || startsWith(buf, [0x6D, 0x6F, 0x6F, 0x76], 4),
  '.webm': buf => startsWith(buf, [0x1A, 0x45, 0xDF, 0xA3]),
  '.mpeg': buf => startsWith(buf, [0x00, 0x00, 0x01, 0xBA]) || startsWith(buf, [0x00, 0x00, 0x01, 0xB3]),
  '.pdf': buf => startsWith(buf, [0x25, 0x50, 0x44, 0x46]),
  '.doc': buf => startsWith(buf, [0xD0, 0xCF, 0x11, 0xE0]),
  '.xls': buf => startsWith(buf, [0xD0, 0xCF, 0x11, 0xE0]),
  '.docx': buf => startsWith(buf, [0x50, 0x4B, 0x03, 0x04]),
  '.xlsx': buf => startsWith(buf, [0x50, 0x4B, 0x03, 0x04])
};

// True when a saved file's contents match what its extension says
const hasValidSignature = (filePath) => {
  const check = SIGNATURE_CHECKS[path.extname(filePath).toLowerCase()];
  if (!check) return false;
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(16);
    fs.readSync(fd, buf, 0, 16, 0);
    return check(buf);
  } finally {
    fs.closeSync(fd);
  }
};

// Same check for an upload held in memory, using the original file name's extension
const bufferMatchesName = (buffer, fileName) => {
  const check = SIGNATURE_CHECKS[path.extname(fileName || '').toLowerCase()];
  if (!check || !buffer || buffer.length < 4) return false;
  const head = Buffer.alloc(16);
  buffer.copy(head, 0, 0, Math.min(16, buffer.length));
  return check(head);
};

module.exports = { hasValidSignature, bufferMatchesName };
