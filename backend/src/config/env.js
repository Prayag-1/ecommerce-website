// Checks the environment before the server starts, so a missing setting gives
// a clear message instead of a crash deep inside Mongoose or the login code.
//
// On a developer machine (NODE_ENV not "production") missing values get safe
// local defaults so `npm run dev` just works. In production they are required.
const crypto = require('crypto');

const isProduction = process.env.NODE_ENV === 'production';
if (!process.env.NODE_ENV) process.env.NODE_ENV = 'development';

const problems = [];
const notes = [];

if (!process.env.MONGODB_URI) {
  if (isProduction) {
    problems.push('MONGODB_URI is not set (the MongoDB connection string).');
  } else {
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/nooko';
    notes.push(`MONGODB_URI not set: using ${process.env.MONGODB_URI}`);
  }
}

if (!process.env.JWT_SECRET) {
  if (isProduction) {
    problems.push('JWT_SECRET is not set (a long random string used to sign logins).');
  } else {
    // Stable for this machine and folder, so logins survive restarts
    process.env.JWT_SECRET = 'dev-only-' + crypto.createHash('sha256').update(__dirname).digest('hex');
    notes.push('JWT_SECRET not set: using a development-only secret');
  }
}

if (notes.length) {
  console.warn(`Development defaults in use (create backend/.env from .env.example to change them):\n  - ${notes.join('\n  - ')}`);
}

if (problems.length) {
  console.error(`The server can't start:\n  - ${problems.join('\n  - ')}\nSet them in backend/.env (see backend/.env.example) or in the hosting environment.`);
  process.exit(1);
}

module.exports = { isProduction };
