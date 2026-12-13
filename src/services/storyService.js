const CUSTOM_STORIES_KEY = 'le_custom_stories_v1';
const WORD_LOOKUP_CACHE_KEY = 'le_story_word_lookup_v1';

export const STORY_CATEGORIES = [
  'Tất cả',
  'Đời sống',
  'Du lịch',
  'Truyền cảm hứng',
  'Cổ tích',
  'Tự tải lên',
];

export const STORY_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];

export const STARTER_STORIES = [
  {
    id: 'story-morning-coffee',
    title: 'A Quiet Morning in Hanoi',
    subtitle: 'Một buổi sáng yên bình ở Hà Nội',
    category: 'Đời sống',
    level: 'A1',
    isCustom: false,
    accent: '#2E7D00',
    accentBg: '#EDFBD0',
    content: [
      'Every morning, Linh wakes up at six o’clock. The street outside her window is still quiet and cool. She opens the curtains and watches the golden sunlight touch the green trees.',
      'She walks downstairs to a small coffee shop on the corner. The friendly owner always smiles and prepares a warm cup of Vietnamese coffee with sweet milk.',
      'While drinking her coffee, Linh opens her notebook and writes down five new English words. She believes that learning a little every day brings big results in the future.',
    ].join('\n\n'),
    summaryVi:
      'Mỗi sáng, Linh dậy lúc 6 giờ, ra quán cà phê quen góc phố và dành thời gian học 5 từ tiếng Anh mới. Cô tin rằng kiên trì mỗi ngày sẽ mang lại kết quả lớn.',
  },
  {
    id: 'story-lost-in-kyoto',
    title: 'The Little Lantern in Kyoto',
    subtitle: 'Chiếc đèn lồng nhỏ ở Kyoto',
    category: 'Du lịch',
    level: 'A2',
    isCustom: false,
    accent: '#005E9E',
    accentBg: '#E8F6FD',
    content: [
      'When Minh traveled to Kyoto for the first time, he loved walking through narrow wooden streets in the evening. Suddenly, a soft rain started to fall, and he realized he had lost his way back to the hotel.',
      'He stopped under the roof of an old tea house. An elderly woman noticed his worried face and gently invited him inside with a kind gesture. She offered him a cup of hot green tea and drew a clear map on a piece of paper.',
      'Before he left, she lent him a bright paper lantern to light his path. Minh felt deeply grateful. Even though they barely spoke the same language, kindness helped them understand each other perfectly.',
    ].join('\n\n'),
    summaryVi:
      'Trong chuyến đi Kyoto đầu tiên, Minh bị lạc giữa trời mưa nhẹ. Một bà cụ chủ quán trà tốt bụng đã mời anh vào trú mưa, vẽ bản đồ và cho mượn chiếc đèn lồng giấy để tìm đường về.',
  },
  {
    id: 'story-the-bamboo-seed',
    title: 'The Patience of Bamboo',
    subtitle: 'Bài học kiên nhẫn từ cây tre',
    category: 'Truyền cảm hứng',
    level: 'B1',
    isCustom: false,
    accent: '#6B21A8',
    accentBg: '#F5EEFF',
    content: [
      'A young farmer planted a Chinese bamboo seed in fertile soil. Every single day, he watered the ground and pulled away the weeds with steady dedication. A whole year passed, yet nothing broke through the surface.',
      'His neighbors smiled politely and suggested that he plant something faster, like corn or tomatoes. However, the farmer remained patient and kept nurturing the invisible seed throughout the second, third, and fourth years.',
      'Then, in the fifth spring, something extraordinary happened. Within just six weeks, the bamboo shot up more than eighty feet into the sky. In truth, it had spent four quiet years growing deep, resilient roots underground to support its rapid rise.',
    ].join('\n\n'),
    summaryVi:
      'Một người nông dân kiên nhẫn tưới hạt giống tre suốt 4 năm không thấy nảy mầm. Đến năm thứ 5, cây tre vươn cao thần tốc chỉ trong 6 tuần nhờ bộ rễ bền bỉ đã âm thầm phát triển dưới lòng đất.',
  },
  {
    id: 'story-clever-crow',
    title: 'The Thirsty Crow',
    subtitle: 'Con quạ khát nước',
    category: 'Cổ tích',
    level: 'A1',
    isCustom: false,
    accent: '#9A4E00',
    accentBg: '#FFF3E0',
    content: [
      'On a very hot summer afternoon, a thirsty crow flew across a dry field looking for water. After a long time, he saw a glass pitcher sitting beneath a tall tree.',
      'He flew down eagerly and looked inside. There was a little water at the bottom, but the neck of the pitcher was too narrow for his beak to reach. Instead of giving up, the clever crow paused to think.',
      'He noticed small pebbles scattered on the ground nearby. One by one, he picked up the stones and dropped them into the pitcher. Slowly, the water rose higher until he could finally drink happily.',
    ].join('\n\n'),
    summaryVi:
      'Một buổi trưa hè nóng nực, chú quạ khát nước tìm thấy một bình nước sâu không với tới. Bằng sự thông minh và kiên trì nhặt từng viên sỏi thả vào bình, nước dâng lên và quạ đã uống được nước.',
  },
];

const ACCENT_PALETTE = [
  { accent: '#2E7D00', accentBg: '#EDFBD0' },
  { accent: '#005E9E', accentBg: '#E8F6FD' },
  { accent: '#6B21A8', accentBg: '#F5EEFF' },
  { accent: '#9A4E00', accentBg: '#FFF3E0' },
];

export const estimateWordCount = (text = '') =>
  text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

export const estimateReadingMinutes = (text = '') => {
  const words = estimateWordCount(text);
  return Math.max(1, Math.ceil(words / 120));
};

export const getCustomStories = () => {
  try {
    const raw = localStorage.getItem(CUSTOM_STORIES_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

const saveCustomStories = (list) => {
  try {
    localStorage.setItem(CUSTOM_STORIES_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
};

export const getAllStories = () => {
  const custom = getCustomStories();
  return [...custom, ...STARTER_STORIES];
};

export const getStoryById = (id) =>
  getAllStories().find((s) => s.id === id) || null;

export const addCustomStory = ({ title, subtitle = '', category = 'Tự tải lên', level = 'A2', content, summaryVi = '' }) => {
  const current = getCustomStories();
  const palette = ACCENT_PALETTE[current.length % ACCENT_PALETTE.length];
  const newStory = {
    id: `custom-${Date.now()}`,
    title: title.trim(),
    subtitle: subtitle.trim(),
    category: category || 'Tự tải lên',
    level: level || 'A2',
    content: content.trim(),
    summaryVi: summaryVi.trim(),
    isCustom: true,
    createdAt: Date.now(),
    ...palette,
  };
  saveCustomStories([newStory, ...current]);
  return newStory;
};

export const updateCustomStory = (id, { title, subtitle = '', category = 'Tự tải lên', level = 'A2', content, summaryVi = '' }) => {
  const current = getCustomStories();
  let updatedStory = null;
  const next = current.map((s) => {
    if (s.id !== id) return s;
    updatedStory = {
      ...s,
      title: title.trim(),
      subtitle: subtitle.trim(),
      category: category || 'Tự tải lên',
      level: level || 'A2',
      content: content.trim(),
      summaryVi: summaryVi.trim(),
      updatedAt: Date.now(),
    };
    return updatedStory;
  });
  saveCustomStories(next);
  return updatedStory;
};

export const deleteCustomStory = (id) => {
  const current = getCustomStories();
  saveCustomStories(current.filter((s) => s.id !== id));
};

/* ─── Cached EN → VI Word Lookup (Meaning + IPA + Definition/Example) ─── */

let memoryLookupCache = null;

const loadLookupCache = () => {
  if (memoryLookupCache) return memoryLookupCache;
  try {
    const raw = localStorage.getItem(WORD_LOOKUP_CACHE_KEY);
    memoryLookupCache = raw ? JSON.parse(raw) : {};
  } catch {
    memoryLookupCache = {};
  }
  return memoryLookupCache;
};

const saveLookupCache = (word, entry) => {
  const cache = loadLookupCache();
  cache[word] = entry;
  const keys = Object.keys(cache);
  if (keys.length > 400) {
    delete cache[keys[0]];
  }
  try {
    localStorage.setItem(WORD_LOOKUP_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
};

export const cleanWordToken = (raw) =>
  raw
    .replace(/^[^a-zA-Z]+|[^a-zA-Z'-]+$/g, '')
    .replace(/’/g, "'")
    .trim();

export const lookupEnglishWord = async (rawWord) => {
  const cleaned = cleanWordToken(rawWord);
  const key = cleaned.toLowerCase();
  if (!key) return null;

  const cache = loadLookupCache();
  if (cache[key]) return cache[key];

  const result = {
    word: cleaned,
    meaningVi: '',
    phonetic: '',
    partOfSpeech: '',
    definitionEn: '',
    exampleEn: '',
  };

  const [viRes, dictRes] = await Promise.allSettled([
    fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(key)}&langpair=en|vi`
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(key)}`
    ).then((r) => (r.ok ? r.json() : null)),
  ]);

  if (viRes.status === 'fulfilled' && viRes.value?.responseData?.translatedText) {
    result.meaningVi = viRes.value.responseData.translatedText.trim().toLowerCase();
  }

  if (dictRes.status === 'fulfilled' && Array.isArray(dictRes.value) && dictRes.value[0]) {
    const entry = dictRes.value[0];
    result.phonetic =
      entry.phonetic ||
      (entry.phonetics || []).find((p) => p.text)?.text ||
      '';

    const firstMeaning = (entry.meanings || [])[0];
    if (firstMeaning) {
      result.partOfSpeech = firstMeaning.partOfSpeech || '';
      const defs = firstMeaning.definitions || [];
      result.definitionEn = defs[0]?.definition || '';
      for (const m of entry.meanings || []) {
        const withEx = (m.definitions || []).find((d) => d.example);
        if (withEx) {
          result.exampleEn = withEx.example;
          break;
        }
      }
    }
  }

  if (result.meaningVi || result.definitionEn || result.phonetic) {
    saveLookupCache(key, result);
  }
  return result;
};
