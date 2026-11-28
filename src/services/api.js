import axios from 'axios';
import { API_BASE_URL } from '../config/api';
import { rejectHtmlResponse } from './rejectHtmlResponse';

const API_URL = API_BASE_URL;

const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json'
    },
    timeout: 15000, // 15 seconds timeout
    // Add retry logic for network errors
    retry: 3,
    retryDelay: (retryCount) => {
        return retryCount * 1000; // time interval between retries
    }
});

// Add a request interceptor to add the auth token to requests
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Fail clearly when a request reaches the website instead of the API
api.interceptors.response.use(rejectHtmlResponse);

// Add a response interceptor for retry logic on network errors
api.interceptors.response.use(undefined, (err) => {
    const { config, message } = err;
    if (!config || !config.retry) return Promise.reject(err);
    
    // Set the variable for keeping track of the retry count
    config.__retryCount = config.__retryCount || 0;
    
    // Check if we've maxed out the total number of retries
    if (config.__retryCount >= config.retry) {
        return Promise.reject(err);
    }
    
    // Check if this is a network error
    if (message && (message.includes('Network Error') || message.includes('timeout'))) {
        // Increase the retry count
        config.__retryCount += 1;
        
        // Create new promise to handle exponential backoff
        const backoff = new Promise((resolve) => {
            setTimeout(() => {
                console.log(`Retrying request (${config.__retryCount}/${config.retry})`);
                resolve();
            }, config.retryDelay(config.__retryCount));
        });
        
        // Return the promise in which recalls axios to retry the request
        return backoff.then(() => api(config));
    }
    
    return Promise.reject(err);
});

export const login = async (email, password) => {
    try {
        const response = await api.post('/auth/login', { email, password });
        if (response.data.token) {
            localStorage.setItem('token', response.data.token);
        }
        return response.data;
    } catch (error) {
        throw error.response.data;
    }
};

export const register = async (userData) => {
    try {
        const response = await api.post('/auth/register', userData);
        if (response.data.token) {
            localStorage.setItem('token', response.data.token);
        }
        return response.data;
    } catch (error) {
        throw error.response.data;
    }
};

export const getCurrentUser = async () => {
    try {
        const response = await api.get('/auth/me');
        return response.data;
    } catch (error) {
        // Keep the HTTP status so callers can tell "login rejected" (401/403)
        // from "server unreachable" (no response)
        const failure = { ...(error.response?.data || { error: error.message }) };
        failure.status = error.response?.status;
        throw failure;
    }
};

export const updateProfile = async (profileData) => {
    try {
        const response = await api.put('/auth/profile', profileData);
        return response.data;
    } catch (error) {
        throw error.response?.data || { error: 'Profile update failed' };
    }
};

export const logout = () => {
    localStorage.removeItem('token');
};

// Search API
export const searchProducts = async (query, page = 1, limit = 20) => {
    try {
        const response = await api.get('/search', { 
            params: { 
                query,
                page,
                limit
            } 
        });
        return response.data;
    } catch (error) {
        throw error.response?.data || { message: 'Search failed' };
    }
};

// SEO Settings API
export const getSeoSettings = async () => {
    try {
        const response = await api.get('/settings/seo');
        return response.data;
    } catch (error) {
        throw error.response?.data || { error: 'Failed to fetch SEO settings' };
    }
};

export const updateSeoSettings = async (seoData) => {
    try {
        const response = await api.post('/admin/settings/seo', seoData);
        return response.data;
    } catch (error) {
        throw error.response?.data || { error: 'Failed to update SEO settings' };
    }
};

// Social Settings API (admin)
export const getSocialSettings = async () => {
    try {
        const response = await api.get('/admin/settings/social');
        return response.data;
    } catch (error) {
        throw error.response?.data || { error: 'Failed to fetch social settings' };
    }
};

export const updateSocialSettings = async (socialData) => {
    try {
        const response = await api.post('/admin/settings/social', socialData);
        return response.data;
    } catch (error) {
        throw error.response?.data || { error: 'Failed to update social settings' };
    }
};

export default api;
