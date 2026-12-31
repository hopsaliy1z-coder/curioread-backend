/* CurioRead public reading showcase. No build step at runtime; data comes from /data.json. */
(() => {
  "use strict";

  const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
  const LEVEL_INFO = {
    A1: { name: "Starter", blurb: "Very short sentences. Everyday words." },
    A2: { name: "Explorer", blurb: "Simple sentences. Clear ideas." },
    B1: { name: "Reader", blurb: "Natural English. Some new words." },
    B2: { name: "Confident", blurb: "Richer language. Longer ideas." },
    C1: { name: "Fluent", blurb: "Nuanced style. Precise wording." },
    C2: { name: "Mastery", blurb: "Full range. Fine shades of meaning." },
  };
  const CATEGORIES = [
    { slug: "science", name: "Science", tagline: "Big ideas, tested by evidence.", blurb: "Curiosity, experiments, and the rules that shape our world.", color: "#3E6B89" },
    { slug: "nature", name: "Nature", tagline: "Wild places and the lives inside them.", blurb: "Animals, forests, oceans, and the quiet work of the planet.", color: "#4F7A58" },
    { slug: "technology", name: "Technology", tagline: "The tools that change how we live.", blurb: "Inventions, digital life, and the people who build them.", color: "#6A5A8C" },
    { slug: "life", name: "Life", tagline: "Small shifts for a clearer everyday.", blurb: "Habits, feelings, friendship, and the art of being human.", color: "#B76E4B" },
    { slug: "art", name: "Art", tagline: "Stories made of color, sound, and light.", blurb: "Painters, musicians, makers, and the ideas they leave behind.", color: "#A24F67" },
    { slug: "history", name: "History", tagline: "The past, told like a story.", blurb: "Turning points, ordinary lives, and discoveries that echo today.", color: "#8A6A3B" },
    { slug: "philosophy", name: "Philosophy", tagline: "Big questions, examined with care.", blurb: "Ideas about truth, freedom, meaning, and how to live well.", color: "#4F6D6A" },
    { slug: "psychology", name: "Psychology", tagline: "The hidden machinery of the mind.", blurb: "Memory, emotion, bias, and the surprising reasons people do what they do.", color: "#8B5E9B" },
    { slug: "space", name: "Space", tagline: "Worlds beyond our own.", blurb: "Planets, stars, missions, and the strange physics of the cosmos.", color: "#2F4B7C" },
  ];
  const DEF_LEVEL = { A1: "A1", A2: "A1", B1: "A2", B2: "B1", C1: "B2", C2: "C1" };
  const STORAGE_KEY = "curioread_showcase_v1";
  const PUSH_API_BASE = (window.CURIOREAD_PUSH_API_BASE || localStorage.getItem("curioread_push_api_base") || "").replace(/\/$/, "");
  const THEME_KEY = "curioread_showcase_theme";
  const SPEEDS = [0.75, 1, 1.25, 1.5];
  const FONT_STEPS = [0.9, 1, 1.1, 1.25, 1.4];
  const LEVEL_TEST = [
    { level: "A1", q: "She ___ a teacher at this school.", options: ["is", "are", "am", "be"], answer: 0 },
    { level: "A2", q: "We ___ to the park yesterday.", options: ["went", "gone", "going", "go"], answer: 0 },
    { level: "A2", q: "This bag is ___ than that one.", options: ["heavy", "more heavy", "heaviest", "heavier"], answer: 3 },
    { level: "B1", q: "If I ___ you, I'd buy that coat.", options: ["am", "were", "was", "be"], answer: 1 },
    { level: "B1", q: "I ___ in New York since 2022.", options: ["live", "am living", "lived", "have lived"], answer: 3 },
    { level: "B2", q: "The man ___ car was stolen called the police.", options: ["who", "which", "whose", "that"], answer: 2 },
    { level: "C1", q: "When we arrived at the theatre, the film ___.", options: ["already started", "had already started", "has already started", "was already start"], answer: 1 },
    { level: "C2", q: "No sooner ___ the door than the phone rang.", options: ["had he closed", "he had closed", "did he close", "he closed"], answer: 0 },
  ];
  const AVATARS = [
    { id: "ink", label: "Ink", bg: "#1B2A4A", fg: "#FAF7F0", glyph: "C" },
    { id: "amber", label: "Amber", bg: "#F4A23C", fg: "#1B2A4A", glyph: "A" },
    { id: "fern", label: "Fern", bg: "#4F7A58", fg: "#FAF7F0", glyph: "N" },
    { id: "plum", label: "Plum", bg: "#6A5A8C", fg: "#FAF7F0", glyph: "T" },
    { id: "rose", label: "Rose", bg: "#A24F67", fg: "#FAF7F0", glyph: "R" },
    { id: "clay", label: "Clay", bg: "#B76E4B", fg: "#FAF7F0", glyph: "L" },
    { id: "sea", label: "Sea", bg: "#3E6B89", fg: "#FAF7F0", glyph: "S" },
    { id: "sand", label: "Sand", bg: "#D9C7A3", fg: "#1B2A4A", glyph: "H" },
  ];
  function avatarById(id) { return AVATARS.find((a) => a.id === id) || AVATARS[0]; }
  const FIREBASE_CONFIG = {
    apiKey: "AIzaSyA1gmssqmAEVqrPAsnJ7etXUymP-_PKOZg",
    authDomain: "curioread1.firebaseapp.com",
    projectId: "curioread1",
    storageBucket: "curioread1.firebasestorage.app",
    messagingSenderId: "295732812991",
    appId: "1:295732812991:web:41dd1f1f58f57ac2dc7a0a",
    measurementId: "G-MPS2QJZY85",
  };

  const ICONS = {
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    arrowLeft: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    sparkles: '<path d="m12 3-1.9 5.8L4 10.7l6.1 1.9L12 18.5l1.9-5.9 6.1-1.9-6.1-1.9L12 3Z"/><path d="M19 3v4"/><path d="M21 5h-4"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    bookOpen: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2V4Z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7V4Z"/>',
    headphones: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Z"/><path d="M21 14h-3a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-5Z"/><path d="M3 14v-2a9 9 0 0 1 18 0v2"/>',
    volume2: '<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    bookmark: '<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"/>',
    bookmarkCheck: '<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"/><path d="m9 10 2 2 4-4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5"/><path d="M14 11v5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m4.9 19.1 1.4-1.4"/><path d="m17.7 6.3 1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
    menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    check: '<path d="m5 12 5 5L20 7"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
    download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
    lightbulb: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.7.5 1 1.3 1 2.3h6c0-1 .3-1.8 1-2.3A7 7 0 0 0 12 2Z"/>',
    ear: '<path d="M6 8a6 6 0 1 1 12 0c0 3-2 4-3.5 5.5S12 17 12 19a2 2 0 0 1-4 0"/><path d="M10 9a2 2 0 1 1 4 0c0 1.5-1 2-1.5 3"/>',
    rotate: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="m3 3 18 18"/><path d="M10.6 5.2A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.2 3.2"/><path d="M6.6 6.7A17 17 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    play: '<path d="m7 4 13 8-13 8V4Z"/>',
    square: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
    external: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    sticky: '<path d="M4 4h16v11l-5 5H4V4Z"/><path d="M15 20v-5h5"/>',
    shuffle: '<path d="m18 4 3 3-3 3"/><path d="M3 7h3a5 5 0 0 1 5 5v0a5 5 0 0 0 5 5h5"/><path d="m18 14 3 3-3 3"/><path d="M3 17h3a5 5 0 0 0 4-2"/>',
    share: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    bellOff: '<path d="M8.7 3.6A6 6 0 0 1 18 8c0 3.2.6 5.4 1.4 6.9"/><path d="M17 16H3s3-2 3-9a6 6 0 0 1 .9-3.2"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="m3 3 18 18"/>',
    flame: '<path d="M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9Z"/>',
    minus: '<path d="M5 12h14"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  };
  const ICON_PATHS = ICONS;
  function icon(name, size = 18) {
    const paths = ICON_PATHS[name] || "";
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  }
  function logoMark(size = 40) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" class="logo-mark" aria-hidden="true">
      <path d="M37.6 5.2 Q38 8.3 41.1 8.7 Q38 9.1 37.6 12.2 Q37.2 9.1 34.1 8.7 Q37.2 8.3 37.6 5.2Z" fill="#F4A23C"/>
      <circle cx="42.2" cy="13.4" r="1.15" fill="#F4A23C"/>
      <path d="M33.4 14.4C30.7 11.6 27.2 10 23.1 10C15.3 10 9 16.2 9 24C9 28.5 11.2 32.4 14.6 34.8" stroke="currentColor" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M24 34.8C19.4 32.6 14.2 32.4 9.2 34.1V40.2C14.2 38.5 19.4 38.7 24 41V34.8Z" class="logo-page" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M24 34.8C28.6 32.6 33.8 32.4 38.8 34.1V40.2C33.8 38.5 28.6 38.7 24 41V34.8Z" fill="#F4A23C" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M24 35.2V40.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M14.2 37.2C16.6 36.7 19 36.9 21.2 37.7" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".35"/>
      <path d="M33.8 37.2C31.4 36.7 29 36.9 26.8 37.7" stroke="#1B2A4A" stroke-width="1.3" stroke-linecap="round" opacity=".45"/>
    </svg>`;
  }

  function esc(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }
  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function catOf(slug) {
    return CATEGORIES.find((c) => c.slug === slug) || CATEGORIES[0];
  }
  function fmtDate(iso, opts = { day: "numeric", month: "short" }) {
    try {
      return new Intl.DateTimeFormat("en-GB", opts).format(new Date(iso));
    } catch {
      return "";
    }
  }
  function kindLabel(kind) {
    if (kind === "current") return "Fresh today";
    if (kind === "evergreen") return "Timeless";
    return null;
  }
  function definitionForReader(defs, level) {
    if (!defs) return "";
    return defs[DEF_LEVEL[level]] || defs[level] || defs.A1 || Object.values(defs)[0] || "";
  }
  function pct(value) {
    return Math.max(0, Math.min(100, Math.round(value * 100)));
  }
  function normalizeKey(value) {
    return String(value || "").toLowerCase().trim();
  }
  const DICT_CACHE_KEY = "cr_showcase_dict_v1";
  const DICT_CACHE_TTL = 30 * 24 * 60 * 60 * 1000;
  function readDictCache() {
    try {
      const raw = localStorage.getItem(DICT_CACHE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  function writeDictCache(word, value) {
    try {
      const cache = readDictCache();
      cache[word] = { value: value, cachedAt: Date.now() };
      const keys = Object.keys(cache);
      if (keys.length > 500) {
        keys.sort((a, b) => cache[a].cachedAt - cache[b].cachedAt).slice(0, keys.length - 500).forEach((k) => delete cache[k]);
      }
      localStorage.setItem(DICT_CACHE_KEY, JSON.stringify(cache));
    } catch {
      // ignore storage errors
    }
  }

  let DATA = null;
  let state = loadState();
  let analyticsData = loadAnalytics();
  let notifyTimer = null;
  let deferredInstallPrompt = null;
  let currentView = "home";
  let currentCategory = null;
  let pendingScroll = null;
  let saveTimer = null;
  const ui = {
    mobileOpen: false,
    selectedWordKey: null,
    dictWord: null,
    dictLoading: false,
    dictEntry: null,
    dictError: null,
    authUser: null,
    authReady: false,
    authModalOpen: false,
    authMode: "signin",
    authError: "",
    authBusy: false,
    settingsOpen: false,
    settingsTab: "profile",
    settingsBusy: false,
    settingsError: "",
    settingsName: "",
    settingsAvatar: "ink",
    settingsBio: "",
    settingsLevel: "B1",
    settingsGoal: 15,
    settingsFavorites: [],
    settingsNotifyDaily: false,
    settingsReminder: "20:00",
    settingsNotifyStreak: false,
    settingsAutoSave: true,
    settingsNewEmail: "",
    settingsEmailPassword: "",
    settingsCurrentPassword: "",
    settingsNewPassword: "",
    settingsConfirmPassword: "",
    articleSlug: null,
    activeLevel: "B1",
    quizAnswers: {},
    quizChecked: false,
    quizOpen: false,
    ttsState: "idle",
    ttsUtterance: null,
    ttsSpeed: 1,
    homeQuery: "",
    homeCat: "all",
    homeLimit: 12,
    searchQuery: "",
    searchCat: "all",
    lastRandom: null,
    levelTestOpen: false,
    reminderPromptOpen: false,
    reminderPromptStep: "ask",
    reminderPromptTime: "09:00",
    levelTestStep: 0,
    levelTestAnswers: {},
    levelTestDone: false,
    levelTestResult: null,
    levelTestScore: 0,
    wordQuery: "",
    wordStatus: "all",
    wordSort: "newest",
    matcher: null,
  };

  function defaultState() {
    return {
      version: 1,
      level: "B1",
      theme: "system",
      hintMode: true,
      history: {},
      words: [],
      fontScale: 1,
      notifyDaily: false,
      notifyTime: "09:00",
      pushEnabled: false,
      lastNotifiedDay: null,
      streak: { count: 0, best: 0, lastDay: null },
      levelTested: false,
      reminderAsked: false,
    };
  }
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const base = defaultState();
      return {
        ...base,
        ...parsed,
        history: parsed.history && typeof parsed.history === "object" ? parsed.history : {},
        words: Array.isArray(parsed.words) ? parsed.words : [],
        level: LEVELS.includes(parsed.level) ? parsed.level : "B1",
        theme: ["system", "light", "dark"].includes(parsed.theme) ? parsed.theme : "system",
        fontScale: FONT_STEPS.includes(Number(parsed.fontScale)) ? Number(parsed.fontScale) : 1,
        notifyDaily: !!parsed.notifyDaily,
        notifyTime: typeof parsed.notifyTime === "string" && /^\d{2}:\d{2}$/.test(parsed.notifyTime) ? parsed.notifyTime : "09:00",
        pushEnabled: !!parsed.pushEnabled,
        lastNotifiedDay: parsed.lastNotifiedDay || null,
        streak: parsed.streak && typeof parsed.streak === "object"
          ? { count: Number(parsed.streak.count) || 0, best: Number(parsed.streak.best) || 0, lastDay: parsed.streak.lastDay || null }
          : { count: 0, best: 0, lastDay: null },
        levelTested: !!parsed.levelTested,
      };
    } catch {
      return defaultState();
    }
  }
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage can be full or blocked; the page still works without saving.
    }
  }
  const ANALYTICS_KEY = "curioread_showcase_analytics_v1";
  function defaultAnalytics() {
    return { views: {}, searches: {}, errors: [], installs: 0, lastSeen: null };
  }
  function loadAnalytics() {
    try {
      const raw = localStorage.getItem(ANALYTICS_KEY);
      if (!raw) return defaultAnalytics();
      const parsed = JSON.parse(raw);
      const base = defaultAnalytics();
      return {
        ...base,
        ...parsed,
        views: parsed.views && typeof parsed.views === "object" ? parsed.views : {},
        searches: parsed.searches && typeof parsed.searches === "object" ? parsed.searches : {},
        errors: Array.isArray(parsed.errors) ? parsed.errors : [],
      };
    } catch {
      return defaultAnalytics();
    }
  }
  function saveAnalytics() {
    try {
      localStorage.setItem(ANALYTICS_KEY, JSON.stringify(analyticsData));
    } catch {
      // ignore
    }
  }
  function track(eventName, payload = {}) {
    if (!analyticsData) analyticsData = loadAnalytics();
    try {
      if (eventName === "view") {
        const slug = payload.slug;
        if (slug) analyticsData.views[slug] = (analyticsData.views[slug] || 0) + 1;
      } else if (eventName === "search") {
        const q = String(payload.query || "").trim().toLowerCase();
        if (q) analyticsData.searches[q] = (analyticsData.searches[q] || 0) + 1;
      } else if (eventName === "error") {
        analyticsData.errors.unshift({ message: String(payload.message || ""), at: new Date().toISOString() });
        analyticsData.errors = analyticsData.errors.slice(0, 20);
      } else if (eventName === "install") {
        analyticsData.installs = (analyticsData.installs || 0) + 1;
      }
      analyticsData.lastSeen = new Date().toISOString();
      saveAnalytics();
    } catch {
      // ignore tracking errors
    }
  }
  function applyTheme() {
    const pref = state.theme || "system";
    const dark = pref === "dark" || (pref === "system" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try {
      localStorage.setItem(THEME_KEY, pref);
    } catch {
      // ignore storage errors
    }
    updateThemeButton();
  }
  function updateThemeButton() {
    const btn = document.getElementById("theme-toggle");
    if (!btn) return;
    const dark = document.documentElement.dataset.theme === "dark";
    btn.innerHTML = icon(dark ? "sun" : "moon", 19);
    const label = dark ? "Switch to light theme" : "Switch to dark theme";
    btn.setAttribute("aria-label", label);
    btn.setAttribute("title", dark ? "Light theme" : "Dark theme");
  }
  function toast(message) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => el.classList.remove("show"), 2400);
  }

  function getArticle(slug) {
    return DATA.articles.find((a) => a.slug === slug) || null;
  }
  function getView() {
    const raw = location.hash.replace(/^#\/?/, "");
    if (raw.startsWith("article/")) return { view: "article", slug: decodeURIComponent(raw.slice(8)) };
    if (raw === "words") return { view: "words" };
    if (raw === "search") return { view: "search" };
    if (raw === "stats") return { view: "stats" };
    if (raw.startsWith("category/")) return { view: "category", slug: decodeURIComponent(raw.slice(9)) };
    return { view: "home" };
  }
  function headerHTML(view) {
    const discoverActive = view === "home" || view === "category" || view === "article";
    const wordsActive = view === "words";
    const searchActive = view === "search";
    const mobileLink = (href, label, active, scroll) =>
      `<a href="${href}" ${scroll ? `data-scroll="${scroll}"` : ""} class="mobile-nav-link ${active ? "active" : ""}" data-action="close-mobile">${label}</a>`;
    return `<header class="site-header">
      <div class="header-inner">
        <a href="#/" class="logo" aria-label="CurioRead home">
          ${logoMark(40)}
          <span class="logo-word">Curio<span>Read</span></span>
        </a>
        <nav class="desktop-nav" aria-label="Main navigation">
          <a href="#/" class="nav-link ${discoverActive ? "active" : ""}">Discover</a>
          <a href="#/" class="nav-link" data-scroll="today">Today's stories</a>
          <a href="#/search" class="nav-link ${searchActive ? "active" : ""}">Search</a>
          <a href="#/words" class="nav-link ${wordsActive ? "active" : ""}">My words</a>
        </nav>
        <div class="header-actions">
          <a class="btn btn-primary btn-sm" href="/CurioRead.apk" download title="Download the Android app (APK)">${icon("download", 15)}</a>
          <button type="button" id="theme-toggle" class="icon-btn" data-action="theme" aria-label="Switch to dark theme" title="Dark theme"></button>
          <div class="auth-links">
            <a href="#/words" class="btn btn-ghost btn-sm">${icon("bookmark", 15)} My words <span class="showcase-count">${state.words.length}</span></a>
            <button type="button" class="btn btn-primary btn-sm" data-scroll="today">Start reading</button>
            <div id="auth-slot"></div>
          </div>
          <button type="button" class="icon-btn mobile-menu-btn" data-action="menu" aria-label="${ui.mobileOpen ? "Close menu" : "Open menu"}" aria-expanded="${ui.mobileOpen}">
            ${icon(ui.mobileOpen ? "x" : "menu", 21)}
          </button>
        </div>
      </div>
      ${
        ui.mobileOpen
          ? `<div class="mobile-nav">
              <nav aria-label="Mobile navigation">
                ${mobileLink("#/", `${icon("bookOpen", 16)} Discover`, discoverActive)}
                ${mobileLink("#/", "Today's stories", false, "today")}
                <a href="#/search" class="mobile-nav-link ${searchActive ? "active" : ""}" data-action="close-mobile">${icon("search", 16)} Search</a>
                ${mobileLink("#/words", `My words (${state.words.length})`, wordsActive)}
                <a href="#/" class="mobile-nav-link" data-scroll="all">All stories</a>
              </nav>
              <div class="mobile-auth">
                ${ui.authReady && !ui.authUser ? `<button type="button" class="btn btn-primary btn-block" data-action="open-auth-modal"><svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true" style="margin-right:6px"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h12.7c-.6 3-2.3 5.5-4.8 7.2l7.4 5.7c4.3-4 6.8-9.8 6.8-16.9z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-8-6.2C.9 16.9 0 20.3 0 24s.9 7.1 2.6 10.8l8-6.2z"/><path fill="#34A853" d="M24 48c6.3 0 11.6-2.1 15.5-5.7l-7.4-5.7c-2.1 1.4-4.7 2.2-8.1 2.2-6.2 0-11.5-4.1-13.4-9.8l-8 6.2C6.5 42.6 14.6 48 24 48z"/></svg>Sign in/up</button>` : ""}
                ${ui.authReady && ui.authUser ? `<button type="button" class="btn btn-ghost btn-block" data-action="firebase-sign-out">Sign out</button>` : ""}
                <button type="button" class="btn btn-primary btn-block" data-scroll="today">Start reading</button>
              </div>
            </div>`
          : ""
      }
    </header>`;
  }
  function footerHTML() {
    return `<footer class="site-footer">
      <div class="footer-inner">
        <div class="footer-brand">
          <div class="footer-logo">
            ${logoMark(36)}
            <span>Curio<span>Read</span></span>
          </div>
          <p>Curious minds, clear reading.</p>
          <small>One fascinating story, written for every level. A new article in every category, every day.</small>
        </div>
        <div class="footer-col">
          <h4>Explore</h4>
          ${CATEGORIES.map((c) => `<a href="#/category/${c.slug}">${esc(c.name)}</a>`).join("")}
        </div>
        <div class="footer-col">
          <h4>Your reading</h4>
          <a href="#/" data-scroll="today">Today's stories</a>
          <a href="#/" data-scroll="all">All stories</a>
          <a href="#/search">Search stories</a>
          <a href="#/words">My word list</a>
          <a href="#/stats">Reading stats</a>
        </div>
        <div class="footer-col">
          <h4>Good to know</h4>
          <p class="footer-note">Every article is written at six levels, A1 to C2, with the same facts in each.</p>
          <p class="footer-note">Tap an underlined word for a simple explanation, an example, and its sound.</p>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© ${new Date().getFullYear()} CurioRead. Made for curious minds.</span>
        <span>Read a little. Learn a lot.</span>
      </div>
    </footer>`;
  }
  function updateWordBadges() {
    document.querySelectorAll(".showcase-count").forEach((el) => {
      el.textContent = String(state.words.length);
    });
    const mobileWords = [...document.querySelectorAll(".mobile-nav-link")].find((a) => /^My words/.test(a.textContent || ""));
    if (mobileWords) mobileWords.textContent = `My words (${state.words.length})`;
  }
  function emptyPanel(iconName, title, text, action = "") {
    return `<div class="empty-panel">${icon(iconName, 28)}<h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;
  }

  function isSaved(slug) {
    return !!state.history[slug]?.saved;
  }
  function articleCard(article, opts = {}) {
    const cat = catOf(article.category);
    const flavor = kindLabel(article.kind);
    const saved = opts.saved ?? isSaved(article.slug);
    const variant = opts.variant || "default";
    if (variant === "continue") {
      const progress = opts.progress ?? state.history[article.slug]?.progress ?? 0;
      return `<a href="#/article/${article.slug}" class="continue-card" style="--cat:${cat.color}">
        <div class="continue-cover"><img src="${article.cover}" alt="" loading="lazy" /></div>
        <div class="continue-body">
          <div class="meta-row"><span class="cat-text">${esc(cat.name)}</span><span class="dot"></span><span>${article.readingMinutes} min</span>${saved ? icon("bookmark", 14) : ""}</div>
          <h3>${esc(article.title)}</h3>
          <div class="progress-line"><div class="progress-track"><span style="width:${pct(progress)}%"></span></div><span class="progress-number">${pct(progress)}%</span></div>
          <span class="continue-link">Continue reading ${icon("arrowRight", 15)}</span>
        </div>
      </a>`;
    }
    return `<article class="article-card card-${variant}" style="--cat:${cat.color}">
      <a href="#/article/${article.slug}" class="card-cover-link" aria-label="Read ${esc(article.title)}" tabindex="-1">
        <div class="card-cover">
          <img src="${article.cover}" alt="" loading="lazy" />
          <div class="card-badges">
            <span class="badge badge-cat">${esc(cat.name)}</span>
            ${flavor ? `<span class="badge badge-kind badge-${article.kind}">${flavor}</span>` : ""}
          </div>
          ${saved ? `<span class="saved-mark" aria-label="Saved">${icon("bookmark", 15)}</span>` : ""}
        </div>
      </a>
      <div class="card-body">
        <div class="meta-row">${icon("clock", 14)}<span>${article.readingMinutes} min read</span><span class="dot"></span><span>${fmtDate(article.publishedAt)}</span></div>
        <h3 class="card-title"><a href="#/article/${article.slug}">${esc(article.title)}</a></h3>
        ${opts.showSummary === false ? "" : `<p class="card-summary">${esc(article.summary)}</p>`}
        <a href="#/article/${article.slug}" class="card-link">Read article ${icon("arrowRight", 15)}</a>
      </div>
    </article>`;
  }

  function sortedHistory(filterFn) {
    return Object.values(state.history)
      .filter(filterFn)
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
      .map((h) => ({ entry: h, article: getArticle(h.slug) }))
      .filter((x) => x.article);
  }

  function renderHome() {
    const daily = DATA.articles.filter((a) => a.kind === "current" || a.kind === "evergreen");
    const latestDay = daily.length ? String(daily[0].publishedAt).slice(0, 10) : "";
    const sameDay = daily.filter((a) => String(a.publishedAt).slice(0, 10) === latestDay);
    const seenCats = new Set();
    const today = sameDay.filter((a) => (seenCats.has(a.category) ? false : (seenCats.add(a.category), true)));
    const lead = today[0] || DATA.articles[0];
    const second = today[1] || DATA.articles[1] || lead;
    const todayLabel = fmtDate(lead.publishedAt, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const continueItems = sortedHistory((h) => !h.completed && h.progress > 0.015).slice(0, 4);
    const savedItems = sortedHistory((h) => h.saved).slice(0, 4);
    const catCount = (slug) => DATA.articles.filter((a) => a.category === slug).length;
    return `<div class="home">
      <section class="hero">
        <div class="container hero-grid">
          <div class="hero-copy">
            <span class="hero-eyebrow">${icon("sparkles", 15)} Curious minds, clear reading.</span>
            <h1>Read the world in <em>clear English.</em></h1>
            <p class="hero-lede">One fascinating story, written six ways. Pick the level that feels right, tap a hard word for a simple explanation, and let curiosity do the rest.</p>
            <div class="hero-cta">
              <button type="button" class="btn btn-primary btn-lg" data-scroll="today">Start with today's stories ${icon("arrowRight", 18)}</button>
              <button type="button" class="btn btn-secondary btn-lg" data-scroll="all">Browse all stories</button>
              <button type="button" class="btn btn-secondary btn-lg" data-action="random">${icon("shuffle", 18)} Surprise me</button>
            </div>
          </div>
          <div class="hero-stage">
            <div class="hero-blob"></div>
            <a href="#/article/${lead.slug}" class="hero-card hero-card-main">
              <img src="${lead.cover}" alt="" />
              <div class="hero-card-caption"><span>Latest pick</span><strong>${esc(lead.title)}</strong></div>
            </a>
            <a href="#/article/${second.slug}" class="hero-card hero-card-back" tabindex="-1"><img src="${second.cover}" alt="" /></a>
            <div class="hero-word-card">
              <div class="hero-word-head"><span class="hero-word">curiosity</span><span class="sound-dot">${icon("volume2", 15)}</span></div>
              <p>Curiosity is a strong wish to know or learn something.</p>
              <small>“Her curiosity led her to read one more story.”</small>
            </div>
            <div class="hero-level-pill">${icon("layers", 15)} A1 <span>→</span> C2 · same story</div>
          </div>
        </div>
      </section>


      <div class="container home-sections">
        <section class="section" id="today">
          <div class="section-head">
            <div>
              <span class="section-eyebrow">Fresh off the press</span>
              <h2 class="section-title">Today's Articles</h2>
              <p class="section-sub">${esc(todayLabel)} · a new story in every category, every morning.</p>
            </div>
            <div class="today-side">
              ${streakChipHTML()}

            </div>
          </div>
          <div class="today-grid">${today.map((a) => articleCard(a, { variant: "feature" })).join("")}</div>
        </section>

        <section class="section" id="continue">
          <div class="section-head">
            <div><span class="section-eyebrow">Your place is saved</span><h2 class="section-title">Continue Reading</h2></div>
            ${continueItems.length ? `<a href="#/words" class="link-arrow">Your word list ${icon("arrowRight", 15)}</a>` : ""}
          </div>
          ${
            continueItems.length
              ? `<div class="continue-grid">${continueItems.map(({ entry, article }) => articleCard(article, { variant: "continue", progress: entry.progress, saved: entry.saved })).join("")}</div>`
              : `<div class="empty-panel empty-panel-row">
                  <div class="empty-icon">${icon("bookOpen", 24)}</div>
                  <div><h3>Your next story is waiting</h3><p>Open any article and CurioRead remembers your level and your place on this device. No account needed.</p></div>
                  <button type="button" class="btn btn-secondary btn-sm" data-scroll="today">Find a story</button>
                </div>`
          }
        </section>

        <section class="section" id="categories">
          <div class="section-head"><div><span class="section-eyebrow">Follow your curiosity</span><h2 class="section-title">Explore by Category</h2><p class="section-sub">${CATEGORIES.length} worlds to wander through. Start anywhere.</p></div></div>
          <div class="category-grid">
            ${CATEGORIES.map((cat, index) => `<a href="#/category/${cat.slug}" class="category-tile" style="--cat:${cat.color};--delay:${index * 40}ms">
              <div class="category-top"><span class="category-mark">${String(index + 1).padStart(2, "0")}</span><span class="category-count">${catCount(cat.slug)} ${catCount(cat.slug) === 1 ? "story" : "stories"}</span></div>
              <h3>${esc(cat.name)}</h3><p>${esc(cat.tagline)}</p><span class="category-blurb">${esc(cat.blurb)}</span>
              <span class="category-go">Explore ${esc(cat.name)} ${icon("arrowRight", 16)}</span>
            </a>`).join("")}
          </div>
        </section>

        ${
          savedItems.length
            ? `<section class="section" id="saved">
                <div class="section-head"><div><span class="section-eyebrow">For later</span><h2 class="section-title">Saved Articles</h2></div></div>
                <div class="saved-grid">${savedItems.map(({ article }) => articleCard(article, { variant: "compact", showSummary: false, saved: true })).join("")}</div>
              </section>`
            : ""
        }

        <section class="section" id="all">
          <div class="section-head">
            <div>
              <span class="section-eyebrow">The whole library</span>
              <h2 class="section-title">Browse All Stories</h2>
              <p class="section-sub" id="all-count">${DATA.totalArticles} stories across ${CATEGORIES.length} categories.</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-action="random">${icon("shuffle", 15)} Surprise me</button>
          </div>
          <div class="showcase-home-tools">
            <div class="word-count-pills" role="group" aria-label="Filter stories by category">
              <button type="button" class="status-tab ${ui.homeCat === "all" ? "active" : ""}" data-action="home-cat" data-cat="all">All <span>${DATA.totalArticles}</span></button>
              ${CATEGORIES.map((c) => `<button type="button" class="status-tab ${ui.homeCat === c.slug ? "active" : ""}" data-action="home-cat" data-cat="${c.slug}">${esc(c.name)} <span>${catCount(c.slug)}</span></button>`).join("")}
            </div>
            <div class="showcase-search">
              ${icon("search", 17)}
              <input id="home-search" class="input" type="search" placeholder="Search stories, topics, ideas…" value="${esc(ui.homeQuery)}" aria-label="Search stories" />
            </div>
          </div>
          <div class="cards-grid" id="all-grid"></div>
          <div class="showcase-more" id="all-more"></div>
        </section>

        <section class="section how-section">
          <div class="how-card">
            <div class="how-intro"><span class="section-eyebrow">A calmer way to read</span><h2 class="section-title">Little helps, right when you need them.</h2></div>
            <div class="how-steps">
              <div class="how-step"><span class="how-icon">${icon("layers", 21)}</span><h3>Switch levels in one tap</h3><p>Move between A1 and C2 without losing your place. The facts stay the same.</p></div>
              <div class="how-step"><span class="how-icon">${icon("sparkles", 21)}</span><h3>Tap a word. Get it simply.</h3><p>Each hard word opens a card with an easy explanation, an example, and its sound.</p></div>
              <div class="how-step"><span class="how-icon">${icon("headphones", 21)}</span><h3>Listen and remember</h3><p>Hear any article read aloud and save words to your own list for later.</p></div>
            </div>
          </div>
        </section>
      </div>
    </div>`;
  }

  function renderCategory(slug) {
    const cat = catOf(slug);
    const articles = DATA.articles.filter((a) => a.category === cat.slug);
    const num = String(CATEGORIES.findIndex((c) => c.slug === cat.slug) + 1).padStart(2, "0");
    return `<div class="category-page" style="--cat:${cat.color}">
      <section class="category-hero">
        <div class="container">
          <nav class="breadcrumb" aria-label="Breadcrumb" style="margin-bottom:20px">
            <a href="#/">Discover</a>${icon("arrowRight", 13)}<span aria-current="page">${esc(cat.name)}</span>
          </nav>
          <div class="category-hero-grid">
            <div>
              <span class="section-eyebrow" style="color:inherit;opacity:.85">Reading category</span>
              <h1>${esc(cat.name)}</h1>
              <p class="category-hero-tagline">${esc(cat.tagline)}</p>
              <p class="category-hero-blurb">${esc(cat.blurb)} Every story is written at six levels, so you can choose how much English you want to stretch today.</p>
            </div>
            <div class="category-hero-art" aria-hidden="true">
              <span class="category-hero-num">${num}</span>
              <span class="category-hero-count"><strong>${articles.length}</strong> stories to explore</span>
            </div>
          </div>
        </div>
      </section>
      <div class="container page-shell category-content">
        <div class="category-switcher" aria-label="Other categories">
          ${CATEGORIES.map((c) => `<a href="#/category/${c.slug}" class="cat-pill ${c.slug === cat.slug ? "active" : ""}" style="--cat:${c.color}">${esc(c.name)}</a>`).join("")}
        </div>
        <div class="category-toolbar">
          <h2 class="section-title" style="font-size:1.55rem">${articles.length} ${esc(cat.name)} ${articles.length === 1 ? "story" : "stories"}</h2>
          <a href="#/" class="link-arrow">Back to Discover ${icon("arrowRight", 15)}</a>
        </div>
        <div class="cards-grid">${articles.map((a) => articleCard(a)).join("")}</div>
      </div>
    </div>`;
  }

  function allStoriesFiltered() {
    const q = normalizeKey(ui.homeQuery);
    let list = DATA.articles;
    if (ui.homeCat !== "all") list = list.filter((a) => a.category === ui.homeCat);
    if (q) {
      list = list.filter((a) => `${a.title} ${a.summary} ${catOf(a.category).name}`.toLowerCase().includes(q));
    }
    return list;
  }
  function updateAllGrid() {
    const grid = document.getElementById("all-grid");
    const more = document.getElementById("all-more");
    const count = document.getElementById("all-count");
    if (!grid) return;
    const list = allStoriesFiltered();
    const shown = list.slice(0, ui.homeLimit);
    if (count) {
      count.textContent = list.length === DATA.totalArticles ? `${DATA.totalArticles} stories across six categories.` : `${list.length} ${list.length === 1 ? "story matches" : "stories match"} your filters.`;
    }
    grid.innerHTML = shown.length
      ? shown.map((a) => articleCard(a)).join("")
      : emptyPanel("bookOpen", "No stories match", "Try another word or choose a different category.");
    if (more) {
      const remaining = list.length - shown.length;
      more.innerHTML = remaining > 0 ? `<button type="button" class="btn btn-secondary" data-action="more-stories">Show more stories (${remaining} left)</button>` : "";
    }
  }

  function renderActiveCard() {
    const root = document.getElementById("word-card-root");
    if (!root) return;
    const article = getArticle(ui.articleSlug);
    document.querySelectorAll(".vocab-word.open").forEach((el) => el.classList.remove("open"));

    if (ui.selectedWordKey) {
      const word = article && ui.selectedWordKey ? article.vocab.find((v) => v.wordKey === ui.selectedWordKey) : null;
      if (!word) { root.innerHTML = ""; return; }
      document.querySelectorAll(`.vocab-word[data-word="${word.wordKey}"]`).forEach((el) => el.classList.add("open"));
      const savedNow = state.words.some((w) => w.wordKey === word.wordKey);
      const def = definitionForReader(word.definitions, ui.activeLevel);
      root.innerHTML = `<button type="button" class="word-backdrop" data-action="close-word" aria-label="Close word card" tabindex="-1"></button>
        <aside class="word-card" role="dialog" aria-modal="false" aria-label="Word card for ${esc(word.word)}">
          <div class="word-card-top">
            <div class="word-title-wrap"><span class="word-card-label">Word card</span><h3>${esc(word.word)}</h3></div>
            <div class="word-card-btns">
              <button type="button" class="word-audio-btn" data-action="speak-word" aria-label="Hear the pronunciation of ${esc(word.word)}">${icon("volume2", 18)}<span>Hear it</span></button>
              <button type="button" class="icon-btn" data-action="close-word" aria-label="Close word card">${icon("x", 19)}</button>
            </div>
          </div>
          <p class="word-def">${esc(def)}</p>
          <div class="word-example"><span>Example</span><p>“${esc(word.example)}”</p></div>
          <div class="word-card-foot">
            <span class="word-foot-note">Tap “Hear it” to practise the sound. Saved words wait in My words.</span>
            <button type="button" class="btn btn-sm ${savedNow ? "btn-saved" : "btn-primary"}" data-action="save-word" ${savedNow ? "disabled" : ""}>
              ${savedNow ? `${icon("check", 16)} Saved` : `${icon("bookmark", 16)} Save word`}
            </button>
          </div>
        </aside>`;
      return;
    }

    if (ui.dictWord) {
      const loadingHtml = ui.dictLoading ? `<p class="word-def">Looking up the meaning…</p>` : (ui.dictError ? `<p class="word-def word-error">${esc(ui.dictError)}</p>` : `<p class="word-def">${esc(ui.dictEntry?.definition || "")}</p>`);
      const exampleHtml = (!ui.dictLoading && !ui.dictError && ui.dictEntry?.example) ? `<div class="word-example"><span>Example</span><p>“${esc(ui.dictEntry.example)}”</p></div>` : "";
      const footerHtml = ui.dictError
        ? `<button type="button" class="btn btn-sm btn-secondary" data-action="retry-dict">Try again</button>`
        : `<span class="word-foot-note">Meaning from a free English dictionary.</span>`;
      const phoneticHtml = (!ui.dictLoading && ui.dictEntry?.phonetic) ? `<span class="word-phonetic">${esc(ui.dictEntry.phonetic)}</span>` : "";
      root.innerHTML = `<button type="button" class="word-backdrop" data-action="close-dict" aria-label="Close word card" tabindex="-1"></button>
        <aside class="word-card" role="dialog" aria-modal="false" aria-label="Word card for ${esc(ui.dictWord)}">
          <div class="word-card-top">
            <div class="word-title-wrap"><span class="word-card-label">Dictionary</span><h3>${esc(ui.dictEntry?.word || ui.dictWord)}</h3>${phoneticHtml}</div>
            <div class="word-card-btns">
              <button type="button" class="word-audio-btn" data-action="speak-dict" aria-label="Hear the pronunciation of ${esc(ui.dictWord)}">${icon("volume2", 18)}<span>Hear it</span></button>
              <button type="button" class="icon-btn" data-action="close-dict" aria-label="Close word card">${icon("x", 19)}</button>
            </div>
          </div>
          ${loadingHtml}
          ${exampleHtml}
          <div class="word-card-foot">${footerHtml}</div>
        </aside>`;
      return;
    }

    root.innerHTML = "";
  }
  function openWord(key) {
    ui.dictWord = null;
    ui.dictEntry = null;
    ui.dictError = null;
    ui.dictLoading = false;
    ui.selectedWordKey = key;
    renderActiveCard();
  }
  function closeWord() {
    ui.selectedWordKey = null;
    renderActiveCard();
  }
  function closeDictionary() {
    ui.dictWord = null;
    ui.dictEntry = null;
    ui.dictError = null;
    ui.dictLoading = false;
    renderActiveCard();
  }
  async function openDictionary(rawWord) {
    const word = String(rawWord || "").replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, "");
    if (!word) return;
    ui.selectedWordKey = null;
    ui.dictWord = word;
    ui.dictLoading = true;
    ui.dictEntry = null;
    ui.dictError = null;
    renderActiveCard();

    const cacheKey = word.toLowerCase();
    const cached = readDictCache()[cacheKey];
    if (cached && Date.now() - cached.cachedAt < DICT_CACHE_TTL) {
      if (cached.value) ui.dictEntry = cached.value;
      else ui.dictError = "No definition found for this word.";
      ui.dictLoading = false;
      renderActiveCard();
      return;
    }

    try {
      const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cacheKey)}`);
      if (res.status === 404) {
        ui.dictError = "No definition found for this word.";
        writeDictCache(cacheKey, null);
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const entry = Array.isArray(data) ? data[0] : null;
      const def = entry?.meanings?.[0]?.definitions?.[0];
      const value = {
        word: entry?.word || word,
        phonetic: entry?.phonetic || (entry?.phonetics || []).find((p) => p.text)?.text,
        definition: def?.definition || "No definition found for this word.",
        example: def?.example,
      };
      ui.dictEntry = value;
      writeDictCache(cacheKey, value);
    } catch (err) {
      if (err instanceof TypeError) ui.dictError = "Could not reach the dictionary. Check your connection and try again.";
      else ui.dictError = "Something went wrong while loading the meaning. Please try again.";
    } finally {
      ui.dictLoading = false;
      renderActiveCard();
    }
  }
  function saveSelectedWord() {
    const article = getArticle(ui.articleSlug);
    const word = article && ui.selectedWordKey ? article.vocab.find((v) => v.wordKey === ui.selectedWordKey) : null;
    if (!word) return;
    if (state.words.some((w) => w.wordKey === word.wordKey)) {
      toast("This word is already in your list.");
      return;
    }
    state.words.unshift({
      wordKey: word.wordKey,
      word: word.word,
      definitions: word.definitions,
      example: word.example,
      status: "new",
      note: "",
      sourceSlug: article.slug,
      sourceTitle: article.title,
      savedAt: new Date().toISOString(),
    });
    saveState();
    document.querySelectorAll(`.vocab-word[data-word="${word.wordKey}"]`).forEach((el) => el.classList.add("saved"));
    updateWordBadges();
    renderActiveCard();
    toast(`“${word.word}” saved to My words.`);
  }
  function speakText(text, rate = 1) {
    if (!("speechSynthesis" in window)) {
      toast("Read-aloud is not supported in this browser.");
      return;
    }
    stopTts(false);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = rate;
    utterance.onend = () => {
      if (ui.ttsUtterance === utterance) {
        ui.ttsState = "idle";
        ui.ttsUtterance = null;
        renderListenBar();
      }
    };
    utterance.onerror = () => {
      if (ui.ttsUtterance === utterance) {
        ui.ttsState = "idle";
        ui.ttsUtterance = null;
        renderListenBar();
      }
    };
    ui.ttsUtterance = utterance;
    ui.ttsState = "playing";
    window.speechSynthesis.speak(utterance);
    renderListenBar();
  }

  function wordForms(word) {
    const w = word.toLowerCase().trim();
    const forms = new Set([w]);
    if (w.endsWith("y")) forms.add(`${w.slice(0, -1)}ies`);
    else forms.add(`${w}s`);
    if (w.endsWith("e")) {
      forms.add(`${w}d`);
      forms.add(`${w}ing`);
    } else {
      forms.add(`${w}ed`);
      forms.add(`${w}ing`);
      if (/(s|sh|ch|x|z)$/.test(w)) forms.add(`${w}es`);
      if (w.length > 4) forms.add(`${w}${w.slice(-1)}ing`);
    }
    return [...forms];
  }
  function buildMatcher(vocab) {
    const formToKey = new Map();
    for (const v of vocab) {
      for (const form of wordForms(v.word)) {
        if (!formToKey.has(form)) formToKey.set(form, v.wordKey);
      }
    }
    const forms = [...formToKey.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp);
    return { regex: forms.length ? new RegExp(`\\b(${forms.join("|")})\\b`, "gi") : null, formToKey };
  }
  function formatParagraph(text, matcher, savedKeys) {
    // Split into plain words, then rebuild: every word becomes clickable.
    // Words with a vocabulary card open the card; all other words open the dictionary card.
    const parts = text.split(/(\s+)/);
    return parts.map((part) => {
      if (!part) return "";
      if (/^\s+$/.test(part)) return part;
      const m = part.match(/^([^A-Za-z]*)([A-Za-z][A-Za-z'’-]*)(.*)$/);
      if (!m) return esc(part);
      const [, lead, core, trail] = m;
      let key = null;
      if (matcher && matcher.formToKey) {
        for (const form of wordForms(core)) {
          const found = matcher.formToKey.get(form);
          if (found) { key = found; break; }
        }
      }
      const safeCore = esc(core);
      if (!key) {
        return `${esc(lead)}<button type="button" class="word-token" data-action="open-dict" data-text="${safeCore}">${safeCore}</button>${esc(trail)}`;
      }
      const saved = savedKeys.has(key);
      return `${esc(lead)}<button type="button" class="vocab-word hinted${saved ? " saved" : ""}" data-action="open-word" data-word="${esc(key)}">${safeCore}</button>${esc(trail)}`;
    }).join("");
  }
  function ensureHistory(article, level) {
    const now = new Date().toISOString();
    let entry = state.history[article.slug];
    if (!entry) {
      entry = {
        slug: article.slug,
        lastLevel: level,
        progress: 0,
        completed: false,
        saved: false,
        firstReadAt: now,
        updatedAt: now,
      };
      state.history[article.slug] = entry;
    }
    entry.lastLevel = level;
    entry.updatedAt = now;
    return entry;
  }

  function toolbarHTML(article) {
    const saved = isSaved(article.slug);
    return `<div class="level-tabs" role="tablist" aria-label="Choose a reading level">
        ${LEVELS.map((level) => {
          const available = !!article.versions[level];
          return `<button type="button" role="tab" aria-selected="${ui.activeLevel === level}" ${available ? "" : "disabled"} class="level-tab ${ui.activeLevel === level ? "active" : ""}" data-action="level" data-level="${level}" title="${LEVEL_INFO[level].name}: ${LEVEL_INFO[level].blurb}"><b>${level}</b><span>${LEVEL_INFO[level].name}</span></button>`;
        }).join("")}
      </div>
      <div class="toolbar-actions">
        <button type="button" class="tool-btn ${state.hintMode ? "on" : ""}" data-action="hints" aria-pressed="${state.hintMode}" title="${state.hintMode ? "Hard words are underlined. Tap to turn hints off." : "Turn hints on to underline hard words."}">
          ${icon(state.hintMode ? "eye" : "eyeOff", 16)}<span>Hints ${state.hintMode ? "on" : "off"}</span>
        </button>
        <button type="button" class="tool-btn ${saved ? "saved" : ""}" data-action="save-article" aria-pressed="${saved}" title="${saved ? "Remove from saved articles" : "Save this article for later"}">
          ${icon(saved ? "bookmarkCheck" : "bookmark", 16)}<span>${saved ? "Saved" : "Save"}</span>
        </button>
        <div class="font-size-group" role="group" aria-label="Text size">
          <button type="button" class="tool-btn" data-action="font-dec" aria-label="Smaller text" title="Smaller text" ${fontIndex() <= 0 ? "disabled" : ""}>${icon("minus", 15)}<span>A</span></button>
          <button type="button" class="tool-btn" data-action="font-inc" aria-label="Bigger text" title="Bigger text" ${fontIndex() >= FONT_STEPS.length - 1 ? "disabled" : ""}>${icon("plus", 15)}<span>A</span></button>
        </div>
        <button type="button" class="tool-btn" data-action="share-article" title="Share this story">${icon("share", 16)}<span>Share</span></button>
      </div>`;
  }
  function audioSupported() {
    return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
  }
  function listenBarHTML() {
    const supported = audioSupported();
    const st = ui.ttsState;
    return `<button type="button" class="listen-btn" data-action="tts-play" aria-label="${st === "playing" ? "Pause article audio" : st === "paused" ? "Resume article audio" : "Listen to this article"}">
        ${icon(st === "playing" ? "pause" : st === "paused" ? "play" : "headphones", 18)}
        <span>${st === "playing" ? "Pause" : st === "paused" ? "Resume" : "Listen to this article"}</span>
      </button>
      ${st !== "idle" ? `<button type="button" class="listen-stop" data-action="tts-stop" aria-label="Stop audio" title="Stop">${icon("square", 15)}</button>` : ""}
      <div class="speed-group" role="group" aria-label="Audio speed">
        <span>Speed</span>
        ${SPEEDS.map((s) => `<button type="button" class="${ui.ttsSpeed === s ? "active" : ""}" data-action="speed" data-speed="${s}" aria-pressed="${ui.ttsSpeed === s}">${s}×</button>`).join("")}
      </div>
      ${supported ? "" : `<span class="listen-warning">Read-aloud is not supported in this browser.</span>`}`;
  }
  function renderListenBar() {
    const el = document.getElementById("listen-bar-root");
    if (el) el.innerHTML = listenBarHTML();
  }
  function stopTts(update = true) {
    if (audioSupported()) window.speechSynthesis.cancel();
    ui.ttsState = "idle";
    ui.ttsUtterance = null;
    if (update) renderListenBar();
  }
  function startArticleTts() {
    const article = getArticle(ui.articleSlug);
    if (!article) return;
    if (!audioSupported()) {
      toast("Read-aloud is not supported in this browser.");
      renderListenBar();
      return;
    }
    const text = (article.versions[ui.activeLevel]?.body || "").replace(/\n+/g, " ");
    speakText(text, ui.ttsSpeed);
  }
  function toggleTts() {
    if (!ui.ttsUtterance) {
      startArticleTts();
      return;
    }
    if (ui.ttsState === "playing") {
      window.speechSynthesis.pause();
      ui.ttsState = "paused";
    } else if (ui.ttsState === "paused") {
      window.speechSynthesis.resume();
      ui.ttsState = "playing";
    }
    renderListenBar();
  }
  function changeSpeed(speed) {
    ui.ttsSpeed = speed;
    if (ui.ttsState === "playing" && ui.ttsUtterance) {
      window.speechSynthesis.cancel();
      ui.ttsUtterance = null;
      ui.ttsState = "idle";
      startArticleTts();
    } else {
      renderListenBar();
    }
  }

  function finishCardHTML(article, entry) {
    const completed = !!entry?.completed;
    return `<div class="finish-card">
      <div>
        <span class="section-eyebrow">The end</span>
        <h3>${completed ? "You finished this story." : "How was that?"}</h3>
        <p>${completed ? "It is saved in your reading history on this device. Try the quick quiz below, or pick another story." : "Mark it as finished to close the loop, or keep scrolling to check what you understood."}</p>
      </div>
      ${completed ? `<span class="finished-badge">${icon("checkCircle", 18)} Finished</span>` : `<button type="button" class="btn btn-primary" data-action="finish">${icon("check", 17)} Mark as finished</button>`}
    </div>`;
  }
  function quizHTML(article) {
    if (!article.quiz.length) return "";
    if (!ui.quizOpen) {
      return `<section class="quiz-section quiz-collapsed" aria-labelledby="quiz-title">
        <div class="section-head"><div><span class="section-eyebrow">Check yourself</span><h2 class="section-title" id="quiz-title">Did the story stay with you?</h2><p class="section-sub">${article.quiz.length} quick questions. No pressure, no timer.</p></div></div>
        <button type="button" class="btn btn-navy btn-lg" data-action="open-quiz">${icon("sparkles", 16)} Show questions</button>
      </section>`;
    }
    const answeredCount = Object.keys(ui.quizAnswers).length;
    const score = article.quiz.reduce((sum, q) => sum + (ui.quizAnswers[q.id] === q.answerIndex ? 1 : 0), 0);
    return `<section class="quiz-section" aria-labelledby="quiz-title">
      <div class="section-head"><div><span class="section-eyebrow">Check yourself</span><h2 class="section-title" id="quiz-title">Did the story stay with you?</h2><p class="section-sub">${article.quiz.length} quick questions. No pressure, no timer.</p></div></div>
      <div class="quiz-list">
        ${article.quiz.map((q, qi) => {
          const chosen = ui.quizAnswers[q.id];
          const cls = ui.quizChecked ? (chosen === q.answerIndex ? "is-correct" : "is-wrong") : "";
          return `<div class="quiz-card ${cls}">
            <div class="quiz-question"><span class="quiz-num">${qi + 1}</span><h3>${esc(q.question)}</h3></div>
            <div class="quiz-options" role="group" aria-label="Question ${qi + 1} options">
              ${q.options.map((opt, oi) => {
                const isChosen = chosen === oi;
                const isAnswer = q.answerIndex === oi;
                let optCls = "";
                if (ui.quizChecked && isAnswer) optCls = "correct";
                else if (ui.quizChecked && isChosen && !isAnswer) optCls = "wrong";
                else if (isChosen) optCls = "chosen";
                return `<button type="button" class="quiz-option ${optCls}" ${ui.quizChecked ? "disabled" : ""} data-action="quiz-option" data-q="${q.id}" data-opt="${oi}" aria-pressed="${isChosen}">
                  <span class="quiz-letter">${String.fromCharCode(65 + oi)}</span><span>${esc(opt)}</span>
                  ${ui.quizChecked && isAnswer ? icon("check", 17) : ""}
                  ${ui.quizChecked && isChosen && !isAnswer ? icon("x", 17) : ""}
                </button>`;
              }).join("")}
            </div>
            ${ui.quizChecked ? `<div class="quiz-explain"><strong>${chosen === q.answerIndex ? "Correct." : "Not quite."}</strong> ${esc(q.explanation)}</div>` : ""}
          </div>`;
        }).join("")}
      </div>
      <div class="quiz-actions">
        ${
          !ui.quizChecked
            ? `<button type="button" class="btn btn-navy btn-lg" data-action="quiz-check" ${answeredCount < article.quiz.length ? "disabled" : ""}>Check my answers</button>
               ${answeredCount < article.quiz.length ? `<span class="quiz-hint">Answer all ${article.quiz.length} questions to check (${answeredCount}/${article.quiz.length} done).</span>` : ""}`
            : `<span class="quiz-score">You got <strong>${score}</strong> of ${article.quiz.length} right.</span>
               <button type="button" class="btn btn-secondary" data-action="quiz-reset">${icon("rotate", 16)} Try again</button>`
        }
      </div>
    </section>`;
  }
  function renderQuiz() {
    const el = document.getElementById("quiz-root");
    const article = getArticle(ui.articleSlug);
    if (el && article) el.innerHTML = quizHTML(article);
  }

  function renderArticle(slug, opts = {}) {
    const article = getArticle(slug);
    if (!article) {
      return `<div class="container page-shell">${emptyPanel("bookOpen", "Story not found", "This story may have moved. Go back to Discover to pick another one.", `<a class="btn btn-primary" href="#/">Back to Discover</a>`)}</div>`;
    }
    const cat = catOf(article.category);
    const flavor = kindLabel(article.kind);
    const entry = state.history[slug];
    const nextLevel = LEVELS.includes(entry?.lastLevel) ? entry.lastLevel : state.level;
    ui.activeLevel = article.versions[nextLevel] ? nextLevel : "B1";
    if (ui.articleSlug !== slug) {
      ui.articleSlug = slug;
      ui.selectedWordKey = null;
      ui.quizAnswers = {};
      ui.quizChecked = false;
      ui.quizOpen = false;
      if (ui.authUser && !state.reminderAsked && !state.notifyDaily) {
        setTimeout(() => { openReminderPrompt(); }, 600);
      }
    }
    const version = article.versions[ui.activeLevel];
    const paragraphs = (version?.body || "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    ui.matcher = buildMatcher(article.vocab);
    const savedKeys = new Set(state.words.map((w) => w.wordKey));
    ensureHistory(article, ui.activeLevel);
    if (opts.save !== false) saveState();
    const currentEntry = state.history[slug];
    const showResume = !opts.scrollY && currentEntry && currentEntry.progress > 0.02 && !currentEntry.completed;
    const relatedPool = DATA.articles.filter((a) => a.category === article.category && a.slug !== article.slug);
    const unreadRelated = relatedPool.filter((a) => {
      const h = state.history[a.slug];
      return !h || (!h.completed && !(h.progress > 0.02));
    });
    const relatedBase = unreadRelated.length >= 3 ? unreadRelated : relatedPool;
    const hashOf = (s) => { let n = 0; for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0; return n; };
    const related = [...relatedBase].sort((a, b) => hashOf(a.slug + slug) - hashOf(b.slug + slug)).slice(0, 3);
    const cover = article.cover;
    const progress = currentEntry?.progress ?? 0;
    return `<div class="article-page" style="--cat:${cat.color}">
      <div class="reading-progress" aria-hidden="true"><span id="reading-progress-bar" style="width:${pct(progress)}%"></span></div>
      <div class="container article-container">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="#/">Discover</a>${icon("chevronRight", 14)}<a href="#/category/${article.category}">${esc(cat.name)}</a>${icon("chevronRight", 14)}<span aria-current="page">Story</span>
        </nav>
        <header class="article-head">
          <div class="article-kicker">
            <span class="badge badge-cat" style="background:${cat.color}">${esc(cat.name)}</span>
            ${flavor ? `<span class="badge badge-solid badge-${article.kind}">${flavor}</span>` : ""}
            <span class="article-date">${fmtDate(article.publishedAt, { day: "numeric", month: "long", year: "numeric" })}</span>
          </div>
          <h1>${esc(article.title)}</h1>
          <p class="article-summary">${esc(article.summary)}</p>
          <div class="article-meta">
            <span>${icon("clock", 15)} ${version?.readingMinutes || article.readingMinutes} min read</span><span class="dot"></span>
            <span>${version?.wordCount || 0} words at ${ui.activeLevel}</span><span class="dot"></span><span>CurioRead Editors</span>
            <span class="dot"></span><span id="saved-flag">${isSaved(slug) ? `${icon("bookmark", 13)} Saved` : ""}</span>
          </div>
        </header>
        <div class="article-cover-wrap"><img src="${cover}" alt="${esc(cat.name)} cover illustration for ${esc(article.title)}" class="article-cover" /></div>
        <div class="article-toolbar" id="article-toolbar" role="region" aria-label="Reading controls">${toolbarHTML(article)}</div>
        <div class="article-layout">
          <article class="article-body-wrap">
            <div class="level-note"><span class="level-badge">${ui.activeLevel}</span><span><strong>${LEVEL_INFO[ui.activeLevel].name}.</strong> ${LEVEL_INFO[ui.activeLevel].blurb} Every level tells the same story.</span></div>
            <div id="listen-bar-root">${listenBarHTML()}</div>
            <div id="resume-note-slot">${showResume ? `<div class="resume-note">${icon("bookmarkCheck", 16)} Welcome back. We moved you to the place where you stopped.</div>` : ""}</div>
            <div id="hint-help-slot">${state.hintMode && article.vocab.length ? `<p class="hint-help"><span class="hint-sample">underlined word</span> Tap a subtly underlined word for a simple explanation, an example, and its sound.</p>` : ""}</div>
            <div class="article-text ${state.hintMode ? "" : "no-hints"}" id="article-text" lang="en">
              ${paragraphs.map((p, i) => `<p class="article-para" id="para-${i}">${formatParagraph(p, ui.matcher, savedKeys)}</p>`).join("")}
            </div>
            <div id="finish-card-root">${finishCardHTML(article, currentEntry)}</div>
            ${
              article.sourceUrls.length
                ? `<section class="sources-box" aria-label="Sources"><h3>Sources</h3><p>This current story was written from the reporting below. The text is original.</p><ul>${article.sourceUrls.map((url) => {
                    let label = url;
                    try {
                      label = new URL(url).hostname.replace(/^www\./, "");
                    } catch {
                      // keep raw URL
                    }
                    return `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ${icon("arrowRight", 13)}</a></li>`;
                  }).join("")}</ul></section>`
                : ""
            }
          </article>
          <aside class="article-aside" aria-label="Reading tips">
            <div class="aside-card"><span class="aside-icon">${icon("lightbulb", 19)}</span><h3>Read at your pace</h3><p>You are reading at <strong>${ui.activeLevel}</strong>. Switch tabs any time; the facts stay the same and your place is kept.</p></div>
            <div class="aside-card aside-words"><span class="aside-icon">${icon("ear", 19)}</span><h3>Words in this story</h3><p>${article.vocab.length} words have a card. Tap one to hear it, understand it, and save it.</p><ul class="aside-word-list">${article.vocab.slice(0, 6).map((v) => `<li><button type="button" data-action="open-word" data-word="${esc(v.wordKey)}">${esc(v.word)}</button></li>`).join("")}</ul></div>
            <div class="aside-card aside-progress"><div class="aside-progress-head"><h3>Your progress</h3><span id="aside-progress-pct">${pct(progress)}%</span></div><div class="progress-track"><span id="aside-progress-bar" style="width:${pct(progress)}%"></span></div><p>Saved in this browser automatically. No account needed.</p></div>
          </aside>
        </div>
        <div id="quiz-root">${quizHTML(article)}</div>
        ${
          related.length
            ? `<section class="related-section" aria-labelledby="related-title"><div class="section-head"><div><span class="section-eyebrow">Keep wandering</span><h2 class="section-title" id="related-title">More in ${esc(cat.name)}</h2></div><a href="#/category/${article.category}" class="link-arrow">All ${esc(cat.name)} stories ${icon("arrowRight", 15)}</a></div><div class="cards-grid">${related.map((r) => articleCard(r)).join("")}</div></section>`
            : ""
        }
      </div>
      <div id="word-card-root"></div>
    </div>`;
  }

  /* ---------- Reading streak ---------- */
  function dayKey(date) {
    const d = date || new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function todayKey() { return dayKey(new Date()); }
  function streakValue() {
    const s = state.streak || {};
    if (!s.lastDay) return 0;
    const today = todayKey();
    const y = new Date(); y.setDate(y.getDate() - 1);
    if (s.lastDay === today || s.lastDay === dayKey(y)) return Number(s.count) || 0;
    return 0;
  }
  function recordReadingDay() {
    if (!state.streak) state.streak = { count: 0, best: 0, lastDay: null };
    const s = state.streak;
    const today = todayKey();
    if (s.lastDay === today) return;
    const y = new Date(); y.setDate(y.getDate() - 1);
    s.count = s.lastDay === dayKey(y) ? (Number(s.count) || 0) + 1 : 1;
    s.best = Math.max(Number(s.best) || 0, s.count);
    s.lastDay = today;
    saveState();
  }
  function streakChipHTML() {
    const n = streakValue();
    const best = Number(state.streak?.best) || 0;
    if (n > 0) {
      return `<span class="streak-chip" title="Best streak: ${best} ${best === 1 ? "day" : "days"}"><span class="streak-icon">${icon("flame", 15)}</span><strong>${n}</strong> day${n === 1 ? "" : "s"} in a row</span>`;
    }
    return `<span class="streak-chip is-zero" title="Open a story today to start your streak"><span class="streak-icon">${icon("flame", 15)}</span>Start a reading streak</span>`;
  }

  /* ---------- Surprise me ---------- */
  function openRandomArticle() {
    if (!DATA || !DATA.articles.length) return;
    const all = DATA.articles;
    const unread = all.filter((a) => {
      const h = state.history[a.slug];
      return !h || (!h.completed && !(h.progress > 0.02));
    });
    const fresh = unread.length ? unread : all;
    let pool = fresh.filter((a) => a.slug !== ui.lastRandom && a.slug !== ui.articleSlug);
    if (!pool.length) pool = fresh;
    if (!pool.length) pool = all;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    ui.lastRandom = pick.slug;
    ui.mobileOpen = false;
    stopTts(false);
    const target = `#/article/${pick.slug}`;
    if (location.hash === target) renderRoute();
    else location.hash = target;
    toast(unread.length ? "A story you have not read yet." : "A random story for you.");
  }

  /* ---------- Share ---------- */
  async function shareArticle() {
    const article = getArticle(ui.articleSlug);
    if (!article) return;
    const url = `${location.origin}${location.pathname}#/article/${article.slug}`;
    const text = `${article.title} — CurioRead`;
    try {
      if (navigator.share) {
        await navigator.share({ title: article.title, text, url });
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(`${article.title} — ${url}`);
        toast("Title and link copied.");
        return;
      }
    } catch (err) {
      // fall through to the old copy method
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = `${article.title} — ${url}`;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      toast("Title and link copied.");
    } catch (err) {
      toast("Could not copy the link. Please copy it from the address bar.");
    }
  }

  /* ---------- Text size ---------- */
  function fontIndex() {
    const i = FONT_STEPS.findIndex((s) => Math.abs(s - (Number(state.fontScale) || 1)) < 0.001);
    return i < 0 ? 1 : i;
  }
  function applyFontScale() {
    const el = document.getElementById("article-text");
    if (!el) return;
    const base = window.innerWidth <= 760 ? 1.11 : 1.16;
    const scale = Number(state.fontScale) || 1;
    el.style.fontSize = `${(base * scale).toFixed(2)}rem`;
  }
  function changeFont(delta) {
    const next = Math.max(0, Math.min(FONT_STEPS.length - 1, fontIndex() + delta));
    state.fontScale = FONT_STEPS[next];
    saveState();
    const article = getArticle(ui.articleSlug);
    const toolbar = document.getElementById("article-toolbar");
    if (toolbar && article) toolbar.innerHTML = toolbarHTML(article);
    applyFontScale();
    toast(`Text size ${Math.round((Number(state.fontScale) || 1) * 100)}%`);
  }

  /* ---------- Daily reminder ---------- */
  function notificationSupported() {
    return typeof window !== "undefined" && "Notification" in window;
  }
  function reminderTimeParts() {
    const parts = String(state.notifyTime || "09:00").split(":").map(Number);
    const h = Number.isFinite(parts[0]) ? parts[0] : 9;
    const m = Number.isFinite(parts[1]) ? parts[1] : 0;
    return [h, m];
  }
  async function deliverDailyNotify() {
    const today = todayKey();
    if (state.lastNotifiedDay === today) return;
    state.lastNotifiedDay = today;
    saveState();
    const title = "CurioRead — today's story is ready";
    const body = "New articles in every category are waiting. A few minutes of reading keeps your streak alive.";
    const options = { body, icon: "/icon-192.png", badge: "/icon-192.png", tag: "curioread-daily", data: { url: "/" } };
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && reg.showNotification) {
          await reg.showNotification(title, options);
          return;
        }
      }
    } catch (err) {
      // fall through to the basic Notification
    }
    try {
      new Notification(title, options);
    } catch (err) {
      // ignore
    }
  }
  function scheduleDailyNotify() {
    if (notifyTimer) {
      clearTimeout(notifyTimer);
      notifyTimer = null;
    }
    if (!state.notifyDaily || !notificationSupported() || Notification.permission !== "granted") return;
    const [h, m] = reminderTimeParts();
    const now = new Date();
    const target = new Date(now);
    target.setHours(h, m, 0, 0);
    let delay;
    if (target > now) {
      delay = target - now;
    } else if (state.lastNotifiedDay !== todayKey()) {
      delay = 3000;
    } else {
      target.setDate(target.getDate() + 1);
      delay = target - now;
    }
    notifyTimer = setTimeout(() => {
      deliverDailyNotify().finally(() => scheduleDailyNotify());
    }, Math.max(500, Math.min(delay, 2147483000)));
  }
  async function enableDailyNotify() {
    if (!notificationSupported()) {
      toast("This browser does not support notifications.");
      return false;
    }
    let permission = Notification.permission;
    if (permission === "default") {
      try {
        permission = await Notification.requestPermission();
      } catch (err) {
        permission = "denied";
      }
    }
    if (permission !== "granted") {
      toast("Notifications are blocked. Allow them in your browser settings.");
      return false;
    }
    state.notifyDaily = true;
    if (!state.notifyTime) state.notifyTime = "09:00";
    saveState();
    scheduleDailyNotify();
    toast(`Daily reminder on. We will tell you at ${state.notifyTime} while CurioRead is open.`);
    return true;
  }
  function disableDailyNotify() {
    state.notifyDaily = false;
    saveState();
    if (notifyTimer) {
      clearTimeout(notifyTimer);
      notifyTimer = null;
    }
    toast("Daily reminder turned off.");
  }
  async function toggleDailyNotify() {
    if (state.notifyDaily) {
      disableDailyNotify();
      renderRoute({ scrollY: window.scrollY });
      return;
    }
    const ok = await enableDailyNotify();
    if (ok) renderRoute({ scrollY: window.scrollY });
  }

  /* ---------- Real push notifications (Web Push) ---------- */
  function pushSupported() {
    return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  }
  function urlBase64ToUint8Array(base64String) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
    return outputArray;
  }
  async function fetchVapidPublicKey() {
    const res = await fetch(PUSH_API_BASE + "/api/push/vapid-public-key");
    if (!res.ok) throw new Error("Push is not configured on the server.");
    const data = await res.json();
    return data.publicKey;
  }
  async function enablePush() {
    if (!pushSupported()) {
      toast("Push notifications are not supported in this browser.");
      return false;
    }
    if (!PUSH_API_BASE) {
      toast("Push needs a server. Set window.CURIOREAD_PUSH_API_BASE to your CurioRead backend URL.");
      return false;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast("Notification permission was not granted.");
        return false;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const publicKey = await fetchVapidPublicKey();
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
      }
      const res = await fetch(PUSH_API_BASE + "/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub),
      });
      if (!res.ok) throw new Error(`Subscribe failed: ${res.status}`);
      state.pushEnabled = true;
      saveState();
      toast("Push alerts on. You will get new-story alerts even when CurioRead is closed.");
      return true;
    } catch (error) {
      console.warn("Push enable failed:", error);
      toast("Could not enable push alerts.");
      return false;
    }
  }
  async function disablePush() {
    state.pushEnabled = false;
    saveState();
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await fetch(PUSH_API_BASE + "/api/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => {});
        await sub.unsubscribe();
      }
    } catch (error) {
      console.warn("Push disable failed:", error);
    }
    toast("Push alerts off.");
  }
  async function togglePush() {
    if (state.pushEnabled) {
      await disablePush();
    } else {
      const ok = await enablePush();
      if (!ok) return;
    }
    renderRoute({ scrollY: window.scrollY });
  }

  /* ---------- Search ---------- */
  function searchArticles(rawQuery) {
    const q = normalizeKey(rawQuery);
    let list = DATA.articles;
    if (ui.searchCat !== "all") list = list.filter((a) => a.category === ui.searchCat);
    if (!q) return [];
    const terms = q.split(/\s+/).filter(Boolean);
    return list.filter((a) => {
      const cat = catOf(a.category);
      const body = (a.versions && (a.versions.B1?.body || a.versions[Object.keys(a.versions)[0]]?.body)) || "";
      const hay = `${a.title} ${a.summary} ${cat.name} ${cat.tagline} ${a.vocab.map((v) => v.word).join(" ")} ${body}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }
  function searchGridHTML(list) {
    if (!normalizeKey(ui.searchQuery)) {
      return emptyPanel("search", "Type a word to search", "Search by title or topic. For example: space, memory, painting, ocean.");
    }
    if (!list.length) {
      return emptyPanel("search", "No stories match", "Try a different word or topic, or choose another category.");
    }
    return list.map((a) => articleCard(a)).join("");
  }
  function updateSearchResults() {
    const grid = document.getElementById("search-grid");
    const count = document.getElementById("search-count");
    if (!grid) return;
    const q = (ui.searchQuery || "").trim();
    if (q.length >= 3 && q !== lastTrackedSearch) {
      lastTrackedSearch = q;
      track("search", { query: q });
    }
    const list = searchArticles(ui.searchQuery);
    if (count) {
      const q = normalizeKey(ui.searchQuery);
      count.textContent = !q
        ? `Search ${DATA.totalArticles} stories by title or topic.`
        : `${list.length} ${list.length === 1 ? "story matches" : "stories match"} “${ui.searchQuery.trim()}”.`;
    }
    grid.innerHTML = searchGridHTML(list);
  }
  function renderStats() {
    const a = analyticsData || loadAnalytics();
    const viewRows = Object.entries(a.views || {}).sort((x, y) => y[1] - x[1]);
    const searchRows = Object.entries(a.searches || {}).sort((x, y) => y[1] - x[1]);
    const errorRows = a.errors || [];
    const viewList = viewRows.length
      ? `<ol class="stats-list">${viewRows.slice(0, 20).map(([slug, n]) => {
          const art = getArticle(slug);
          const label = art ? esc(art.title) : esc(slug);
          return `<li><a href="#/article/${encodeURIComponent(slug)}">${label}</a><span>${n}</span></li>`;
        }).join("")}</ol>`
      : `<p class="stats-empty">No article views recorded yet. Open a story and it will show up here.</p>`;
    const searchList = searchRows.length
      ? `<ol class="stats-list">${searchRows.slice(0, 20).map(([q, n]) => `<li><span>${esc(q)}</span><span>${n}</span></li>`).join("")}</ol>`
      : `<p class="stats-empty">No searches recorded yet. Try a search and it will show up here.</p>`;
    const errorList = errorRows.length
      ? `<ul class="stats-errors">${errorRows.map((e) => `<li><code>${esc(e.message)}</code><span>${esc((e.at || "").replace("T", " ").slice(0, 16))}</span></li>`).join("")}</ul>`
      : `<p class="stats-empty">No errors recorded. Good news.</p>`;
    return `<div class="container page-shell stats-page">
      <header class="page-head">
        <div>
          <span class="section-eyebrow">Local insights</span>
          <h1>Reading stats</h1>
          <p>Private to this browser. CurioRead keeps these numbers on your device only.</p>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-action="clear-stats">${icon("trash", 15)} Clear stats</button>
      </header>
      <section class="stats-card"><h2>Most-read stories</h2>${viewList}</section>
      <section class="stats-card"><h2>Top searches</h2>${searchList}</section>
      <section class="stats-card"><h2>Recent errors</h2>${errorList}</section>
    </div>`;
  }
  function renderSearch() {
    const list = searchArticles(ui.searchQuery);
    const q = normalizeKey(ui.searchQuery);
    const countText = !q ? `Search ${DATA.totalArticles} stories by title or topic.` : `${list.length} ${list.length === 1 ? "story matches" : "stories match"} “${ui.searchQuery.trim()}”.`;
    return `<div class="container page-shell search-page">
      <header class="page-head">
        <div>
          <span class="section-eyebrow">Find a story</span>
          <h1>Search</h1>
          <p>Search by title or topic. Every story is here: ${DATA.totalArticles} articles across ${CATEGORIES.length} categories.</p>
        </div>
      </header>
      <div class="search-page-box">
        ${icon("search", 18)}
        <input id="search-page-input" class="input" type="search" placeholder="Search by title or topic…" value="${esc(ui.searchQuery)}" aria-label="Search stories" autocomplete="off" />
      </div>
      <div class="word-count-pills search-cats" role="group" aria-label="Filter by category">
        <button type="button" class="status-tab ${ui.searchCat === "all" ? "active" : ""}" data-action="search-cat" data-cat="all">All</button>
        ${CATEGORIES.map((c) => `<button type="button" class="status-tab ${ui.searchCat === c.slug ? "active" : ""}" data-action="search-cat" data-cat="${c.slug}">${esc(c.name)}</button>`).join("")}
      </div>
      <p class="search-count" id="search-count">${esc(countText)}</p>
      <div class="cards-grid" id="search-grid">${searchGridHTML(list)}</div>
    </div>`;
  }

  /* ---------- Level test ---------- */
  function ensureLevelTestRoot() {
    if (document.getElementById("level-test-root")) return;
    const el = document.createElement("div");
    el.id = "level-test-root";
    document.body.appendChild(el);
  }
  function ensureReminderPromptRoot() {
    if (document.getElementById("reminder-prompt-root")) return;
    const el = document.createElement("div");
    el.id = "reminder-prompt-root";
    document.body.appendChild(el);
  }
  function openReminderPrompt() {
    if (state.reminderAsked) return;
    if (state.notifyDaily) { state.reminderAsked = true; saveState(); return; }
    state.reminderAsked = true;
    saveState();
    ui.reminderPromptOpen = true;
    ui.reminderPromptStep = "ask";
    ui.reminderPromptTime = state.notifyTime || "09:00";
    ensureReminderPromptRoot();
    renderReminderPrompt();
  }
  function closeReminderPrompt() {
    ui.reminderPromptOpen = false;
    const root = document.getElementById("reminder-prompt-root");
    if (root) root.innerHTML = "";
  }
  function renderReminderPrompt() {
    const root = document.getElementById("reminder-prompt-root");
    if (!root) return;
    if (!ui.reminderPromptOpen) { root.innerHTML = ""; return; }
    if (ui.reminderPromptStep === "ask") {
      root.innerHTML = `<button type="button" class="word-backdrop" data-action="close-reminder-prompt" aria-label="Close" tabindex="-1"></button>
        <aside class="word-card auth-modal" role="dialog" aria-modal="true" aria-label="Daily reminder" style="max-width:420px">
          <div class="word-card-head"><h3>Daily reading reminder?</h3><button type="button" class="icon-btn" data-action="close-reminder-prompt" aria-label="Close">${icon("x", 19)}</button></div>
          <p class="word-def">Would you like a daily reminder to read in English?</p>
          <div class="word-card-foot" style="gap:8px;justify-content:flex-end">
            <button type="button" class="btn btn-secondary" data-action="reminder-no">No</button>
            <button type="button" class="btn btn-primary" data-action="reminder-yes">Yes</button>
          </div>
        </aside>`;
    } else {
      root.innerHTML = `<button type="button" class="word-backdrop" data-action="close-reminder-prompt" aria-label="Close" tabindex="-1"></button>
        <aside class="word-card auth-modal" role="dialog" aria-modal="true" aria-label="Reminder time" style="max-width:420px">
          <div class="word-card-head"><h3>Pick a reminder time</h3><button type="button" class="icon-btn" data-action="close-reminder-prompt" aria-label="Close">${icon("x", 19)}</button></div>
          <p class="word-def">We will remind you at this time while CurioRead is open.</p>
          <input type="time" class="input" id="reminder-prompt-time" value="${esc(ui.reminderPromptTime)}" style="margin-top:8px" />
          <div class="word-card-foot" style="gap:8px;justify-content:flex-end;margin-top:12px">
            <button type="button" class="btn btn-secondary" data-action="close-reminder-prompt">Cancel</button>
            <button type="button" class="btn btn-primary" data-action="reminder-save-time">Save</button>
          </div>
        </aside>`;
    }
  }
  function startLevelTest() {
    ui.levelTestOpen = true;
    ui.levelTestStep = 0;
    ui.levelTestAnswers = {};
    ui.levelTestDone = false;
    ui.levelTestResult = null;
    ui.levelTestScore = 0;
    ensureLevelTestRoot();
    renderLevelTest();
  }
  function openLevelTest() { startLevelTest(); }
  function closeLevelTest(markSeen) {
    ui.levelTestOpen = false;
    if (markSeen) {
      state.levelTested = true;
      saveState();
    }
    renderLevelTest();
  }
  function levelFromScore(score) {
    if (score <= 1) return "A1";
    if (score === 2) return "A2";
    if (score <= 4) return "B1";
    if (score <= 6) return "B2";
    if (score === 7) return "C1";
    return "C2";
  }
  function answerLevelTest(opt) {
    if (ui.levelTestDone || !Number.isFinite(opt)) return;
    ui.levelTestAnswers[ui.levelTestStep] = opt;
    if (ui.levelTestStep >= LEVEL_TEST.length - 1) {
      const score = LEVEL_TEST.reduce((sum, q, i) => sum + (ui.levelTestAnswers[i] === q.answer ? 1 : 0), 0);
      ui.levelTestScore = score;
      ui.levelTestResult = levelFromScore(score);
      ui.levelTestDone = true;
    } else {
      ui.levelTestStep += 1;
    }
    renderLevelTest();
  }
  function finishLevelTest() {
    const level = LEVELS.includes(ui.levelTestResult) ? ui.levelTestResult : "B1";
    state.level = level;
    state.levelTested = true;
    saveState();
    ui.levelTestOpen = false;
    renderLevelTest();
    if (currentView === "article") {
      const article = getArticle(ui.articleSlug);
      if (article && article.versions[level]) setActiveLevel(level);
    }
    toast(`Your level is ${level} · ${LEVEL_INFO[level].name}`);
  }
  function renderLevelTest() {
    const root = document.getElementById("level-test-root");
    if (!root) return;
    if (!ui.levelTestOpen) {
      root.innerHTML = "";
      return;
    }
    const total = LEVEL_TEST.length;
    let body = "";
    if (!ui.levelTestDone) {
      const step = Math.max(0, Math.min(total - 1, ui.levelTestStep));
      const q = LEVEL_TEST[step];
      body = `<div class="level-test-progress"><span style="width:${pct((step + 1) / total)}%"></span></div>
        <p class="level-test-count">Question ${step + 1} of ${total}</p>
        <h4 class="level-test-q">${esc(q.q)}</h4>
        <div class="level-test-options" role="group" aria-label="Answer options">
          ${q.options.map((opt, oi) => `<button type="button" class="quiz-option level-test-option" data-action="level-test-answer" data-opt="${oi}"><span class="quiz-letter">${String.fromCharCode(65 + oi)}</span><span>${esc(opt)}</span></button>`).join("")}
        </div>
        <div class="level-test-foot">
          ${step > 0 ? `<button type="button" class="btn btn-sm btn-ghost" data-action="level-test-back">${icon("arrowLeft", 15)} Back</button>` : `<span></span>`}
          <button type="button" class="btn btn-sm btn-ghost" data-action="close-level-test">Skip for now</button>
        </div>`;
    } else {
      const level = ui.levelTestResult || "B1";
      const info = LEVEL_INFO[level];
      body = `<div class="level-test-result">
          <span class="level-badge">${level}</span>
          <h4>Your level is ${level} — ${esc(info.name)}</h4>
          <p>${esc(info.blurb)} You answered ${ui.levelTestScore || 0} of ${total} questions correctly.</p>
          <p class="level-test-note">The test uses sample items in the style of public CEFR placement tests. You can change your level at any time inside a story.</p>
          <div class="level-test-actions">
            <button type="button" class="btn btn-primary" data-action="level-test-finish">Start reading at ${level} ${icon("arrowRight", 16)}</button>
            <button type="button" class="btn btn-secondary" data-action="level-test-retake">${icon("rotate", 15)} Take it again</button>
          </div>
        </div>`;
    }
    root.innerHTML = `<button type="button" class="word-backdrop" data-action="close-level-test" aria-label="Close" tabindex="-1"></button>
      <aside class="word-card auth-modal level-test-modal" role="dialog" aria-modal="true" aria-label="English level test">
        <div class="word-card-top">
          <div class="word-title-wrap"><span class="word-card-label">Level test</span><h3>Which level fits you?</h3></div>
          <button type="button" class="icon-btn" data-action="close-level-test" aria-label="Close">${icon("x", 19)}</button>
        </div>
        ${body}
      </aside>`;
  }

  function wordFiltered() {
    const q = normalizeKey(ui.wordQuery);
    let list = state.words.filter((w) => {
      if (ui.wordStatus !== "all" && w.status !== ui.wordStatus) return false;
      if (!q) return true;
      return `${w.word} ${definitionForReader(w.definitions, state.level)} ${w.note} ${w.sourceTitle || ""}`.toLowerCase().includes(q);
    });
    list = [...list];
    if (ui.wordSort === "alpha") list.sort((a, b) => a.word.localeCompare(b.word));
    else list.sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
    return list;
  }
  function wordCounts() {
    return {
      all: state.words.length,
      new: state.words.filter((w) => w.status === "new").length,
      learning: state.words.filter((w) => w.status === "learning").length,
      known: state.words.filter((w) => w.status === "known").length,
    };
  }
  function wordsPillsHTML() {
    const counts = wordCounts();
    const labels = { all: "All words", new: "New", learning: "Learning", known: "Known" };
    return ["all", "new", "learning", "known"].map((s) => `<button type="button" role="tab" aria-selected="${ui.wordStatus === s}" class="status-tab ${ui.wordStatus === s ? "active" : ""}" data-action="word-filter" data-status="${s}">${labels[s]} <span>${counts[s]}</span></button>`).join("");
  }
  function wordsGridHTML() {
    const list = wordFiltered();
    if (!state.words.length) {
      return emptyPanel("bookmark", "Your word list is empty", "Open a story, turn on hints, and tap any underlined word. Tap “Save word” on the card and it will wait for you here.", `<a class="btn btn-primary" href="#/" style="margin-top:8px">Find a story to read</a>`);
    }
    if (!list.length) {
      return emptyPanel("search", "No words match", "Try another search or choose a different status.", `<button type="button" class="btn btn-secondary" style="margin-top:8px" data-action="word-clear">Clear filters</button>`);
    }
    return list.map((w) => {
      const def = definitionForReader(w.definitions, state.level);
      const statusLabel = { new: "New", learning: "Learning", known: "Known" };
      return `<article class="word-item status-${w.status}">
        <div class="word-item-head">
          <div><h3>${esc(w.word)}</h3><span class="word-saved-date">Saved ${fmtDate(w.savedAt)}</span></div>
          <div class="word-item-actions">
            <button type="button" class="icon-btn sound-btn" data-action="speak-text" data-text="${esc(w.word)}" aria-label="Hear the pronunciation of ${esc(w.word)}" title="Hear pronunciation">${icon("volume2", 18)}</button>
            <button type="button" class="icon-btn danger-hover" data-action="delete-word" data-key="${esc(w.wordKey)}" aria-label="Delete ${esc(w.word)} from your word list" title="Delete word">${icon("trash", 17)}</button>
          </div>
        </div>
        <p class="word-item-def">${esc(def)}</p>
        <div class="word-item-example"><span>Example</span><p>“${esc(w.example)}”</p></div>
        <div class="word-status-row" role="group" aria-label="Status for ${esc(w.word)}">
          ${["new", "learning", "known"].map((s) => `<button type="button" class="status-btn ${s} ${w.status === s ? "active" : ""}" data-action="word-status" data-key="${esc(w.wordKey)}" data-status="${s}" aria-pressed="${w.status === s}">${s === "known" ? icon("check", 13) : ""}${statusLabel[s]}</button>`).join("")}
        </div>
        <div class="word-note">${icon("sticky", 15)}<textarea rows="1" data-word-note="${esc(w.wordKey)}" placeholder="Add a note for yourself…" maxlength="500" aria-label="Note for ${esc(w.word)}">${esc(w.note)}</textarea></div>
        ${w.sourceSlug ? `<a class="word-source" href="#/article/${w.sourceSlug}">${icon("external", 14)}<span>From <strong>${esc(w.sourceTitle || "a story")}</strong></span></a>` : ""}
      </article>`;
    }).join("");
  }
  function updateWordsGrid() {
    const grid = document.getElementById("words-grid");
    const pills = document.getElementById("word-count-pills");
    if (pills) pills.innerHTML = wordsPillsHTML();
    if (grid) grid.innerHTML = wordsGridHTML();
  }
  function renderWords() {
    const hasWords = state.words.length > 0;
    return `<div class="container page-shell words-page">
      <header class="page-head">
        <div>
          <span class="section-eyebrow">Your notebook</span>
          <h1>Word list</h1>
          <p>Words you tapped and saved. Each explanation is written one step simpler than the story you were reading, so it is always easy to understand. Your list is saved in this browser.</p>
        </div>
        <a href="#/" class="btn btn-primary">Find a story ${icon("arrowRight", 17)}</a>
      </header>
      <div class="guest-banner">
        <div class="guest-banner-icon">${icon("bookmark", 20)}</div>
        <div><strong>Your words are saved on this device.</strong><p>Tap any underlined word in a story, save it, then come back here to mark it New, Learning or Known and add your own note.</p></div>
      </div>
      <div class="word-summary-row">
        <div class="word-count-pills" id="word-count-pills" role="tablist" aria-label="Filter words by status">${wordsPillsHTML()}</div>
        <div class="word-tools">
          <div class="input-icon-wrap word-search">
            ${icon("search", 17)}
            <input id="word-search" class="input" type="search" placeholder="Search words, notes, stories…" value="${esc(ui.wordQuery)}" aria-label="Search word list" />
          </div>
          <select class="select word-sort" id="word-sort" aria-label="Sort words">
            <option value="newest" ${ui.wordSort === "newest" ? "selected" : ""}>Newest first</option>
            <option value="alpha" ${ui.wordSort === "alpha" ? "selected" : ""}>A–Z</option>
          </select>
        </div>
      </div>
      <div class="words-grid" id="words-grid">${wordsGridHTML()}</div>
      ${hasWords ? `<p class="showcase-empty-note" style="margin-top:18px">Tip: your explanations follow your default reading level (${state.level}). Change it inside any story.</p>` : ""}
    </div>`;
  }

  function refreshHeader() {
    const root = document.getElementById("site-header-root");
    if (!root) return;
    const view = getView();
    root.innerHTML = headerHTML(view.view);
    updateThemeButton();
    updateWordBadges();
    patchAuthSlot();
  }
  function patchAuthSlot() {
    const slot = document.getElementById("auth-slot");
    if (!slot) return;
    if (!ui.authReady) {
      slot.innerHTML = "";
      return;
    }
    const user = ui.authUser;
    if (user) {
      const name = user.displayName || user.name || user.email || "Account";
      const initial = (name || "A").trim().charAt(0).toUpperCase() || "A";
      let avatar = "";
      if (user.photoURL || user.picture) {
        avatar = `<img src="${esc(user.photoURL || user.picture)}" alt="" style="width:24px;height:24px;border-radius:999px;object-fit:cover" />`;
      } else {
        let aid = "ink";
        try { const raw = localStorage.getItem(`curioread_showcase_prefs_${user.uid}`); if (raw) { const p = JSON.parse(raw); if (p.avatar) aid = p.avatar; } } catch (e) {}
        const a = avatarById(aid);
        avatar = `<span style="display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:999px;background:${a.bg};color:${a.fg};font-weight:800;font-size:0.78rem">${esc(a.glyph)}</span>`;
      }
      const emailLine = user.email && user.email !== name ? esc(user.email) : "";
      slot.innerHTML = `<div class="user-menu"><button type="button" class="user-menu-btn" data-action="toggle-user-menu">${avatar}<span class="user-menu-name">${esc(name)}</span></button><div class="user-dropdown" id="user-dropdown" style="display:none"><div class="user-dropdown-head"><div style="display:flex;align-items:center;gap:10px;margin-bottom:4px">${avatar.replace('width:24px;height:24px', 'width:36px;height:36px').replace('font-size:0.78rem', 'font-size:1rem')}<div style="display:flex;flex-direction:column;gap:2px"><strong>${esc(name)}</strong>${emailLine ? `<span>${emailLine}</span>` : ""}</div></div></div><button type="button" class="dropdown-item" data-action="open-settings">Profile &amp; settings</button><button type="button" class="dropdown-item danger" data-action="firebase-sign-out">Sign out</button></div></div>`;
    } else {
      slot.innerHTML = `<button type="button" class="btn btn-primary btn-sm" data-action="open-auth-modal">Sign in/up</button>`;
    }
  }
  let firebaseAuth = null;
  let firebaseProvider = null;
  async function initAuth() {
    try {
      const appModule = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
      const authModule = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
      const app = appModule.initializeApp(FIREBASE_CONFIG);
      firebaseAuth = authModule.getAuth(app);
      firebaseProvider = new authModule.GoogleAuthProvider();
      authModule.onAuthStateChanged(firebaseAuth, (user) => {
        ui.authUser = user
          ? { uid: user.uid, displayName: user.displayName, name: user.displayName, email: user.email, picture: user.photoURL }
          : null;
        patchAuthSlot();
      });
    } catch (e) {
      ui.authUser = null;
      console.warn("Firebase auth failed to load:", e && e.message ? e.message : e);
    }
    ui.authReady = true;
    patchAuthSlot();
    ensureAuthModalRoot();
    renderAuthModal();
  }
  function ensureAuthModalRoot() {
    if (document.getElementById("auth-modal-root")) return;
    const el = document.createElement("div");
    el.id = "auth-modal-root";
    document.body.appendChild(el);
  }
  function openAuthModal(mode = "signin") {
    ui.authModalOpen = true;
    ui.authMode = mode === "signup" ? "signup" : "signin";
    ui.authError = "";
    ensureAuthModalRoot();
    renderAuthModal();
  }
  function closeAuthModal() {
    ui.authModalOpen = false;
    ui.authError = "";
    ui.authBusy = false;
    renderAuthModal();
  }
  function ensureSettingsModalRoot() {
    if (document.getElementById("settings-modal-root")) return;
    const el = document.createElement("div");
    el.id = "settings-modal-root";
    document.body.appendChild(el);
  }
  function prefsKey() { return ui.authUser ? `curioread_showcase_prefs_${ui.authUser.uid}` : null; }
  function loadPrefs() {
    const k = prefsKey();
    if (!k) return;
    try {
      const raw = localStorage.getItem(k);
      if (!raw) return;
      const p = JSON.parse(raw);
      ui.settingsName = p.name || ui.authUser.displayName || ui.authUser.email || "";
      ui.settingsAvatar = p.avatar || "ink";
      ui.settingsBio = p.bio || "";
      ui.settingsLevel = p.level || state.level || "B1";
      ui.settingsGoal = p.goal || 15;
      ui.settingsFavorites = p.favorites || [];
      ui.settingsNotifyDaily = !!p.notifyDaily;
      ui.settingsReminder = p.reminder || "20:00";
      ui.settingsNotifyStreak = !!p.notifyStreak;
      ui.settingsAutoSave = p.autoSave !== false;
    } catch (e) {}
  }
  function savePrefs() {
    const k = prefsKey();
    if (!k) return;
    const p = {
      name: ui.settingsName,
      avatar: ui.settingsAvatar,
      bio: ui.settingsBio,
      level: ui.settingsLevel,
      goal: ui.settingsGoal,
      favorites: ui.settingsFavorites,
      notifyDaily: ui.settingsNotifyDaily,
      reminder: ui.settingsReminder,
      notifyStreak: ui.settingsNotifyStreak,
      autoSave: ui.settingsAutoSave,
    };
    try { localStorage.setItem(k, JSON.stringify(p)); } catch (e) {}
    if (firebaseAuth && firebaseAuth.currentUser) {
      (async () => {
        try {
          const authModule = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
          await authModule.updateProfile(firebaseAuth.currentUser, { displayName: ui.settingsName });
        } catch (e) { console.warn(e); }
      })();
    }
    if (ui.settingsLevel && LEVELS.includes(ui.settingsLevel)) { state.level = ui.settingsLevel; saveState(); }
  }
  function openSettingsModal() {
    if (!ui.authUser) return;
    ui.settingsOpen = true;
    ui.settingsTab = "profile";
    ui.settingsError = "";
    ui.settingsBusy = false;
    loadPrefs();
    ui.settingsNotifyDaily = state.notifyDaily;
    if (state.notifyTime) ui.settingsReminder = state.notifyTime;
    if (!ui.settingsName) ui.settingsName = ui.authUser.displayName || ui.authUser.name || ui.authUser.email || "";
    ensureSettingsModalRoot();
    renderSettingsModal();
  }
  function closeSettingsModal() {
    ui.settingsOpen = false;
    ui.settingsError = "";
    ui.settingsBusy = false;
    renderSettingsModal();
  }
  function renderSettingsModal() {
    const root = document.getElementById("settings-modal-root");
    if (!root) return;
    if (!ui.settingsOpen) { root.innerHTML = ""; return; }
    const user = ui.authUser;
    const tabs = [
      { id: "profile", label: "Profile" },
      { id: "reading", label: "Reading" },
      { id: "appearance", label: "Appearance" },
      { id: "email", label: "Email" },
      { id: "password", label: "Password" },
      { id: "danger", label: "Delete" },
    ];
    const tabBtns = tabs.map((t) => `<button type="button" class="btn btn-sm ${ui.settingsTab === t.id ? "btn-primary" : "btn-ghost"}" data-action="settings-tab" data-tab="${t.id}" style="margin-right:6px">${t.label}</button>`).join("");
    let body = "";
    if (ui.settingsTab === "profile") {
      const avatarChoices = AVATARS.map((a) => `<button type="button" class="avatar-choice ${ui.settingsAvatar === a.id ? "active" : ""}" data-action="set-avatar" data-avatar="${a.id}" style="background:${a.bg};color:${a.fg};width:44px;height:44px;border-radius:999px;border:2px solid ${ui.settingsAvatar === a.id ? "var(--amber)" : "transparent"};font-weight:800;cursor:pointer">${a.glyph}</button>`).join("");
      body = `<div style="display:grid;gap:12px">
        <div><span class="field-label">Avatar</span><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${avatarChoices}</div></div>
        <div><label>Name</label><input class="input" id="sett-name" value="${esc(ui.settingsName)}" /></div>
        <div><label>Short bio</label><input class="input" id="sett-bio" value="${esc(ui.settingsBio)}" maxlength="300" /></div>
        <div><button type="button" class="btn btn-primary" data-action="save-profile">Save profile</button></div>
      </div>`;
    } else if (ui.settingsTab === "reading") {
      const levelBtns = LEVELS.map((l) => `<button type="button" class="btn btn-sm ${ui.settingsLevel === l ? "btn-primary" : "btn-ghost"}" data-action="set-level" data-level="${l}" style="margin:2px">${l}</button>`).join("");
      const catChips = CATEGORIES.map((c) => `<button type="button" class="choice-chip ${ui.settingsFavorites.includes(c.slug) ? "active" : ""}" data-action="toggle-fav" data-cat="${c.slug}" style="margin:2px">${c.name}</button>`).join("");
      body = `<div style="display:grid;gap:12px">
        <div><span class="field-label">Default reading level</span><div style="margin-top:6px">${levelBtns}</div></div>
        <div><label>Daily goal: ${ui.settingsGoal} minutes</label><input type="range" min="5" max="60" step="5" value="${ui.settingsGoal}" id="sett-goal" style="width:100%" /></div>
        <div><span class="field-label">Favourite categories</span><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">${catChips}</div></div>
        <div><label class="toggle-row"><input type="checkbox" ${ui.settingsNotifyDaily ? "checked" : ""} data-action="toggle-notify-daily" /> Daily reading reminder</label>
          ${ui.settingsNotifyDaily ? `<input type="time" class="input" id="sett-reminder" value="${esc(ui.settingsReminder)}" style="margin-top:6px" />` : ""}
        </div>
        <div><label class="toggle-row"><input type="checkbox" ${ui.settingsNotifyStreak ? "checked" : ""} data-action="toggle-notify-streak" /> Streak nudges</label></div>
        <div><label class="toggle-row"><input type="checkbox" ${ui.settingsAutoSave ? "checked" : ""} data-action="toggle-autosave" /> Auto-save tapped words</label></div>
        <div><button type="button" class="btn btn-primary" data-action="save-profile">Save</button></div>
      </div>`;
    } else if (ui.settingsTab === "appearance") {
      body = `<div style="display:grid;gap:12px">
        <p>Use the theme toggle in the header to switch light/dark/system. It saves automatically.</p>
      </div>`;
    } else if (ui.settingsTab === "email") {
      body = `<div style="display:grid;gap:12px">
        <p>Current email: <strong>${esc(user.email)}</strong> ${user.emailVerified ? "(verified)" : "(not verified)"}</p>
        <div><label>New email</label><input class="input" id="sett-newemail" value="${esc(ui.settingsNewEmail)}" type="email" /></div>
        <div><label>Current password (blank for Google-only)</label><input class="input" id="sett-emailpwd" value="${esc(ui.settingsEmailPassword)}" type="password" /></div>
        ${ui.settingsError ? `<p class="word-def word-error">${esc(ui.settingsError)}</p>` : ""}
        <div><button type="button" class="btn btn-primary" data-action="change-email">Change email</button></div>
      </div>`;
    } else if (ui.settingsTab === "password") {
      body = `<div style="display:grid;gap:12px">
        <div><label>Current password (blank for Google-only)</label><input class="input" id="sett-curpwd" value="${esc(ui.settingsCurrentPassword)}" type="password" /></div>
        <div><label>New password (8+ chars)</label><input class="input" id="sett-newpwd" value="${esc(ui.settingsNewPassword)}" type="password" /></div>
        <div><label>Confirm new password</label><input class="input" id="sett-confirmpwd" value="${esc(ui.settingsConfirmPassword)}" type="password" /></div>
        ${ui.settingsError ? `<p class="word-def word-error">${esc(ui.settingsError)}</p>` : ""}
        <div><button type="button" class="btn btn-primary" data-action="change-password">Change password</button></div>
      </div>`;
    } else if (ui.settingsTab === "danger") {
      body = `<div style="display:grid;gap:12px">
        <p>This permanently deletes your account and all data. Type DELETE to confirm.</p>
        <div><input class="input" id="sett-deleteconfirm" placeholder="DELETE" /></div>
        <div><input class="input" id="sett-deletepwd" type="password" placeholder="Current password (blank for Google-only)" /></div>
        ${ui.settingsError ? `<p class="word-def word-error">${esc(ui.settingsError)}</p>` : ""}
        <div><button type="button" class="btn btn-danger-ghost" data-action="delete-account">Delete my account</button></div>
      </div>`;
    }
    root.innerHTML = `<button type="button" class="word-backdrop" data-action="close-settings" aria-label="Close" tabindex="-1"></button>
      <aside class="word-card auth-modal" role="dialog" aria-modal="true" aria-label="Settings" style="max-width:520px;max-height:80vh;overflow:auto">
        <div class="word-card-top">
          <div class="word-title-wrap"><span class="word-card-label">Account</span><h3>Profile &amp; settings</h3></div>
          <button type="button" class="icon-btn" data-action="close-settings" aria-label="Close">${icon("x", 19)}</button>
        </div>
        <div style="margin-bottom:12px">${tabBtns}</div>
        ${body}
      </aside>`;
  }
  function renderAuthModal() {
    const root = document.getElementById("auth-modal-root");
    if (!root) return;
    if (!ui.authModalOpen) {
      root.innerHTML = "";
      return;
    }
    const title = ui.authMode === "signup" ? "Create account" : "Sign in";
    const toggleText = ui.authMode === "signup" ? "Already have an account? Sign in" : "No account? Create one";
    const toggleMode = ui.authMode === "signup" ? "signin" : "signup";
    root.innerHTML = `<button type="button" class="word-backdrop" data-action="close-auth-modal" aria-label="Close" tabindex="-1"></button>
      <aside class="word-card auth-modal" role="dialog" aria-modal="true" aria-label="${title}">
        <div class="word-card-top">
          <div class="word-title-wrap"><span class="word-card-label">Account</span><h3>${title}</h3></div>
          <button type="button" class="icon-btn" data-action="close-auth-modal" aria-label="Close">${icon("x", 19)}</button>
        </div>
        <button type="button" class="btn btn-secondary btn-block" data-action="firebase-google" style="margin-bottom:12px"><svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true" style="margin-right:6px"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h12.7c-.6 3-2.3 5.5-4.8 7.2l7.4 5.7c4.3-4 6.8-9.8 6.8-16.9z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-2.9-.8-4.6s.3-3.2.8-4.6l-8-6.2C.9 16.9 0 20.3 0 24s.9 7.1 2.6 10.8l8-6.2z"/><path fill="#34A853" d="M24 48c6.3 0 11.6-2.1 15.5-5.7l-7.4-5.7c-2.1 1.4-4.7 2.2-8.1 2.2-6.2 0-11.5-4.1-13.4-9.8l-8 6.2C6.5 42.6 14.6 48 24 48z"/></svg>Continue with Google</button>
        <form id="auth-form" data-action="auth-submit" style="display:grid;gap:10px">
          <input class="input" type="email" name="email" placeholder="Email" required autocomplete="email" />
          <input class="input" type="password" name="password" placeholder="Password (6+ chars)" required minlength="6" autocomplete="current-password" />
          <button type="submit" class="btn btn-primary btn-block" ${ui.authBusy ? "disabled" : ""}>${ui.authBusy ? "Please wait…" : title}</button>
        </form>
        ${ui.authError ? `<p class="word-def word-error" style="margin-top:10px">${esc(ui.authError)}</p>` : ""}
        <div class="word-card-foot"><button type="button" class="btn btn-sm btn-ghost" data-action="switch-auth-mode" data-mode="${toggleMode}">${toggleText}</button></div>
      </aside>`;
  }
  async function submitAuth(event) {
    event.preventDefault();
    const form = event.target.closest ? event.target.closest("#auth-form") : document.getElementById("auth-form");
    if (!form) return;
    const email = form.querySelector('input[name="email"]')?.value?.trim();
    const password = form.querySelector('input[name="password"]')?.value || "";
    if (!email || !password) return;
    ui.authBusy = true;
    ui.authError = "";
    renderAuthModal();
    try {
      const authModule = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
      let cred;
      if (ui.authMode === "signup") {
        cred = await authModule.createUserWithEmailAndPassword(firebaseAuth, email, password);
      } else {
        cred = await authModule.signInWithEmailAndPassword(firebaseAuth, email, password);
      }
      const u = cred && cred.user ? cred.user : firebaseAuth.currentUser;
      ui.authUser = u ? { uid: u.uid, displayName: u.displayName, name: u.displayName, email: u.email, picture: u.photoURL } : ui.authUser;
      patchAuthSlot();
      closeAuthModal();
      if (!state.levelTested) {
        setTimeout(() => { openLevelTest(); }, 200);
      }
    } catch (e) {
      ui.authError = (e && e.message) ? e.message.replace("Firebase: ", "") : "Sign in failed.";
    } finally {
      ui.authBusy = false;
      renderAuthModal();
    }
  }
  function scrollToId(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function setActiveLevel(level) {
    if (!LEVELS.includes(level)) return;
    const article = getArticle(ui.articleSlug);
    if (!article || !article.versions[level]) return;
    stopTts(false);
    const y = window.scrollY;
    ui.activeLevel = level;
    ui.selectedWordKey = null;
    state.level = level;
    const entry = ensureHistory(article, level);
    entry.lastLevel = level;
    saveState();
    renderRoute({ scrollY: y });
    toast(`Reading at ${level} · ${LEVEL_INFO[level].name}`);
  }
  function toggleHints() {
    state.hintMode = !state.hintMode;
    saveState();
    const article = getArticle(ui.articleSlug);
    if (!article) return;
    const textEl = document.getElementById("article-text");
    if (textEl) textEl.classList.toggle("no-hints", !state.hintMode);
    const helpEl = document.getElementById("hint-help-slot");
    if (helpEl) helpEl.innerHTML = state.hintMode && article.vocab.length ? `<p class="hint-help"><span class="hint-sample">underlined word</span> Tap a subtly underlined word for a simple explanation, an example, and its sound.</p>` : "";
    const toolbar = document.getElementById("article-toolbar");
    if (toolbar) toolbar.innerHTML = toolbarHTML(article);
  }
  function toggleSavedArticle() {
    const article = getArticle(ui.articleSlug);
    if (!article) return;
    const entry = ensureHistory(article, ui.activeLevel);
    entry.saved = !entry.saved;
    saveState();
    const toolbar = document.getElementById("article-toolbar");
    if (toolbar) toolbar.innerHTML = toolbarHTML(article);
    const flag = document.getElementById("saved-flag");
    if (flag) flag.innerHTML = entry.saved ? `${icon("bookmark", 13)} Saved` : "";
    toast(entry.saved ? "Story saved for later." : "Story removed from saved articles.");
  }
  function markFinished() {
    const article = getArticle(ui.articleSlug);
    if (!article) return;
    const entry = ensureHistory(article, ui.activeLevel);
    entry.completed = true;
    entry.progress = Math.max(entry.progress || 0, 0.92);
    entry.updatedAt = new Date().toISOString();
    recordReadingDay();
    saveState();
    const card = document.getElementById("finish-card-root");
    if (card) card.innerHTML = finishCardHTML(article, entry);
    toast("Story marked as finished.");
  }

  let scrollSaveTimer = null;
  function onScroll() {
    if (currentView !== "article" || !ui.articleSlug) return;
    const doc = document.documentElement;
    const max = Math.max(1, doc.scrollHeight - window.innerHeight);
    const progress = Math.max(0, Math.min(1, window.scrollY / max));
    const bar = document.getElementById("reading-progress-bar");
    if (bar) bar.style.width = `${pct(progress)}%`;
    const sideBar = document.getElementById("aside-progress-bar");
    const sidePct = document.getElementById("aside-progress-pct");
    const article = getArticle(ui.articleSlug);
    if (!article) return;
    const entry = ensureHistory(article, ui.activeLevel);
    const display = Math.max(progress, entry.progress || 0);
    if (sideBar) sideBar.style.width = `${pct(display)}%`;
    if (sidePct) sidePct.textContent = `${pct(display)}%`;
    if (progress > (entry.progress || 0)) entry.progress = progress;
    if (progress >= 0.9 && !entry.completed) {
      entry.completed = true;
      const card = document.getElementById("finish-card-root");
      if (card) card.innerHTML = finishCardHTML(article, entry);
    }
    entry.lastLevel = ui.activeLevel;
    entry.updatedAt = new Date().toISOString();
    if (progress > 0.05) recordReadingDay();
    clearTimeout(scrollSaveTimer);
    scrollSaveTimer = setTimeout(saveState, 250);
  }

  let lastTrackedView = null;
  let lastTrackedSearch = null;
  function renderRoute(opts = {}) {
    const view = getView();
    currentView = view.view;
    const trackKey = view.view + ":" + (view.slug || "");
    if (trackKey !== lastTrackedView) {
      lastTrackedView = trackKey;
      if (view.view === "article" && view.slug) track("view", { slug: view.slug });
      if (view.view === "search") {
        const q = (ui.searchQuery || "").trim();
        if (q) track("search", { query: q });
      }
    }
    currentCategory = view.view === "category" ? view.slug : null;
    if (currentView !== "article") {
      ui.articleSlug = null;
      ui.selectedWordKey = null;
    }
    const app = document.getElementById("app");
    let inner = "";
    if (view.view === "article") inner = renderArticle(view.slug, opts);
    else if (view.view === "words") inner = renderWords();
    else if (view.view === "search") inner = renderSearch();
    else if (view.view === "stats") inner = renderStats();
    else if (view.view === "category") inner = renderCategory(view.slug);
    else inner = renderHome();
    app.innerHTML = `<div id="site-header-root">${headerHTML(view.view)}</div>${inner}${footerHTML()}`;
    updateThemeButton();
    updateWordBadges();
    if (ui.authReady) patchAuthSlot();

    if (view.view === "article") {
      const article = getArticle(view.slug);
      const entry = article ? state.history[article.slug] : null;
      if (opts.scrollY != null) {
        window.scrollTo(0, opts.scrollY);
      } else if (entry && entry.progress > 0.02 && !entry.completed && article) {
        const target = Math.round((document.documentElement.scrollHeight - window.innerHeight) * entry.progress);
        window.scrollTo(0, Math.max(0, target));
      } else {
        window.scrollTo(0, 0);
      }
      if (ui.selectedWordKey) renderWordCard();
      // Recalculate the progress bar after restoring the position.
      applyFontScale();
      onScroll();
      if (typeof speechSynthesis !== "undefined" && !audioSupported()) renderListenBar();
    } else if (view.view === "home") {
      updateAllGrid();
      if (pendingScroll) {
        const id = pendingScroll;
        pendingScroll = null;
        requestAnimationFrame(() => scrollToId(id));
      } else if (opts.scrollY == null) {
        window.scrollTo(0, 0);
      }
    } else {
      if (opts.scrollY == null) window.scrollTo(0, 0);
    }
  }

  function handleScrollLink(id) {
    ui.mobileOpen = false;
    refreshHeader();
    if (currentView === "home") {
      const map = { today: "today", all: "all" };
      scrollToId(map[id] || id);
    } else {
      pendingScroll = id;
      if (location.hash === "#/" || location.hash === "") {
        renderRoute();
      } else {
        location.hash = "#/";
      }
    }
  }

  document.addEventListener("click", (event) => {
    const scrollEl = event.target.closest("[data-scroll]");
    if (scrollEl) {
      event.preventDefault();
      handleScrollLink(scrollEl.dataset.scroll);
      return;
    }
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    if (action === "theme") {
      const dark = document.documentElement.dataset.theme === "dark";
      state.theme = dark ? "light" : "dark";
      saveState();
      applyTheme();
    } else if (action === "menu") {
      ui.mobileOpen = !ui.mobileOpen;
      refreshHeader();
    } else if (action === "close-mobile") {
      ui.mobileOpen = false;
    } else if (action === "open-word") {
      openWord(target.dataset.word);
    } else if (action === "close-word") {
      closeWord();
    } else if (action === "close-dict") {
      closeDictionary();
    } else if (action === "toggle-user-menu") {
      const dd = document.getElementById("user-dropdown");
      if (dd) dd.style.display = dd.style.display === "none" ? "block" : "none";
    } else if (action === "open-settings") {
      const dd = document.getElementById("user-dropdown");
      if (dd) dd.style.display = "none";
      openSettingsModal();
    } else if (action === "close-settings") {
      closeSettingsModal();
    } else if (action === "settings-tab") {
      ui.settingsTab = target.dataset.tab || "profile";
      renderSettingsModal();
    } else if (action === "open-auth-modal") {
      openAuthModal("signin");
    } else if (action === "close-auth-modal") {
      closeAuthModal();
    } else if (action === "switch-auth-mode") {
      openAuthModal(target.dataset.mode === "signup" ? "signup" : "signin");
    } else if (action === "firebase-google") {
      if (firebaseAuth && firebaseProvider) {
        (async () => {
          try {
            const authModule = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
            const cred = await authModule.signInWithPopup(firebaseAuth, firebaseProvider);
            const u = cred && cred.user ? cred.user : firebaseAuth.currentUser;
            ui.authUser = u ? { uid: u.uid, displayName: u.displayName, name: u.displayName, email: u.email, picture: u.photoURL } : ui.authUser;
            patchAuthSlot();
            closeAuthModal();
            if (!state.levelTested) {
              setTimeout(() => { openLevelTest(); }, 200);
            }
          } catch (e) {
            ui.authError = (e && e.message) ? e.message.replace("Firebase: ", "") : "Google sign-in failed.";
            renderAuthModal();
          }
        })();
      }
    } else if (action === "firebase-sign-in") {
      if (firebaseAuth && firebaseProvider) {
        (async () => {
          try {
            const authModule = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
            await authModule.signInWithPopup(firebaseAuth, firebaseProvider);
          } catch (e) {
            toast("Google sign-in failed. Please try again.");
            console.warn("Google sign-in failed:", e && e.message ? e.message : e);
          }
        })();
      }
    } else if (action === "firebase-sign-out") {
      if (firebaseAuth) {
        (async () => {
          try {
            const authModule = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
            await authModule.signOut(firebaseAuth);
          } catch (e) {
            console.warn("Sign out failed:", e && e.message ? e.message : e);
          }
        })();
      }
    } else if (action === "set-avatar") {
      ui.settingsAvatar = target.dataset.avatar || ui.settingsAvatar;
      renderSettingsModal();
    } else if (action === "set-level") {
      ui.settingsLevel = target.dataset.level || ui.settingsLevel;
      renderSettingsModal();
    } else if (action === "toggle-fav") {
      const cat = target.dataset.cat;
      if (cat) {
        if (ui.settingsFavorites.includes(cat)) ui.settingsFavorites = ui.settingsFavorites.filter((c) => c !== cat);
        else ui.settingsFavorites = [...ui.settingsFavorites, cat];
        renderSettingsModal();
      }
    } else if (action === "toggle-notify-daily") {
      ui.settingsNotifyDaily = target.checked;
      if (target.checked) enableDailyNotify(); else disableDailyNotify();
      renderSettingsModal();
    } else if (action === "toggle-notify-streak") {
      ui.settingsNotifyStreak = target.checked;
      renderSettingsModal();
    } else if (action === "toggle-autosave") {
      ui.settingsAutoSave = target.checked;
      renderSettingsModal();
    } else if (action === "save-profile") {
      const nameEl = document.getElementById("sett-name");
      const bioEl = document.getElementById("sett-bio");
      const goalEl = document.getElementById("sett-goal");
      const reminderEl = document.getElementById("sett-reminder");
      if (nameEl) ui.settingsName = nameEl.value;
      if (bioEl) ui.settingsBio = bioEl.value;
      if (goalEl) ui.settingsGoal = Number(goalEl.value);
      if (reminderEl) ui.settingsReminder = reminderEl.value;
      state.notifyTime = ui.settingsReminder;
      if (state.notifyDaily) { saveState(); scheduleDailyNotify(); } else { saveState(); }
      savePrefs();
      if (ui.authUser) {
        ui.authUser = { ...ui.authUser, displayName: ui.settingsName, name: ui.settingsName };
      }
      patchAuthSlot();
      closeSettingsModal();
      toast("Profile saved.");
    } else if (action === "change-email") {
      const ne = document.getElementById("sett-newemail");
      const pw = document.getElementById("sett-emailpwd");
      ui.settingsNewEmail = ne ? ne.value.trim() : "";
      ui.settingsEmailPassword = pw ? pw.value : "";
      if (!ui.settingsNewEmail) { ui.settingsError = "Enter a new email."; renderSettingsModal(); return; }
      if (!firebaseAuth || !firebaseAuth.currentUser) { ui.settingsError = "Not signed in."; renderSettingsModal(); return; }
      ui.settingsBusy = true; ui.settingsError = ""; renderSettingsModal();
      (async () => {
        try {
          const authModule = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
          const u = firebaseAuth.currentUser;
          if (ui.settingsEmailPassword) {
            const cred = authModule.EmailAuthProvider.credential(u.email, ui.settingsEmailPassword);
            await authModule.reauthenticateWithCredential(u, cred);
          }
          await authModule.updateEmail(u, ui.settingsNewEmail);
          ui.authUser = { uid: u.uid, displayName: u.displayName, name: u.displayName, email: u.email, picture: u.photoURL };
          patchAuthSlot();
          ui.settingsNewEmail = ""; ui.settingsEmailPassword = "";
          ui.settingsError = "";
          toast("Email updated.");
          closeSettingsModal();
        } catch (e) {
          ui.settingsError = (e && e.message) ? e.message.replace("Firebase: ", "") : "Could not change email.";
        } finally {
          ui.settingsBusy = false;
          renderSettingsModal();
        }
      })();
    } else if (action === "change-password") {
      const cp = document.getElementById("sett-curpwd");
      const np = document.getElementById("sett-newpwd");
      const cfp = document.getElementById("sett-confirmpwd");
      ui.settingsCurrentPassword = cp ? cp.value : "";
      ui.settingsNewPassword = np ? np.value : "";
      ui.settingsConfirmPassword = cfp ? cfp.value : "";
      if (ui.settingsNewPassword.length < 8) { ui.settingsError = "New password needs at least 8 characters."; renderSettingsModal(); return; }
      if (ui.settingsNewPassword !== ui.settingsConfirmPassword) { ui.settingsError = "Passwords do not match."; renderSettingsModal(); return; }
      if (!firebaseAuth || !firebaseAuth.currentUser) { ui.settingsError = "Not signed in."; renderSettingsModal(); return; }
      ui.settingsBusy = true; ui.settingsError = ""; renderSettingsModal();
      (async () => {
        try {
          const authModule = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
          const u = firebaseAuth.currentUser;
          if (ui.settingsCurrentPassword) {
            const cred = authModule.EmailAuthProvider.credential(u.email, ui.settingsCurrentPassword);
            await authModule.reauthenticateWithCredential(u, cred);
          }
          await authModule.updatePassword(u, ui.settingsNewPassword);
          ui.settingsCurrentPassword = ""; ui.settingsNewPassword = ""; ui.settingsConfirmPassword = "";
          ui.settingsError = "";
          toast("Password updated.");
          closeSettingsModal();
        } catch (e) {
          ui.settingsError = (e && e.message) ? e.message.replace("Firebase: ", "") : "Could not change password.";
        } finally {
          ui.settingsBusy = false;
          renderSettingsModal();
        }
      })();
    } else if (action === "delete-account") {
      const dc = document.getElementById("sett-deleteconfirm");
      const dp = document.getElementById("sett-deletepwd");
      const confirmVal = dc ? dc.value : "";
      const pwdVal = dp ? dp.value : "";
      if (confirmVal !== "DELETE") { ui.settingsError = "Type DELETE to confirm."; renderSettingsModal(); return; }
      if (!firebaseAuth || !firebaseAuth.currentUser) { ui.settingsError = "Not signed in."; renderSettingsModal(); return; }
      ui.settingsBusy = true; ui.settingsError = ""; renderSettingsModal();
      (async () => {
        try {
          const authModule = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
          const u = firebaseAuth.currentUser;
          if (pwdVal) {
            const cred = authModule.EmailAuthProvider.credential(u.email, pwdVal);
            await authModule.reauthenticateWithCredential(u, cred);
          }
          await authModule.deleteUser(u);
          ui.authUser = null;
          patchAuthSlot();
          toast("Account deleted.");
          closeSettingsModal();
        } catch (e) {
          ui.settingsError = (e && e.message) ? e.message.replace("Firebase: ", "") : "Could not delete account.";
        } finally {
          ui.settingsBusy = false;
          renderSettingsModal();
        }
      })();
    } else if (action === "random") {
      openRandomArticle();
    } else if (action === "share-article") {
      shareArticle();
    } else if (action === "font-dec") {
      changeFont(-1);
    } else if (action === "font-inc") {
      changeFont(1);
    } else if (action === "notify-toggle") {
      toggleDailyNotify();
    } else if (action === "push-toggle") {
      togglePush();
    } else if (action === "install-app") {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then((choice) => {
        if (choice && choice.outcome === "accepted") {
          deferredInstallPrompt = null;
          track("install");
          toast("CurioRead is installing. Look for it on your home screen.");
          renderRoute();
        }
      }).catch(() => {});
    } else if (action === "open-level-test") {
      openLevelTest();
    } else if (action === "close-level-test") {
      closeLevelTest(true);
    } else if (action === "level-test-answer") {
      answerLevelTest(Number(target.dataset.opt));
    } else if (action === "level-test-back") {
      if (ui.levelTestStep > 0) { ui.levelTestStep -= 1; renderLevelTest(); }
    } else if (action === "level-test-retake") {
      startLevelTest();
    } else if (action === "level-test-finish") {
      finishLevelTest();
    } else if (action === "clear-stats") {
      analyticsData = defaultAnalytics();
      saveAnalytics();
      renderRoute();
      toast("Stats cleared.");
    } else if (action === "search-cat") {
      ui.searchCat = target.dataset.cat || "all";
      document.querySelectorAll('[data-action="search-cat"]').forEach((btn) => btn.classList.toggle("active", btn.dataset.cat === ui.searchCat));
      updateSearchResults();
    } else if (action === "open-dict") {
      openDictionary(target.dataset.text || "");
    } else if (action === "retry-dict") {
      if (ui.dictWord) openDictionary(ui.dictWord);
    } else if (action === "speak-dict") {
      stopTts(false);
      speakText(ui.dictWord || "", 0.9);
    } else if (action === "save-word") {
      saveSelectedWord();
    } else if (action === "speak-word") {
      const article = getArticle(ui.articleSlug);
      const word = article && ui.selectedWordKey ? article.vocab.find((v) => v.wordKey === ui.selectedWordKey) : null;
      if (word) speakText(word.word, 0.9);
    } else if (action === "speak-text") {
      stopTts(false);
      speakText(target.dataset.text || "", 0.9);
      renderListenBar();
    } else if (action === "level") {
      setActiveLevel(target.dataset.level);
    } else if (action === "hints") {
      toggleHints();
    } else if (action === "save-article") {
      toggleSavedArticle();
    } else if (action === "tts-play") {
      toggleTts();
    } else if (action === "tts-stop") {
      stopTts();
    } else if (action === "speed") {
      changeSpeed(Number(target.dataset.speed));
    } else if (action === "finish") {
      markFinished();
    } else if (action === "quiz-option") {
      if (ui.quizChecked) return;
      ui.quizAnswers[Number(target.dataset.q)] = Number(target.dataset.opt);
      renderQuiz();
    } else if (action === "close-reminder-prompt") {
      closeReminderPrompt();
    } else if (action === "reminder-no") {
      closeReminderPrompt();
    } else if (action === "reminder-yes") {
      if (!("Notification" in window)) { toast("This browser does not support notifications."); closeReminderPrompt(); return; }
      (async () => {
        try {
          const perm = await Notification.requestPermission();
          if (perm !== "granted") { toast("Notification permission not granted."); closeReminderPrompt(); return; }
          ui.reminderPromptStep = "time";
          renderReminderPrompt();
        } catch { closeReminderPrompt(); }
      })();
    } else if (action === "reminder-save-time") {
      const input = document.getElementById("reminder-prompt-time");
      const t = input && input.value ? input.value : ui.reminderPromptTime;
      state.notifyTime = t;
      state.notifyDaily = true;
      saveState();
      closeReminderPrompt();
      toast(`Daily reminder set for ${t}.`);
      if (typeof scheduleDailyNotify === "function") scheduleDailyNotify();
    } else if (action === "open-quiz") {
      ui.quizOpen = true;
      renderQuiz();
    } else if (action === "quiz-check") {
      const article = getArticle(ui.articleSlug);
      if (!article) return;
      if (Object.keys(ui.quizAnswers).length < article.quiz.length) return;
      ui.quizChecked = true;
      renderQuiz();
    } else if (action === "quiz-reset") {
      ui.quizAnswers = {};
      ui.quizChecked = false;
      renderQuiz();
    } else if (action === "home-cat") {
      ui.homeCat = target.dataset.cat || "all";
      ui.homeLimit = 12;
      document.querySelectorAll('[data-action="home-cat"]').forEach((btn) => btn.classList.toggle("active", btn.dataset.cat === ui.homeCat));
      updateAllGrid();
    } else if (action === "more-stories") {
      ui.homeLimit += 12;
      updateAllGrid();
    } else if (action === "word-filter") {
      ui.wordStatus = target.dataset.status || "all";
      updateWordsGrid();
    } else if (action === "word-clear") {
      ui.wordQuery = "";
      ui.wordStatus = "all";
      const input = document.getElementById("word-search");
      if (input) input.value = "";
      updateWordsGrid();
    } else if (action === "word-status") {
      const word = state.words.find((w) => w.wordKey === target.dataset.key);
      if (!word) return;
      word.status = target.dataset.status;
      saveState();
      updateWordsGrid();
    } else if (action === "delete-word") {
      state.words = state.words.filter((w) => w.wordKey !== target.dataset.key);
      saveState();
      updateWordBadges();
      updateWordsGrid();
      toast("Word removed from your list.");
    }
  });

  document.addEventListener("input", (event) => {
    const target = event.target;
    if (target.id === "home-search") {
      ui.homeQuery = target.value;
      ui.homeLimit = 12;
      updateAllGrid();
    } else if (target.id === "search-page-input") {
      ui.searchQuery = target.value;
      updateSearchResults();
    } else if (target.id === "word-search") {
      ui.wordQuery = target.value;
      updateWordsGrid();
    } else if (target.matches("[data-word-note]")) {
      const word = state.words.find((w) => w.wordKey === target.dataset.wordNote);
      if (word) {
        word.note = target.value;
        saveState();
      }
    }
  });
  document.addEventListener("submit", (event) => {
    if (event.target && event.target.id === "auth-form") submitAuth(event);
  });
  document.addEventListener("change", (event) => {
    const target = event.target;
    if (target.id === "word-sort") {
      ui.wordSort = target.value;
      updateWordsGrid();
    } else if (target.id === "notify-time") {
      state.notifyTime = target.value || "09:00";
      saveState();
      scheduleDailyNotify();
      toast(`Daily reminder set for ${state.notifyTime}.`);
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (ui.selectedWordKey) closeWord();
      if (ui.dictWord) closeDictionary();
      if (ui.mobileOpen) {
        ui.mobileOpen = false;
        refreshHeader();
      }
      if (ui.authModalOpen) closeAuthModal();
      if (ui.levelTestOpen) closeLevelTest(true);
    }
  });

  window.addEventListener("hashchange", () => {
    ui.mobileOpen = false;
    stopTts(false);
    renderRoute();
  });
  window.addEventListener("scroll", onScroll, { passive: true });
  if (window.matchMedia) {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (state.theme === "system") applyTheme();
    };
    if (media.addEventListener) media.addEventListener("change", onChange);
    else if (media.addListener) media.addListener(onChange);
  }

  window.addEventListener("error", (e) => track("error", { message: (e && e.message) || "Unknown error" }));
  window.addEventListener("unhandledrejection", (e) => track("error", { message: (e && e.reason && e.reason.message) ? e.reason.message : String(e && e.reason) }));
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstallPrompt = e; renderRoute(); });
  window.addEventListener("appinstalled", () => { deferredInstallPrompt = null; track("install"); renderRoute(); });

  function promptAppUpdate() {
    try {
      const standalone = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches;
      if (!standalone) return;
      const last = Number(localStorage.getItem("curioread_update_prompt_v1") || 0);
      if (Date.now() - last < 7 * 24 * 60 * 60 * 1000) return;
      const bar = document.createElement("div");
      bar.className = "update-banner";
      bar.innerHTML = `<span>A new CurioRead app version is available.</span><a class="btn btn-primary btn-sm" href="/CurioRead.apk" download>Download</a><button type="button" class="icon-btn" data-action="dismiss-update" aria-label="Dismiss">${icon("x", 16)}</button>`;
      document.body.prepend(bar);
    } catch {
      // ignore
    }
  }
  document.addEventListener("click", (e) => {
    if (e.target && e.target.closest && e.target.closest('[data-action="dismiss-update"]')) {
      try { localStorage.setItem("curioread_update_prompt_v1", String(Date.now())); } catch {}
      const bar = document.querySelector(".update-banner");
      if (bar) bar.remove();
    }
  });

  applyTheme();
  fetch("data.json")
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((data) => {
      DATA = data;
      renderRoute();
      initAuth();
      scheduleDailyNotify();
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      }
      promptAppUpdate();
    })
    .catch((error) => {
      const app = document.getElementById("app");
      if (app) {
        app.innerHTML = `<div style="min-height:70vh;display:grid;place-items:center;padding:32px;text-align:center"><div><h1 style="font-family:Georgia,serif">CurioRead could not load.</h1><p style="margin-top:8px;color:#5c6270">Please refresh the page in a moment.</p></div></div>`;
      }
      track("error", { message: error && error.message ? error.message : String(error) });
      console.error("CurioRead showcase failed to load data", error);
    });
})();
