import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import DuoButton from '../../components/ui/DuoButton';
import CramDrill from './CramDrill';
import { recordStudySession } from '../../services/authService';
import { getCategories } from '../../services/categoryService';
import {
  clearPracticeSession,
  clearRecentWords,
  getMistakeWordIds,
  getRecentWordIds,
  loadPracticeSession,
  recordMistakeWord,
  removeMistakeWord,
  savePracticeSession,
} from '../../services/practiceStorage';
import {
  getAllVocabularies,
  getVocabulariesForReview,
  matchCategory,
  reviewVocabulary,
} from '../../services/vocabService';
import { playAudio, playFeedbackSound, prefetchAudio, stopAudio } from '../../utils/speech';
import { isTypedWordMatch } from '../../utils/wordMatch';

/* ─── Audio controls ─── */
const SpeakerRow = ({ word, className = '' }) => (
  <div className={`flex items-center justify-center gap-3 ${className}`}>
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        playAudio(word, 'slow');
      }}
      className="w-10 h-10 rounded-full bg-[#E8F6FD] border-2 border-[#006BB3]/20 text-[#005E9E] text-[12px] font-extrabold hover:bg-[#D2EFFB] transition-colors"
    >
      0.5x
    </button>
    <button
      type="button"
      aria-label={`Nghe từ ${word}`}
      onClick={(e) => {
        e.stopPropagation();
        playAudio(word, 'normal');
      }}
      className="duo-press w-14 h-14 rounded-full bg-[#006BB3] text-white shadow-[0_4px_12px_rgba(0,107,179,0.26)] hover:bg-[#005794] flex items-center justify-center"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
    </button>
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        playAudio(word, 'fast');
      }}
      className="w-10 h-10 rounded-full bg-[#E8F6FD] border-2 border-[#006BB3]/20 text-[#005E9E] text-[12px] font-extrabold hover:bg-[#D2EFFB] transition-colors"
    >
      1.5x
    </button>
  </div>
);

const FeedbackBanner = ({ feedback, correctAnswer }) => {
  if (!feedback) return null;
  const ok = feedback === 'correct';
  return (
    <div
      role="status"
      className={`w-full mb-5 px-4 py-3 rounded-2xl border-2 flex items-center gap-3 animate-fade-in-down ${
        ok
          ? 'bg-[#EDFBD0] border-[#2E7D00] text-[#256600]'
          : 'bg-[#FFF0F0] border-[#C62828] text-[#B71C1C]'
      }`}
    >
      <span className="font-black text-[15px]">
        {ok ? 'Chính xác! Làm tốt lắm!' : `Đáp án đúng: ${correctAnswer}`}
      </span>
    </div>
  );
};

/* ─── Exercises ─── */
const QuizOptions = ({ options, vocabId, feedback, selectedId, onSelect }) => (
  <div className="w-full flex flex-col gap-2.5">
    {options.map((opt, i) => {
      const isCorrect = opt.id === vocabId;
      const isSelected = opt.id === selectedId;

      let stateClass =
        'bg-white border-[#E5E5E5] text-[#3C3C3C] hover:border-[#006BB3] hover:bg-[#F4FBFF]';
      let badgeClass = 'border-[#CFCFCF] text-[#525252]';
      let badgeLabel = ['A', 'B', 'C', 'D'][i] || String(i + 1);

      if (feedback) {
        if (isCorrect) {
          stateClass = 'bg-[#EDFBD0] border-[#2E7D00] text-[#357D00]';
          badgeClass = 'border-[#2E7D00] bg-[#2E7D00] text-white';
          badgeLabel = '✓';
        } else if (isSelected) {
          stateClass = 'bg-[#FFF0F0] border-[#C62828] text-[#B91C1C]';
          badgeClass = 'border-[#C62828] bg-[#C62828] text-white';
          badgeLabel = '✗';
        } else {
          stateClass = 'bg-white border-[#E5E5E5] text-[#595959] opacity-50';
        }
      }

      return (
        <button
          key={opt.id}
          type="button"
          onClick={() => onSelect(opt)}
          disabled={!!feedback}
          className={`w-full min-h-[56px] px-4 py-3 rounded-[14px] border-2 text-left text-[15px] md:text-[16px] font-bold flex items-center gap-3 transition-all ${stateClass}`}
        >
          <span
            className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-[12px] font-extrabold shrink-0 ${badgeClass}`}
          >
            {badgeLabel}
          </span>
          <span className="leading-snug">{opt.meaning}</span>
        </button>
      );
    })}
  </div>
);

const QuizExercise = ({ vocab, options, label, feedback, selectedId, onSelect }) => (
  <div className="w-full flex flex-col items-center">
    <FeedbackBanner feedback={feedback} correctAnswer={vocab.meaning} />
    <p className="text-[16px] font-extrabold text-[#525252] mb-3 text-center">
      {label}
    </p>
    <div className="text-center mb-7">
      <h2 className="text-[32px] md:text-[38px] font-black text-[#3C3C3C] tracking-tight leading-tight">
        {vocab.word}
      </h2>
      {vocab.phonetic && (
        <p className="text-[14px] font-semibold text-[#525252] mt-1">
          {vocab.phonetic}
        </p>
      )}
      <SpeakerRow word={vocab.word} className="mt-4" />
    </div>
    <QuizOptions
      options={options}
      vocabId={vocab.id}
      feedback={feedback}
      selectedId={selectedId}
      onSelect={onSelect}
    />
  </div>
);

const ListenExercise = ({ vocab, options, feedback, selectedId, onSelect }) => (
  <div className="w-full flex flex-col items-center">
    <FeedbackBanner feedback={feedback} correctAnswer={vocab.meaning} />
    <p className="text-[16px] font-extrabold text-[#525252] mb-5 text-center">
      Nghe và chọn nghĩa đúng
    </p>
    <div className="w-full bg-[#F7F7F7] border-2 border-[#E5E5E5] rounded-[20px] py-7 px-4 mb-6 flex flex-col items-center gap-3">
      <SpeakerRow word={vocab.word} />
      <p className="text-[13px] font-bold text-[#525252]">
        Nhấn loa để nghe lại
      </p>
    </div>
    <QuizOptions
      options={options}
      vocabId={vocab.id}
      feedback={feedback}
      selectedId={selectedId}
      onSelect={onSelect}
    />
  </div>
);

const TypeExercise = ({ vocab, feedback, onSubmit }) => {
  const [val, setVal] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    setVal('');
    if (!feedback) {
      const t = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
  }, [vocab.id, feedback]);

  const inputState =
    feedback === 'correct'
      ? 'border-[#2E7D00] bg-[#EDFBD0] text-[#357D00]'
      : feedback === 'incorrect'
      ? 'border-[#C62828] bg-[#FFF0F0] text-[#B91C1C]'
      : 'border-[#E5E5E5] bg-[#F7F7F7] text-[#3C3C3C] focus:border-[#006BB3] focus:bg-white';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!feedback) onSubmit(val);
  };

  return (
    <div className="w-full flex flex-col items-center">
      <FeedbackBanner feedback={feedback} correctAnswer={vocab.word} />
      <p className="text-[16px] font-extrabold text-[#525252] mb-4 text-center">
        Viết lại từ này bằng tiếng Anh
      </p>
      <div className="w-full bg-[#F7F7F7] border-2 border-[#E5E5E5] rounded-[18px] p-5 text-center mb-5">
        <div className="text-[24px] md:text-[26px] font-black text-[#3C3C3C]">
          {vocab.meaning}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="w-full flex flex-col gap-3.5">
        <input
          ref={inputRef}
          type="text"
          autoFocus
          autoComplete="off"
          autoCapitalize="none"
          placeholder="Gõ từ tiếng Anh..."
          value={val}
          onChange={(e) => setVal(e.target.value)}
          disabled={!!feedback}
          className={`w-full h-[58px] rounded-[14px] border-2 px-4 text-[20px] font-extrabold text-center outline-none transition-colors ${inputState}`}
        />

        {!feedback && (
          <DuoButton type="submit" variant="blue">
            Kiểm tra
          </DuoButton>
        )}
      </form>
    </div>
  );
};

const FlashcardExercise = ({ vocab, onAnswer }) => {
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setFlipped(false);
  }, [vocab.id]);

  const flip = () => {
    if (!flipped) {
      setFlipped(true);
      playAudio(vocab.word, 'normal');
    }
  };

  return (
    <div className="w-full flex flex-col items-center">
      <div className="w-full max-w-[360px] perspective-1000 mb-6">
        <button
          type="button"
          onClick={flip}
          className="w-full h-[300px] sm:h-[330px] relative transform-style-3d transition-transform duration-500 cursor-pointer text-left"
          style={{ transform: flipped ? 'rotateY(180deg)' : 'none' }}
        >
          {/* Front */}
          <div className="absolute inset-0 backface-hidden rounded-[22px] border-2 border-[#E5E5E5] bg-white flex flex-col items-center justify-center p-6 shadow-sm">
            <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#005E9E] bg-[#E8F6FD] px-3 py-1 rounded-full mb-6">
              Từ vựng
            </span>
            <h2 className="text-[32px] sm:text-[36px] font-black text-[#3C3C3C] text-center leading-tight">
              {vocab.word}
            </h2>
            {vocab.phonetic && (
              <p className="text-[14px] font-semibold text-[#525252] mt-1.5">
                {vocab.phonetic}
              </p>
            )}
            <p className="mt-8 text-[13px] font-bold text-[#595959]">
              Chạm để xem nghĩa
            </p>
          </div>

          {/* Back */}
          <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-[22px] border-2 border-[#006BB3] bg-white flex flex-col items-center justify-center p-6 shadow-sm">
            <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#005E9E] bg-[#E8F6FD] px-3 py-1 rounded-full mb-4">
              Ý nghĩa
            </span>
            <h2 className="text-[24px] sm:text-[28px] font-black text-[#3C3C3C] text-center mb-4">
              {vocab.meaning}
            </h2>
            <SpeakerRow word={vocab.word} className="mb-4" />
            {vocab.example && (
              <div className="w-full bg-[#F7F7F7] rounded-xl p-3 border border-[#E5E5E5] text-center">
                <p className="text-[13px] font-semibold text-[#555555] italic leading-relaxed">
                  "{vocab.example}"
                </p>
              </div>
            )}
          </div>
        </button>
      </div>

      <div className="flex gap-3 w-full max-w-[360px]">
        {flipped ? (
          <>
            <DuoButton variant="danger" className="flex-1" onClick={() => onAnswer(false)}>
              Quên rồi
            </DuoButton>
            <DuoButton variant="primary" className="flex-1" onClick={() => onAnswer(true)}>
              Đã nhớ
            </DuoButton>
          </>
        ) : (
          <DuoButton variant="blue" onClick={flip}>
            Lật thẻ
          </DuoButton>
        )}
      </div>
    </div>
  );
};

/* ─── Main Page ─── */
const PracticePage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const categoryId = params.get('category');
  const mode = params.get('mode');
  const isMistakesMode = mode === 'mistakes';
  const isRecentMode = mode === 'recent';
  const isNewWordsMode = mode === 'new';
  const sessionKey = mode || categoryId || 'all';

  const [vocabList, setVocabList] = useState([]);
  const [allVocabs, setAllVocabs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [dueVocabs, setDueVocabs] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [mistakes, setMistakes] = useState(new Set());
  const [isFreePractice, setIsFreePractice] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [pendingResume, setPendingResume] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [options, setOptions] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [selectedOption, setSelectedOption] = useState(null);

  const timerRef = useRef(null);
  const audioTimerRef = useRef(null);
  const allVocabsRef = useRef([]);
  const sessionVocabsRef = useRef([]);

  useEffect(() => {
    fetchData();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (audioTimerRef.current) clearTimeout(audioTimerRef.current);
      stopAudio();
    };
  }, [categoryId, mode]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setPendingResume(null);
      setIsCompleted(false);

      let reviewData = [];
      let allData = [];
      let cats = [];
      let dueList = [];

      if (isMistakesMode) {
        allData = await getAllVocabularies();
        const mistakeIdSet = new Set(getMistakeWordIds());
        reviewData = allData.filter((v) => mistakeIdSet.has(v.id));
      } else if (isRecentMode) {
        allData = await getAllVocabularies();
        const recentIdSet = new Set(getRecentWordIds());
        reviewData = allData.filter((v) => recentIdSet.has(v.id));
      } else if (isNewWordsMode) {
        allData = await getAllVocabularies();
        reviewData = allData.filter((v) => (v.level ?? 0) <= 1);
        if (categoryId) {
          reviewData = reviewData.filter((v) => matchCategory(v, categoryId));
        }
      } else {
        const [dueData, allList, catList] = await Promise.all([
          getVocabulariesForReview(),
          getAllVocabularies(),
          getCategories().catch(() => []),
        ]);
        allData = allList;
        cats = catList || [];
        dueList = dueData || [];
        setDueVocabs(dueList);
        setCategories(cats);

        if (categoryId === 'all') {
          // Explicit "Tất cả" mode: practice ALL words
          reviewData = allList;
        } else if (categoryId) {
          // Specific category: prioritize SRS-due words in that category; if none due, practice all words in that category!
          const dueInCat = dueList.filter((v) => matchCategory(v, categoryId));
          reviewData =
            dueInCat.length > 0
              ? dueInCat
              : allList.filter((v) => matchCategory(v, categoryId));
        } else {
          reviewData = dueList;
        }
      }

      setVocabList(reviewData);
      setAllVocabs(allData);
      allVocabsRef.current = allData;

      // Dedicated 2-stage Copy & Recall drill for newly added / unlearned words
      if (isRecentMode || isNewWordsMode) {
        return;
      }

      // Check for an unfinished saved session
      const saved = loadPracticeSession(sessionKey);
      if (saved && saved.currentIndex > 0 && saved.currentIndex < saved.exercises.length) {
        const vocabById = new Map(allData.map((v) => [v.id, v]));
        const restoredExercises = saved.exercises
          .map((ex) => {
            const vocab = vocabById.get(ex.vocabId) || ex.vocab;
            return vocab ? { type: ex.type, vocab } : null;
          })
          .filter(Boolean);

        if (
          restoredExercises.length > 0 &&
          saved.currentIndex < restoredExercises.length
        ) {
          setPendingResume({
            exercises: restoredExercises,
            currentIndex: saved.currentIndex,
            mistakeIds: Array.isArray(saved.mistakeIds) ? saved.mistakeIds : [],
            isFreePractice: !!saved.isFreePractice,
          });
          return;
        }
      }

      if (reviewData.length > 0) {
        const free =
          isMistakesMode ||
          categoryId === 'all' ||
          (!!categoryId && dueList.filter((v) => matchCategory(v, categoryId)).length === 0);
        startSession(reviewData, allData, free);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const persistSession = (exs, nextIdx, mistakeSet, freeMode) => {
    savePracticeSession(sessionKey, {
      exercises: exs.map((e) => ({ type: e.type, vocabId: e.vocab.id, vocab: e.vocab })),
      currentIndex: nextIdx,
      mistakeIds: Array.from(mistakeSet),
      isFreePractice: freeMode,
    });
  };

  const handleResumeSession = () => {
    if (!pendingResume) return;
    setExercises(pendingResume.exercises);
    setCurrentIndex(pendingResume.currentIndex);
    setMistakes(new Set(pendingResume.mistakeIds));
    setIsFreePractice(pendingResume.isFreePractice);
    setIsCompleted(false);
    setPendingResume(null);
    setupExercise(pendingResume.currentIndex, pendingResume.exercises, allVocabsRef.current);
  };

  const handleStartFresh = () => {
    clearPracticeSession(sessionKey);
    setPendingResume(null);
    if (vocabList.length > 0) {
      startSession(vocabList, allVocabsRef.current, isMistakesMode);
    }
  };

  const setupExercise = (index, exs, all = allVocabsRef.current) => {
    const ex = exs[index];
    if (!ex) return;
    if (audioTimerRef.current) clearTimeout(audioTimerRef.current);
    stopAudio();
    setFeedback(null);
    setSelectedOption(null);
    if (ex.type === 'quiz_en_to_vi' || ex.type === 'quiz_listen') {
      const distractors = all
        .filter((v) => v.id !== ex.vocab.id)
        .sort(() => 0.5 - Math.random())
        .slice(0, 3);
      setOptions([ex.vocab, ...distractors].sort(() => 0.5 - Math.random()));
    }
    // Prefetch next 2 words in background so playback is instant
    if (exs[index + 1]?.vocab?.word) prefetchAudio(exs[index + 1].vocab.word);
    if (exs[index + 2]?.vocab?.word) prefetchAudio(exs[index + 2].vocab.word);

    if (ex.type === 'quiz_en_to_vi' || ex.type === 'quiz_listen' || ex.type === 'flashcard') {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => playAudio(ex.vocab.word), 150);
    }
  };

  const startSession = (reviewData, allData, freeMode) => {
    clearPracticeSession(sessionKey);
    setIsFreePractice(freeMode);
    setMistakes(new Set());
    setIsCompleted(false);
    setCurrentIndex(0);
    sessionVocabsRef.current = reviewData;
    let exs = [];
    reviewData.forEach((vocab) => {
      exs.push({ type: 'flashcard', vocab });
      exs.push({ type: 'type_word', vocab });
      if (allData.length >= 4) {
        exs.push({ type: 'quiz_en_to_vi', vocab });
        exs.push({ type: 'quiz_listen', vocab });
      }
    });
    exs = exs.sort(() => Math.random() - 0.5);
    setExercises(exs);
    persistSession(exs, 0, new Set(), freeMode);
    setupExercise(0, exs, allData);
  };

  const finishSession = async (finalMistakes) => {
    clearPracticeSession(sessionKey);
    if (isRecentMode) {
      clearRecentWords();
    }
    stopAudio();
    setIsCompleted(true);

    // Update persistent mistake list only for words in this session
    const activeWords = sessionVocabsRef.current.length > 0 ? sessionVocabsRef.current : vocabList;
    activeWords.forEach((v) => {
      if (finalMistakes.has(v.id)) {
        recordMistakeWord(v.id);
      } else {
        removeMistakeWord(v.id);
      }
    });

    if (isFreePractice && !isRecentMode && !isNewWordsMode) return;
    try {
      setSyncing(true);
      await Promise.all(
        activeWords.map((v) => reviewVocabulary(v.id, !finalMistakes.has(v.id)))
      );
      await recordStudySession();
    } catch (err) {
      console.error('Lỗi đồng bộ:', err);
    } finally {
      setSyncing(false);
    }
  };

  const submitAnswer = (isCorrect) => {
    const currentExercise = exercises[currentIndex];
    if (!currentExercise) return;

    setFeedback(isCorrect ? 'correct' : 'incorrect');
    if (currentExercise.type !== 'flashcard') {
      playFeedbackSound(isCorrect);
    }
    // Only replay audio when WRONG on hidden-word typing (never replay when correct so it doesn't overlap next word)
    if (!isCorrect && currentExercise.type === 'type_word') {
      if (audioTimerRef.current) clearTimeout(audioTimerRef.current);
      audioTimerRef.current = setTimeout(() => playAudio(currentExercise.vocab.word), 200);
    }

    const updatedMistakes = new Set(mistakes);
    let updatedExercises = exercises;

    if (!isCorrect) {
      updatedMistakes.add(currentExercise.vocab.id);
      recordMistakeWord(currentExercise.vocab.id);
      setMistakes(updatedMistakes);
      updatedExercises = [...exercises, { ...currentExercise }];
      setExercises(updatedExercises);
    }

    const nextIndex = currentIndex + 1;
    const isFlashcard = currentExercise.type === 'flashcard';
    const delay = isFlashcard ? 0 : isCorrect ? 750 : 2000;

    // Persist immediately so closing/reloading mid-delay still resumes cleanly
    if (nextIndex < updatedExercises.length) {
      persistSession(updatedExercises, nextIndex, updatedMistakes, isFreePractice);
    }

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (nextIndex < updatedExercises.length) {
        setCurrentIndex(nextIndex);
        setupExercise(nextIndex, updatedExercises, allVocabsRef.current);
      } else {
        finishSession(updatedMistakes);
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

  if (pendingResume) {
    const resumePct = Math.round(
      (pendingResume.currentIndex / pendingResume.exercises.length) * 100
    );
    return (
      <div className="w-full max-w-[460px] mx-auto px-5 py-12 flex flex-col items-center text-center">
        <div className="w-20 h-20 rounded-full bg-[#E8F6FD] text-[#005E9E] flex items-center justify-center mb-5">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="5 3 19 12 5 21 5 3" />
          </svg>
        </div>
        <h2 className="text-[22px] font-black text-[#3C3C3C] mb-2">
          {isMistakesMode
            ? 'Tiếp tục ôn từ hay sai?'
            : isRecentMode
            ? 'Tiếp tục học dợt từ vừa thêm?'
            : isNewWordsMode
            ? 'Tiếp tục học từ mới?'
            : 'Tiếp tục phiên học dở?'}
        </h2>
        <p className="text-[15px] text-[#4A4A4A] font-semibold mb-5 leading-relaxed">
          Bạn đang làm đến câu{' '}
          <strong className="text-[#005E9E] tabular-nums">
            {pendingResume.currentIndex + 1} / {pendingResume.exercises.length}
          </strong>{' '}
          ({resumePct}%).
        </p>

        <div className="w-full h-3 bg-[#E5E5E5] rounded-full overflow-hidden mb-7">
          <div
            className="h-full bg-[#006BB3] rounded-full transition-all"
            style={{ width: `${resumePct}%` }}
          />
        </div>

        <div className="w-full flex flex-col gap-2.5">
          <DuoButton variant="primary" onClick={handleResumeSession}>
            Tiếp tục học
          </DuoButton>
          <DuoButton variant="ghost" onClick={handleStartFresh}>
            Bắt đầu phiên mới
          </DuoButton>
        </div>
      </div>
    );
  }

  const CategoryBar = () => {
    if (mode || (categories.length === 0 && allVocabs.length === 0)) return null;
    return (
      <div className="hide-scrollbar flex items-center gap-2 overflow-x-auto pb-4">
        <button
          type="button"
          onClick={() => navigate('/practice')}
          className={`shrink-0 px-3.5 py-1.5 rounded-full text-[13px] font-extrabold border-2 transition-colors whitespace-nowrap ${
            !categoryId
              ? 'bg-[#2E7D00] border-[#2E7D00] text-white'
              : 'bg-white border-[#E5E5E5] text-[#4A4A4A] hover:border-[#CFCFCF]'
          }`}
        >
          Đến hạn ({dueVocabs.length})
        </button>
        <button
          type="button"
          onClick={() => navigate('/practice?category=all')}
          className={`shrink-0 px-3.5 py-1.5 rounded-full text-[13px] font-extrabold border-2 transition-colors whitespace-nowrap ${
            categoryId === 'all'
              ? 'bg-[#006BB3] border-[#006BB3] text-white'
              : 'bg-white border-[#E5E5E5] text-[#4A4A4A] hover:border-[#CFCFCF]'
          }`}
        >
          Tất cả ({allVocabs.length})
        </button>
        {categories.map((cat) => {
          const count = allVocabs.filter((v) => matchCategory(v, cat.id)).length;
          const active = matchCategory({ category_id: categoryId }, cat.id);
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/practice?category=${cat.id}`)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-[13px] font-extrabold border-2 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#006BB3] border-[#006BB3] text-white'
                  : 'bg-white border-[#E5E5E5] text-[#4A4A4A] hover:border-[#CFCFCF]'
              }`}
            >
              {cat.name} ({count})
            </button>
          );
        })}
      </div>
    );
  };

  if (vocabList.length === 0) {
    return (
      <div className="w-full max-w-[600px] mx-auto px-4 md:px-6 py-5">
        <CategoryBar />
        <div className="max-w-[460px] mx-auto py-8 flex flex-col items-center text-center">
        <div className="w-20 h-20 rounded-full bg-[#EDFBD0] text-[#256600] flex items-center justify-center mb-5">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        </div>
        <h2 className="text-[22px] font-black text-[#3C3C3C] mb-2">
          {isMistakesMode
            ? 'Không còn từ nào hay sai!'
            : isRecentMode
            ? 'Chưa có từ vừa thêm nào'
            : isNewWordsMode
            ? 'Bạn đã thuộc hết từ mới!'
            : 'Chưa có từ nào cần ôn'}
        </h2>
        <p className="text-[15px] text-[#4A4A4A] font-semibold leading-relaxed mb-7">
          {isMistakesMode
            ? 'Tuyệt vời! Bạn đã nắm vững tất cả các từ từng trả lời sai.'
            : isRecentMode
            ? 'Hãy thêm từ mới trước để học dợt ngay lập tức nhé.'
            : isNewWordsMode
            ? 'Tất cả từ vựng của bạn đều đã lên cấp! Hãy thêm từ mới hoặc ôn tập hàng ngày.'
            : categoryId
            ? 'Thư mục này chưa có từ vựng đến hạn ôn tập.'
            : 'Bạn đã ôn hết từ vựng hôm nay rồi! Hãy thêm từ mới để tiếp tục nhé.'}
        </p>
        <div className="w-full flex flex-col gap-2.5">
          {!mode && !categoryId && allVocabs.length > 0 && (
            <DuoButton variant="blue" onClick={() => navigate('/practice?category=all')}>
              Ôn tập tất cả ({allVocabs.length} từ)
            </DuoButton>
          )}
          <DuoButton variant="primary" onClick={() => navigate(isMistakesMode ? '/practice' : '/add-word')}>
            {isMistakesMode ? 'Ôn tập hàng ngày' : 'Thêm từ mới ngay'}
          </DuoButton>
          <DuoButton variant="ghost" onClick={() => navigate('/')}>
            Về trang chủ
          </DuoButton>
        </div>
        </div>
      </div>
    );
  }

  if (isRecentMode || isNewWordsMode) {
    return (
      <CramDrill
        vocabList={vocabList}
        isRecentMode={isRecentMode}
        sessionKey={isNewWordsMode && categoryId ? `new_${categoryId}` : sessionKey}
        titleLabel={isRecentMode ? 'Học dợt từ vừa thêm' : 'Học dợt từ mới'}
      />
    );
  }

  if (isCompleted) {
    return (
      <div className="w-full max-w-[460px] mx-auto px-5 py-12 flex flex-col items-center text-center">
        <div className="w-20 h-20 rounded-full bg-[#EDFBD0] text-[#256600] flex items-center justify-center mb-4">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
            <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
            <path d="M4 22h16" />
            <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
            <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
            <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
          </svg>
        </div>
        <h2 className="text-[26px] font-black text-[#3C3C3C] mb-2">
          Hoàn thành phiên ôn tập!
        </h2>

        {syncing ? (
          <div className="flex flex-col items-center mt-4">
            <div className="w-8 h-8 rounded-full border-4 border-[#006BB3] border-t-transparent animate-spin mb-3" />
            <p className="text-[#525252] font-bold">Đang lưu kết quả...</p>
          </div>
        ) : (
          <>
            {!isFreePractice && (
              <div className="inline-flex items-center gap-4 bg-white border-2 border-[#E5E5E5] rounded-2xl px-6 py-3 my-4">
                <div className="text-center">
                  <div className={`text-[22px] font-black tabular-nums ${mistakes.size > 0 ? 'text-[#B71C1C]' : 'text-[#256600]'}`}>
                    {mistakes.size}
                  </div>
                  <div className="text-[12px] font-bold text-[#525252]">Số lỗi</div>
                </div>
                <div className="w-px h-8 bg-[#E5E5E5]" />
                <div className="text-center">
                  <div className="text-[22px] font-black text-[#005E9E] tabular-nums">
                    {vocabList.length}
                  </div>
                  <div className="text-[12px] font-bold text-[#525252]">Từ đã ôn</div>
                </div>
              </div>
            )}

            <p className="text-[15px] text-[#4A4A4A] font-semibold leading-relaxed mb-7">
              Trí nhớ của bạn đang ngày càng vững chắc. Hãy tiếp tục duy trì nhé!
            </p>

            <div className="flex flex-col gap-2.5 w-full max-w-[300px]">
              {mistakes.size > 0 && (
                <DuoButton
                  variant="danger"
                  onClick={() => {
                    if (isMistakesMode) {
                      const remaining = vocabList.filter((v) => mistakes.has(v.id));
                      startSession(remaining, allVocabs, true);
                    } else {
                      navigate('/practice?mode=mistakes');
                    }
                  }}
                >
                  Ôn lại {mistakes.size} từ vừa sai
                </DuoButton>
              )}
              <DuoButton variant="primary" onClick={() => startSession(vocabList, allVocabs, true)}>
                Luyện thêm vòng nữa
              </DuoButton>
              <DuoButton variant="ghost" onClick={() => navigate('/')}>
                Về trang chủ
              </DuoButton>
            </div>
          </>
        )}
      </div>
    );
  }

  const currentExercise = exercises[currentIndex];
  if (!currentExercise) return null;
  const currentVocab = currentExercise.vocab;
  const pct = exercises.length > 0 ? (currentIndex / exercises.length) * 100 : 0;

  return (
    <div className="w-full max-w-[600px] mx-auto px-4 md:px-6 py-5 pb-10">
      <CategoryBar />
      {/* Progress card */}
      <div className="mb-5">
        <div className="flex items-center justify-between gap-2 text-[13px] font-extrabold text-[#525252] mb-2">
          <span>
            {isMistakesMode
              ? 'Ôn lại từ hay sai'
              : isRecentMode
              ? 'Học dợt từ vừa thêm'
              : isNewWordsMode
              ? 'Học từ mới chưa thuộc'
              : isFreePractice
              ? 'Luyện tập thêm'
              : 'Ôn tập hàng ngày'}
          </span>
          <div className="flex items-center gap-2.5">
            <span className="tabular-nums">
              Câu {Math.min(currentIndex + 1, exercises.length)} / {exercises.length}
              {mistakes.size > 0 && (
                <span className="text-[#B71C1C] ml-2">· {mistakes.size} lỗi</span>
              )}
            </span>
            <button
              type="button"
              onClick={handleStartFresh}
              className="text-[12px] font-extrabold text-[#005E9E] hover:underline whitespace-nowrap"
            >
              Làm lại
            </button>
          </div>
        </div>
        <div className="h-3.5 bg-[#E5E5E5] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#2E7D00] rounded-full transition-all duration-500 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Active exercise card */}
      <div className={`bg-white border-2 border-[#E5E5E5] rounded-[22px] p-5 md:p-7 ${feedback === 'incorrect' ? 'animate-shake' : ''}`}>
        {currentExercise.type === 'quiz_en_to_vi' && (
          <QuizExercise
            vocab={currentVocab}
            options={options}
            label="Nghĩa của từ này là gì?"
            feedback={feedback}
            selectedId={selectedOption}
            onSelect={(opt) => {
              if (feedback) return;
              setSelectedOption(opt.id);
              submitAnswer(opt.id === currentVocab.id);
            }}
          />
        )}

        {currentExercise.type === 'quiz_listen' && (
          <ListenExercise
            vocab={currentVocab}
            options={options}
            feedback={feedback}
            selectedId={selectedOption}
            onSelect={(opt) => {
              if (feedback) return;
              setSelectedOption(opt.id);
              submitAnswer(opt.id === currentVocab.id);
            }}
          />
        )}

        {currentExercise.type === 'type_word' && (
          <TypeExercise
            vocab={currentVocab}
            feedback={feedback}
            onSubmit={(val) => {
              const correct = isTypedWordMatch(val, currentVocab.word);
              submitAnswer(correct);
            }}
          />
        )}

        {currentExercise.type === 'flashcard' && (
          <FlashcardExercise vocab={currentVocab} onAnswer={submitAnswer} />
        )}
      </div>
    </div>
  );
};

export default PracticePage;
