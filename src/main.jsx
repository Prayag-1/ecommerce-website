import React from 'react';
import ReactDOM from 'react-dom/client';
import { Toaster } from 'react-hot-toast';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    {/* Renders the toast() success/error messages used across the app */}
    <Toaster position="top-center" toastOptions={{ duration: 5000 }} />
  </React.StrictMode>
);
