import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import DuoButton from '../../components/ui/DuoButton';
import { getCategories } from '../../services/categoryService';
import {
  clearTestSession,
  loadTestSession,
  recordMistakeWord,
  saveTestSession,
} from '../../services/practiceStorage';
import { getAllVocabularies, matchCategory } from '../../services/vocabService';
import { playAudio, playFeedbackSound, prefetchAudio, stopAudio } from '../../utils/speech';
import { isTypedWordMatch } from '../../utils/wordMatch';

const SpeakerRow = ({ word }) => (
  <div className="flex items-center justify-center gap-3">
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        playAudio(word, 'normal');
      }}
      aria-label={`Nghe phát âm từ ${word}`}
      className="duo-press w-14 h-14 rounded-full bg-[#006BB3] text-white flex items-center justify-center shadow-[0_4px_12px_rgba(0,107,179,0.26)] hover:bg-[#005794]"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        playAudio(word, 'slow');
      }}
      className="w-10 h-10 rounded-full bg-[#E8F6FD] text-[#005E9E] font-extrabold text-[12px] hover:bg-[#D2EFFB] transition-colors"
    >
      0.5x
    </button>
  </div>
);

const TestPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const urlCategory = new URLSearchParams(location.search).get('category');

  const [allVocabs, setAllVocabs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState(urlCategory || null); // null = show category picker
  const [exercises, setExercises] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [mistakesList, setMistakesList] = useState([]);
  const [isCompleted, setIsCompleted] = useState(false);
  const [pendingResume, setPendingResume] = useState(null);
  const [loading, setLoading] = useState(true);

  const [options, setOptions] = useState([]);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [selectedOption, setSelectedOption] = useState(null);

  const timerRef = useRef(null);
  const audioTimerRef = useRef(null);
  const allVocabsRef = useRef([]);
  const typeInputRef = useRef(null);

  useEffect(() => {
    if (exercises[currentIndex]?.type === 'type_word' && !feedback && !isCompleted && !pendingResume) {
      const t = setTimeout(() => typeInputRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
  }, [currentIndex, exercises, feedback, isCompleted, pendingResume]);

  useEffect(() => {
    fetchData();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (audioTimerRef.current) clearTimeout(audioTimerRef.current);
      stopAudio();
    };
  }, [urlCategory]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [allData, cats] = await Promise.all([
        getAllVocabularies(),
        getCategories().catch(() => []),
      ]);
      setAllVocabs(allData);
      allVocabsRef.current = allData;
      setCategories(cats || []);

      if (urlCategory) {
        setActiveCategory(urlCategory);
        const saved = checkSavedTest(urlCategory, allData);
        if (saved) {
          setPendingResume(saved);
          return;
        }
        const filtered = allData.filter((v) => matchCategory(v, urlCategory));
        if (filtered.length > 0) {
          startTest(filtered, allData, urlCategory);
        } else {
          setExercises([]);
        }
      } else {
        setActiveCategory(null);
        setPendingResume(null);
        setExercises([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const countByCategory = useMemo(() => {
    const map = new Map();
    allVocabs.forEach((v) => {
      if (v.category_id !== null && v.category_id !== undefined) {
        const key = String(v.category_id).toLowerCase();
        map.set(key, (map.get(key) || 0) + 1);
      }
    });
    return map;
  }, [allVocabs]);

  const setupExercise = (index, exs, all = allVocabsRef.current) => {
    const ex = exs[index];
    if (!ex) return;
    if (audioTimerRef.current) clearTimeout(audioTimerRef.current);
    stopAudio();
    setTypedAnswer('');
    setFeedback(null);
    setSelectedOption(null);

    if (
      ex.type === 'quiz_en_to_vi' ||
      ex.type === 'quiz_vi_to_en' ||
      ex.type === 'quiz_listen'
    ) {
      const distractors = all
        .filter((v) => v.id !== ex.vocab.id)
        .sort(() => 0.5 - Math.random())
        .slice(0, 3);
      setOptions([ex.vocab, ...distractors].sort(() => 0.5 - Math.random()));
    }
    if (exs[index + 1]?.vocab?.word) prefetchAudio(exs[index + 1].vocab.word);
    if (exs[index + 2]?.vocab?.word) prefetchAudio(exs[index + 2].vocab.word);

    if (ex.type === 'quiz_en_to_vi' || ex.type === 'quiz_listen') {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => playAudio(ex.vocab.word), 150);
    }
  };

  const checkSavedTest = (catId, allPool = allVocabsRef.current) => {
    const saved = loadTestSession(catId);
    if (!saved || saved.currentIndex <= 0 || saved.currentIndex >= saved.exercises.length) {
      return null;
    }
    const vocabById = new Map(allPool.map((v) => [v.id, v]));
    const restoredExercises = saved.exercises
      .map((ex) => {
        const vocab = vocabById.get(ex.vocabId) || ex.vocab;
        return vocab ? { type: ex.type, vocab } : null;
      })
      .filter(Boolean);
    if (restoredExercises.length === 0 || saved.currentIndex >= restoredExercises.length) {
      return null;
    }
    return {
      catId,
      exercises: restoredExercises,
      currentIndex: saved.currentIndex,
      score: typeof saved.score === 'number' ? saved.score : 0,
      mistakeIds: Array.isArray(saved.mistakeIds) ? saved.mistakeIds : [],
    };
  };

  const persistTest = (catId, exs, nextIdx, nextScore, mistakes) => {
    saveTestSession(catId, {
      exercises: exs.map((e) => ({ type: e.type, vocabId: e.vocab.id, vocab: e.vocab })),
      currentIndex: nextIdx,
      score: nextScore,
      mistakeIds: mistakes.map((m) => m.id),
    });
  };

  const startTest = (targetData, allPool = allVocabsRef.current, catId = activeCategory) => {
    clearTestSession(catId);
    setPendingResume(null);
    setScore(0);
    setMistakesList([]);
    setIsCompleted(false);
    setCurrentIndex(0);

    // Unlimited: test ALL words in the selected category (not capped at 15)
    const testVocabs = [...targetData].sort(() => 0.5 - Math.random());
    const canQuiz = allPool.length >= 4;
    const types = canQuiz
      ? ['quiz_en_to_vi', 'quiz_vi_to_en', 'quiz_listen', 'type_word']
      : ['type_word'];

    const newExercises = testVocabs.map((vocab) => ({
      type: types[Math.floor(Math.random() * types.length)],
      vocab,
    }));

    setExercises(newExercises);
    persistTest(catId, newExercises, 0, 0, []);
    setupExercise(0, newExercises, allPool);
  };

  const handleSelectCategory = (catId) => {
    setActiveCategory(catId);
    const saved = checkSavedTest(catId, allVocabs);
    if (saved) {
      setPendingResume(saved);
      return;
    }
    const targetData =
      catId === 'all'
        ? allVocabs
        : allVocabs.filter((v) => matchCategory(v, catId));
    if (targetData.length > 0) {
      startTest(targetData, allVocabs, catId);
    } else {
      setExercises([]);
    }
  };

  const handleResumeTest = () => {
    if (!pendingResume) return;
    const vocabById = new Map(allVocabs.map((v) => [v.id, v]));
    const restoredMistakes = pendingResume.mistakeIds
      .map((id) => vocabById.get(id))
      .filter(Boolean);

    setExercises(pendingResume.exercises);
    setCurrentIndex(pendingResume.currentIndex);
    setScore(pendingResume.score);
    setMistakesList(restoredMistakes);
    setIsCompleted(false);
    const resumeIdx = pendingResume.currentIndex;
    const resumeExs = pendingResume.exercises;
    setPendingResume(null);
    setupExercise(resumeIdx, resumeExs, allVocabs);
  };

  const handleStartFreshTest = () => {
    const catId = pendingResume?.catId || activeCategory;
    clearTestSession(catId);
    setPendingResume(null);
    const targetData =
      catId === 'all'
        ? allVocabs
        : allVocabs.filter((v) => matchCategory(v, catId));
    if (targetData.length > 0) {
      startTest(targetData, allVocabs, catId);
    } else {
      setExercises([]);
    }
  };

  const submitAnswer = (isCorrect) => {
    const currentExercise = exercises[currentIndex];
    if (!currentExercise) return;

    setFeedback(isCorrect ? 'correct' : 'incorrect');
    playFeedbackSound(isCorrect);
    // Only read correct word aloud when user answered WRONG (never replay when correct so it doesn't overlap next word)
    if (!isCorrect && (currentExercise.type === 'type_word' || currentExercise.type === 'quiz_vi_to_en')) {
      if (audioTimerRef.current) clearTimeout(audioTimerRef.current);
      audioTimerRef.current = setTimeout(() => playAudio(currentExercise.vocab.word), 200);
    }

    const nextScore = isCorrect ? score + 1 : score;
    const nextMistakes = isCorrect ? mistakesList : [...mistakesList, currentExercise.vocab];

    if (isCorrect) {
      setScore(nextScore);
    } else {
      recordMistakeWord(currentExercise.vocab.id);
      setMistakesList(nextMistakes);
    }

    const nextIndex = currentIndex + 1;
    const currentExs = exercises;

    if (nextIndex < currentExs.length) {
      persistTest(activeCategory, currentExs, nextIndex, nextScore, nextMistakes);
    } else {
      clearTestSession(activeCategory);
    }

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (nextIndex < currentExs.length) {
        setCurrentIndex(nextIndex);
        setupExercise(nextIndex, currentExs, allVocabsRef.current);
      } else {
        clearTestSession(activeCategory);
        setIsCompleted(true);
      }
    }, isCorrect ? 800 : 2100);
  };

  const checkQuizAnswer = (option) => {
    if (feedback) return;
    setSelectedOption(option.id);
    submitAnswer(option.id === exercises[currentIndex].vocab.id);
  };

  const checkTypingAnswer = (e) => {
    e.preventDefault();
    if (feedback) return;
    submitAnswer(
      isTypedWordMatch(typedAnswer, exercises[currentIndex].vocab.word)
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[420px]">
        <div className="w-9 h-9 border-4 border-[#7E22CE] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Category Picker screen (when opened directly or user clicks "Đổi thư mục")
  if (!activeCategory) {
    return (
      <div className="w-full max-w-[760px] mx-auto px-4 md:px-6 py-5 pb-10 flex flex-col gap-5">
        <div className="bg-white border-2 border-[#E5E5E5] rounded-[22px] p-5">
          <h1 className="text-[22px] font-black text-[#3C3C3C]">
            Kiểm tra từ vựng
          </h1>
          <p className="text-[14px] font-semibold text-[#525252] mt-1">
            Chọn "Tất cả" hoặc một thư mục cụ thể để làm bài kiểm tra toàn bộ từ trong thư mục đó (không giới hạn số câu).
          </p>
        </div>

        {allVocabs.length === 0 ? (
          <div className="bg-white border-2 border-[#E5E5E5] rounded-[20px] p-8 text-center flex flex-col items-center">
            <p className="text-[16px] font-black text-[#3C3C3C] mb-2">
              Chưa có từ vựng nào
            </p>
            <p className="text-[14px] text-[#525252] font-semibold mb-5">
              Hãy thêm từ mới trước khi làm bài kiểm tra nhé.
            </p>
            <div className="w-full max-w-[220px]">
              <DuoButton variant="primary" onClick={() => navigate('/add-word')}>
                Thêm từ mới ngay
              </DuoButton>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {(() => {
              const allSaved = loadTestSession('all');
              const hasResume = allSaved && allSaved.currentIndex > 0;
              return (
                <button
                  type="button"
                  onClick={() => handleSelectCategory('all')}
                  className="text-left p-4 rounded-2xl border-2 border-[#E5E5E5] hover:border-[#7E22CE] bg-[#F5EEFF]/50 hover:bg-[#F5EEFF] transition-all flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[15px] font-black text-[#3C3C3C]">
                      Tất cả từ vựng
                    </div>
                    <div className="text-[12px] font-bold text-[#525252] tabular-nums mt-0.5">
                      {hasResume
                        ? `Đang làm câu ${allSaved.currentIndex + 1}/${allSaved.exercises.length}`
                        : `${allVocabs.length} từ`}
                    </div>
                  </div>
                  <span className="shrink-0 px-3 py-1.5 rounded-xl bg-[#7E22CE] text-white text-[12px] font-extrabold">
                    {hasResume ? 'Làm tiếp' : 'Kiểm tra'}
                  </span>
                </button>
              );
            })()}

            {categories.map((cat) => {
              const count = countByCategory.get(String(cat.id).toLowerCase()) || 0;
              const isEmpty = count === 0;
              const catSaved = !isEmpty ? loadTestSession(cat.id) : null;
              const hasResume = catSaved && catSaved.currentIndex > 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  disabled={isEmpty}
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`text-left p-4 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 ${
                    isEmpty
                      ? 'border-[#EEEEEE] bg-[#FAFAFA] opacity-55 cursor-not-allowed'
                      : 'border-[#E5E5E5] hover:border-[#7E22CE] bg-white hover:bg-[#F5EEFF]/40'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[15px] font-black text-[#3C3C3C] truncate">
                      {cat.name}
                    </div>
                    <div className="text-[12px] font-bold text-[#525252] tabular-nums mt-0.5">
                      {hasResume
                        ? `Đang làm câu ${catSaved.currentIndex + 1}/${catSaved.exercises.length}`
                        : `${count} từ`}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-3 py-1.5 rounded-xl text-[12px] font-extrabold ${
                      isEmpty
                        ? 'bg-[#E5E5E5] text-[#525252]'
                        : 'bg-[#7E22CE] text-white'
                    }`}
                  >
                    {isEmpty ? 'Trống' : hasResume ? 'Làm tiếp' : 'Bắt đầu'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (pendingResume) {
    const resumePct = Math.round(
      (pendingResume.currentIndex / pendingResume.exercises.length) * 100
    );
    return (
      <div className="w-full max-w-[460px] mx-auto px-5 py-12 flex flex-col items-center text-center">
        <div className="w-20 h-20 rounded-full bg-[#F5EEFF] text-[#6B21A8] flex items-center justify-center mb-5">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="5 3 19 12 5 21 5 3" />
          </svg>
        </div>
        <h2 className="text-[22px] font-black text-[#3C3C3C] mb-2">
          Tiếp tục bài kiểm tra dở?
        </h2>
        <p className="text-[15px] text-[#4A4A4A] font-semibold mb-5 leading-relaxed">
          Bạn đang làm đến câu{' '}
          <strong className="text-[#6B21A8] tabular-nums">
            {pendingResume.currentIndex + 1} / {pendingResume.exercises.length}
          </strong>{' '}
          ({resumePct}%) · Điểm hiện tại: <strong className="tabular-nums">{pendingResume.score}</strong>.
        </p>

        <div className="w-full h-3 bg-[#E5E5E5] rounded-full overflow-hidden mb-7">
          <div
            className="h-full bg-[#7E22CE] rounded-full transition-all"
            style={{ width: `${resumePct}%` }}
          />
        </div>

        <div className="w-full flex flex-col gap-2.5">
          <DuoButton
            variant="primary"
            onClick={handleResumeTest}
            className="!bg-[#7E22CE] !shadow-[0_4px_12px_rgba(126,34,206,0.28)] hover:!bg-[#6B21A8]"
          >
            Tiếp tục làm bài
          </DuoButton>
          <DuoButton variant="ghost" onClick={handleStartFreshTest}>
            Làm lại từ đầu
          </DuoButton>
          <DuoButton variant="ghost" onClick={() => { setPendingResume(null); setActiveCategory(null); }}>
            Chọn thư mục khác
          </DuoButton>
        </div>
      </div>
    );
  }

  if (exercises.length === 0) {
    return (
      <div className="w-full max-w-[460px] mx-auto px-5 py-12 flex flex-col items-center text-center">
        <div className="w-20 h-20 rounded-full bg-[#FFF3E0] text-[#9A4E00] flex items-center justify-center mb-5">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        </div>
        <h2 className="text-[22px] font-black text-[#3C3C3C] mb-2">
          Thư mục chưa có từ vựng
        </h2>
        <p className="text-[15px] text-[#4A4A4A] font-semibold mb-7 leading-relaxed">
          Thư mục này hiện chưa có từ vựng nào để tạo bài kiểm tra.
        </p>
        <div className="w-full flex flex-col gap-2.5">
          <DuoButton variant="primary" onClick={() => setActiveCategory(null)}>
            Chọn thư mục khác
          </DuoButton>
          <DuoButton variant="ghost" onClick={() => navigate('/add-word')}>
            Thêm từ mới ngay
          </DuoButton>
        </div>
      </div>
    );
  }

  if (isCompleted) {
    const isPerfect = score === exercises.length;
    const percentage = Math.round((score / exercises.length) * 100);
    const uniqueMistakes = Array.from(
      new Map(mistakesList.map((v) => [v.id, v])).values()
    );
    const currentList =
      activeCategory === 'all'
        ? allVocabs
        : allVocabs.filter((v) => matchCategory(v, activeCategory));

    return (
      <div className="w-full max-w-[540px] mx-auto px-4 md:px-6 py-8 pb-12 flex flex-col items-center">
        <div className="w-20 h-20 rounded-full bg-[#F5EEFF] text-[#6B21A8] flex items-center justify-center mb-4">
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
            <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
            <path d="M4 22h16" />
            <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
            <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
            <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
          </svg>
        </div>
        <h2 className="text-[26px] font-black text-[#3C3C3C] mb-5 text-center">
          {isPerfect
            ? 'Xuất sắc!'
            : percentage >= 80
            ? 'Rất tốt!'
            : percentage >= 50
            ? 'Khá ổn!'
            : 'Cố gắng thêm nhé!'}
        </h2>

        <div className="bg-white border-2 border-[#CE82FF]/50 w-full rounded-[22px] p-6 mb-6 flex flex-col items-center">
          <span className="text-[12px] font-extrabold text-[#6B21A8] uppercase tracking-wider mb-1">
            Điểm số của bạn
          </span>
          <span className="text-[48px] font-black text-[#6B21A8] leading-none tabular-nums">
            {score}
            <span className="text-[24px] text-[#6B21A8]/50">
              {' '}
              / {exercises.length}
            </span>
          </span>
          <span className="text-[14px] font-bold text-[#4A4A4A] mt-2 tabular-nums">
            Đạt {percentage}%
          </span>
        </div>

        {uniqueMistakes.length > 0 && (
          <div className="w-full mb-6">
            <h3 className="text-[16px] font-black text-[#3C3C3C] mb-3">
              Những từ cần xem lại ({uniqueMistakes.length})
            </h3>
            <div className="flex flex-col gap-2.5">
              {uniqueMistakes.map((vocab) => (
                <div
                  key={vocab.id}
                  className="bg-white border-2 border-[#E5E5E5] rounded-2xl p-4 flex justify-between items-center gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[16px] font-black text-[#3C3C3C]">
                      {vocab.word}
                    </div>
                    <div className="text-[14px] font-semibold text-[#4A4A4A]">
                      {vocab.meaning}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Nghe từ ${vocab.word}`}
                    onClick={() => playAudio(vocab.word)}
                    className="w-9 h-9 bg-[#E8F6FD] text-[#005E9E] rounded-xl flex items-center justify-center shrink-0 hover:bg-[#D2EFFB] transition-colors"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                      <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5 w-full">
          {uniqueMistakes.length > 0 && (
            <DuoButton
              variant="danger"
              onClick={() => navigate('/practice?mode=mistakes')}
            >
              Ôn lại {uniqueMistakes.length} từ làm sai
            </DuoButton>
          )}
          <DuoButton
            variant="primary"
            onClick={() => startTest(currentList, allVocabs)}
            className="!bg-[#7E22CE] !shadow-[0_4px_12px_rgba(126,34,206,0.28)] hover:!bg-[#6B21A8]"
          >
            Kiểm tra lại
          </DuoButton>
          <DuoButton variant="ghost" onClick={() => setActiveCategory(null)}>
            Chọn thư mục khác
          </DuoButton>
          <DuoButton variant="ghost" onClick={() => navigate('/')}>
            Về trang chủ
          </DuoButton>
        </div>
      </div>
    );
  }

  const currentExercise = exercises[currentIndex];
  if (!currentExercise) return null;
  const currentVocab = currentExercise.vocab;
  const progress = (currentIndex / exercises.length) * 100;

  const activeCatLabel =
    activeCategory === 'all'
      ? 'Tất cả'
      : categories.find((c) => matchCategory({ category_id: c.id }, activeCategory))?.name ||
        'Thư mục';

  const renderOptions = (isEnAnswer = false) => (
    <div className="w-full flex flex-col gap-2.5">
      {options.map((opt, idx) => {
        const isCorrect = opt.id === currentVocab.id;
        const isSelected = opt.id === selectedOption;
        let stateClass =
          'bg-white border-[#E5E5E5] text-[#3C3C3C] hover:border-[#7E22CE] hover:bg-[#FAF5FF]';
        let badgeClass = 'border-[#CFCFCF] text-[#525252]';
        let badgeLabel = ['A', 'B', 'C', 'D'][idx] || String(idx + 1);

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
            disabled={!!feedback}
            onClick={() => checkQuizAnswer(opt)}
            className={`w-full min-h-[56px] px-4 py-3 rounded-[14px] border-2 text-left text-[15px] md:text-[16px] font-bold flex items-center gap-3 transition-all ${stateClass}`}
          >
            <span
              className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-[12px] font-extrabold shrink-0 ${badgeClass}`}
            >
              {badgeLabel}
            </span>
            <span>{isEnAnswer ? opt.word : opt.meaning}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="w-full max-w-[600px] mx-auto px-4 md:px-6 py-5 pb-10">
      {/* Progress */}
      <div className="mb-5">
        <div className="flex items-center justify-between gap-2 text-[13px] font-extrabold mb-2">
          <div className="flex items-center gap-2">
            <span className="text-[#6B21A8] tabular-nums">
              Câu {currentIndex + 1} / {exercises.length}
            </span>
            <span className="text-[12px] font-bold px-2 py-0.5 rounded-full bg-[#F5EEFF] text-[#6B21A8]">
              {activeCatLabel}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[#555555] tabular-nums">Điểm: {score}</span>
            <button
              type="button"
              onClick={() => {
                stopAudio();
                setActiveCategory(null);
              }}
              className="text-[12px] font-extrabold text-[#005E9E] hover:underline"
            >
              Đổi thư mục
            </button>
          </div>
        </div>
        <div className="w-full h-3.5 bg-[#E5E5E5] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#7E22CE] transition-all duration-500 ease-out rounded-full"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Card */}
      <div
        className={`bg-white border-2 border-[#E5E5E5] rounded-[22px] p-5 md:p-7 flex flex-col items-center ${
          feedback === 'incorrect' ? 'animate-shake' : ''
        }`}
      >
        {feedback && (
          <div
            role="status"
            className={`w-full mb-5 px-4 py-3 rounded-2xl border-2 text-[14px] font-extrabold animate-fade-in-down ${
              feedback === 'correct'
                ? 'bg-[#EDFBD0] border-[#2E7D00] text-[#357D00]'
                : 'bg-[#FFF0F0] border-[#C62828] text-[#B91C1C]'
            }`}
          >
            {feedback === 'correct'
              ? 'Chính xác!'
              : `Đáp án đúng: ${
                  currentExercise.type === 'quiz_vi_to_en' ||
                  currentExercise.type === 'type_word'
                    ? currentVocab.word
                    : currentVocab.meaning
                }`}
          </div>
        )}

        {currentExercise.type === 'quiz_en_to_vi' && (
          <>
            <p className="text-[15px] font-extrabold text-[#525252] mb-3">
              Chọn nghĩa Tiếng Việt
            </p>
            <h2 className="text-[32px] md:text-[36px] font-black text-[#3C3C3C] mb-4 text-center">
              {currentVocab.word}
            </h2>
            <div className="mb-6">
              <SpeakerRow word={currentVocab.word} />
            </div>
            {renderOptions(false)}
          </>
        )}

        {currentExercise.type === 'quiz_vi_to_en' && (
          <>
            <p className="text-[15px] font-extrabold text-[#525252] mb-3">
              Chọn từ Tiếng Anh
            </p>
            <h2 className="text-[26px] md:text-[28px] font-black text-[#3C3C3C] mb-6 text-center">
              {currentVocab.meaning}
            </h2>
            {renderOptions(true)}
          </>
        )}

        {currentExercise.type === 'quiz_listen' && (
          <>
            <p className="text-[15px] font-extrabold text-[#525252] mb-5">
              Nghe và chọn nghĩa đúng
            </p>
            <div className="w-full bg-[#F7F7F7] border-2 border-[#E5E5E5] rounded-[18px] py-6 mb-6 flex justify-center">
              <SpeakerRow word={currentVocab.word} />
            </div>
            {renderOptions(false)}
          </>
        )}

        {currentExercise.type === 'type_word' && (
          <>
            <p className="text-[15px] font-extrabold text-[#525252] mb-4">
              Viết lại từ này bằng tiếng Anh
            </p>
            <div className="w-full bg-[#F7F7F7] border-2 border-[#E5E5E5] rounded-[18px] p-5 mb-5 text-center">
              <span className="text-[24px] font-black text-[#3C3C3C]">
                {currentVocab.meaning}
              </span>
            </div>
            <form onSubmit={checkTypingAnswer} className="w-full flex flex-col gap-3.5">
              <input
                ref={typeInputRef}
                type="text"
                autoFocus
                autoComplete="off"
                autoCapitalize="none"
                placeholder="Gõ từ tiếng Anh..."
                value={typedAnswer}
                onChange={(e) => setTypedAnswer(e.target.value)}
                disabled={!!feedback}
                className={`w-full h-[58px] border-2 rounded-[14px] px-4 text-[20px] font-extrabold text-center outline-none transition-colors ${
                  feedback === 'correct'
                    ? 'bg-[#EDFBD0] border-[#2E7D00] text-[#357D00]'
                    : feedback === 'incorrect'
                    ? 'bg-[#FFF0F0] border-[#C62828] text-[#B91C1C]'
                    : 'bg-[#F7F7F7] border-[#E5E5E5] text-[#3C3C3C] focus:border-[#7E22CE] focus:bg-white'
                }`}
              />
              {!feedback && (
                <DuoButton
                  type="submit"
                  variant="primary"
                  className="!bg-[#7E22CE] !shadow-[0_4px_12px_rgba(126,34,206,0.28)] hover:!bg-[#6B21A8]"
                >
                  Kiểm tra
                </DuoButton>
              )}
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default TestPage;
