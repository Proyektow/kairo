import { DICTIONARY } from './dict.js';

export function detectBrowserLang(nav = typeof navigator !== 'undefined' ? navigator : null) {
  if (!nav) return 'en';
  const candidate = (nav.languages && nav.languages[0]) || nav.language || 'en';
  return String(candidate).toLowerCase().startsWith('es') ? 'es' : 'en';
}

export function createI18n(initialLang) {
  let lang = initialLang === 'es' || initialLang === 'en' ? initialLang : detectBrowserLang();
  const listeners = new Set();

  function format(template, vars) {
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
  }

  function t(key, vars) {
    const table = DICTIONARY[lang] || DICTIONARY.en;
    const raw = table[key] ?? DICTIONARY.en[key] ?? key;
    return format(raw, vars);
  }

  function getLang() {
    return lang;
  }

  function setLang(nextLang) {
    const resolved = nextLang === 'es' ? 'es' : 'en';
    if (resolved === lang) return lang;
    lang = resolved;
    applyToDOM();
    listeners.forEach((cb) => cb(lang));
    return lang;
  }

  function onChange(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  function applyToDOM(root = typeof document !== 'undefined' ? document : null) {
    if (!root) return;
    if (typeof document !== 'undefined' && root === document && document.documentElement) {
      document.documentElement.lang = lang;
    }

    root.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });

    root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const key = el.getAttribute('data-i18n-aria');
      if (key) el.setAttribute('aria-label', t(key));
    });

    root.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const key = el.getAttribute('data-i18n-title');
      if (key) el.setAttribute('title', t(key));
    });

    root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });
  }

  return { t, getLang, setLang, onChange, applyToDOM };
}
