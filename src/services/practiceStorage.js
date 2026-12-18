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

/* ─── Recently Added Words (Học dợt ngay sau khi thêm) ─── */

const RECENT_WORDS_KEY = 'le_recent_added_words_v1';

export const getRecentWordIds = () => {
  try {
    const raw = localStorage.getItem(RECENT_WORDS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

export const recordRecentWord = (vocabId) => {
  if (!vocabId) return;
  const current = getRecentWordIds();
  if (!current.includes(vocabId)) {
    try {
      localStorage.setItem(RECENT_WORDS_KEY, JSON.stringify([...current, vocabId]));
    } catch {
      // ignore
    }
  }
};

export const clearRecentWords = () => {
  try {
    localStorage.removeItem(RECENT_WORDS_KEY);
  } catch {
    // ignore
  }
};

/* ─── In-progress Test Session Persistence ─── */

const TEST_SESSION_PREFIX = 'le_test_session_v1_';

const getTestSessionKey = (categoryId) =>
  `${TEST_SESSION_PREFIX}${categoryId ? String(categoryId).toLowerCase() : 'all'}`;

export const saveTestSession = (categoryId, session) => {
  try {
    localStorage.setItem(
      getTestSessionKey(categoryId),
      JSON.stringify({
        ...session,
        updatedAt: Date.now(),
      })
    );
  } catch {
    // ignore storage quota errors
  }
};

export const loadTestSession = (categoryId) => {
  try {
    const raw = localStorage.getItem(getTestSessionKey(categoryId));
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

export const clearTestSession = (categoryId) => {
  try {
    localStorage.removeItem(getTestSessionKey(categoryId));
  } catch {
    // ignore
  }
};

/* ─── In-progress Cram Drill Session Persistence ─── */

const CRAM_SESSION_PREFIX = 'le_cram_session_v1_';

const getCramSessionKey = (key) =>
  `${CRAM_SESSION_PREFIX}${key ? String(key).toLowerCase() : 'default'}`;

export const saveCramSession = (key, session) => {
  try {
    localStorage.setItem(
      getCramSessionKey(key),
      JSON.stringify({
        ...session,
        updatedAt: Date.now(),
      })
    );
  } catch {
    // ignore storage quota errors
  }
};

export const loadCramSession = (key) => {
  try {
    const raw = localStorage.getItem(getCramSessionKey(key));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      !Array.isArray(parsed.queue) ||
      parsed.queue.length === 0 ||
      typeof parsed.index !== 'number' ||
      parsed.index >= parsed.queue.length
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

export const clearCramSession = (key) => {
  try {
    localStorage.removeItem(getCramSessionKey(key));
  } catch {
    // ignore
  }
};

/* ─── Per-Skill Mistake Words (4 Kỹ năng độc lập từng kỹ năng) ─── */

const SKILL_MISTAKES_PREFIX = 'le_skill_mistakes_v1_';

const getSkillMistakeKey = (skillId) =>
  `${SKILL_MISTAKES_PREFIX}${skillId ? String(skillId).toLowerCase() : 'reading'}`;

export const getSkillMistakeMap = (skillId) => {
  try {
    const raw = localStorage.getItem(getSkillMistakeKey(skillId));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const saveSkillMistakeMap = (skillId, map) => {
  try {
    localStorage.setItem(getSkillMistakeKey(skillId), JSON.stringify(map));
  } catch {
    // ignore
  }
};

export const getSkillMistakeIds = (skillId) =>
  Object.keys(getSkillMistakeMap(skillId));

export const recordSkillMistake = (skillId, vocabId) => {
  if (!skillId || !vocabId) return;
  const map = getSkillMistakeMap(skillId);
  const prev = map[vocabId] || { count: 0 };
  map[vocabId] = {
    count: prev.count + 1,
    lastWrongAt: Date.now(),
  };
  saveSkillMistakeMap(skillId, map);
};

export const removeSkillMistake = (skillId, vocabId) => {
  if (!skillId || !vocabId) return;
  const map = getSkillMistakeMap(skillId);
  if (Object.prototype.hasOwnProperty.call(map, vocabId)) {
    delete map[vocabId];
    saveSkillMistakeMap(skillId, map);
  }
};

export const purgeWordFromStorage = (vocabId) => {
  if (!vocabId) return;
  removeMistakeWord(vocabId);
  ['reading', 'writing', 'listening', 'speaking'].forEach((skill) => {
    removeSkillMistake(skill, vocabId);
  });
  try {
    const recent = getRecentWordIds().filter((id) => id !== vocabId);
    localStorage.setItem(RECENT_WORDS_KEY, JSON.stringify(recent));
  } catch {
    // ignore
  }
};

/* ─── Custom Selected Words for 4 Skills ─── */

const SKILL_CUSTOM_PREFIX = 'le_skill_custom_words_v1_';

export const saveSkillCustomWordIds = (skillId, ids) => {
  try {
    localStorage.setItem(
      `${SKILL_CUSTOM_PREFIX}${skillId || 'reading'}`,
      JSON.stringify(ids)
    );
  } catch {
    // ignore
  }
};

export const getSkillCustomWordIds = (skillId) => {
  try {
    const raw = localStorage.getItem(`${SKILL_CUSTOM_PREFIX}${skillId || 'reading'}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

/* ─── Dated Custom Selection History for 4 Skills ─── */

const SKILL_HISTORY_PREFIX = 'le_skill_history_v1_';
const SKILL_ACTIVE_BATCH_PREFIX = 'le_skill_active_batch_v1_';

const getTodayIsoDate = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const getSkillSelectionHistory = (skillId) => {
  try {
    const raw = localStorage.getItem(`${SKILL_HISTORY_PREFIX}${skillId || 'reading'}`);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

const saveSkillSelectionHistory = (skillId, list) => {
  try {
    localStorage.setItem(
      `${SKILL_HISTORY_PREFIX}${skillId || 'reading'}`,
      JSON.stringify(list.slice(0, 50))
    );
  } catch {
    // ignore
  }
};

export const addSkillSelectionHistory = (skillId, { label, wordIds }) => {
  if (!Array.isArray(wordIds) || wordIds.length === 0) return null;
  const entry = {
    id: `batch-${Date.now()}`,
    date: getTodayIsoDate(),
    createdAt: Date.now(),
    label: label || `Bộ từ (${wordIds.length} từ)`,
    wordIds,
    wrongIds: [],
  };
  const current = getSkillSelectionHistory(skillId);
  saveSkillSelectionHistory(skillId, [entry, ...current]);
  setActiveSkillBatchId(skillId, entry.id);
  return entry;
};

export const deleteSkillSelectionHistory = (skillId, batchId) => {
  const next = getSkillSelectionHistory(skillId).filter((b) => b.id !== batchId);
  saveSkillSelectionHistory(skillId, next);
};

export const setActiveSkillBatchId = (skillId, batchId) => {
  try {
    if (batchId) {
      localStorage.setItem(`${SKILL_ACTIVE_BATCH_PREFIX}${skillId || 'reading'}`, batchId);
    } else {
      localStorage.removeItem(`${SKILL_ACTIVE_BATCH_PREFIX}${skillId || 'reading'}`);
    }
  } catch {
    // ignore
  }
};

export const getActiveSkillBatchId = (skillId) => {
  try {
    return localStorage.getItem(`${SKILL_ACTIVE_BATCH_PREFIX}${skillId || 'reading'}`);
  } catch {
    return null;
  }
};

export const recordBatchMistake = (skillId, batchId, vocabId) => {
  if (!skillId || !batchId || !vocabId) return;
  const list = getSkillSelectionHistory(skillId);
  const next = list.map((b) => {
    if (b.id !== batchId) return b;
    const wrongSet = new Set(Array.isArray(b.wrongIds) ? b.wrongIds : []);
    wrongSet.add(vocabId);
    return { ...b, wrongIds: Array.from(wrongSet) };
  });
  saveSkillSelectionHistory(skillId, next);
};

export const removeBatchMistake = (skillId, batchId, vocabId) => {
  if (!skillId || !batchId || !vocabId) return;
  const list = getSkillSelectionHistory(skillId);
  const next = list.map((b) => {
    if (b.id !== batchId) return b;
    return {
      ...b,
      wrongIds: (Array.isArray(b.wrongIds) ? b.wrongIds : []).filter((id) => id !== vocabId),
    };
  });
  saveSkillSelectionHistory(skillId, next);
};
