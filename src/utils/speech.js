import { API_CONFIG } from '../config';

const DICT_CACHE_KEY = 'le_dict_audio_cache_v1';
const MAX_CACHE_ENTRIES = 300;
// Tiny valid silent WAV used once to unlock HTMLAudioElement on user gesture (iOS/Safari/PWA)
const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let activeRequestId = 0;
let sharedAudio = null;
let audioUnlocked = false;
let activeFetchController = null;
let fallbackTimer = null;
let fallbackVoicesHandler = null;
let memoryDictCache = null;
let audioCtx = null;

const getSharedAudio = () => {
  if (typeof Audio === 'undefined') return null;
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.preload = 'auto';
    sharedAudio.playsInline = true;
  }
  return sharedAudio;
};

/**
 * Unlock HTMLAudioElement + AudioContext on first user interaction so autoplay
 * works reliably after setTimeout / async fetches on Chrome, iOS Safari & PWA.
 */
const unlockAudio = () => {
  if (audioUnlocked) return;
  audioUnlocked = true;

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

  try {
    const audio = getSharedAudio();
    if (audio) {
      audio.src = SILENT_WAV;
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          audio.pause();
          audio.currentTime = 0;
        }).catch(() => {
          audioUnlocked = false;
        });
      }
    }
  } catch {
    audioUnlocked = false;
  }
};

if (typeof window !== 'undefined') {
  const onFirstGesture = () => {
    unlockAudio();
  };
  window.addEventListener('pointerdown', onFirstGesture, { passive: true, capture: true });
  window.addEventListener('keydown', onFirstGesture, { passive: true, capture: true });
}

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

  if (sharedAudio) {
    try {
      sharedAudio.onended = null;
      sharedAudio.onerror = null;
      sharedAudio.pause();
    } catch {
      // ignore
    }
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
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.3);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.18);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  } catch {
    // ignore
  }
};

const playAudioUrl = (url, playbackRate = 1.0, requestId) =>
  new Promise((resolve, reject) => {
    if (requestId !== activeRequestId) {
      resolve(false);
      return;
    }

    const audio = getSharedAudio();
    if (!audio) {
      reject(new Error('Audio API unavailable'));
      return;
    }

    let settled = false;
    const cleanup = () => {
      audio.onended = null;
      audio.onerror = null;
    };

    const fail = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err || new Error('Audio playback failed'));
    };

    audio.onended = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(true);
    };
    audio.onerror = () => fail(new Error('Audio element error'));

    try {
      audio.pause();
      audio.src = url;
      audio.playbackRate = playbackRate;
      audio.currentTime = 0;

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise.catch(fail);
      }
    } catch (err) {
      fail(err);
    }
  });

const isSingleEnglishWord = (text, lang) =>
  lang.toLowerCase().startsWith('en') && /^[a-zA-Z]+(-[a-zA-Z]+)?$/.test(text.trim());

/**
 * Look up cached real dictionary MP3 URL synchronously.
 * If missing, warm the cache in the background without blocking playback.
 */
const getCachedDictUrlOrPrefetch = (word, lang = 'en-US') => {
  const normalized = word.trim().toLowerCase();
  const isUk = lang.toLowerCase().includes('gb');
  const cacheKey = `${normalized}|${isUk ? 'uk' : 'us'}`;
  const cache = loadDictCache();

  if (Object.prototype.hasOwnProperty.call(cache, cacheKey)) {
    return cache[cacheKey]; // string URL or null
  }

  // Prefetch silently in background for future plays so current play is instant
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  fetch(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(normalized)}`,
    { signal: controller.signal }
  )
    .then((res) => {
      clearTimeout(timer);
      if (!res.ok) {
        saveDictCache(cacheKey, null);
        return null;
      }
      return res.json();
    })
    .then((data) => {
      if (!data) return;
      const phonetics = (data[0]?.phonetics || []).filter(
        (p) => p.audio && p.audio.startsWith('http')
      );
      const preferredToken = isUk ? '-uk' : '-us';
      const preferred = phonetics.find((p) =>
        p.audio.toLowerCase().includes(preferredToken)
      );
      saveDictCache(cacheKey, preferred?.audio || phonetics[0]?.audio || null);
    })
    .catch(() => {
      clearTimeout(timer);
    });

  return undefined; // not cached yet
};

const buildBackendTtsUrl = (text, speed, lang) => {
  const base = (API_CONFIG.BASE_URL || '').replace(/\/$/, '');
  const params = new URLSearchParams({
    text: text.trim(),
    lang,
    speed,
  });
  return `${base}/tts?${params.toString()}`;
};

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
  if (typeof window === 'undefined' || !window.speechSynthesis) return;

  let spoken = false;
  const doSpeak = () => {
    if (spoken || requestId !== activeRequestId) return;
    spoken = true;
    clearFallbackListeners();

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = speed === 'slow' ? 0.65 : speed === 'fast' ? 1.35 : 0.95;
      utterance.pitch = 1;

      const voices = window.speechSynthesis.getVoices();
      const best = pickBestVoice(voices, lang);
      if (best) utterance.voice = best;

      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore
    }
  };

  if (window.speechSynthesis.getVoices().length > 0) {
    doSpeak();
  } else {
    fallbackVoicesHandler = doSpeak;
    window.speechSynthesis.addEventListener('voiceschanged', fallbackVoicesHandler);
    fallbackTimer = setTimeout(doSpeak, 200);
  }
};

/**
 * Play natural, IPA-accurate pronunciation with strict single-channel locking
 * and instant playback (never blocks on slow external dictionary lookups):
 * 1) Cached real human dictionary MP3 (single English words)
 * 2) Backend Edge Neural TTS (instant cached MP3 for EN & VI)
 * 3) Improved Web Speech API fallback (offline / backend unavailable)
 */
export const playAudio = async (text, speed = 'normal', lang = 'en-US') => {
  const cleaned = typeof text === 'string' ? text.trim() : '';
  if (!cleaned) return;

  unlockAudio();
  stopAudio();
  const requestId = activeRequestId;
  const rate = getPlaybackRate(speed);

  // Tier 1: Cached human recording (instant — zero wait!)
  if (isSingleEnglishWord(cleaned, lang)) {
    const cachedUrl = getCachedDictUrlOrPrefetch(cleaned, lang);
    if (cachedUrl) {
      try {
        await playAudioUrl(cachedUrl, rate, requestId);
        return;
      } catch {
        if (requestId !== activeRequestId) return;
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
  }

  // Tier 3: Improved browser Web Speech API fallback
  speakWithBrowserFallback(cleaned, speed, lang, requestId);
};
