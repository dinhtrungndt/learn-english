import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DuoButton from '../../components/ui/DuoButton';
import { recordStudySession } from '../../services/authService';
import {
  clearCramSession,
  clearRecentWords,
  loadCramSession,
  recordMistakeWord,
  removeMistakeWord,
  saveCramSession,
} from '../../services/practiceStorage';
import { reviewVocabulary } from '../../services/vocabService';
import { playAudio, playFeedbackSound, prefetchAudio, stopAudio } from '../../utils/speech';
import { isTypedWordMatch } from '../../utils/wordMatch';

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
      className="duo-press w-[52px] h-[52px] rounded-full bg-[#006BB3] text-white shadow-[0_4px_12px_rgba(0,107,179,0.26)] hover:bg-[#005794] flex items-center justify-center"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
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

/**
 * First-Pass Cram Drill ("Học dợt chép từ & ghi nhớ"):
 * - Mode 'word' (Default): Master ONE word at a time!
 *     1) Copy N times (2x / 3x / 5x) while seeing Word + IPA + Meaning + Audio.
 *     2) Immediately Recall & type from memory (word hidden).
 *     3) If wrong -> locks screen showing exact word + audio until user re-types or confirms "Đã thuộc".
 * - Mode 'round': Copy all words first, then recall all words.
 */
const CramDrill = ({ vocabList, isRecentMode, sessionKey = 'cram', titleLabel }) => {
  const navigate = useNavigate();

  const [drillMode, setDrillMode] = useState('word'); // 'word' | 'round'
  const [repeatCount, setRepeatCount] = useState(3); // 1 | 2 | 3 | 5

  // Shared queue of steps: { stage: 'copy' | 'recall', copyStep?: number, vocab }
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [status, setStatus] = useState('idle'); // 'idle' | 'correct' | 'wrong_locked'
  const [mistakeIds, setMistakeIds] = useState(new Set());
  const [masteredIds, setMasteredIds] = useState(new Set());
  const [pendingResume, setPendingResume] = useState(null);
  const [isDone, setIsDone] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const inputRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    if (status !== 'correct' && !pendingResume && !isDone && queue.length > 0) {
      const t = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
  }, [index, status, pendingResume, isDone, queue.length]);

  const buildQueue = (mode, repeats) => {
    if (mode === 'word') {
      const steps = [];
      vocabList.forEach((vocab) => {
        for (let r = 1; r <= repeats; r++) {
          steps.push({ stage: 'copy', copyStep: r, totalCopies: repeats, vocab });
        }
        steps.push({ stage: 'recall', vocab });
      });
      return steps;
    }
    const stage1 = vocabList.map((vocab) => ({
      stage: 'copy',
      copyStep: 1,
      totalCopies: 1,
      vocab,
    }));
    const stage2 = [...vocabList]
      .sort(() => 0.5 - Math.random())
      .map((vocab) => ({ stage: 'recall', vocab }));
    return [...stage1, ...stage2];
  };

  const persistCram = (q, nextIdx, modeVal, repeatVal, mIds, mastIds) => {
    if (!q || nextIdx >= q.length) return;
    saveCramSession(sessionKey, {
      queue: q.map((item) => ({
        stage: item.stage,
        copyStep: item.copyStep,
        totalCopies: item.totalCopies,
        vocabId: item.vocab.id,
        vocab: item.vocab,
      })),
      index: nextIdx,
      drillMode: modeVal,
      repeatCount: repeatVal,
      mistakeIds: Array.from(mIds),
      masteredIds: Array.from(mastIds),
    });
  };

  const startFreshSession = (modeVal = drillMode, repeatVal = repeatCount) => {
    clearCramSession(sessionKey);
    setPendingResume(null);
    const fullQueue = buildQueue(modeVal, repeatVal);
    setQueue(fullQueue);
    setIndex(0);
    setTyped('');
    setStatus('idle');
    setMistakeIds(new Set());
    setMasteredIds(new Set());
    setIsDone(false);

    if (fullQueue[0]) {
      persistCram(fullQueue, 0, modeVal, repeatVal, new Set(), new Set());
      if (fullQueue[1]?.vocab?.word) prefetchAudio(fullQueue[1].vocab.word);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => playAudio(fullQueue[0].vocab.word), 150);
    }
  };

  useEffect(() => {
    const saved = loadCramSession(sessionKey);
    if (saved && saved.index > 0 && saved.index < saved.queue.length) {
      const vocabById = new Map(vocabList.map((v) => [v.id, v]));
      const restoredQueue = saved.queue
        .map((item) => {
          const vocab = vocabById.get(item.vocabId) || item.vocab;
          return vocab
            ? {
                stage: item.stage,
                copyStep: item.copyStep,
                totalCopies: item.totalCopies,
                vocab,
              }
            : null;
        })
        .filter(Boolean);

      if (restoredQueue.length > 0 && saved.index < restoredQueue.length) {
        setPendingResume({
          queue: restoredQueue,
          index: saved.index,
          drillMode: saved.drillMode || 'word',
          repeatCount: saved.repeatCount || 3,
          mistakeIds: Array.isArray(saved.mistakeIds) ? saved.mistakeIds : [],
          masteredIds: Array.isArray(saved.masteredIds) ? saved.masteredIds : [],
        });
        return () => {
          if (timerRef.current) clearTimeout(timerRef.current);
          stopAudio();
        };
      }
    }

    startFreshSession(drillMode, repeatCount);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      stopAudio();
    };
  }, [vocabList, sessionKey]);

  const handleModeSwitch = (newMode) => {
    if (newMode === drillMode) return;
    setDrillMode(newMode);
    startFreshSession(newMode, repeatCount);
  };

  const handleResumeSession = () => {
    if (!pendingResume) return;
    setDrillMode(pendingResume.drillMode);
    setRepeatCount(pendingResume.repeatCount);
    setQueue(pendingResume.queue);
    setIndex(pendingResume.index);
    setMistakeIds(new Set(pendingResume.mistakeIds));
    setMasteredIds(new Set(pendingResume.masteredIds));
    setTyped('');
    setStatus('idle');
    setIsDone(false);

    const targetItem = pendingResume.queue[pendingResume.index];
    setPendingResume(null);
    if (targetItem?.stage === 'copy') {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => playAudio(targetItem.vocab.word), 200);
    }
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  const handleRepeatChange = (newRepeat) => {
    setRepeatCount(newRepeat);
    if (drillMode !== 'word' || isDone || !queue[index]) return;

    const activeVocabId = queue[index].vocab.id;
    const activeVocabIdx = vocabList.findIndex((v) => v.id === activeVocabId);
    if (activeVocabIdx < 0) return;

    // Preserve completed steps before current word, and rebuild from current word onward
    const prefix = [];
    for (let i = 0; i < index; i++) {
      if (queue[i].vocab.id !== activeVocabId) {
        prefix.push(queue[i]);
      } else {
        break;
      }
    }

    const tail = [];
    for (let w = activeVocabIdx; w < vocabList.length; w++) {
      const v = vocabList[w];
      for (let r = 1; r <= newRepeat; r++) {
        tail.push({ stage: 'copy', copyStep: r, totalCopies: newRepeat, vocab: v });
      }
      tail.push({ stage: 'recall', vocab: v });
    }

    const updatedQueue = [...prefix, ...tail];
    setQueue(updatedQueue);
    setIndex(prefix.length);
    setTyped('');
    setStatus('idle');
    persistCram(updatedQueue, prefix.length, drillMode, newRepeat, mistakeIds, masteredIds);
  };

  const currentItem = queue[index];

  const moveToNext = (
    updatedQueue = queue,
    updatedMastered = masteredIds,
    updatedMistakes = mistakeIds,
    jumpIndex = index + 1
  ) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    stopAudio();

    if (jumpIndex < updatedQueue.length) {
      setIndex(jumpIndex);
      setTyped('');
      setStatus('idle');
      persistCram(updatedQueue, jumpIndex, drillMode, repeatCount, updatedMistakes, updatedMastered);

      const nextItem = updatedQueue[jumpIndex];
      // Prefetch upcoming word so audio never stalls
      const upcoming = updatedQueue.find(
        (it, i) => i > jumpIndex && it.vocab.id !== nextItem.vocab.id
      );
      if (upcoming?.vocab?.word) prefetchAudio(upcoming.vocab.word);

      // Play audio at the start of every copy step (1/3, 2/3, 3/3)
      if (nextItem.stage === 'copy') {
        timerRef.current = setTimeout(() => playAudio(nextItem.vocab.word), 150);
      }
      setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      finishDrill(updatedMastered, updatedMistakes);
    }
  };

  const finishDrill = async (finalMastered, finalMistakes) => {
    clearCramSession(sessionKey);
    stopAudio();
    if (isRecentMode) {
      clearRecentWords();
    }
    setIsDone(true);

    vocabList.forEach((v) => {
      if (finalMistakes.has(v.id) && !finalMastered.has(v.id)) {
        recordMistakeWord(v.id);
      } else {
        removeMistakeWord(v.id);
      }
    });

    try {
      setSyncing(true);
      await Promise.all(
        vocabList.map((v) => reviewVocabulary(v.id, !finalMistakes.has(v.id)))
      );
      await recordStudySession();
    } catch (err) {
      console.error('Lỗi đồng bộ học dợt:', err);
    } finally {
      setSyncing(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!currentItem) return;

    if (!typed.trim()) return;

    const isExact = isTypedWordMatch(typed, currentItem.vocab.word);

    if (isExact) {
      // Correct -> crisp chime only (no duplicate replay that overlaps with the next step)
      playFeedbackSound(true);

      const nextMastered = new Set(masteredIds);
      if (currentItem.stage === 'recall') {
        nextMastered.add(currentItem.vocab.id);
        setMasteredIds(nextMastered);
      }

      setStatus('correct');
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        moveToNext(queue, nextMastered, mistakeIds, index + 1);
      }, 600);
    } else {
      // WRONG -> Lock screen! Show correct word, play audio, DO NOT auto-advance!
      playFeedbackSound(false);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => playAudio(currentItem.vocab.word), 180);

      const nextMistakes = new Set(mistakeIds);
      nextMistakes.add(currentItem.vocab.id);
      setMistakeIds(nextMistakes);
      recordMistakeWord(currentItem.vocab.id);

      // In 'round' mode, push failed recall to end; in 'word' mode, user stays on this word until mastered
      if (drillMode === 'round' && currentItem.stage === 'recall') {
        const lastItem = queue[queue.length - 1];
        if (
          !lastItem ||
          lastItem.vocab.id !== currentItem.vocab.id ||
          lastItem.stage !== 'recall'
        ) {
          setQueue((prev) => [...prev, { stage: 'recall', vocab: currentItem.vocab }]);
        }
      }

      setStatus('wrong_locked');
      setTyped('');
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  };

  // Skip remaining copy steps for current word and jump directly to next word (or recall)
  const handleSkipCurrentWord = () => {
    if (!currentItem) return;
    const currentWordId = currentItem.vocab.id;
    const nextMastered = new Set(masteredIds);
    nextMastered.add(currentWordId);
    setMasteredIds(nextMastered);

    if (drillMode === 'word') {
      let nextWordIdx = index + 1;
      while (
        nextWordIdx < queue.length &&
        queue[nextWordIdx].vocab.id === currentWordId
      ) {
        nextWordIdx++;
      }
      moveToNext(queue, nextMastered, mistakeIds, nextWordIdx);
    } else {
      moveToNext(queue, nextMastered, mistakeIds, index + 1);
    }
  };

  if (pendingResume) {
    const resumePct = Math.round(
      (pendingResume.index / pendingResume.queue.length) * 100
    );
    const activeVocab = pendingResume.queue[pendingResume.index]?.vocab;
    const wordPos = activeVocab
      ? vocabList.findIndex((v) => v.id === activeVocab.id) + 1
      : 1;
    return (
      <div className="w-full max-w-[460px] mx-auto px-5 py-12 flex flex-col items-center text-center">
        <div className="w-20 h-20 rounded-full bg-[#EDFBD0] text-[#256600] flex items-center justify-center mb-5">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="5 3 19 12 5 21 5 3" />
          </svg>
        </div>
        <h2 className="text-[22px] font-black text-[#3C3C3C] mb-2">
          Tiếp tục phiên học dợt dở?
        </h2>
        <p className="text-[15px] text-[#4A4A4A] font-semibold mb-5 leading-relaxed">
          Bạn đang dợt đến{' '}
          <strong className="text-[#256600] tabular-nums">
            Từ {wordPos} / {vocabList.length}
          </strong>{' '}
          ({resumePct}% tiến độ).
        </p>

        <div className="w-full h-3 bg-[#E5E5E5] rounded-full overflow-hidden mb-7">
          <div
            className="h-full bg-[#2E7D00] rounded-full transition-all"
            style={{ width: `${resumePct}%` }}
          />
        </div>

        <div className="w-full flex flex-col gap-2.5">
          <DuoButton variant="primary" onClick={handleResumeSession}>
            Tiếp tục học dợt
          </DuoButton>
          <DuoButton variant="ghost" onClick={() => startFreshSession(drillMode, repeatCount)}>
            Học lại từ đầu
          </DuoButton>
        </div>
      </div>
    );
  }

  if (isDone) {
    return (
      <div className="w-full max-w-[480px] mx-auto px-5 py-12 flex flex-col items-center text-center">
        <div className="w-20 h-20 rounded-full bg-[#EDFBD0] text-[#256600] flex items-center justify-center mb-4">
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        </div>
        <h2 className="text-[26px] font-black text-[#3C3C3C] mb-2">
          Đã học dợt xong {vocabList.length} từ!
        </h2>

        {syncing ? (
          <div className="flex flex-col items-center mt-4">
            <div className="w-8 h-8 rounded-full border-4 border-[#006BB3] border-t-transparent animate-spin mb-3" />
            <p className="text-[#525252] font-bold">Đang lưu tiến độ...</p>
          </div>
        ) : (
          <>
            <p className="text-[15px] text-[#4A4A4A] font-semibold leading-relaxed mb-7">
              Bạn đã hoàn thành luyện chép và tự nhớ lại từng từ. Bây giờ bạn có thể vào Ôn tập hoặc Kiểm tra!
            </p>
            <div className="flex flex-col gap-2.5 w-full max-w-[300px]">
              <DuoButton variant="primary" onClick={() => navigate('/practice')}>
                Vào Ôn tập tổng hợp
              </DuoButton>
              <DuoButton variant="blue" onClick={() => navigate('/test')}>
                Làm bài Kiểm tra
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

  if (!currentItem) return null;

  const { stage, copyStep, totalCopies, vocab } = currentItem;
  const isCopyStage = stage === 'copy';
  const pct = queue.length > 0 ? Math.round((index / queue.length) * 100) : 0;

  // Word index out of total words for 'word' mode
  const wordOrder =
    vocabList.findIndex((v) => v.id === vocab.id) + 1;

  return (
    <div className="w-full max-w-[600px] mx-auto px-4 md:px-6 py-5 pb-10">
      {/* Mode & Repeat Controls */}
      <div className="bg-white border-2 border-[#E5E5E5] rounded-2xl p-3 mb-4 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleModeSwitch('word')}
            className={`px-3 py-1.5 rounded-xl text-[12px] font-extrabold transition-colors ${
              drillMode === 'word'
                ? 'bg-[#2E7D00] text-white'
                : 'bg-[#F5F5F5] text-[#4A4A4A] hover:bg-[#EAEAEA]'
            }`}
          >
            Từng từ một
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('round')}
            className={`px-3 py-1.5 rounded-xl text-[12px] font-extrabold transition-colors ${
              drillMode === 'round'
                ? 'bg-[#2E7D00] text-white'
                : 'bg-[#F5F5F5] text-[#4A4A4A] hover:bg-[#EAEAEA]'
            }`}
          >
            Cả vòng
          </button>
        </div>

        {drillMode === 'word' && (
          <div className="flex items-center gap-1">
            <span className="text-[12px] font-bold text-[#525252] mr-1">Chép:</span>
            {[1, 2, 3, 5].map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => handleRepeatChange(cnt)}
                className={`px-2.5 py-1 rounded-lg text-[12px] font-extrabold tabular-nums transition-colors ${
                  repeatCount === cnt
                    ? 'bg-[#E8F6FD] text-[#005E9E] border border-[#006BB3]/40'
                    : 'text-[#525252] hover:bg-[#F5F5F5]'
                }`}
              >
                {cnt}×
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Progress Header */}
      <div className="mb-4">
        <div className="flex items-center justify-between gap-2 text-[13px] font-extrabold text-[#525252] mb-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span>{titleLabel}</span>
            <span
              className={`text-[12px] font-extrabold px-2.5 py-0.5 rounded-full ${
                isCopyStage
                  ? 'bg-[#E8F6FD] text-[#005E9E]'
                  : 'bg-[#F5EEFF] text-[#6B21A8]'
              }`}
            >
              {isCopyStage
                ? drillMode === 'word'
                  ? `Chép lần ${copyStep}/${totalCopies}`
                  : 'Vòng 1: Chép từ'
                : 'Tự nhớ & gõ lại'}
            </span>
          </div>
          <span className="tabular-nums shrink-0">
            Từ {wordOrder} / {vocabList.length}
          </span>
        </div>
        <div className="h-3 bg-[#E5E5E5] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#2E7D00] rounded-full transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Main Drill Card */}
      <div
        className={`bg-white border-2 rounded-[22px] p-5 md:p-7 flex flex-col items-center ${
          status === 'wrong_locked'
            ? 'border-[#C62828] animate-shake'
            : status === 'correct'
            ? 'border-[#2E7D00]'
            : 'border-[#E5E5E5]'
        }`}
      >
        {/* Copy step dots when repeating a single word */}
        {drillMode === 'word' && (
          <div className="flex items-center gap-1.5 mb-4" aria-label="Tiến độ lặp từ hiện tại">
            {Array.from({ length: repeatCount }).map((_, idx) => {
              const stepNum = idx + 1;
              const done = !isCopyStage || stepNum < copyStep;
              const active = isCopyStage && stepNum === copyStep;
              return (
                <span
                  key={stepNum}
                  className={`h-2 rounded-full transition-all ${
                    done
                      ? 'w-6 bg-[#2E7D00]'
                      : active
                      ? 'w-8 bg-[#006BB3]'
                      : 'w-4 bg-[#E5E5E5]'
                  }`}
                />
              );
            })}
            <span
              className={`h-2 rounded-full transition-all ${
                !isCopyStage ? 'w-8 bg-[#7E22CE]' : 'w-4 bg-[#E5E5E5]'
              }`}
            />
          </div>
        )}

        {/* Stage Copy OR Wrong Locked: Reveal full word + IPA + audio */}
        {(isCopyStage || status === 'wrong_locked') ? (
          <div className="w-full text-center flex flex-col items-center mb-5">
            {status === 'wrong_locked' && (
              <div
                role="alert"
                className="w-full mb-4 px-4 py-3 rounded-2xl bg-[#FFF0F0] border-2 border-[#C62828] text-[#B71C1C] text-[14px] font-extrabold"
              >
                Chưa đúng! Hãy xem kỹ từ đúng bên dưới, chép lại hoặc bấm "Đã thuộc" để chuyển tiếp.
              </div>
            )}

            <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#005E9E] bg-[#E8F6FD] px-3 py-1 rounded-full mb-3">
              {status === 'wrong_locked'
                ? 'Đáp án đúng'
                : `Chép từ (${copyStep}/${totalCopies})`}
            </span>

            <h2 className="text-[34px] md:text-[40px] font-black text-[#3C3C3C] leading-tight">
              {vocab.word}
            </h2>
            {vocab.phonetic && (
              <span className="text-[14px] font-bold text-[#005E9E] mt-1">
                {vocab.phonetic}
              </span>
            )}
            <p className="text-[18px] font-extrabold text-[#256600] mt-2">
              {vocab.meaning}
            </p>
            {vocab.example && (
              <p className="text-[13px] font-semibold text-[#525252] italic mt-2 bg-[#F7F7F7] px-4 py-2 rounded-xl border border-[#E5E5E5]">
                "{vocab.example}"
              </p>
            )}
            <div className="mt-4">
              <SpeakerRow word={vocab.word} />
            </div>
          </div>
        ) : (
          /* Recall step: Hide English word, test memory */
          <div className="w-full text-center flex flex-col items-center mb-5">
            <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#6B21A8] bg-[#F5EEFF] px-3 py-1 rounded-full mb-3">
              Kiểm tra nhớ từ (không nhìn)
            </span>
            <div className="w-full bg-[#F7F7F7] border-2 border-[#E5E5E5] rounded-[18px] p-5">
              <div className="text-[24px] md:text-[26px] font-black text-[#3C3C3C]">
                {vocab.meaning}
              </div>
            </div>
          </div>
        )}

        {status === 'correct' && (
          <div
            role="status"
            className="w-full mb-4 px-4 py-2.5 rounded-2xl bg-[#EDFBD0] border-2 border-[#2E7D00] text-[#256600] text-[15px] font-black text-center animate-fade-in-down"
          >
            {isCopyStage ? 'Tốt! Tiếp tục...' : 'Đã thuộc từ này!'}
          </div>
        )}

        {/* Typing / Copying Form */}
        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-3">
          <input
            ref={inputRef}
            type="text"
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            disabled={status === 'correct'}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={
              status === 'wrong_locked'
                ? `Chép lại từ "${vocab.word}"...`
                : isCopyStage
                ? `Gõ lại từ "${vocab.word}" (${copyStep}/${totalCopies})...`
                : 'Nhập từ tiếng Anh...'
            }
            className={`w-full h-[58px] rounded-[14px] border-2 px-4 text-[20px] font-extrabold text-center outline-none transition-colors ${
              status === 'correct'
                ? 'border-[#2E7D00] bg-[#EDFBD0] text-[#256600]'
                : status === 'wrong_locked'
                ? 'border-[#C62828] bg-[#FFF0F0] text-[#3C3C3C] focus:bg-white'
                : 'border-[#E5E5E5] bg-[#F7F7F7] text-[#3C3C3C] focus:border-[#006BB3] focus:bg-white'
            }`}
          />

          {status !== 'correct' && (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <DuoButton type="submit" variant="blue" className="flex-1">
                {status === 'wrong_locked' ? 'Kiểm tra lại' : 'Kiểm tra'}
              </DuoButton>

              {status === 'wrong_locked' && (
                <DuoButton
                  type="button"
                  variant="primary"
                  className="flex-1"
                  onClick={handleSkipCurrentWord}
                >
                  Đã thuộc, sang từ tiếp
                </DuoButton>
              )}
            </div>
          )}

          {isCopyStage && status === 'idle' && (
            <button
              type="button"
              onClick={handleSkipCurrentWord}
              className="text-[13px] font-bold text-[#525252] hover:text-[#256600] py-1 transition-colors"
            >
              Tôi đã thuộc từ này rồi, sang từ tiếp →
            </button>
          )}
        </form>
      </div>
    </div>
  );
};

export default CramDrill;
