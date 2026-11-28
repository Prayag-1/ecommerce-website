// File storage for uploads. Two drivers, chosen with STORAGE_DRIVER:
//
//   local (default)  Public files in backend/public/uploads (served at /uploads),
//                    private files in backend/private (or PAYMENT_UPLOAD_DIR for
//                    payment proofs). Works on a single server only.
//   s3               Any S3-compatible service: AWS S3, Cloudflare R2,
//                    DigitalOcean Spaces, MinIO. Public files are read straight
//                    from S3_PUBLIC_URL; private files are streamed by the API.
//
// Keys are relative paths such as "1732-photo.png", "flash-deals/x.jpg" or
// "payments/x.png". Public and private files never share a location.
const fs = require('fs');
const path = require('path');

const DRIVER = (process.env.STORAGE_DRIVER || 'local').toLowerCase();

const LOCAL_PUBLIC_DIR = path.resolve(__dirname, '../../public/uploads');
const LOCAL_PRIVATE_DIR = path.resolve(process.env.STORAGE_PRIVATE_DIR || path.join(__dirname, '../../private'));

// Keys must stay inside their folder: no "..", no absolute paths
const cleanKey = (key) => {
  const k = String(key || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (!k || k.split('/').some(part => part === '..' || part === '')) {
    throw new Error(`Invalid storage key: ${key}`);
  }
  return k;
};

// ---------- local driver ----------
const localPath = (key, visibility) => {
  const k = cleanKey(key);
  if (visibility === 'private') {
    // Payment proofs keep honouring PAYMENT_UPLOAD_DIR from earlier versions
    if (k.startsWith('payments/') && process.env.PAYMENT_UPLOAD_DIR) {
      return path.join(path.resolve(process.env.PAYMENT_UPLOAD_DIR), k.slice('payments/'.length));
    }
    return path.join(LOCAL_PRIVATE_DIR, k);
  }
  return path.join(LOCAL_PUBLIC_DIR, k);
};

const localDriver = {
  name: 'local',
  async save({ key, body, visibility }) {
    const file = localPath(key, visibility);
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    await fs.promises.writeFile(file, body);
  },
  async remove({ key, visibility }) {
    await fs.promises.rm(localPath(key, visibility), { force: true });
  },
  async exists({ key, visibility }) {
    return fs.existsSync(localPath(key, visibility));
  },
  async readStream({ key, visibility }) {
    const file = localPath(key, visibility);
    if (!fs.existsSync(file)) return null;
    return fs.createReadStream(file);
  },
  publicUrl(key) {
    return `/uploads/${cleanKey(key)}`;
  }
};

// ---------- S3-compatible driver ----------
let s3Driver = null;
const getS3Driver = () => {
  if (s3Driver) return s3Driver;
  const { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
  const bucket = process.env.S3_BUCKET;
  const publicBase = (process.env.S3_PUBLIC_URL || '').replace(/\/+$/, '');
  if (!bucket) throw new Error('STORAGE_DRIVER=s3 needs S3_BUCKET');
  if (!publicBase) throw new Error('STORAGE_DRIVER=s3 needs S3_PUBLIC_URL (the URL public files are served from)');

  const client = new S3Client({
    region: process.env.S3_REGION || 'auto',
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
    credentials: process.env.S3_ACCESS_KEY_ID
      ? { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY }
      : undefined,
    // Some S3-compatible services reject the newer optional checksums
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED'
  });
  // Public and private objects live under separate prefixes, so the bucket
  // (or CDN) only needs to expose "public/"
  const objectKey = (key, visibility) => `${visibility === 'private' ? 'private' : 'public'}/${cleanKey(key)}`;

  s3Driver = {
    name: 's3',
    client,
    bucket,
    objectKey,
    async save({ key, body, contentType, visibility }) {
      await client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: objectKey(key, visibility),
        Body: body,
        ContentType: contentType || 'application/octet-stream',
        CacheControl: visibility === 'private' ? 'private, no-store' : 'public, max-age=31536000, immutable'
      }));
    },
    async remove({ key, visibility }) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: objectKey(key, visibility) }));
    },
    async exists({ key, visibility }) {
      try {
        await client.send(new HeadObjectCommand({ Bucket: bucket, Key: objectKey(key, visibility) }));
        return true;
      } catch (err) {
        if (err.$metadata?.httpStatusCode === 404 || err.name === 'NotFound') return false;
        throw err;
      }
    },
    async readStream({ key, visibility }) {
      try {
        const out = await client.send(new GetObjectCommand({ Bucket: bucket, Key: objectKey(key, visibility) }));
        return out.Body;
      } catch (err) {
        if (err.$metadata?.httpStatusCode === 404 || err.name === 'NoSuchKey') return null;
        throw err;
      }
    },
    publicUrl(key) {
      return `${publicBase}/public/${cleanKey(key)}`;
    }
  };
  return s3Driver;
};

const driver = () => (DRIVER === 's3' ? getS3Driver() : localDriver);

// ---------- public API ----------

// Store a file. Returns { key, url } (url is null for private files).
const save = async ({ key, body, contentType, visibility = 'public' }) => {
  const k = cleanKey(key);
  await driver().save({ key: k, body, contentType, visibility });
  return { key: k, url: visibility === 'private' ? null : driver().publicUrl(k) };
};

const remove = ({ key, visibility = 'public' }) => driver().remove({ key: cleanKey(key), visibility });
const exists = ({ key, visibility = 'public' }) => driver().exists({ key: cleanKey(key), visibility });
const readStream = ({ key, visibility = 'private' }) => driver().readStream({ key: cleanKey(key), visibility });
const publicUrl = (key) => driver().publicUrl(key);

// Work out the storage key of a public file from its URL, for files saved
// before keys were stored. Handles "/uploads/<key>" and "<S3_PUBLIC_URL>/public/<key>".
const keyFromPublicUrl = (url) => {
  const u = String(url || '');
  if (u.startsWith('/uploads/')) return { key: u.slice('/uploads/'.length), driver: 'local' };
  const base = (process.env.S3_PUBLIC_URL || '').replace(/\/+$/, '');
  if (base && u.startsWith(`${base}/public/`)) return { key: u.slice(`${base}/public/`.length), driver: 's3' };
  return null;
};

// Unique, safe file name that keeps the (already validated) extension
const uniqueName = (originalName, prefix = '') => {
  const ext = path.extname(originalName || '').toLowerCase().replace(/[^.a-z0-9]/g, '');
  const base = path.basename(originalName || 'file', path.extname(originalName || ''))
    .replace(/[^a-zA-Z0-9-]/g, '_').slice(0, 80) || 'file';
  return `${prefix}${Date.now()}-${Math.round(Math.random() * 1e9)}-${base}${ext}`;
};

module.exports = {
  driverName: DRIVER,
  save,
  remove,
  exists,
  readStream,
  publicUrl,
  keyFromPublicUrl,
  uniqueName,
  LOCAL_PUBLIC_DIR,
  // exposed for the migration script
  _driver: driver
};
