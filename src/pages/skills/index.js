import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DuoButton from '../../components/ui/DuoButton';
import { getCategories } from '../../services/categoryService';
import {
  addSkillSelectionHistory,
  deleteSkillSelectionHistory,
  getSkillMistakeIds,
  getSkillSelectionHistory,
  saveSkillCustomWordIds,
  setActiveSkillBatchId,
} from '../../services/practiceStorage';
import { getAllVocabularies, matchCategory } from '../../services/vocabService';

export const SKILLS = [
  {
    id: 'reading',
    name: 'Đọc (Reading)',
    shortName: 'Đọc',
    desc: 'Nhận diện mặt chữ, đọc hiểu nghĩa và ngữ cảnh câu ví dụ.',
    accent: '#256600',
    bg: '#EDFBD0',
    border: '#B6E076',
    btnClass: 'bg-[#2E7D00] hover:bg-[#246300]',
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </svg>
    ),
  },
  {
    id: 'writing',
    name: 'Viết (Writing)',
    shortName: 'Viết',
    desc: 'Nhớ chính tả, gõ lại đúng từ tiếng Anh từ nghĩa tiếng Việt.',
    accent: '#005E9E',
    bg: '#E8F6FD',
    border: '#9BD4F7',
    btnClass: 'bg-[#006BB3] hover:bg-[#005794]',
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
      </svg>
    ),
  },
  {
    id: 'listening',
    name: 'Nghe (Listening)',
    shortName: 'Nghe',
    desc: 'Nghe phát âm chuẩn bản xứ và chọn nhanh nghĩa đúng.',
    accent: '#6B21A8',
    bg: '#F5EEFF',
    border: '#D6B4FC',
    btnClass: 'bg-[#7E22CE] hover:bg-[#6B21A8]',
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
        <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
      </svg>
    ),
  },
  {
    id: 'speaking',
    name: 'Nói (Speaking)',
    shortName: 'Nói',
    desc: 'Luyện phát âm qua micro và kiểm tra độ chuẩn giọng nói.',
    accent: '#9A4E00',
    bg: '#FFF3E0',
    border: '#F7C98B',
    btnClass: 'bg-[#B45309] hover:bg-[#92400E]',
    icon: (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" y1="19" x2="12" y2="23" />
        <line x1="8" y1="23" x2="16" y2="23" />
      </svg>
    ),
  },
];

const getIsoDate = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatDateLabel = (iso) => {
  if (!iso) return '';
  if (iso === getIsoDate(0)) return 'Hôm nay';
  if (iso === getIsoDate(-1)) return 'Hôm qua';
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

const SkillsPage = () => {
  const navigate = useNavigate();
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [pickMode, setPickMode] = useState('category'); // 'category' | 'custom' | 'history'

  // Custom word picker state
  const [customCatFilter, setCustomCatFilter] = useState('all');
  const [customSearch, setCustomSearch] = useState('');
  const [selectedWordIds, setSelectedWordIds] = useState(new Set());
  const [batchLabel, setBatchLabel] = useState('');
  const [rangeStartIdx, setRangeStartIdx] = useState(0);
  const [rangeEndIdx, setRangeEndIdx] = useState(0);

  // History state
  const [historyList, setHistoryList] = useState([]);
  const [historyDateFilter, setHistoryDateFilter] = useState('today'); // 'today' | 'all' | 'YYYY-MM-DD'

  const [categories, setCategories] = useState([]);
  const [vocabs, setVocabs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncTick, setSyncTick] = useState(0);

  useEffect(() => {
    Promise.all([getCategories(), getAllVocabularies()])
      .then(([cats, vocabList]) => {
        const catArr = cats || [];
        setCategories(catArr);
        setVocabs(vocabList || []);
        if (catArr.length > 0) {
          setRangeStartIdx(0);
          setRangeEndIdx(Math.min(catArr.length - 1, 1));
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));

    const handleSynced = () => {
      setSyncTick((t) => t + 1);
      getCategories().then((cats) => setCategories(cats || [])).catch(() => {});
    };
    window.addEventListener('le-state-synced', handleSynced);
    return () => window.removeEventListener('le-state-synced', handleSynced);
  }, []);

  useEffect(() => {
    if (selectedSkill) {
      setHistoryList(getSkillSelectionHistory(selectedSkill.id));
    }
  }, [selectedSkill, syncTick]);

  const countByCategory = useMemo(() => {
    const map = new Map();
    vocabs.forEach((v) => {
      const key = v.category_id ? String(v.category_id).toLowerCase() : '__none__';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [vocabs]);

  const vocabById = useMemo(() => new Map(vocabs.map((v) => [v.id, v])), [vocabs]);

  const skillMistakeIdSet = useMemo(() => {
    if (!selectedSkill) return new Set();
    return new Set(getSkillMistakeIds(selectedSkill.id));
  }, [selectedSkill, syncTick]);

  const mistakeCount = useMemo(() => {
    if (skillMistakeIdSet.size === 0 || vocabs.length === 0) return 0;
    return vocabs.filter((v) => skillMistakeIdSet.has(v.id)).length;
  }, [skillMistakeIdSet, vocabs]);

  const selectedMistakeIds = useMemo(
    () => Array.from(selectedWordIds).filter((id) => skillMistakeIdSet.has(id)),
    [selectedWordIds, skillMistakeIdSet]
  );

  const filteredCustomVocabs = useMemo(() => {
    const q = customSearch.trim().toLowerCase();
    return vocabs.filter((v) => {
      const catOk = matchCategory(v, customCatFilter);
      const qOk =
        !q ||
        v.word?.toLowerCase().includes(q) ||
        v.meaning?.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [vocabs, customCatFilter, customSearch]);

  const toggleWordId = (id) => {
    setSelectedWordIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedWordIds((prev) => {
      const next = new Set(prev);
      filteredCustomVocabs.forEach((v) => next.add(v.id));
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedWordIds(new Set());
    setBatchLabel('');
  };

  const applyCategoryRange = () => {
    if (categories.length === 0) return;
    const start = Math.min(rangeStartIdx, rangeEndIdx);
    const end = Math.max(rangeStartIdx, rangeEndIdx);
    const sliceCats = categories.slice(start, end + 1);
    const nextIds = new Set(selectedWordIds);
    vocabs.forEach((v) => {
      if (sliceCats.some((c) => matchCategory(v, c.id))) {
        nextIds.add(v.id);
      }
    });
    setSelectedWordIds(nextIds);
    if (!batchLabel.trim() && sliceCats.length > 0) {
      const autoName =
        sliceCats.length === 1
          ? sliceCats[0].name
          : `${sliceCats[0].name} → ${sliceCats[sliceCats.length - 1].name}`;
      setBatchLabel(autoName);
    }
  };

  const startSkillPractice = (categoryId) => {
    if (!selectedSkill) return;
    const params = new URLSearchParams({ skill: selectedSkill.id });

    if (categoryId === '__mistakes__') {
      setActiveSkillBatchId(selectedSkill.id, null);
      params.set('mode', 'mistakes');
    } else if (categoryId === '__custom__') {
      const ids = Array.from(selectedWordIds);
      if (ids.length === 0) return;
      saveSkillCustomWordIds(selectedSkill.id, ids);
      const entry = addSkillSelectionHistory(selectedSkill.id, {
        label: batchLabel.trim() || `Bộ tự chọn (${ids.length} từ)`,
        wordIds: ids,
      });
      if (entry) {
        setHistoryList(getSkillSelectionHistory(selectedSkill.id));
      }
      params.set('mode', 'custom');
    } else if (categoryId === '__custom_mistakes__') {
      if (selectedMistakeIds.length === 0) return;
      setActiveSkillBatchId(selectedSkill.id, null);
      saveSkillCustomWordIds(selectedSkill.id, selectedMistakeIds);
      params.set('mode', 'custom');
    } else if (categoryId && categoryId !== 'all') {
      setActiveSkillBatchId(selectedSkill.id, null);
      params.set('category', categoryId);
    } else {
      setActiveSkillBatchId(selectedSkill.id, null);
    }

    navigate(`/skills/practice?${params.toString()}`);
  };

  const launchHistoryBatch = (batch, onlyWrong = false) => {
    if (!selectedSkill) return;
    const rawIds = onlyWrong ? batch.wrongIds || [] : batch.wordIds || [];
    const validIds = rawIds.filter((id) => vocabById.has(id));
    if (validIds.length === 0) return;
    setActiveSkillBatchId(selectedSkill.id, batch.id);
    saveSkillCustomWordIds(selectedSkill.id, validIds);
    navigate(`/skills/practice?skill=${selectedSkill.id}&mode=custom`);
  };

  const handleDeleteHistory = (batchId) => {
    if (!selectedSkill) return;
    deleteSkillSelectionHistory(selectedSkill.id, batchId);
    setHistoryList(getSkillSelectionHistory(selectedSkill.id));
  };

  const availableDates = useMemo(() => {
    const set = new Set(historyList.map((b) => b.date).filter(Boolean));
    return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
  }, [historyList]);

  const filteredHistory = useMemo(() => {
    const today = getIsoDate(0);
    if (historyDateFilter === 'all') return historyList;
    if (historyDateFilter === 'today') {
      return historyList.filter((b) => b.date === today);
    }
    return historyList.filter((b) => b.date === historyDateFilter);
  }, [historyList, historyDateFilter]);

  return (
    <div className="w-full max-w-[960px] mx-auto px-4 md:px-6 py-5 pb-10 flex flex-col gap-5">
      {/* Header */}
      <div className="bg-white border-2 border-[#E5E5E5] rounded-[22px] p-5">
        <h1 className="text-[22px] font-black text-[#3C3C3C]">
          Luyện 4 kỹ năng
        </h1>
        <p className="text-[14px] font-semibold text-[#525252] mt-1">
          Chọn một kỹ năng bên dưới, sau đó học theo thư mục, chọn từng từ / dải Unit cụ thể, hoặc mở lại danh sách đã chọn theo ngày.
        </p>
      </div>

      {/* Step 1: 4 Skill Cards */}
      <section aria-label="Danh sách 4 kỹ năng">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {SKILLS.map((skill) => {
            const isSelected = selectedSkill?.id === skill.id;
            return (
              <button
                key={skill.id}
                type="button"
                onClick={() => setSelectedSkill(skill)}
                className={`text-left bg-white rounded-[20px] p-5 border-2 transition-all flex items-start gap-4 ${
                  isSelected
                    ? 'shadow-[0_6px_18px_rgba(0,0,0,0.08)]'
                    : 'border-[#E5E5E5] hover:border-[#CFCFCF]'
                }`}
                style={
                  isSelected
                    ? { borderColor: skill.accent, backgroundColor: '#FFFFFF' }
                    : undefined
                }
              >
                <div
                  className="w-[52px] h-[52px] rounded-2xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: skill.bg, color: skill.accent }}
                >
                  {skill.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[17px] font-black text-[#3C3C3C]">
                      {skill.name}
                    </h2>
                    {isSelected && (
                      <span
                        className="text-[12px] font-extrabold px-2.5 py-0.5 rounded-full shrink-0"
                        style={{ backgroundColor: skill.bg, color: skill.accent }}
                      >
                        Đang chọn
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] font-semibold text-[#525252] mt-1 leading-relaxed">
                    {skill.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Category / Custom / Dated History Picker */}
      {selectedSkill && (
        <section
          aria-label="Chọn nội dung học"
          className="bg-white border-2 rounded-[22px] p-5 flex flex-col gap-4 animate-fade-in-up"
          style={{ borderColor: selectedSkill.border }}
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: selectedSkill.bg, color: selectedSkill.accent }}
              >
                {selectedSkill.icon}
              </div>
              <div>
                <h2 className="text-[18px] font-black text-[#3C3C3C]">
                  Chọn từ để luyện {selectedSkill.shortName}
                </h2>
                <p className="text-[13px] font-semibold text-[#525252]">
                  Chọn theo thư mục, chọn từng từ / dải Unit, hoặc luyện lại bộ từ đã chọn theo ngày.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedSkill(null)}
              className="text-[13px] font-extrabold text-[#525252] hover:text-[#3C3C3C] px-3 py-1.5 rounded-xl bg-[#F5F5F5]"
            >
              Đổi kỹ năng
            </button>
          </div>

          {loading ? (
            <div className="flex justify-center py-8">
              <div className="w-8 h-8 rounded-full border-4 border-[#006BB3] border-t-transparent animate-spin" />
            </div>
          ) : vocabs.length === 0 ? (
            <div className="bg-[#F7F7F7] rounded-2xl p-6 text-center flex flex-col items-center gap-3">
              <p className="text-[15px] font-bold text-[#3C3C3C]">
                Bạn chưa có từ vựng nào để luyện tập.
              </p>
              <div className="w-full max-w-[220px]">
                <DuoButton variant="primary" onClick={() => navigate('/add-word')}>
                  Thêm từ mới ngay
                </DuoButton>
              </div>
            </div>
          ) : (
            <>
              {/* 3 Mode Tabs */}
              <div className="flex items-center gap-2 border-b border-[#EEEEEE] pb-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => setPickMode('category')}
                  className={`px-3.5 py-2 rounded-xl text-[13px] font-extrabold transition-colors ${
                    pickMode === 'category'
                      ? `text-white ${selectedSkill.btnClass}`
                      : 'bg-[#F5F5F5] text-[#4A4A4A] hover:bg-[#EAEAEA]'
                  }`}
                >
                  Theo thư mục
                </button>
                <button
                  type="button"
                  onClick={() => setPickMode('custom')}
                  className={`px-3.5 py-2 rounded-xl text-[13px] font-extrabold transition-colors ${
                    pickMode === 'custom'
                      ? `text-white ${selectedSkill.btnClass}`
                      : 'bg-[#F5F5F5] text-[#4A4A4A] hover:bg-[#EAEAEA]'
                  }`}
                >
                  Chọn từ cụ thể {selectedWordIds.size > 0 ? `(${selectedWordIds.size})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setPickMode('history')}
                  className={`px-3.5 py-2 rounded-xl text-[13px] font-extrabold transition-colors ${
                    pickMode === 'history'
                      ? `text-white ${selectedSkill.btnClass}`
                      : 'bg-[#F5F5F5] text-[#4A4A4A] hover:bg-[#EAEAEA]'
                  }`}
                >
                  Đã chọn theo ngày {historyList.length > 0 ? `(${historyList.length})` : ''}
                </button>
              </div>

              {/* TAB 1: Theo thư mục */}
              {pickMode === 'category' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {mistakeCount > 0 && (
                    <button
                      type="button"
                      onClick={() => startSkillPractice('__mistakes__')}
                      className="text-left p-4 rounded-2xl border-2 border-[#C62828]/40 hover:border-[#C62828] bg-[#FFF0F0] transition-all flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[15px] font-black text-[#B71C1C]">
                          Từ hay sai
                        </div>
                        <div className="text-[12px] font-bold text-[#B71C1C]/90 tabular-nums mt-0.5">
                          {mistakeCount} từ cần luyện lại
                        </div>
                      </div>
                      <span className="shrink-0 px-3 py-1.5 rounded-xl bg-[#C62828] text-white text-[12px] font-extrabold">
                        Ôn ngay
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => startSkillPractice('all')}
                    className="text-left p-4 rounded-2xl border-2 border-[#E5E5E5] hover:border-[#006BB3] bg-[#F7F7F7] hover:bg-[#E8F6FD]/60 transition-all flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-[15px] font-black text-[#3C3C3C]">
                        Tất cả từ vựng
                      </div>
                      <div className="text-[12px] font-bold text-[#525252] tabular-nums mt-0.5">
                        {vocabs.length} từ
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-3 py-1.5 rounded-xl text-white text-[12px] font-extrabold ${selectedSkill.btnClass}`}
                    >
                      Bắt đầu
                    </span>
                  </button>

                  {categories.map((cat) => {
                    const count = countByCategory.get(String(cat.id).toLowerCase()) || 0;
                    const isEmpty = count === 0;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        disabled={isEmpty}
                        onClick={() => startSkillPractice(cat.id)}
                        className={`text-left p-4 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 ${
                          isEmpty
                            ? 'border-[#EEEEEE] bg-[#FAFAFA] opacity-55 cursor-not-allowed'
                            : 'border-[#E5E5E5] hover:border-[#006BB3] bg-white hover:bg-[#E8F6FD]/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[15px] font-black text-[#3C3C3C] truncate">
                            {cat.name}
                          </div>
                          <div className="text-[12px] font-bold text-[#525252] tabular-nums mt-0.5">
                            {count} từ
                          </div>
                        </div>
                        <span
                          className={`shrink-0 px-3 py-1.5 rounded-xl text-[12px] font-extrabold ${
                            isEmpty
                              ? 'bg-[#E5E5E5] text-[#525252]'
                              : `text-white ${selectedSkill.btnClass}`
                          }`}
                        >
                          {isEmpty ? 'Trống' : 'Học'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* TAB 2: Chọn từ cụ thể + Chọn dải Unit/Thư mục */}
              {pickMode === 'custom' && (
                <div className="flex flex-col gap-3">
                  {/* Quick Unit / Category Range Picker */}
                  {categories.length > 1 && (
                    <div className="bg-[#F7F7F7] border border-[#E5E5E5] rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <span className="text-[12px] font-extrabold text-[#525252] shrink-0">
                        Chọn nhanh dải thư mục:
                      </span>
                      <div className="flex items-center gap-2 flex-1 flex-wrap">
                        <select
                          aria-label="Từ thư mục"
                          value={rangeStartIdx}
                          onChange={(e) => setRangeStartIdx(Number(e.target.value))}
                          className="app-input h-[38px] flex-1 min-w-[120px] bg-white text-[13px] cursor-pointer"
                        >
                          {categories.map((c, idx) => (
                            <option key={c.id} value={idx}>
                              Từ: {c.name}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Đến thư mục"
                          value={rangeEndIdx}
                          onChange={(e) => setRangeEndIdx(Number(e.target.value))}
                          className="app-input h-[38px] flex-1 min-w-[120px] bg-white text-[13px] cursor-pointer"
                        >
                          {categories.map((c, idx) => (
                            <option key={c.id} value={idx}>
                              Đến: {c.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={applyCategoryRange}
                          className="px-3.5 h-[38px] rounded-xl bg-[#006BB3] hover:bg-[#005794] text-white text-[12px] font-extrabold shrink-0"
                        >
                          Chọn dải này
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Search + Single Category Filter */}
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="search"
                      value={customSearch}
                      onChange={(e) => setCustomSearch(e.target.value)}
                      placeholder="Tìm từ hoặc nghĩa..."
                      className="app-input h-[42px] flex-1 bg-white"
                    />
                    <select
                      value={customCatFilter}
                      onChange={(e) => setCustomCatFilter(e.target.value)}
                      className="app-input h-[42px] sm:w-[200px] bg-white cursor-pointer"
                    >
                      <option value="all">Tất cả thư mục</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Quick select controls */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[13px] font-bold text-[#525252] tabular-nums">
                      Đã chọn <strong className="text-[#3C3C3C]">{selectedWordIds.size}</strong> / {vocabs.length} từ
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={selectAllVisible}
                        className="text-[12px] font-extrabold text-[#005E9E] hover:underline"
                      >
                        Chọn tất cả ({filteredCustomVocabs.length})
                      </button>
                      {selectedWordIds.size > 0 && (
                        <button
                          type="button"
                          onClick={clearSelection}
                          className="text-[12px] font-extrabold text-[#B71C1C] hover:underline"
                        >
                          Bỏ chọn hết
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Selectable word list */}
                  <div className="max-h-[320px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-0.5">
                    {filteredCustomVocabs.map((v) => {
                      const checked = selectedWordIds.has(v.id);
                      const isWrongBefore = skillMistakeIdSet.has(v.id);
                      return (
                        <label
                          key={v.id}
                          className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors select-none ${
                            checked
                              ? 'bg-[#E8F6FD]/70 border-[#006BB3]'
                              : 'bg-white border-[#E5E5E5] hover:border-[#CFCFCF]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleWordId(v.id)}
                            className="w-4 h-4 accent-[#006BB3] shrink-0 cursor-pointer"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[14px] font-black text-[#3C3C3C] truncate">
                                {v.word}
                              </span>
                              {isWrongBefore && (
                                <span className="text-[12px] font-extrabold text-[#B71C1C] bg-[#FFF0F0] px-1.5 rounded shrink-0">
                                  Hay sai
                                </span>
                              )}
                            </div>
                            <div className="text-[12px] font-semibold text-[#525252] truncate">
                              {v.meaning}
                            </div>
                          </div>
                          <span className="text-[12px] font-bold text-[#005E9E] bg-[#E8F6FD] px-2 py-0.5 rounded-md shrink-0 tabular-nums">
                            Cấp {v.level}
                          </span>
                        </label>
                      );
                    })}
                    {filteredCustomVocabs.length === 0 && (
                      <p className="col-span-full text-center text-[13px] font-bold text-[#525252] py-6">
                        Không có từ nào phù hợp bộ lọc.
                      </p>
                    )}
                  </div>

                  {/* Optional Batch Name + Action Buttons */}
                  <input
                    type="text"
                    value={batchLabel}
                    onChange={(e) => setBatchLabel(e.target.value)}
                    placeholder="Tên gợi nhớ cho bộ từ này (vd: Unit 1 → Unit 3) — tùy chọn..."
                    className="app-input h-[44px] bg-white text-[14px]"
                  />

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <DuoButton
                      variant="primary"
                      disabled={selectedWordIds.size === 0}
                      onClick={() => startSkillPractice('__custom__')}
                      className="flex-1"
                    >
                      Bắt đầu luyện {selectedSkill.shortName} ({selectedWordIds.size} từ)
                    </DuoButton>
                    {selectedMistakeIds.length > 0 && (
                      <DuoButton
                        variant="danger"
                        onClick={() => startSkillPractice('__custom_mistakes__')}
                        className="flex-1"
                      >
                        Học lại từ sai đã chọn ({selectedMistakeIds.length} từ)
                      </DuoButton>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: Đã chọn theo ngày */}
              {pickMode === 'history' && (
                <div className="flex flex-col gap-3">
                  <div className="hide-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setHistoryDateFilter('today')}
                      className={`shrink-0 px-3 py-1.5 rounded-full text-[12px] font-extrabold border-2 transition-colors ${
                        historyDateFilter === 'today'
                          ? 'bg-[#006BB3] border-[#006BB3] text-white'
                          : 'bg-white border-[#E5E5E5] text-[#4A4A4A]'
                      }`}
                    >
                      Hôm nay
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistoryDateFilter('all')}
                      className={`shrink-0 px-3 py-1.5 rounded-full text-[12px] font-extrabold border-2 transition-colors ${
                        historyDateFilter === 'all'
                          ? 'bg-[#006BB3] border-[#006BB3] text-white'
                          : 'bg-white border-[#E5E5E5] text-[#4A4A4A]'
                      }`}
                    >
                      Tất cả ngày ({historyList.length})
                    </button>
                    {availableDates
                      .filter((d) => d !== getIsoDate(0))
                      .map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setHistoryDateFilter(d)}
                          className={`shrink-0 px-3 py-1.5 rounded-full text-[12px] font-extrabold border-2 transition-colors ${
                            historyDateFilter === d
                              ? 'bg-[#006BB3] border-[#006BB3] text-white'
                              : 'bg-white border-[#E5E5E5] text-[#4A4A4A]'
                          }`}
                        >
                          {formatDateLabel(d)}
                        </button>
                      ))}
                  </div>

                  {filteredHistory.length === 0 ? (
                    <div className="bg-[#F7F7F7] rounded-2xl p-6 text-center">
                      <p className="text-[14px] font-bold text-[#525252]">
                        {historyDateFilter === 'today'
                          ? 'Hôm nay bạn chưa tạo bộ từ chọn cụ thể nào cho kỹ năng này.'
                          : 'Chưa có lịch sử bộ từ nào được lưu.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setPickMode('custom')}
                        className="mt-3 text-[13px] font-extrabold text-[#005E9E] hover:underline"
                      >
                        Chuyển sang "Chọn từ cụ thể" để tạo bộ từ →
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {filteredHistory.map((batch) => {
                        const validWords = (batch.wordIds || [])
                          .map((id) => vocabById.get(id))
                          .filter(Boolean);
                        const validWrong = (batch.wrongIds || []).filter((id) =>
                          vocabById.has(id)
                        );
                        const timeStr = batch.createdAt
                          ? new Date(batch.createdAt).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '';
                        const preview = validWords
                          .slice(0, 5)
                          .map((w) => w.word)
                          .join(', ');

                        return (
                          <div
                            key={batch.id}
                            className="bg-[#F7F7F7] border-2 border-[#E5E5E5] rounded-2xl p-4 flex flex-col gap-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-[15px] font-black text-[#3C3C3C]">
                                    {batch.label}
                                  </span>
                                  <span className="text-[12px] font-bold text-[#005E9E] bg-[#E8F6FD] px-2 py-0.5 rounded-full">
                                    {formatDateLabel(batch.date)} {timeStr && `· ${timeStr}`}
                                  </span>
                                </div>
                                <p className="text-[13px] font-semibold text-[#525252] mt-1 truncate">
                                  {validWords.length} từ: {preview}
                                  {validWords.length > 5 ? '...' : ''}
                                </p>
                              </div>

                              <button
                                type="button"
                                aria-label={`Xóa bộ từ ${batch.label}`}
                                onClick={() => handleDeleteHistory(batch.id)}
                                className="w-8 h-8 rounded-lg bg-white text-[#595959] hover:text-[#B71C1C] hover:bg-[#FFF0F0] flex items-center justify-center shrink-0 transition-colors"
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="3 6 5 6 21 6" />
                                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                </svg>
                              </button>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={validWords.length === 0}
                                onClick={() => launchHistoryBatch(batch, false)}
                                className={`duo-press px-4 py-2 rounded-xl text-white text-[13px] font-extrabold disabled:opacity-45 ${selectedSkill.btnClass}`}
                              >
                                Luyện lại ({validWords.length} từ)
                              </button>
                              {validWrong.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => launchHistoryBatch(batch, true)}
                                  className="duo-press px-4 py-2 rounded-xl bg-[#C62828] hover:bg-[#AD2222] text-white text-[13px] font-extrabold"
                                >
                                  Ôn từ sai ({validWrong.length} từ)
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
};

export default SkillsPage;
