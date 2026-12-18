import { API_CONFIG } from '../config';

const MAX_BLOB_CACHE = 250;

let activeRequestId = 0;
let currentAudio = null;
let activeFetchController = null;
let fallbackTimer = null;
let fallbackVoicesHandler = null;
let audioCtx = null;

// In-memory Blob URL cache & in-flight deduplication map
const blobUrlCache = new Map();
const inflightFetches = new Map();

const normalizeLang = (lang = 'en-US') =>
  String(lang || 'en-US').toLowerCase().startsWith('vi') ? 'vi-VN' : 'en-US';

const normalizeSpeed = (speed = 'normal') =>
  speed === 'slow' || speed === 'fast' ? speed : 'normal';

const makeCacheKey = (text, speed, lang) =>
  `${text.trim().toLowerCase()}|${normalizeSpeed(speed)}|${normalizeLang(lang)}`;

const buildBackendTtsUrl = (text, speed, lang) => {
  const base = (API_CONFIG.BASE_URL || '').replace(/\/$/, '');
  const params = new URLSearchParams({
    text: text.trim(),
    lang: normalizeLang(lang),
    speed: normalizeSpeed(speed),
  });
  return `${base}/tts?${params.toString()}`;
};

// Prime Web AudioContext once on first user gesture (never touches active speech Audio)
if (typeof window !== 'undefined') {
  const primeAudioContext = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        if (!audioCtx) audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
      }
    } catch {
      // ignore
    }
  };
  window.addEventListener('pointerdown', primeAudioContext, { once: true, passive: true, capture: true });
  window.addEventListener('keydown', primeAudioContext, { once: true, passive: true, capture: true });
}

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

const stopCurrentPlaybackOnly = () => {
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
      currentAudio.currentTime = 0;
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
 * Immediately stop any active speech or in-flight audio request.
 */
export const stopAudio = () => {
  activeRequestId += 1;
  stopCurrentPlaybackOnly();
};

/**
 * Instant, zero-latency feedback sound (no network, never overlaps with voice).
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
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.27);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.16);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.24);
    }
  } catch {
    // ignore
  }
};

/**
 * Download MP3 from backend Neural TTS into a local Blob URL (deduplicated & cached).
 */
const fetchTtsBlobUrl = async (text, speed = 'normal', lang = 'en-US', externalSignal) => {
  const key = makeCacheKey(text, speed, lang);
  if (blobUrlCache.has(key)) {
    return blobUrlCache.get(key);
  }

  if (inflightFetches.has(key)) {
    return inflightFetches.get(key);
  }

  const promise = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        clearTimeout(timeout);
        return null;
      }
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      const url = buildBackendTtsUrl(text, speed, lang);
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return null;

      const blob = await res.blob();
      if (!blob || blob.size < 100) return null;

      const objectUrl = URL.createObjectURL(blob);
      if (blobUrlCache.size >= MAX_BLOB_CACHE) {
        const oldestKey = blobUrlCache.keys().next().value;
        const oldestUrl = blobUrlCache.get(oldestKey);
        blobUrlCache.delete(oldestKey);
        try {
          URL.revokeObjectURL(oldestUrl);
        } catch {
          // ignore
        }
      }
      blobUrlCache.set(key, objectUrl);
      return objectUrl;
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
      inflightFetches.delete(key);
    }
  })();

  inflightFetches.set(key, promise);
  return promise;
};

/**
 * Silently warm the audio cache for upcoming words so playback starts at 0ms.
 */
export const prefetchAudio = (text, speed = 'normal', lang = 'en-US') => {
  const cleaned = typeof text === 'string' ? text.trim() : '';
  if (!cleaned) return;
  const key = makeCacheKey(cleaned, speed, lang);
  if (blobUrlCache.has(key) || inflightFetches.has(key)) return;
  fetchTtsBlobUrl(cleaned, speed, lang).catch(() => {});
};

const playBlobUrl = (blobUrl, requestId) =>
  new Promise((resolve, reject) => {
    if (requestId !== activeRequestId) {
      resolve(false);
      return;
    }

    const audio = new Audio(blobUrl);
    audio.preload = 'auto';
    audio.playsInline = true;
    currentAudio = audio;

    let settled = false;
    const cleanup = () => {
      audio.onended = null;
      audio.onerror = null;
      if (currentAudio === audio) currentAudio = null;
    };

    audio.onended = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(true);
    };

    audio.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Blob audio playback error'));
    };

    try {
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.catch((err) => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(err);
        });
      }
    } catch (err) {
      if (!settled) {
        settled = true;
        cleanup();
        reject(err);
      }
    }
  });

const pickBestAmericanVoice = (voices, lang) => {
  const target = normalizeLang(lang).toLowerCase();
  const isVi = target.startsWith('vi');

  if (isVi) {
    const viVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('vi'));
    return (
      viVoices.find((v) => /natural|neural|google/i.test(v.name)) ||
      viVoices[0] ||
      null
    );
  }

  // Strictly prioritize American English (en-US)
  const usVoices = voices.filter((v) =>
    v.lang.toLowerCase().replace('_', '-') === 'en-us'
  );
  const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));

  return (
    usVoices.find((v) => /jenny|aria|guy|natural|neural/i.test(v.name)) ||
    usVoices.find((v) => /google us english/i.test(v.name)) ||
    usVoices.find((v) => /google/i.test(v.name)) ||
    usVoices[0] ||
    enVoices.find((v) => /us|american/i.test(v.name)) ||
    enVoices[0] ||
    null
  );
};

const speakWithBrowserFallback = (text, speed = 'normal', lang = 'en-US', requestId) =>
  new Promise((resolve) => {
    if (requestId !== activeRequestId) {
      resolve(false);
      return;
    }
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      resolve(false);
      return;
    }

    let spoken = false;
    const doSpeak = () => {
      if (spoken || requestId !== activeRequestId) {
        resolve(false);
        return;
      }
      spoken = true;
      clearFallbackListeners();

      try {
        // Fix Chrome's stuck-paused speechSynthesis bug
        window.speechSynthesis.cancel();
        window.speechSynthesis.resume();

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = normalizeLang(lang);
        // Slower, clearer learner rates
        utterance.rate = speed === 'slow' ? 0.58 : speed === 'fast' ? 1.0 : 0.78;
        utterance.pitch = 1;

        const voices = window.speechSynthesis.getVoices();
        const best = pickBestAmericanVoice(voices, lang);
        if (best) utterance.voice = best;

        utterance.onend = () => resolve(true);
        utterance.onerror = () => resolve(false);

        window.speechSynthesis.speak(utterance);
      } catch {
        resolve(false);
      }
    };

    if (window.speechSynthesis.getVoices().length > 0) {
      doSpeak();
    } else {
      fallbackVoicesHandler = doSpeak;
      window.speechSynthesis.addEventListener('voiceschanged', fallbackVoicesHandler);
      fallbackTimer = setTimeout(doSpeak, 200);
    }
  });

/**
 * Play slow, clear, 100% American English (or Vietnamese for vi-VN) audio:
 * 1) Backend Edge Neural TTS fetched into RAM Blob cache (0ms on repeat/prefetch)
 * 2) Clean en-US Web Speech API fallback if backend is offline or autoplay-blocked
 * Strict single-channel lock guarantees zero overlapping voices.
 */
export const playAudio = async (text, speed = 'normal', lang = 'en-US') => {
  const cleaned = typeof text === 'string' ? text.trim() : '';
  if (!cleaned) return false;

  stopAudio();
  const requestId = activeRequestId;
  const normLang = normalizeLang(lang);
  const normSpeed = normalizeSpeed(speed);

  const fetchController = new AbortController();
  activeFetchController = fetchController;

  const blobUrl = await fetchTtsBlobUrl(cleaned, normSpeed, normLang, fetchController.signal);
  if (activeFetchController === fetchController) {
    activeFetchController = null;
  }
  if (requestId !== activeRequestId) return false;

  if (blobUrl) {
    try {
      return await playBlobUrl(blobUrl, requestId);
    } catch {
      if (requestId !== activeRequestId) return false;
      // Fall through to browser Web Speech API
    }
  }

  return speakWithBrowserFallback(cleaned, normSpeed, normLang, requestId);
};
