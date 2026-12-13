const SESSION_PREFIX = 'le_practice_session_v1_';
const MISTAKES_KEY = 'le_mistake_words_v1';

/* ─── In-progress Practice Session Persistence ─── */

const getSessionKey = (categoryId) =>
  `${SESSION_PREFIX}${categoryId ? categoryId.toLowerCase() : 'all'}`;

export const savePracticeSession = (categoryId, session) => {
  try {
    localStorage.setItem(
      getSessionKey(categoryId),
      JSON.stringify({
        ...session,
        updatedAt: Date.now(),
      })
    );
  } catch {
    // ignore storage quota errors
  }
};

export const loadPracticeSession = (categoryId) => {
  try {
    const raw = localStorage.getItem(getSessionKey(categoryId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      !Array.isArray(parsed.exercises) ||
      parsed.exercises.length === 0 ||
      typeof parsed.currentIndex !== 'number' ||
      parsed.currentIndex >= parsed.exercises.length
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

export const clearPracticeSession = (categoryId) => {
  try {
    localStorage.removeItem(getSessionKey(categoryId));
  } catch {
    // ignore
  }
};

/* ─── Persistent Mistake Words Tracking ─── */

export const getMistakeMap = () => {
  try {
    const raw = localStorage.getItem(MISTAKES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const saveMistakeMap = (map) => {
  try {
    localStorage.setItem(MISTAKES_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
};

export const recordMistakeWord = (vocabId) => {
  if (!vocabId) return;
  const map = getMistakeMap();
  const prev = map[vocabId] || { count: 0 };
  map[vocabId] = {
    count: prev.count + 1,
    lastWrongAt: Date.now(),
  };
  saveMistakeMap(map);
};

export const removeMistakeWord = (vocabId) => {
  if (!vocabId) return;
  const map = getMistakeMap();
  if (Object.prototype.hasOwnProperty.call(map, vocabId)) {
    delete map[vocabId];
    saveMistakeMap(map);
  }
};

export const getMistakeWordIds = () => {
  const map = getMistakeMap();
  return Object.keys(map);
};
