import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import DuoButton from '../../components/ui/DuoButton';
import {
  cleanWordToken,
  estimateReadingMinutes,
  estimateWordCount,
  getStoryById,
  lookupEnglishWord,
} from '../../services/storyService';
import { addVocabulary } from '../../services/vocabService';
import { playAudio, prefetchAudio, stopAudio } from '../../utils/speech';

const SPEED_OPTIONS = [
  { key: 'slow', label: '0.7x' },
  { key: 'normal', label: '1x' },
  { key: 'fast', label: '1.3x' },
];

const splitIntoSentences = (paragraph) => {
  const matches = paragraph.match(/[^.!?]+[.!?]+["”’)]*|[^.!?]+$/g);
  return matches ? matches.map((s) => s.trim()).filter(Boolean) : [paragraph];
};

const StoryReader = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const story = useMemo(() => getStoryById(id), [id]);

  // Parse paragraphs & flat sentence list for audio playback
  const { paragraphs, allSentences } = useMemo(() => {
    if (!story) return { paragraphs: [], allSentences: [] };
    const rawParas = story.content
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    const flat = [];
    const parsedParas = rawParas.map((p) => {
      const sents = splitIntoSentences(p).map((text) => {
        const index = flat.length;
        flat.push(text);
        return { index, text };
      });
      return sents;
    });
    return { paragraphs: parsedParas, allSentences: flat };
  }, [story]);

  // Reading preferences
  const [fontSize, setFontSize] = useState(19);
  const [showSummary, setShowSummary] = useState(false);

  // Word lookup state
  const [selectedToken, setSelectedToken] = useState(null); // { word, sentence }
  const [lookupData, setLookupData] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | error

  // Sentence-by-sentence audio player state
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState(-1);
  const [speed, setSpeed] = useState('normal');
  const playingRef = useRef(false);
  const speedRef = useRef('normal');
  const runTokenRef = useRef(0);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    return () => {
      playingRef.current = false;
      runTokenRef.current += 1;
      stopAudio();
    };
  }, []);

  const stopReading = () => {
    playingRef.current = false;
    runTokenRef.current += 1;
    setIsPlaying(false);
    stopAudio();
  };

  const playFromSentence = async (startIdx) => {
    if (allSentences.length === 0) return;
    const clampedStart = Math.max(0, Math.min(startIdx, allSentences.length - 1));

    stopAudio();
    runTokenRef.current += 1;
    const myRun = runTokenRef.current;
    playingRef.current = true;
    setIsPlaying(true);

    for (let i = clampedStart; i < allSentences.length; i++) {
      if (!playingRef.current || myRun !== runTokenRef.current) break;
      setActiveSentenceIdx(i);

      // Scroll current sentence gently into view on long stories
      const el = document.getElementById(`story-sent-${i}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }

      if (i + 1 < allSentences.length) {
        prefetchAudio(allSentences[i + 1], speedRef.current, 'en-US');
      }

      try {
        await playAudio(allSentences[i], speedRef.current, 'en-US');
      } catch {
        // continue gracefully
      }

      if (!playingRef.current || myRun !== runTokenRef.current) break;
      // Short natural pause between sentences
      await new Promise((r) => setTimeout(r, 260));
    }

    if (myRun === runTokenRef.current) {
      playingRef.current = false;
      setIsPlaying(false);
      setActiveSentenceIdx(-1);
    }
  };

  const togglePlayPause = () => {
    if (isPlaying) {
      stopReading();
    } else {
      playFromSentence(activeSentenceIdx >= 0 ? activeSentenceIdx : 0);
    }
  };

  const handleWordClick = async (rawToken, sentenceText) => {
    const cleaned = cleanWordToken(rawToken);
    if (!cleaned) return;

    // Pause story reading so the single-word pronunciation is clear
    if (isPlaying) {
      stopReading();
    }

    setSelectedToken({ word: cleaned, sentence: sentenceText });
    setLookupData(null);
    setLookupLoading(true);
    setSaveState('idle');

    // Pronounce the tapped word immediately
    playAudio(cleaned, speedRef.current, 'en-US');

    try {
      const data = await lookupEnglishWord(cleaned);
      setLookupData(data);
    } catch {
      setLookupData({ word: cleaned, meaningVi: '' });
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSaveWord = async () => {
    if (!selectedToken || saveState === 'saving' || saveState === 'saved') return;
    const meaning = lookupData?.meaningVi || lookupData?.definitionEn || '';
    if (!meaning) {
      setSaveState('error');
      return;
    }
    setSaveState('saving');
    try {
      await addVocabulary({
        word: selectedToken.word,
        meaning,
        example: selectedToken.sentence.slice(0, 200),
        category_id: null,
      });
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  };

  if (!story) {
    return (
      <div className="w-full max-w-[480px] mx-auto px-5 py-14 text-center flex flex-col items-center">
        <h2 className="text-[22px] font-black text-[#3C3C3C] mb-2">
          Không tìm thấy truyện
        </h2>
        <p className="text-[14px] font-semibold text-[#525252] mb-6">
          Câu chuyện này có thể đã bị xóa hoặc đường dẫn không đúng.
        </p>
        <div className="w-full max-w-[220px]">
          <DuoButton variant="primary" onClick={() => navigate('/stories')}>
            Quay lại kho truyện
          </DuoButton>
        </div>
      </div>
    );
  }

  const wordCount = estimateWordCount(story.content);
  const readMins = estimateReadingMinutes(story.content);
  const progressPct =
    activeSentenceIdx >= 0 && allSentences.length > 0
      ? Math.round(((activeSentenceIdx + 1) / allSentences.length) * 100)
      : 0;

  return (
    <div className="h-full flex flex-col">
      {/* Scrollable reading area */}
      <div className="flex-1 overflow-y-auto px-4 md:px-6 pt-5 pb-6">
        <div className="w-full max-w-[740px] mx-auto flex flex-col gap-5">
          {/* Story Title & Controls */}
          <div className="bg-white border-2 border-[#E5E5E5] rounded-[22px] p-5 md:p-6">
            <div className="flex items-center gap-2 flex-wrap mb-2.5">
              <span className="text-[12px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#EDFBD0] text-[#256600]">
                {story.level}
              </span>
              <span className="text-[12px] font-bold px-2.5 py-0.5 rounded-full bg-[#F5F5F5] text-[#4A4A4A]">
                {story.category}
              </span>
              <span className="text-[12px] font-bold text-[#525252] tabular-nums ml-auto">
                {wordCount} từ · ~{readMins} phút
              </span>
            </div>

            <h1 className="text-[24px] md:text-[28px] font-black text-[#3C3C3C] leading-tight">
              {story.title}
            </h1>
            {story.subtitle && (
              <p className="text-[15px] font-bold text-[#525252] mt-1">
                {story.subtitle}
              </p>
            )}

            {/* Toolbar */}
            <div className="flex items-center justify-between gap-3 flex-wrap pt-4 mt-4 border-t border-[#EEEEEE]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Giảm cỡ chữ"
                  onClick={() => setFontSize((s) => Math.max(15, s - 2))}
                  className="px-3 h-9 rounded-xl border-2 border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-[13px] font-extrabold text-[#3C3C3C]"
                >
                  A-
                </button>
                <span className="text-[12px] font-bold text-[#525252] w-10 text-center tabular-nums">
                  {fontSize}px
                </span>
                <button
                  type="button"
                  aria-label="Tăng cỡ chữ"
                  onClick={() => setFontSize((s) => Math.min(28, s + 2))}
                  className="px-3 h-9 rounded-xl border-2 border-[#E5E5E5] bg-white hover:bg-[#F5F5F5] text-[13px] font-extrabold text-[#3C3C3C]"
                >
                  A+
                </button>
              </div>

              {story.summaryVi && (
                <button
                  type="button"
                  onClick={() => setShowSummary((v) => !v)}
                  className={`px-3.5 h-9 rounded-xl text-[13px] font-extrabold border-2 transition-colors ${
                    showSummary
                      ? 'bg-[#E8F6FD] border-[#006BB3] text-[#005E9E]'
                      : 'bg-white border-[#E5E5E5] text-[#4A4A4A] hover:bg-[#F5F5F5]'
                  }`}
                >
                  {showSummary ? 'Ẩn tóm tắt Việt' : 'Xem tóm tắt Việt'}
                </button>
              )}
            </div>

            {showSummary && story.summaryVi && (
              <div className="mt-4 p-4 rounded-2xl bg-[#E8F6FD] border border-[#006BB3]/25 text-[14px] font-semibold text-[#004A7C] leading-relaxed animate-fade-in-down">
                {story.summaryVi}
              </div>
            )}
          </div>

          {/* Interactive hint */}
          <p className="text-[13px] font-bold text-[#525252] px-1">
            Mẹo: Chạm vào bất kỳ từ tiếng Anh nào để dịch tiếng Việt, nghe IPA và lưu vào từ vựng.
          </p>

          {/* Story Body with clickable words */}
          <article
            className="bg-white border-2 border-[#E5E5E5] rounded-[22px] p-5 md:p-8 flex flex-col gap-5 text-[#2E2E2E]"
            style={{ fontSize: `${fontSize}px`, lineHeight: 1.85 }}
          >
            {paragraphs.map((sentences, pIdx) => (
              <p key={pIdx} className="m-0">
                {sentences.map(({ index, text }) => {
                  const isActiveSent = index === activeSentenceIdx;
                  const tokens = text.split(/(\s+)/);

                  return (
                    <span
                      key={index}
                      id={`story-sent-${index}`}
                      className={`rounded-lg px-1 -mx-1 transition-colors duration-200 ${
                        isActiveSent ? 'bg-[#E8F6FD] text-[#003F6B]' : ''
                      }`}
                    >
                      {tokens.map((tok, tIdx) => {
                        if (/^\s+$/.test(tok)) return <span key={tIdx}>{tok}</span>;
                        const clean = cleanWordToken(tok);
                        if (!clean) return <span key={tIdx}>{tok}</span>;
                        const isSelected =
                          selectedToken &&
                          selectedToken.word.toLowerCase() === clean.toLowerCase() &&
                          selectedToken.sentence === text;

                        return (
                          <button
                            key={tIdx}
                            type="button"
                            onClick={() => handleWordClick(tok, text)}
                            className={`inline p-0 m-0 border-0 bg-transparent font-semibold cursor-pointer rounded-md transition-colors align-baseline ${
                              isSelected
                                ? 'bg-[#FFC800] text-[#3B2600] px-0.5'
                                : 'hover:bg-[#EDFBD0] hover:text-[#256600]'
                            }`}
                            style={{ font: 'inherit', lineHeight: 'inherit' }}
                          >
                            {tok}
                          </button>
                        );
                      })}{' '}
                    </span>
                  );
                })}
              </p>
            ))}
          </article>
        </div>
      </div>

      {/* Word Lookup Popover / Bottom Sheet */}
      {selectedToken && (
        <div
          role="dialog"
          aria-label={`Tra từ ${selectedToken.word}`}
          className="shrink-0 bg-white border-t-2 border-[#006BB3] px-4 md:px-6 py-4 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] animate-slide-up"
        >
          <div className="w-full max-w-[740px] mx-auto flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-[22px] font-black text-[#3C3C3C]">
                    {selectedToken.word}
                  </h3>
                  <button
                    type="button"
                    aria-label={`Nghe phát âm ${selectedToken.word}`}
                    onClick={() => playAudio(selectedToken.word, speedRef.current, 'en-US')}
                    className="w-9 h-9 rounded-xl bg-[#006BB3] text-white hover:bg-[#005794] flex items-center justify-center transition-colors shrink-0"
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                      <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  </button>
                  {lookupData?.phonetic && (
                    <span className="text-[14px] font-bold text-[#005E9E] bg-[#E8F6FD] px-2.5 py-0.5 rounded-lg">
                      {lookupData.phonetic}
                    </span>
                  )}
                  {lookupData?.partOfSpeech && (
                    <span className="text-[12px] font-bold text-[#525252] bg-[#F5F5F5] px-2 py-0.5 rounded-lg">
                      {lookupData.partOfSpeech}
                    </span>
                  )}
                </div>

                {lookupLoading ? (
                  <p className="text-[14px] font-bold text-[#525252] mt-1.5">
                    Đang tra nghĩa tiếng Việt...
                  </p>
                ) : (
                  <>
                    <p className="text-[17px] font-extrabold text-[#256600] mt-1">
                      {lookupData?.meaningVi || 'Chưa tìm thấy nghĩa tiếng Việt'}
                    </p>
                    {lookupData?.definitionEn && (
                      <p className="text-[13px] font-semibold text-[#525252] mt-0.5 leading-snug">
                        {lookupData.definitionEn}
                      </p>
                    )}
                  </>
                )}
              </div>

              <button
                type="button"
                aria-label="Đóng khung tra từ"
                onClick={() => setSelectedToken(null)}
                className="w-8 h-8 rounded-full bg-[#F5F5F5] text-[#525252] hover:bg-[#E5E5E5] flex items-center justify-center shrink-0"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {!lookupLoading && (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSaveWord}
                  disabled={saveState === 'saving' || saveState === 'saved'}
                  className={`duo-press px-4 h-[40px] rounded-xl text-[13px] font-extrabold transition-colors ${
                    saveState === 'saved'
                      ? 'bg-[#EDFBD0] text-[#256600] border border-[#2E7D00]/40'
                      : saveState === 'error'
                      ? 'bg-[#FFF0F0] text-[#B71C1C] border border-[#C62828]/40'
                      : 'bg-[#2E7D00] text-white hover:bg-[#246300]'
                  }`}
                >
                  {saveState === 'saving'
                    ? 'Đang lưu...'
                    : saveState === 'saved'
                    ? 'Đã lưu vào từ vựng'
                    : saveState === 'error'
                    ? 'Thử lưu lại'
                    : '+ Lưu vào từ vựng'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Docked Story Audio Player */}
      <div className="shrink-0 bg-white border-t-2 border-[#E5E5E5] px-4 md:px-6 py-3">
        <div className="w-full max-w-[740px] mx-auto flex flex-col gap-2">
          {progressPct > 0 && (
            <div className="h-1.5 bg-[#E5E5E5] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#006BB3] rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            {/* Transport controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Câu trước"
                disabled={allSentences.length === 0}
                onClick={() =>
                  playFromSentence(Math.max(0, (activeSentenceIdx < 0 ? 0 : activeSentenceIdx) - 1))
                }
                className="w-9 h-9 rounded-xl bg-[#F5F5F5] hover:bg-[#E8E8E8] text-[#3C3C3C] flex items-center justify-center transition-colors"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="19 20 9 12 19 4 19 20" />
                  <rect x="5" y="4" width="2.5" height="16" rx="1" />
                </svg>
              </button>

              <button
                type="button"
                aria-label={isPlaying ? 'Tạm dừng đọc truyện' : 'Nghe đọc cả truyện'}
                onClick={togglePlayPause}
                className="duo-press h-10 px-4 rounded-xl bg-[#006BB3] hover:bg-[#005794] text-white text-[13px] font-extrabold flex items-center gap-2 shadow-[0_3px_10px_rgba(0,107,179,0.25)]"
              >
                {isPlaying ? (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <rect x="6" y="4" width="4" height="16" rx="1" />
                      <rect x="14" y="4" width="4" height="16" rx="1" />
                    </svg>
                    Tạm dừng
                  </>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                    Nghe truyện
                  </>
                )}
              </button>

              <button
                type="button"
                aria-label="Câu tiếp theo"
                disabled={allSentences.length === 0}
                onClick={() =>
                  playFromSentence(
                    Math.min(allSentences.length - 1, (activeSentenceIdx < 0 ? 0 : activeSentenceIdx) + 1)
                  )
                }
                className="w-9 h-9 rounded-xl bg-[#F5F5F5] hover:bg-[#E8E8E8] text-[#3C3C3C] flex items-center justify-center transition-colors"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="5 4 15 12 5 20 5 4" />
                  <rect x="16.5" y="4" width="2.5" height="16" rx="1" />
                </svg>
              </button>
            </div>

            {/* Speed selector */}
            <div className="flex items-center gap-1">
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSpeed(opt.key)}
                  className={`px-2.5 h-8 rounded-lg text-[12px] font-extrabold transition-colors tabular-nums ${
                    speed === opt.key
                      ? 'bg-[#E8F6FD] text-[#005E9E] border border-[#006BB3]/40'
                      : 'text-[#525252] hover:bg-[#F5F5F5]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StoryReader;
