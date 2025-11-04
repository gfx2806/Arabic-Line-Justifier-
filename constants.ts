
export const KASHIDA = 'ـ';

// Letters that do not connect to the left
export const NON_CONNECTING_CHARS = new Set([
  'ا', 'أ', 'إ', 'آ', 'د', 'ذ', 'ر', 'ز', 'و', 'ؤ', 'ة'
]);

// Arabic diacritics (Tashkeel)
export const DIACRITICS_REGEX = /[\u064B-\u065F]/g;

export const DEBOUNCE_DELAY = 500;
