import { API_CONFIG } from '../config';

const DICT_CACHE_KEY = 'le_dict_audio_cache_v1';
const MAX_CACHE_ENTRIES = 300;

let activeRequestId = 0;
let currentAudio = null;
let activeFetchController = null;
let fallbackTimer = null;
let fallbackVoicesHandler = null;
let memoryDictCache = null;
let audioCtx = null;

const loadDictCache = () => {
  if (memoryDictCache) return memoryDictCache;
  try {
    const raw = localStorage.getItem(DICT_CACHE_KEY);
    memoryDictCache = raw ? JSON.parse(raw) : {};
  } catch {
    memoryDictCache = {};
  }
  return memoryDictCache;
};

const saveDictCache = (key, value) => {
  const cache = loadDictCache();
  cache[key] = value;
  const keys = Object.keys(cache);
  if (keys.length > MAX_CACHE_ENTRIES) {
    delete cache[keys[0]];
  }
  try {
    localStorage.setItem(DICT_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage quota errors
  }
};

const getPlaybackRate = (speed) => {
  if (speed === 'slow') return 0.65;
  if (speed === 'fast') return 1.35;
  return 1.0;
};

const clearFallbackListeners = () => {
  if (fallbackTimer) {
    clearTimeout(fallbackTimer);
    fallbackTimer = null;
  }
  if (
    fallbackVoicesHandler &&
    typeof window !== 'undefined' &&
    window.speechSynthesis
  ) {
    try {
      window.speechSynthesis.removeEventListener('voiceschanged', fallbackVoicesHandler);
    } catch {
      // ignore
    }
    fallbackVoicesHandler = null;
  }
};

/**
 * Immediately stop any active audio, in-flight fetch, fallback timer, or speech synthesis.
 */
export const stopAudio = () => {
  activeRequestId += 1;
  clearFallbackListeners();

  if (activeFetchController) {
    try {
      activeFetchController.abort();
    } catch {
      // ignore
    }
    activeFetchController = null;
  }

  if (currentAudio) {
    try {
      currentAudio.onended = null;
      currentAudio.onerror = null;
      currentAudio.pause();
      currentAudio.src = '';
    } catch {
      // ignore
    }
    currentAudio = null;
  }

  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
};

/**
 * Instant, zero-latency feedback sound (no network, never overlaps with speech).
 */
export const playFeedbackSound = (isCorrect) => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (isCorrect) {
      // Crisp bright 2-note chime
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.3);
    } else {
      // Soft low short buzz
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.18);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  } catch {
    // ignore audio context errors
  }
};

const playAudioUrl = (url, playbackRate = 1.0, requestId) =>
  new Promise((resolve, reject) => {
    if (requestId !== activeRequestId) {
      resolve(false);
      return;
    }

    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.playbackRate = playbackRate;
    currentAudio = audio;

    const cleanup = () => {
      audio.onended = null;
      audio.onerror = null;
      if (currentAudio === audio) currentAudio = null;
    };

    audio.onended = () => {
      cleanup();
      resolve(true);
    };
    audio.onerror = () => {
      cleanup();
      reject(new Error('Audio playback failed'));
    };

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise.catch((err) => {
        cleanup();
        reject(err);
      });
    }
  });

const isSingleEnglishWord = (text, lang) =>
  lang.toLowerCase().startsWith('en') && /^[a-zA-Z]+(-[a-zA-Z]+)?$/.test(text.trim());

/**
 * Tier 1: Real native human recording from Free Dictionary API (single English words only).
 */
const fetchDictionaryAudioUrl = async (word, lang = 'en-US', requestId) => {
  const normalized = word.trim().toLowerCase();
  const isUk = lang.toLowerCase().includes('gb');
  const cacheKey = `${normalized}|${isUk ? 'uk' : 'us'}`;
  const cache = loadDictCache();

  if (Object.prototype.hasOwnProperty.call(cache, cacheKey)) {
    return cache[cacheKey];
  }

  const controller = new AbortController();
  activeFetchController = controller;
  const timer = setTimeout(() => controller.abort(), 3000);

  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(normalized)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (activeFetchController === controller) activeFetchController = null;
    if (requestId !== activeRequestId) return null;

    if (!res.ok) {
      saveDictCache(cacheKey, null);
      return null;
    }

    const data = await res.json();
    if (requestId !== activeRequestId) return null;

    const phonetics = (data[0]?.phonetics || []).filter(
      (p) => p.audio && p.audio.startsWith('http')
    );
    const preferredToken = isUk ? '-uk' : '-us';
    const preferred = phonetics.find((p) =>
      p.audio.toLowerCase().includes(preferredToken)
    );
    const chosenUrl = preferred?.audio || phonetics[0]?.audio || null;

    saveDictCache(cacheKey, chosenUrl);
    return chosenUrl;
  } catch {
    clearTimeout(timer);
    if (activeFetchController === controller) activeFetchController = null;
    return null;
  }
};

/**
 * Tier 2: Backend Neural TTS (Microsoft Edge TTS) — consistent EN/VI across all devices.
 */
const buildBackendTtsUrl = (text, speed, lang) => {
  const base = (API_CONFIG.BASE_URL || '').replace(/\/$/, '');
  const params = new URLSearchParams({
    text: text.trim(),
    lang,
    speed,
  });
  return `${base}/tts?${params.toString()}`;
};

/**
 * Tier 3: Improved browser Web Speech API fallback (handles async voice loading + cancellation).
 */
const pickBestVoice = (voices, lang) => {
  const target = lang.toLowerCase();
  const prefix = target.split('-')[0];
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (matching.length === 0) return null;

  return (
    matching.find(
      (v) => /natural|neural|online/i.test(v.name) && v.lang.toLowerCase() === target
    ) ||
    matching.find((v) => /google/i.test(v.name) && v.lang.toLowerCase() === target) ||
    matching.find((v) => v.lang.toLowerCase() === target) ||
    matching.find((v) => /natural|neural|google/i.test(v.name)) ||
    matching[0]
  );
};

const speakWithBrowserFallback = (text, speed = 'normal', lang = 'en-US', requestId) => {
  if (requestId !== activeRequestId) return;
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    console.warn('Trình duyệt không hỗ trợ Web Speech API');
    return;
  }

  let spoken = false;
  const doSpeak = () => {
    if (spoken || requestId !== activeRequestId) return;
    spoken = true;
    clearFallbackListeners();

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = speed === 'slow' ? 0.65 : speed === 'fast' ? 1.35 : 0.95;
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices();
    const best = pickBestVoice(voices, lang);
    if (best) utterance.voice = best;

    window.speechSynthesis.speak(utterance);
  };

  if (window.speechSynthesis.getVoices().length > 0) {
    doSpeak();
  } else {
    fallbackVoicesHandler = doSpeak;
    window.speechSynthesis.addEventListener('voiceschanged', fallbackVoicesHandler);
    fallbackTimer = setTimeout(doSpeak, 250);
  }
};

/**
 * Play natural, IPA-accurate pronunciation with strict single-channel locking
 * so two voices NEVER overlap:
 * 1) Real human dictionary recording (for single English words)
 * 2) Backend Edge Neural TTS (for sentences, Vietnamese, or missing dictionary audio)
 * 3) Improved Web Speech API fallback (offline / backend unavailable)
 */
export const playAudio = async (text, speed = 'normal', lang = 'en-US') => {
  const cleaned = typeof text === 'string' ? text.trim() : '';
  if (!cleaned) return;

  stopAudio();
  const requestId = activeRequestId;
  const rate = getPlaybackRate(speed);

  // Tier 1: Real human recording for single English words
  if (isSingleEnglishWord(cleaned, lang)) {
    const dictUrl = await fetchDictionaryAudioUrl(cleaned, lang, requestId);
    if (requestId !== activeRequestId) return;

    if (dictUrl) {
      try {
        await playAudioUrl(dictUrl, rate, requestId);
        return;
      } catch {
        if (requestId !== activeRequestId) return;
        // fall through to Tier 2
      }
    }
  }

  // Tier 2: Backend Microsoft Edge Neural TTS
  try {
    const ttsUrl = buildBackendTtsUrl(cleaned, speed, lang);
    await playAudioUrl(ttsUrl, 1.0, requestId);
    return;
  } catch {
    if (requestId !== activeRequestId) return;
    // fall through to Tier 3
  }

  // Tier 3: Improved browser Web Speech API
  speakWithBrowserFallback(cleaned, speed, lang, requestId);
};
