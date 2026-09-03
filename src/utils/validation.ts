// Utility functions for validation

/**
 * Checks if the given text contains any URLs or common media extensions.
 * Returns true if a URL or media link is found, false otherwise.
 * Accurately ignores common titles and abbreviations (e.g., Mr.Smith, Dr.Reddy, e.g., i.e.).
 */
export const containsUrlOrMedia = (text: string): boolean => {
  if (!text) return false;

  // Regex to detect explicit URLs (http/https), www. prefixes, or common domains
  const urlRegex = /(https?:\/\/[^\s]+)|(\bwww\.[a-zA-Z0-9-]+\.[a-zA-Z]{2,}[^\s]*)|(\b[a-zA-Z0-9-]+\.(com|org|net|edu|gov|io|co|in|me|info|biz|ai|app|dev|xyz|link|site|top|online|tech|club|vip|page|ly)(\/[^\s]*)?\b)/i;
  
  // Regex to detect common media file extensions
  const mediaRegex = /\.(mp4|avi|mov|wmv|flv|mkv|jpg|jpeg|png|gif|webp|bmp|svg|pdf|zip|rar|tar|mp3|wav)(\b|\?|#|$)/i;

  return urlRegex.test(text) || mediaRegex.test(text);
};
