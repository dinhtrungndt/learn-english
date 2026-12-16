import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DuoButton from '../../components/ui/DuoButton';
import { createCategory, getCategories } from '../../services/categoryService';
import { getRecentWordIds, recordRecentWord } from '../../services/practiceStorage';
import { addVocabulary } from '../../services/vocabService';

const Spinner = ({ className = 'border-[#8E3CC0]' }) => (
  <span
    className={`inline-block w-4 h-4 rounded-full border-2 border-t-transparent animate-spin shrink-0 ${className}`}
    aria-hidden="true"
  />
);

const AddWordPage = () => {
  const navigate = useNavigate();
  const [word, setWord] = useState('');
  const [meaning, setMeaning] = useState('');
  const [example, setExample] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [categories, setCategories] = useState([]);
  const [newCatName, setNewCatName] = useState('');
  const [showNewCat, setShowNewCat] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [recentCount, setRecentCount] = useState(0);
  const timerRef = useRef(null);
  const wordInputRef = useRef(null);

  useEffect(() => {
    getCategories().then(setCategories).catch(() => {});
    setRecentCount(getRecentWordIds().length);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleAutoFill = async () => {
    if (!word.trim()) {
      setError('Vui lòng nhập từ tiếng Anh trước khi tra tự động.');
      return;
    }
    setIsAutoFilling(true);
    setError('');
    try {
      const target = word.trim().toLowerCase();

      try {
        const res = await fetch(
          `https://api.mymemory.translated.net/get?q=${encodeURIComponent(target)}&langpair=en|vi`
        );
        const data = await res.json();
        if (data?.responseData?.translatedText) {
          setMeaning(data.responseData.translatedText.toLowerCase());
        }
      } catch {
        // silent fallback
      }

      try {
        const res = await fetch(
          `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(target)}`
        );
        if (res.ok) {
          const data = await res.json();
          let found = false;
          for (const m of data[0]?.meanings || []) {
            for (const d of m.definitions || []) {
              if (d.example) {
                setExample(d.example.charAt(0).toUpperCase() + d.example.slice(1));
                found = true;
                break;
              }
            }
            if (found) break;
          }
        }
      } catch {
        // silent fallback
      }
    } catch {
      setError('Lỗi khi tra cứu tự động. Vui lòng tự nhập.');
    } finally {
      setIsAutoFilling(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!word.trim() || !meaning.trim()) {
      setError('Vui lòng nhập đầy đủ từ và nghĩa.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const created = await addVocabulary({
        word: word.trim(),
        meaning: meaning.trim(),
        example: example.trim(),
        category_id: categoryId || null,
      });
      if (created?.id) {
        recordRecentWord(created.id);
        setRecentCount(getRecentWordIds().length);
      } else {
        setRecentCount((c) => c + 1);
      }
      setSuccess(true);
      setWord('');
      setMeaning('');
      setExample('');
      setCategoryId('');
      setTimeout(() => wordInputRef.current?.focus(), 40);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setSuccess(false), 2600);
    } catch (err) {
      setError(err.detail || 'Có lỗi xảy ra khi thêm từ.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCat = async () => {
    if (!newCatName.trim()) return;
    try {
      const created = await createCategory(newCatName.trim());
      setCategories((prev) => [created, ...prev]);
      setCategoryId(created.id);
      setNewCatName('');
      setShowNewCat(false);
    } catch {
      setError('Không thể tạo thư mục mới.');
    }
  };

  return (
    <div className="w-full max-w-[600px] mx-auto px-4 md:px-6 py-5 pb-10">
      <div className="bg-white border-2 border-[#E5E5E5] rounded-[22px] p-5 md:p-6 flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-black text-[#3C3C3C]">Thêm từ mới</h1>
            <p className="text-[14px] text-[#525252] font-semibold mt-0.5">
              Thêm câu ví dụ thực tế giúp bạn nhớ ngữ cảnh lâu hơn.
            </p>
          </div>
          {recentCount > 0 && (
            <button
              type="button"
              onClick={() => navigate('/practice?mode=recent')}
              className="duo-press shrink-0 text-[12px] font-extrabold text-white bg-[#006BB3] hover:bg-[#005794] px-3 py-1.5 rounded-full tabular-nums"
            >
              Học dợt {recentCount} từ vừa thêm
            </button>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="text-[#B71C1C] text-[14px] font-bold bg-[#FFF0F0] border border-[#C62828]/30 px-4 py-3 rounded-xl animate-fade-in-down"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="text-[#256600] text-[14px] font-bold bg-[#EDFBD0] border border-[#2E7D00]/40 px-4 py-3 rounded-xl animate-fade-in-down"
          >
            Đã lưu từ vựng thành công!
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Word */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="add-word"
                className="text-[12px] font-extrabold text-[#525252] uppercase tracking-wider"
              >
                Từ tiếng Anh <span className="text-[#B71C1C]">*</span>
              </label>
              <button
                type="button"
                onClick={handleAutoFill}
                disabled={isAutoFilling || !word.trim()}
                className="flex items-center gap-1.5 text-[12px] font-extrabold text-[#6B21A8] bg-[#F5EEFF] hover:bg-[#EAD9FF] px-2.5 py-1 rounded-lg disabled:opacity-45 transition-colors"
              >
                {isAutoFilling ? <Spinner /> : (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                )}
                {isAutoFilling ? 'Đang tra...' : 'Tự động tra'}
              </button>
            </div>
            <input
              ref={wordInputRef}
              id="add-word"
              type="text"
              autoFocus
              value={word}
              onChange={(e) => {
                setWord(e.target.value);
                setError('');
              }}
              placeholder="Ví dụ: extraordinary"
              className="app-input h-[52px]"
            />
          </div>

          {/* Meaning */}
          <div>
            <label
              htmlFor="add-meaning"
              className="block text-[12px] font-extrabold text-[#525252] uppercase tracking-wider mb-1.5"
            >
              Nghĩa tiếng Việt <span className="text-[#B71C1C]">*</span>
            </label>
            <div className="relative">
              <input
                id="add-meaning"
                type="text"
                value={meaning}
                onChange={(e) => setMeaning(e.target.value)}
                placeholder="Ví dụ: phi thường, đặc biệt"
                className="app-input h-[52px] pr-10"
              />
              {isAutoFilling && (
                <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                  <Spinner className="border-[#006BB3]" />
                </div>
              )}
            </div>
          </div>

          {/* Example */}
          <div>
            <label
              htmlFor="add-example"
              className="block text-[12px] font-extrabold text-[#525252] uppercase tracking-wider mb-1.5"
            >
              Câu ví dụ (tùy chọn)
            </label>
            <div className="relative">
              <textarea
                id="add-example"
                rows={3}
                value={example}
                onChange={(e) => setExample(e.target.value)}
                placeholder="Ví dụ: She is an extraordinary artist."
                className="app-input py-3 pr-10 resize-none leading-relaxed"
              />
              {isAutoFilling && (
                <div className="absolute right-3.5 top-3.5">
                  <Spinner className="border-[#006BB3]" />
                </div>
              )}
            </div>
          </div>

          {/* Category */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="add-category"
                className="text-[12px] font-extrabold text-[#525252] uppercase tracking-wider"
              >
                Thư mục
              </label>
              <button
                type="button"
                onClick={() => setShowNewCat((v) => !v)}
                className="text-[12px] font-extrabold text-[#005E9E] hover:underline"
              >
                {showNewCat ? 'Hủy' : '+ Tạo mới'}
              </button>
            </div>

            {showNewCat ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleCreateCat())}
                  placeholder="Tên thư mục..."
                  className="app-input flex-1 h-[48px]"
                />
                <button
                  type="button"
                  onClick={handleCreateCat}
                  disabled={!newCatName.trim()}
                  className="duo-press h-[48px] px-5 rounded-[14px] bg-[#006BB3] text-white font-extrabold text-[14px] shadow-[0_4px_12px_rgba(0,107,179,0.26)] disabled:opacity-45 disabled:shadow-none shrink-0"
                >
                  Lưu
                </button>
              </div>
            ) : (
              <div className="relative">
                <select
                  id="add-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="app-input h-[52px] pr-10 appearance-none cursor-pointer"
                >
                  <option value="">Chưa phân loại</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#595959]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </div>
              </div>
            )}
          </div>

          <DuoButton type="submit" variant="primary" disabled={loading} className="mt-2">
            {loading ? (
              <>
                <Spinner className="border-white" />
                Đang lưu...
              </>
            ) : (
              'Lưu từ vựng'
            )}
          </DuoButton>

          {recentCount > 0 && (
            <DuoButton
              type="button"
              variant="blue"
              onClick={() => navigate('/practice?mode=recent')}
            >
              Học dợt ngay {recentCount} từ vừa thêm
            </DuoButton>
          )}
        </form>
      </div>
    </div>
  );
};

export default AddWordPage;
