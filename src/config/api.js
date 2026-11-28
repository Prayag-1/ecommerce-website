// Where the backend API lives. Set VITE_API_URL to e.g.
// "https://api.example.com/api" when the API is on another host. When it is
// not set, "/api" on the same site is used; in development Vite forwards
// /api and /uploads to the backend on port 5000 (see vite.config.js).
export const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

// Origin that serves uploaded files (/uploads/...): the API's host without
// its /api path, or "" for the same site.
export const API_ORIGIN = /^https?:\/\//.test(API_BASE_URL)
  ? API_BASE_URL.replace(/\/api$/, '')
  : '';
