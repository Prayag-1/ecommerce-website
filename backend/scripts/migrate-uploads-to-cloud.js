#!/usr/bin/env node
// Copy existing uploads from local disk to S3-compatible storage and point the
// database at the new URLs. Run it once when switching STORAGE_DRIVER to s3.
//
//   node scripts/migrate-uploads-to-cloud.js            # dry run: report only
//   node scripts/migrate-uploads-to-cloud.js --apply    # upload and update the database
//
// Options:
//   --uploads-dir <dir>    public uploads folder (default backend/public/uploads)
//   --payments-dir <dir>   payment screenshots folder; may be given more than once
//                          (default: PAYMENT_UPLOAD_DIR, backend/private/payments and
//                          backend/public/uploads/payments, whichever exist)
//
// Needs MONGODB_URI and the S3_* settings from .env (STORAGE_DRIVER=s3).
// Public files keep their relative path as key ("/uploads/a/b.png" -> key "a/b.png").
// Every string field in every collection that starts with "/uploads/" is rewritten
// to the cloud URL, except payment screenshots, which stay private and are read
// through the API by file name.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const argValues = (name) => args.flatMap((a, i) => (a === name && args[i + 1] ? [args[i + 1]] : []));

if ((process.env.STORAGE_DRIVER || '').toLowerCase() !== 's3') {
  console.error('Set STORAGE_DRIVER=s3 and the S3_* settings first (see backend/.env.example).');
  process.exit(2);
}
const storage = require('../src/services/storage.service');

const uploadsDir = path.resolve(argValues('--uploads-dir')[0] || storage.LOCAL_PUBLIC_DIR);
const paymentDirs = (argValues('--payments-dir').length ? argValues('--payments-dir') : [
  process.env.PAYMENT_UPLOAD_DIR,
  path.join(__dirname, '../private/payments'),
  path.join(uploadsDir, 'payments')
]).filter(Boolean).map(d => path.resolve(d)).filter((d, i, a) => fs.existsSync(d) && a.indexOf(d) === i);

const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.mpeg': 'video/mpeg', '.doc': 'application/msword', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.xls': 'application/vnd.ms-excel', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
const listFiles = (dir, base = dir) => !fs.existsSync(dir) ? [] : fs.readdirSync(dir, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? listFiles(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name)).split(path.sep).join('/')]);

// Replace "/uploads/<key>" strings anywhere in a document; returns the changed copy or null
const rewrite = (value, map) => {
  let changed = false;
  const walk = (v) => {
    if (typeof v === 'string') {
      if (v.startsWith('/uploads/') && !v.startsWith('/uploads/payments/') && map.has(v)) { changed = true; return map.get(v); }
      return v;
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object' && !(v instanceof Date) && !(v instanceof mongoose.Types.ObjectId) && !Buffer.isBuffer(v) && v._bsontype === undefined) {
      const out = {};
      for (const [k, x] of Object.entries(v)) out[k] = walk(x);
      return out;
    }
    return v;
  };
  const result = walk(value);
  return changed ? result : null;
};

(async () => {
  console.log(apply ? 'APPLY: uploading files and updating the database' : 'DRY RUN: nothing will be changed (add --apply to migrate)');
  console.log(`Public uploads: ${uploadsDir}`);
  console.log(`Payment screenshots: ${paymentDirs.join(', ') || '(none found)'}`);

  // 1. Files
  const publicFiles = listFiles(uploadsDir).filter(f => !f.startsWith('payments/'));
  const privateFiles = paymentDirs.flatMap(d => listFiles(d).map(f => ({ dir: d, file: f })));
  const urlMap = new Map();
  for (const rel of publicFiles) {
    const ct = MIME[path.extname(rel).toLowerCase()] || 'application/octet-stream';
    if (apply) await storage.save({ key: rel, body: fs.readFileSync(path.join(uploadsDir, rel)), contentType: ct, visibility: 'public' });
    urlMap.set(`/uploads/${rel}`, storage.publicUrl(rel));
  }
  for (const { dir, file } of privateFiles) {
    const key = `payments/${path.basename(file)}`;
    const ct = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    if (apply) await storage.save({ key, body: fs.readFileSync(path.join(dir, file)), contentType: ct, visibility: 'private' });
  }
  console.log(`${apply ? 'Uploaded' : 'Would upload'} ${publicFiles.length} public and ${privateFiles.length} private file(s).`);

  // 2. Database references
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  let docsChanged = 0;
  const perCollection = {};
  for (const { name } of await db.listCollections().toArray()) {
    if (name.startsWith('system.')) continue;
    const col = db.collection(name);
    for await (const doc of col.find({})) {
      const updated = rewrite(doc, urlMap);
      if (!updated) continue;
      docsChanged++;
      perCollection[name] = (perCollection[name] || 0) + 1;
      if (apply) {
        const { _id, ...rest } = updated;
        if (name === 'media' && typeof doc.url === 'string' && doc.url.startsWith('/uploads/')) {
          rest.storageKey = doc.url.slice('/uploads/'.length);
        }
        await col.replaceOne({ _id: doc._id }, rest);
      }
    }
  }
  console.log(`${apply ? 'Updated' : 'Would update'} ${docsChanged} document(s):`, perCollection);

  const missing = [];
  for (const { name } of await db.listCollections().toArray()) {
    if (name.startsWith('system.')) continue;
    for await (const doc of db.collection(name).find({})) {
      JSON.stringify(doc, (k, v) => {
        if (typeof v === 'string' && v.startsWith('/uploads/') && !v.startsWith('/uploads/payments/') && !urlMap.has(v)) missing.push(`${name}: ${v}`);
        return v;
      });
    }
  }
  if (missing.length) {
    console.log(`\n${missing.length} reference(s) point at files that are not in ${uploadsDir} and were left unchanged:`);
    missing.slice(0, 20).forEach(m => console.log('  ' + m));
    if (missing.length > 20) console.log(`  ... and ${missing.length - 20} more`);
  }
  await mongoose.disconnect();
})().catch(err => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
