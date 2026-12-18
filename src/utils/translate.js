/**
 * Accurate English -> Vietnamese translation helper.
 * Primary: Google Translate dictionary endpoint (returns structured part-of-speech meanings).
 * Fallback: MyMemory API if primary fails.
 */
export const translateEnToVi = async (text) => {
  const cleaned = typeof text === 'string' ? text.trim() : '';
  if (!cleaned) return '';

  // 1. Primary: Google Translate dictionary (client=gtx)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&dt=bd&q=${encodeURIComponent(
      cleaned
    )}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const meanings = [];

      // Structured dictionary entries (data[1]: [[pos, [word1, word2, ...]], ...])
      if (Array.isArray(data?.[1])) {
        for (const group of data[1]) {
          const terms = Array.isArray(group?.[1]) ? group[1] : [];
          for (const t of terms.slice(0, 2)) {
            const m = String(t).trim().toLowerCase();
            if (m && !meanings.includes(m)) {
              meanings.push(m);
            }
            if (meanings.length >= 3) break;
          }
          if (meanings.length >= 3) break;
        }
      }

      // Direct sentence/word translation fallback (data[0])
      if (meanings.length === 0 && Array.isArray(data?.[0])) {
        const direct = data[0]
          .map((seg) => seg?.[0] || '')
          .join('')
          .trim()
          .toLowerCase();
        if (direct && direct !== cleaned.toLowerCase()) {
          meanings.push(direct);
        }
      }

      if (meanings.length > 0) {
        return meanings.join(', ');
      }
    }
  } catch {
    // fall through to MyMemory
  }

  // 2. Fallback: MyMemory API
  try {
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleaned)}&langpair=en|vi`
    );
    if (res.ok) {
      const data = await res.json();
      const txt = data?.responseData?.translatedText?.trim().toLowerCase();
      if (txt && txt !== cleaned.toLowerCase()) {
        return txt;
      }
    }
  } catch {
    // ignore
  }

  return '';
};
