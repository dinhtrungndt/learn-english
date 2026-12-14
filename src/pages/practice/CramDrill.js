import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DuoButton from '../../components/ui/DuoButton';
import { recordStudySession } from '../../services/authService';
import {
  clearRecentWords,
  recordMistakeWord,
  removeMistakeWord,
} from '../../services/practiceStorage';
import { reviewVocabulary } from '../../services/vocabService';
import { playAudio, playFeedbackSound, stopAudio } from '../../utils/speech';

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
      className="duo-press w-13 h-13 w-[52px] h-[52px] rounded-full bg-[#006BB3] text-white shadow-[0_4px_12px_rgba(0,107,179,0.26)] hover:bg-[#005794] flex items-center justify-center"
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
 * 2-Stage First-Pass Drill ("Học dợt chép từ & ghi nhớ"):
 * Stage 1 ('copy'): Shows Word + IPA + Meaning + Example + Audio -> User copies/types the word to build muscle memory.
 * Stage 2 ('recall'): Hides English word, shows Meaning + Example -> User recalls & types from memory.
 *   - If WRONG: stays locked on screen showing the exact word + audio until user either re-types correctly OR clicks "Đã thuộc, từ tiếp theo".
 */
const CramDrill = ({ vocabList, isRecentMode, titleLabel }) => {
  const navigate = useNavigate();

  // Build 2-stage queue: Stage 1 (copy) for all words, then Stage 2 (recall) for all words
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [status, setStatus] = useState('idle'); // 'idle' | 'correct' | 'wrong_locked'
  const [mistakeIds, setMistakeIds] = useState(new Set());
  const [masteredIds, setMasteredIds] = useState(new Set());
  const [isDone, setIsDone] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const inputRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    const stage1 = vocabList.map((vocab) => ({ stage: 'copy', vocab }));
    const stage2 = [...vocabList]
      .sort(() => 0.5 - Math.random())
      .map((vocab) => ({ stage: 'recall', vocab }));
    const fullQueue = [...stage1, ...stage2];
    setQueue(fullQueue);
    setIndex(0);
    setTyped('');
    setStatus('idle');
    setMistakeIds(new Set());
    setMasteredIds(new Set());
    setIsDone(false);

    if (fullQueue[0]) {
      timerRef.current = setTimeout(() => playAudio(fullQueue[0].vocab.word), 200);
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      stopAudio();
    };
  }, [vocabList]);

  const currentItem = queue[index];

  const moveToNext = (updatedQueue = queue, updatedMastered = masteredIds, updatedMistakes = mistakeIds) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    stopAudio();

    const nextIdx = index + 1;
    if (nextIdx < updatedQueue.length) {
      setIndex(nextIdx);
      setTyped('');
      setStatus('idle');

      const nextItem = updatedQueue[nextIdx];
      if (nextItem.stage === 'copy') {
        timerRef.current = setTimeout(() => playAudio(nextItem.vocab.word), 180);
      }
      setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      finishDrill(updatedMastered, updatedMistakes);
    }
  };

  const finishDrill = async (finalMastered, finalMistakes) => {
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

    const cleanTyped = typed.trim().toLowerCase();
    const target = currentItem.vocab.word.trim().toLowerCase();
    if (!cleanTyped) return;

    const isExact = cleanTyped === target;

    if (isExact) {
      playFeedbackSound(true);
      playAudio(currentItem.vocab.word);

      const nextMastered = new Set(masteredIds);
      if (currentItem.stage === 'recall') {
        nextMastered.add(currentItem.vocab.id);
        setMasteredIds(nextMastered);
      }

      setStatus('correct');
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        moveToNext(queue, nextMastered, mistakeIds);
      }, 950);
    } else {
      // WRONG -> Lock screen! Show correct word, play audio, DO NOT auto-advance!
      playFeedbackSound(false);
      setTimeout(() => playAudio(currentItem.vocab.word), 220);

      const nextMistakes = new Set(mistakeIds);
      nextMistakes.add(currentItem.vocab.id);
      setMistakeIds(nextMistakes);
      recordMistakeWord(currentItem.vocab.id);

      // Re-queue this word in recall stage if not already re-queued at the end
      const lastItem = queue[queue.length - 1];
      if (
        currentItem.stage === 'recall' &&
        (!lastItem || lastItem.vocab.id !== currentItem.vocab.id || lastItem.stage !== 'recall')
      ) {
        setQueue((prev) => [...prev, { stage: 'recall', vocab: currentItem.vocab }]);
      }

      setStatus('wrong_locked');
      setTyped('');
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  };

  const handleManualConfirmMastered = () => {
    if (!currentItem) return;
    const nextMastered = new Set(masteredIds);
    nextMastered.add(currentItem.vocab.id);
    setMasteredIds(nextMastered);
    moveToNext(queue, nextMastered, mistakeIds);
  };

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
              Bạn đã hoàn thành cả 2 vòng (Chép từ ghi nhớ & Tự nhớ lại). Bây giờ bạn có thể ôn tập hoặc kiểm tra ngay!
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

  const { stage, vocab } = currentItem;
  const isCopyStage = stage === 'copy';
  const pct = queue.length > 0 ? Math.round((index / queue.length) * 100) : 0;

  return (
    <div className="w-full max-w-[600px] mx-auto px-4 md:px-6 py-5 pb-10">
      {/* Progress Header */}
      <div className="mb-5">
        <div className="flex items-center justify-between gap-2 text-[13px] font-extrabold text-[#525252] mb-2">
          <div className="flex items-center gap-2">
            <span>{titleLabel}</span>
            <span
              className={`text-[12px] font-extrabold px-2.5 py-0.5 rounded-full ${
                isCopyStage
                  ? 'bg-[#E8F6FD] text-[#005E9E]'
                  : 'bg-[#F5EEFF] text-[#6B21A8]'
              }`}
            >
              {isCopyStage ? 'Vòng 1: Chép từ' : 'Vòng 2: Nhớ & gõ lại'}
            </span>
          </div>
          <span className="tabular-nums">
            {index + 1} / {queue.length}
          </span>
        </div>
        <div className="h-3.5 bg-[#E5E5E5] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#2E7D00] rounded-full transition-all duration-400"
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
        {/* Stage 1 (Copy) OR Wrong Locked: Reveal full word + IPA + audio */}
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
              {status === 'wrong_locked' ? 'Đáp án đúng' : 'Học từ mới & chép lại'}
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
          /* Stage 2 (Recall): Hide English word, show Vietnamese meaning */
          <div className="w-full text-center flex flex-col items-center mb-5">
            <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#6B21A8] bg-[#F5EEFF] px-3 py-1 rounded-full mb-3">
              Tự nhớ lại từ tiếng Anh
            </span>
            <div className="w-full bg-[#F7F7F7] border-2 border-[#E5E5E5] rounded-[18px] p-5">
              <div className="text-[24px] md:text-[26px] font-black text-[#3C3C3C]">
                {vocab.meaning}
              </div>
              {vocab.example && (
                <div className="text-[14px] text-[#525252] italic mt-2">
                  "{vocab.example}"
                </div>
              )}
            </div>
          </div>
        )}

        {status === 'correct' && (
          <div
            role="status"
            className="w-full mb-4 px-4 py-3 rounded-2xl bg-[#EDFBD0] border-2 border-[#2E7D00] text-[#256600] text-[15px] font-black text-center animate-fade-in-down"
          >
            Chính xác!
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
                ? `Gõ lại từ "${vocab.word}" để nhớ...`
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
                  onClick={handleManualConfirmMastered}
                >
                  Đã thuộc, chuyển tiếp
                </DuoButton>
              )}
            </div>
          )}

          {isCopyStage && status === 'idle' && (
            <button
              type="button"
              onClick={handleManualConfirmMastered}
              className="text-[13px] font-bold text-[#525252] hover:text-[#256600] py-1 transition-colors"
            >
              Tôi đã thuộc từ này rồi, bỏ qua chép →
            </button>
          )}
        </form>
      </div>
    </div>
  );
};

export default CramDrill;
