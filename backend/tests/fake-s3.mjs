// Minimal in-memory S3-compatible server for tests (path-style requests only).
// Supports PUT, GET, HEAD and DELETE of objects, plus GET /__keys to list keys.
// Public reads: GET /<bucket>/public/<key> with no credentials, like a public bucket.
import http from 'http';

export const startFakeS3 = (port = 0) => new Promise((resolve) => {
  const objects = new Map(); // "<bucket>/<key>" -> { body, contentType }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/__keys') {
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify([...objects.keys()]));
    }
    const id = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
    const notFound = () => {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/xml');
      res.end('<?xml version="1.0" encoding="UTF-8"?><Error><Code>NoSuchKey</Code><Message>Not found</Message></Error>');
    };

    if (req.method === 'PUT') {
      const chunks = [];
      req.on('data', c => chunks.push(c));
      req.on('end', () => {
        objects.set(id, { body: Buffer.concat(chunks), contentType: req.headers['content-type'] || 'application/octet-stream' });
        res.setHeader('ETag', '"fake"');
        res.end();
      });
      return;
    }
    const obj = objects.get(id);
    if (req.method === 'DELETE') {
      objects.delete(id);
      res.statusCode = 204;
      return res.end();
    }
    if (!obj) {
      if (req.method === 'HEAD') { res.statusCode = 404; return res.end(); }
      return notFound();
    }
    res.setHeader('Content-Type', obj.contentType);
    res.setHeader('Content-Length', obj.body.length);
    res.setHeader('ETag', '"fake"');
    if (req.method === 'HEAD') return res.end();
    res.end(obj.body);
  });

  server.listen(port, '127.0.0.1', () => {
    resolve({ server, port: server.address().port, objects, close: () => new Promise(r => server.close(r)) });
  });
});
