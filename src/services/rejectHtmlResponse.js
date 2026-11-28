import { API_BASE_URL } from '../config/api';

// Axios response interceptor: API calls must return data, not a web page.
// Getting HTML back means the request reached the website instead of the
// API (wrong VITE_API_URL, or the backend is not running behind the proxy).
export const rejectHtmlResponse = (response) => {
  const type = String(response?.headers?.['content-type'] || '');
  if (type.includes('text/html')) {
    const error = new Error(
      `The API at "${API_BASE_URL}" returned a web page instead of data. Check VITE_API_URL and that the backend is running.`
    );
    error.response = { ...response, status: 502 };
    error.isMisconfigured = true;
    return Promise.reject(error);
  }
  return response;
};
