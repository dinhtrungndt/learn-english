import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import DuoButton from '../../components/ui/DuoButton';
import { recordStudySession } from '../../services/authService';
import {
  getActiveSkillBatchId,
  getSkillCustomWordIds,
  getSkillMistakeIds,
  recordBatchMistake,
  recordSkillMistake,
  removeBatchMistake,
  removeSkillMistake,
} from '../../services/practiceStorage';
import { getAllVocabularies, matchCategory } from '../../services/vocabService';
import { playAudio, playFeedbackSound, prefetchAudio, stopAudio } from '../../utils/speech';
import { isTypedWordMatch } from '../../utils/wordMatch';
import { SKILLS } from './index';

const normalizeSpeech = (text = '') =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Normalize English words into an approximate phonetic skeleton so
 * homophones / ASR spelling quirks ("culcher" vs "culture", "fone" vs "phone")
 * are evaluated by sound rather than raw spelling.
 */
const toPhoneticKey = (word = '') => {
  let w = normalizeSpeech(word).replace(/[^a-z]/g, '');
  if (!w) return '';
  w = w
    .replace(/^kn/, 'n')
    .replace(/^wr/, 'r')
    .replace(/^ps/, 's')
    .replace(/^wh/, 'w')
    .replace(/tion|sion/g, 'shun')
    .replace(/ture/g, 'cher')
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'kw')
    .replace(/c([eiy])/g, 's$1')
    .replace(/c/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/dg([eiy])/g, 'j$1')
    .replace(/gh/g, '')
    .replace(/(.)\1+/g, '$1')
    .replace(/e$/, '');
  return w;
};

const levenshtein = (a, b) => {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
};

const scoreSpokenMatch = (targetRaw, alternatives) => {
  const target = normalizeSpeech(targetRaw);
  const targetCompact = target.replace(/\s+/g, '');
  const targetPhonetic = toPhoneticKey(target);
  let bestScore = 0;

  for (const altRaw of alternatives) {
    const alt = normalizeSpeech(altRaw);
    if (!alt) continue;
    const altCompact = alt.replace(/\s+/g, '');

    if (alt === target || altCompact === targetCompact) return 100;
    if (alt.includes(target) || target.includes(alt)) {
      bestScore = Math.max(bestScore, 94);
      continue;
    }

    const candidates = [altCompact, ...alt.split(' ')];
    for (const cand of candidates) {
      // Exact phonetic/homophone match (same IPA sound, e.g. write/right, culture/culcher)
      const candPhonetic = toPhoneticKey(cand);
      if (targetPhonetic && candPhonetic && targetPhonetic === candPhonetic) {
        bestScore = Math.max(bestScore, 92);
        continue;
      }

      // Raw spelling similarity
      const maxLen = Math.max(targetCompact.length, cand.length);
      if (maxLen > 0) {
        const dist = levenshtein(targetCompact, cand);
        bestScore = Math.max(bestScore, Math.round(((maxLen - dist) / maxLen) * 100));
      }

      // Phonetic skeleton similarity
      const pMax = Math.max(targetPhonetic.length, candPhonetic.length);
      if (pMax > 0) {
        const pDist = levenshtein(targetPhonetic, candPhonetic);
        bestScore = Math.max(bestScore, Math.round(((pMax - pDist) / pMax) * 100));
      }
    }
  }
  return bestScore;
};

const SpeakerRow = ({ word }) => (
  <div className="flex items-center justify-center gap-3">
    <button
      type="button"
      onClick={() => playAudio(word, 'slow')}
      className="w-10 h-10 rounded-full bg-[#E8F6FD] border-2 border-[#006BB3]/25 text-[#005E9E] text-[12px] font-extrabold hover:bg-[#D2EFFB] transition-colors"
    >
      0.5x
    </button>
    <button
      type="button"
      aria-label={`Nghe phát âm từ ${word}`}
      onClick={() => playAudio(word, 'normal')}
      className="duo-press w-14 h-14 rounded-full bg-[#006BB3] text-white shadow-[0_4px_12px_rgba(0,107,179,0.26)] hover:bg-[#005794] flex items-center justify-center"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
    <button
      type="button"
      onClick={() => playAudio(word, 'fast')}
      className="w-10 h-10 rounded-full bg-[#E8F6FD] border-2 border-[#006BB3]/25 text-[#005E9E] text-[12px] font-extrabold hover:bg-[#D2EFFB] transition-colors"
    >
      1.5x
    </button>
  </div>
);

const SpeakingExercise = ({ vocab, feedback, onResult }) => {
  const SpeechRec =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const [listening, setListening] = useState(false);
  const [heardText, setHeardText] = useState('');
  const [matchScore, setMatchScore] = useState(null);
  const [micError, setMicError] = useState('');
  const [ipa, setIpa] = useState(vocab.phonetic || '');
  const recRef = useRef(null);
  const settledRef = useRef(false);

  useEffect(() => {
    setHeardText('');
    setMatchScore(null);
    setMicError('');
    setListening(false);
    settledRef.current = false;
    setIpa(vocab.phonetic || '');

    let cancelled = false;
    if (!vocab.phonetic && vocab.word) {
      fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(
          vocab.word.trim().toLowerCase()
        )}`
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled || !Array.isArray(data) || !data[0]) return;
          const found =
            data[0].phonetic ||
            (data[0].phonetics || []).find((p) => p.text)?.text ||
            '';
          if (found) setIpa(found);
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
      if (recRef.current) {
        try {
          recRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, [vocab.id, vocab.phonetic, vocab.word]);

  const startListening = () => {
    if (!SpeechRec || listening || feedback) return;
    stopAudio();
    setMicError('');
    setHeardText('');
    setMatchScore(null);
    settledRef.current = false;

    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    recRef.current = rec;

    const collectedAlts = new Set();

    rec.onstart = () => setListening(true);
    rec.onend = () => {
      setListening(false);
      if (!settledRef.current && collectedAlts.size > 0) {
        settledRef.current = true;
        const score = scoreSpokenMatch(vocab.word, Array.from(collectedAlts));
        setMatchScore(score);
        onResult(score >= 75);
      }
    };
    rec.onerror = (e) => {
      setListening(false);
      if (settledRef.current) return;
      if (e.error === 'not-allowed') {
        setMicError('Bạn chưa cấp quyền micro cho trình duyệt.');
      } else if (e.error === 'no-speech') {
        setMicError('Không nghe thấy giọng nói. Hãy thử nói to và rõ hơn nhé.');
      } else {
        setMicError('Không nhận diện được giọng nói. Bạn có thể thử lại hoặc tự chấm.');
      }
    };

    rec.onresult = (event) => {
      if (settledRef.current) return;
      const result = event.results[event.results.length - 1];
      const alts = Array.from(result || []).map((r) => normalizeSpeech(r.transcript)).filter(Boolean);
      alts.forEach((a) => collectedAlts.add(a));

      if (alts[0]) setHeardText(alts[0]);

      const score = scoreSpokenMatch(vocab.word, Array.from(collectedAlts));
      setMatchScore(score);

      // Instant pass as soon as user speaks a clear match
      if (score >= 75) {
        settledRef.current = true;
        try {
          rec.stop();
        } catch {
          // ignore
        }
        onResult(true);
      } else if (result.isFinal) {
        settledRef.current = true;
        onResult(false);
      }
    };

    try {
      // Short delay so speaker output stops cleanly before mic opens
      setTimeout(() => {
        try {
          rec.start();
        } catch {
          setListening(false);
          setMicError('Không thể bật micro lúc này.');
        }
      }, 150);
    } catch {
      setListening(false);
      setMicError('Không thể bật micro lúc này.');
    }
  };

  return (
    <div className="w-full flex flex-col items-center text-center">
      <p className="text-[15px] font-extrabold text-[#525252] mb-3">
        Nghe mẫu và đọc to từ tiếng Anh này
      </p>

      <h2 className="text-[32px] md:text-[38px] font-black text-[#3C3C3C] leading-tight">
        {vocab.word}
      </h2>
      {ipa && (
        <span className="inline-block text-[14px] font-bold text-[#005E9E] bg-[#E8F6FD] px-3 py-0.5 rounded-lg mt-1.5">
          {ipa}
        </span>
      )}
      <p className="text-[16px] font-bold text-[#256600] mt-1.5 mb-4">
        {vocab.meaning}
      </p>

      <SpeakerRow word={vocab.word} />

      {vocab.example && (
        <p className="text-[13px] font-semibold text-[#525252] italic mt-4 bg-[#F7F7F7] px-4 py-2.5 rounded-xl border border-[#E5E5E5]">
          "{vocab.example}"
        </p>
      )}

      {heardText && (
        <div
          className={`w-full mt-5 px-4 py-3 rounded-2xl border-2 text-[14px] font-extrabold ${
            feedback === 'correct'
              ? 'bg-[#EDFBD0] border-[#2E7D00] text-[#256600]'
              : feedback === 'incorrect'
              ? 'bg-[#FFF0F0] border-[#C62828] text-[#B71C1C]'
              : 'bg-[#E8F6FD] border-[#006BB3]/40 text-[#005E9E]'
          }`}
        >
          {feedback ? (
            <>
              Bạn đã nói: "{heardText}"
              {matchScore !== null && ` (${matchScore}%)`} —{' '}
              {feedback === 'correct'
                ? 'Phát âm chuẩn!'
                : matchScore >= 55
                ? 'Gần đúng rồi, nghe lại rồi đọc rõ hơn nhé!'
                : 'Chưa khớp, nghe lại rồi thử nhé!'}
            </>
          ) : (
            <>Đang nghe: "{heardText}"...</>
          )}
        </div>
      )}

      {micError && (
        <div className="w-full mt-4 px-4 py-2.5 rounded-xl bg-[#FFF3E0] text-[#9A4E00] text-[13px] font-bold">
          {micError}
        </div>
      )}

      {!feedback && (
        <div className="w-full mt-6 flex flex-col gap-2.5">
          {SpeechRec ? (
            <button
              type="button"
              onClick={startListening}
              disabled={listening}
              className={`duo-press w-full h-[54px] rounded-[14px] font-extrabold text-[15px] text-white flex items-center justify-center gap-2.5 shadow-[0_4px_12px_rgba(180,83,9,0.28)] ${
                listening
                  ? 'bg-[#C62828] animate-pulse'
                  : 'bg-[#B45309] hover:bg-[#92400E]'
              }`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="8" y1="23" x2="16" y2="23" />
              </svg>
              {listening ? 'Đang nghe... Hãy đọc từ' : 'Nhấn để nói'}
            </button>
          ) : (
            <p className="text-[13px] font-bold text-[#525252]">
              Trình duyệt này chưa hỗ trợ nhận diện micro. Hãy nghe loa rồi tự chấm bên dưới:
            </p>
          )}

          <div className="flex gap-2.5">
            <DuoButton variant="ghost" className="flex-1" onClick={() => onResult(false)}>
              Cần luyện thêm
            </DuoButton>
            <DuoButton variant="secondary" className="flex-1" onClick={() => onResult(true)}>
              Đã đọc đúng
            </DuoButton>
          </div>
        </div>
      )}
    </div>
  );
};

const SkillPracticePage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const skillId = params.get('skill') || 'reading';
  const categoryId = params.get('category');
  const mode = params.get('mode');
  const isMistakesMode = mode === 'mistakes';
  const isCustomMode = mode === 'custom';

  const skillMeta = useMemo(
    () => SKILLS.find((s) => s.id === skillId) || SKILLS[0],
    [skillId]
  );

  const [allVocabs, setAllVocabs] = useState([]);
  const [queue, setQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState([]);
  const [isCompleted, setIsCompleted] = useState(false);
  const [loading, setLoading] = useState(true);

  const [options, setOptions] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [typed, setTyped] = useState('');
  const [feedback, setFeedback] = useState(null);

  const timerRef = useRef(null);
  const audioTimerRef = useRef(null);
  const allVocabsRef = useRef([]);
  const writeInputRef = useRef(null);

  useEffect(() => {
    if (skillId === 'writing' && !feedback && !isCompleted && queue.length > 0) {
      const t = setTimeout(() => writeInputRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
  }, [currentIndex, skillId, feedback, isCompleted, queue.length]);

  useEffect(() => {
    loadVocabs();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (audioTimerRef.current) clearTimeout(audioTimerRef.current);
      stopAudio();
    };
  }, [skillId, categoryId, mode]);

  const loadVocabs = async () => {
    try {
      setLoading(true);
      const all = await getAllVocabularies();
      setAllVocabs(all);
      allVocabsRef.current = all;

      let filtered = all;
      if (isMistakesMode) {
        const idSet = new Set(getSkillMistakeIds(skillId));
        filtered = all.filter((v) => idSet.has(v.id));
      } else if (isCustomMode) {
        const idSet = new Set(getSkillCustomWordIds(skillId));
        filtered = all.filter((v) => idSet.has(v.id));
      } else if (categoryId) {
        filtered = all.filter((v) => matchCategory(v, categoryId));
      }

      if (filtered.length > 0) {
        startSession(filtered, all);
      } else {
        setQueue([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const setupStep = (idx, q, all = allVocabsRef.current) => {
    const vocab = q[idx];
    if (!vocab) return;
    if (audioTimerRef.current) clearTimeout(audioTimerRef.current);
    stopAudio();
    setFeedback(null);
    setSelectedId(null);
    setTyped('');

    if (skillId === 'reading' || skillId === 'listening') {
      const distractors = all
        .filter((v) => v.id !== vocab.id)
        .sort(() => 0.5 - Math.random())
        .slice(0, 3);
      setOptions([vocab, ...distractors].sort(() => 0.5 - Math.random()));
    }

    // Prefetch next 2 words so audio never stalls or skips
    if (q[idx + 1]?.word) prefetchAudio(q[idx + 1].word);
    if (q[idx + 2]?.word) prefetchAudio(q[idx + 2].word);

    if (
      skillId === 'reading' ||
      skillId === 'writing' ||
      skillId === 'listening' ||
      skillId === 'speaking'
    ) {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => playAudio(vocab.word), 150);
    }
  };

  const startSession = (sourceList, all = allVocabsRef.current) => {
    // Unlimited: practice ALL words in the selected category (not capped at 15)
    const shuffled = [...sourceList].sort(() => 0.5 - Math.random());
    setQueue(shuffled);
    setCurrentIndex(0);
    setScore(0);
    setMistakes([]);
    setIsCompleted(false);
    setupStep(0, shuffled, all);
  };

  const handleAnswer = (isCorrect) => {
    const currentVocab = queue[currentIndex];
    if (!currentVocab || feedback) return;

    setFeedback(isCorrect ? 'correct' : 'incorrect');
    playFeedbackSound(isCorrect);

    // Only read aloud when WRONG in writing mode (skip when correct to avoid overlapping next word)
    if (!isCorrect && skillId === 'writing') {
      if (audioTimerRef.current) clearTimeout(audioTimerRef.current);
      audioTimerRef.current = setTimeout(() => playAudio(currentVocab.word), 200);
    }

    const activeBatchId = isCustomMode ? getActiveSkillBatchId(skillId) : null;

    if (isCorrect) {
      setScore((s) => s + 1);
      if (isMistakesMode) {
        removeSkillMistake(skillId, currentVocab.id);
      }
      if (activeBatchId) {
        removeBatchMistake(skillId, activeBatchId, currentVocab.id);
      }
    } else {
      recordSkillMistake(skillId, currentVocab.id);
      if (activeBatchId) {
        recordBatchMistake(skillId, activeBatchId, currentVocab.id);
      }
      setMistakes((prev) => [...prev, currentVocab]);
    }

    const nextIdx = currentIndex + 1;
    const delay = isCorrect ? 800 : 2000;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (nextIdx < queue.length) {
        setCurrentIndex(nextIdx);
        setupStep(nextIdx, queue, allVocabsRef.current);
      } else {
        setIsCompleted(true);
        recordStudySession().catch(() => {});
      }
    }, delay);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[420px]">
        <div className="w-9 h-9 rounded-full border-4 border-[#006BB3] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (queue.length === 0) {
    return (
      <div className="w-full max-w-[460px] mx-auto px-5 py-12 text-center flex flex-col items-center">
        <h2 className="text-[22px] font-black text-[#3C3C3C] mb-2">
          {isMistakesMode ? 'Không còn từ nào hay sai!' : 'Thư mục chưa có từ vựng'}
        </h2>
        <p className="text-[14px] font-semibold text-[#525252] mb-6">
          {isMistakesMode
            ? `Bạn đã nắm vững toàn bộ từ hay sai ở kỹ năng ${skillMeta.shortName}!`
            : `Hãy thêm từ mới vào thư mục này hoặc chọn "Tất cả từ vựng" để luyện ${skillMeta.shortName}.`}
        </p>
        <div className="w-full flex flex-col gap-2.5">
          <DuoButton variant="primary" onClick={() => navigate('/skills')}>
            Chọn thư mục khác
          </DuoButton>
          <DuoButton variant="ghost" onClick={() => navigate('/add-word')}>
            Thêm từ mới
          </DuoButton>
        </div>
      </div>
    );
  }

  if (isCompleted) {
    const pct = Math.round((score / queue.length) * 100);
    const uniqueMistakes = Array.from(
      new Map(mistakes.map((m) => [m.id, m])).values()
    );
    return (
      <div className="w-full max-w-[520px] mx-auto px-4 py-10 flex flex-col items-center text-center">
        <div
          className="w-20 h-20 rounded-full flex items-center justify-center mb-4"
          style={{ backgroundColor: skillMeta.bg, color: skillMeta.accent }}
        >
          {skillMeta.icon}
        </div>
        <h2 className="text-[26px] font-black text-[#3C3C3C] mb-1">
          Hoàn thành kỹ năng {skillMeta.shortName}!
        </h2>
        <p className="text-[15px] font-bold text-[#525252] mb-5 tabular-nums">
          Đúng {score} / {queue.length} câu ({pct}%)
        </p>

        <div className="flex flex-col gap-2.5 w-full max-w-[300px]">
          {uniqueMistakes.length > 0 && (
            <DuoButton
              variant="danger"
              onClick={() => {
                if (isMistakesMode || isCustomMode) {
                  startSession(uniqueMistakes, allVocabs);
                } else {
                  navigate(`/skills/practice?skill=${skillId}&mode=mistakes`);
                }
              }}
            >
              Ôn lại {uniqueMistakes.length} từ vừa sai (kỹ năng {skillMeta.shortName})
            </DuoButton>
          )}
          <DuoButton
            variant="primary"
            onClick={() => {
              const filtered = isMistakesMode
                ? allVocabs.filter((v) => new Set(getSkillMistakeIds(skillId)).has(v.id))
                : isCustomMode
                ? allVocabs.filter((v) => new Set(getSkillCustomWordIds(skillId)).has(v.id))
                : categoryId
                ? allVocabs.filter((v) => matchCategory(v, categoryId))
                : allVocabs;
              startSession(filtered, allVocabs);
            }}
          >
            Luyện vòng nữa
          </DuoButton>
          <DuoButton variant="ghost" onClick={() => navigate('/skills')}>
            Chọn kỹ năng khác
          </DuoButton>
        </div>
      </div>
    );
  }

  const currentVocab = queue[currentIndex];
  const progress = (currentIndex / queue.length) * 100;

  return (
    <div className="w-full max-w-[600px] mx-auto px-4 md:px-6 py-5 pb-10">
      {/* Header & Progress */}
      <div className="mb-5">
        <div className="flex items-center justify-between text-[13px] font-extrabold mb-2">
          <span style={{ color: skillMeta.accent }}>{skillMeta.name}</span>
          <span className="text-[#525252] tabular-nums">
            Câu {currentIndex + 1} / {queue.length}
          </span>
        </div>
        <div className="h-3.5 bg-[#E5E5E5] rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${progress}%`, backgroundColor: skillMeta.accent }}
          />
        </div>
      </div>

      {/* Exercise Card */}
      <div
        className={`bg-white border-2 border-[#E5E5E5] rounded-[22px] p-5 md:p-7 ${
          feedback === 'incorrect' ? 'animate-shake' : ''
        }`}
      >
        {feedback && skillId !== 'speaking' && (
          <div
            role="status"
            className={`w-full mb-5 px-4 py-3 rounded-2xl border-2 text-[14px] font-extrabold animate-fade-in-down ${
              feedback === 'correct'
                ? 'bg-[#EDFBD0] border-[#2E7D00] text-[#256600]'
                : 'bg-[#FFF0F0] border-[#C62828] text-[#B71C1C]'
            }`}
          >
            {feedback === 'correct'
              ? 'Chính xác!'
              : `Đáp án đúng: ${
                  skillId === 'writing' ? currentVocab.word : currentVocab.meaning
                }`}
          </div>
        )}

        {/* READING */}
        {skillId === 'reading' && (
          <div className="flex flex-col items-center">
            <p className="text-[15px] font-extrabold text-[#525252] mb-2">
              Đọc từ & ví dụ rồi chọn nghĩa đúng
            </p>
            <h2 className="text-[32px] md:text-[36px] font-black text-[#3C3C3C] text-center">
              {currentVocab.word}
            </h2>
            {currentVocab.example && (
              <p className="text-[14px] font-semibold text-[#525252] italic text-center mt-2">
                "{currentVocab.example}"
              </p>
            )}
            <div className="my-5">
              <SpeakerRow word={currentVocab.word} />
            </div>

            <div className="w-full flex flex-col gap-2.5">
              {options.map((opt, idx) => {
                const isCorrect = opt.id === currentVocab.id;
                const isSel = opt.id === selectedId;
                let cls =
                  'bg-white border-[#E5E5E5] text-[#3C3C3C] hover:border-[#2E7D00] hover:bg-[#EDFBD0]/40';
                if (feedback) {
                  if (isCorrect) cls = 'bg-[#EDFBD0] border-[#2E7D00] text-[#256600]';
                  else if (isSel) cls = 'bg-[#FFF0F0] border-[#C62828] text-[#B71C1C]';
                  else cls = 'bg-white border-[#E5E5E5] text-[#595959] opacity-50';
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!!feedback}
                    onClick={() => {
                      setSelectedId(opt.id);
                      handleAnswer(opt.id === currentVocab.id);
                    }}
                    className={`w-full min-h-[54px] px-4 py-3 rounded-[14px] border-2 text-left text-[15px] font-bold flex items-center gap-3 transition-all ${cls}`}
                  >
                    <span className="w-7 h-7 rounded-full border-2 border-current flex items-center justify-center text-[12px] font-extrabold shrink-0">
                      {['A', 'B', 'C', 'D'][idx] || idx + 1}
                    </span>
                    <span>{opt.meaning}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* WRITING */}
        {skillId === 'writing' && (
          <div className="flex flex-col items-center">
            <p className="text-[15px] font-extrabold text-[#525252] mb-4">
              Nghe phát âm và viết lại từ tiếng Anh tương ứng
            </p>
            <div className="w-full bg-[#F7F7F7] border-2 border-[#E5E5E5] rounded-[18px] p-5 text-center mb-4 flex flex-col items-center gap-3">
              <div className="text-[24px] font-black text-[#3C3C3C]">
                {currentVocab.meaning}
              </div>
              <SpeakerRow word={currentVocab.word} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!feedback) {
                  handleAnswer(isTypedWordMatch(typed, currentVocab.word));
                }
              }}
              className="w-full flex flex-col gap-3.5"
            >
              <input
                ref={writeInputRef}
                type="text"
                autoFocus
                autoComplete="off"
                autoCapitalize="none"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                disabled={!!feedback}
                placeholder="Gõ từ tiếng Anh..."
                className="app-input h-[56px] text-[20px] font-extrabold text-center"
              />
              {!feedback && (
                <DuoButton type="submit" variant="blue">
                  Kiểm tra
                </DuoButton>
              )}
            </form>
          </div>
        )}

        {/* LISTENING */}
        {skillId === 'listening' && (
          <div className="flex flex-col items-center">
            <p className="text-[15px] font-extrabold text-[#525252] mb-4">
              Nghe phát âm và chọn nghĩa đúng
            </p>
            <div className="w-full bg-[#F7F7F7] border-2 border-[#E5E5E5] rounded-[18px] py-6 mb-5 flex flex-col items-center gap-2">
              <SpeakerRow word={currentVocab.word} />
              <span className="text-[12px] font-bold text-[#525252]">
                Nhấn loa để nghe lại
              </span>
            </div>

            <div className="w-full flex flex-col gap-2.5">
              {options.map((opt, idx) => {
                const isCorrect = opt.id === currentVocab.id;
                const isSel = opt.id === selectedId;
                let cls =
                  'bg-white border-[#E5E5E5] text-[#3C3C3C] hover:border-[#7E22CE] hover:bg-[#F5EEFF]/40';
                if (feedback) {
                  if (isCorrect) cls = 'bg-[#EDFBD0] border-[#2E7D00] text-[#256600]';
                  else if (isSel) cls = 'bg-[#FFF0F0] border-[#C62828] text-[#B71C1C]';
                  else cls = 'bg-white border-[#E5E5E5] text-[#595959] opacity-50';
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!!feedback}
                    onClick={() => {
                      setSelectedId(opt.id);
                      handleAnswer(opt.id === currentVocab.id);
                    }}
                    className={`w-full min-h-[54px] px-4 py-3 rounded-[14px] border-2 text-left text-[15px] font-bold flex items-center gap-3 transition-all ${cls}`}
                  >
                    <span className="w-7 h-7 rounded-full border-2 border-current flex items-center justify-center text-[12px] font-extrabold shrink-0">
                      {['A', 'B', 'C', 'D'][idx] || idx + 1}
                    </span>
                    <span>{opt.meaning}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* SPEAKING */}
        {skillId === 'speaking' && (
          <SpeakingExercise
            vocab={currentVocab}
            feedback={feedback}
            onResult={handleAnswer}
          />
        )}
      </div>
    </div>
  );
};

export default SkillPracticePage;
