import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { API_ORIGIN } from '../config/api';

/**
 * Utility function to merge Tailwind CSS classes with clsx and tailwind-merge
 * This helps prevent conflicts when conditionally applying Tailwind classes
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

/**
 * Utility function for creating component variants using class-variance-authority
 * This is useful for creating consistent component APIs with Radix UI
 */
export { cva } from "class-variance-authority";

/**
 * Helper function to construct correct image URLs for uploaded files
 * @param {string} imagePath - The image path from the server
 * @returns {string} - The complete image URL
 */
export function getImageUrl(imagePath) {
  if (!imagePath) return '';
  
  // If the path already includes the full URL, return as is
  if (imagePath.startsWith('http')) {
    return imagePath;
  }
  
  // Relative paths are served by the API's host (or this site when the API
  // is on the same site)
  const cleanPath = imagePath.startsWith('/') ? imagePath.slice(1) : imagePath;
  return `${API_ORIGIN}/${cleanPath}`;
}
