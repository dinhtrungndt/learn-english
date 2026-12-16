import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DuoButton from '../../components/ui/DuoButton';
import { getCategories } from '../../services/categoryService';
import { getMistakeWordIds } from '../../services/practiceStorage';
import { getAllVocabularies } from '../../services/vocabService';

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

const SkillsPage = () => {
  const navigate = useNavigate();
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [categories, setCategories] = useState([]);
  const [vocabs, setVocabs] = useState([]);
  const [mistakeIds, setMistakeIds] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setMistakeIds(getMistakeWordIds());
    Promise.all([getCategories(), getAllVocabularies()])
      .then(([cats, vocabList]) => {
        setCategories(cats || []);
        setVocabs(vocabList || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const countByCategory = useMemo(() => {
    const map = new Map();
    vocabs.forEach((v) => {
      const key = v.category_id ? String(v.category_id).toLowerCase() : '__none__';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [vocabs]);

  const startSkillPractice = (categoryId) => {
    if (!selectedSkill) return;
    const params = new URLSearchParams({ skill: selectedSkill.id });
    if (categoryId === '__mistakes__') {
      params.set('mode', 'mistakes');
    } else if (categoryId && categoryId !== 'all') {
      params.set('category', categoryId);
    }
    navigate(`/skills/practice?${params.toString()}`);
  };

  const mistakeCount = useMemo(() => {
    if (mistakeIds.length === 0 || vocabs.length === 0) return 0;
    const idSet = new Set(mistakeIds);
    return vocabs.filter((v) => idSet.has(v.id)).length;
  }, [mistakeIds, vocabs]);

  return (
    <div className="w-full max-w-[960px] mx-auto px-4 md:px-6 py-5 pb-10 flex flex-col gap-5">
      {/* Header */}
      <div className="bg-white border-2 border-[#E5E5E5] rounded-[22px] p-5">
        <h1 className="text-[22px] font-black text-[#3C3C3C]">
          Luyện 4 kỹ năng
        </h1>
        <p className="text-[14px] font-semibold text-[#525252] mt-1">
          Chọn một kỹ năng bên dưới, sau đó chọn tất cả hoặc một thư mục từ vựng để bắt đầu luyện tập.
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
                  className="w-13 h-13 w-[52px] h-[52px] rounded-2xl flex items-center justify-center shrink-0"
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

      {/* Step 2: Category Picker for the selected skill */}
      {selectedSkill && (
        <section
          aria-label="Chọn thư mục học"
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
                  Chọn thư mục để luyện {selectedSkill.shortName}
                </h2>
                <p className="text-[13px] font-semibold text-[#525252]">
                  Bấm vào "Tất cả" hoặc một thư mục cụ thể để bắt đầu ngay.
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
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {/* Mistake words option */}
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

              {/* All vocabularies */}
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

              {/* Each category */}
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
        </section>
      )}
    </div>
  );
};

export default SkillsPage;
