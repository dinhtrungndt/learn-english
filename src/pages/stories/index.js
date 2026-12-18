import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DuoButton from '../../components/ui/DuoButton';
import {
  addCustomStory,
  deleteCustomStory,
  estimateReadingMinutes,
  estimateWordCount,
  getAllStories,
  STORY_CATEGORIES,
  STORY_LEVELS,
  updateCustomStory,
} from '../../services/storyService';

const LEVEL_STYLES = {
  A1: 'bg-[#EDFBD0] text-[#256600]',
  A2: 'bg-[#E8F6FD] text-[#005E9E]',
  B1: 'bg-[#F5EEFF] text-[#6B21A8]',
  B2: 'bg-[#FFF3E0] text-[#9A4E00]',
  C1: 'bg-[#FFF0F0] text-[#B71C1C]',
};

const StoryFormModal = ({ initialStory = null, onClose, onSaved }) => {
  const isEdit = !!initialStory;
  const fileInputRef = useRef(null);
  const [title, setTitle] = useState(initialStory?.title || '');
  const [subtitle, setSubtitle] = useState(initialStory?.subtitle || '');
  const [category, setCategory] = useState(initialStory?.category || 'Tự tải lên');
  const [level, setLevel] = useState(initialStory?.level || 'A2');
  const [summaryVi, setSummaryVi] = useState(initialStory?.summaryVi || '');
  const [content, setContent] = useState(initialStory?.content || '');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.(txt|md)$/i.test(file.name)) {
      setError('Vui lòng chọn file văn bản .txt hoặc .md.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setError('File quá lớn (tối đa 1 MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setContent(text.trim());
      setFileName(file.name);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.(txt|md)$/i, '').replace(/[-_]+/g, ' '));
      }
      setError('');
    };
    reader.onerror = () => setError('Không thể đọc file này.');
    reader.readAsText(file, 'UTF-8');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Vui lòng nhập tiêu đề truyện.');
      return;
    }
    if (!content.trim() || estimateWordCount(content) < 5) {
      setError('Nội dung truyện quá ngắn (tối thiểu 5 từ tiếng Anh).');
      return;
    }
    const payload = {
      title,
      subtitle,
      category,
      level,
      summaryVi,
      content,
    };
    const saved = isEdit
      ? updateCustomStory(initialStory.id, payload)
      : addCustomStory(payload);
    onSaved(saved);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-[24px] sm:rounded-[24px] w-full sm:max-w-[560px] pt-2 safe-bottom max-h-[92dvh] flex flex-col shadow-2xl animate-slide-up"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-[#E5E5E5] mx-auto my-2" />
        <div className="px-5 pt-2 pb-6 overflow-y-auto flex-1">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[20px] font-black text-[#3C3C3C]">
              {isEdit ? 'Chỉnh sửa truyện' : 'Tải truyện tiếng Anh lên'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="w-8 h-8 rounded-full bg-[#F7F7F7] text-[#525252] hover:bg-[#EAEAEA] flex items-center justify-center transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {error && (
              <div
                role="alert"
                className="text-[13px] font-bold text-[#B71C1C] bg-[#FFF0F0] border border-[#C62828]/30 rounded-xl px-4 py-2.5"
              >
                {error}
              </div>
            )}

            {/* File drop / pick button */}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-3.5 px-4 rounded-2xl border-2 border-dashed border-[#006BB3]/50 bg-[#E8F6FD]/60 hover:bg-[#E8F6FD] text-[#005E9E] font-extrabold text-[14px] flex items-center justify-center gap-2 transition-colors"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                {fileName ? `Đã chọn: ${fileName}` : 'Chọn file .txt / .md từ máy'}
              </button>
            </div>

            <div>
              <label htmlFor="story-title" className="block text-[12px] font-extrabold text-[#525252] uppercase tracking-wider mb-1.5">
                Tiêu đề tiếng Anh <span className="text-[#B71C1C]">*</span>
              </label>
              <input
                id="story-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: The Little Prince"
                className="app-input h-[48px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="story-category" className="block text-[12px] font-extrabold text-[#525252] uppercase tracking-wider mb-1.5">
                  Danh mục
                </label>
                <select
                  id="story-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="app-input h-[46px] cursor-pointer"
                >
                  {STORY_CATEGORIES.filter((c) => c !== 'Tất cả').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="story-level" className="block text-[12px] font-extrabold text-[#525252] uppercase tracking-wider mb-1.5">
                  Trình độ
                </label>
                <select
                  id="story-level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="app-input h-[46px] cursor-pointer"
                >
                  {STORY_LEVELS.map((lv) => (
                    <option key={lv} value={lv}>
                      {lv}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="story-subtitle" className="block text-[12px] font-extrabold text-[#525252] uppercase tracking-wider mb-1.5">
                Tên tiếng Việt (tùy chọn)
              </label>
              <input
                id="story-subtitle"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Ví dụ: Hoàng tử bé"
                className="app-input h-[46px]"
              />
            </div>

            <div>
              <label htmlFor="story-content" className="block text-[12px] font-extrabold text-[#525252] uppercase tracking-wider mb-1.5">
                Nội dung tiếng Anh <span className="text-[#B71C1C]">*</span>
              </label>
              <textarea
                id="story-content"
                rows={6}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Dán nội dung truyện tiếng Anh vào đây. Cách nhau một dòng trống để tách đoạn..."
                className="app-input py-3 leading-relaxed resize-y"
              />
              {content.trim() && (
                <p className="text-[12px] font-bold text-[#525252] mt-1 tabular-nums">
                  {estimateWordCount(content)} từ · ~{estimateReadingMinutes(content)} phút đọc
                </p>
              )}
            </div>

            <div>
              <label htmlFor="story-summary" className="block text-[12px] font-extrabold text-[#525252] uppercase tracking-wider mb-1.5">
                Tóm tắt tiếng Việt (tùy chọn)
              </label>
              <textarea
                id="story-summary"
                rows={2}
                value={summaryVi}
                onChange={(e) => setSummaryVi(e.target.value)}
                placeholder="Tóm tắt ngắn nội dung câu chuyện..."
                className="app-input py-2.5 leading-relaxed resize-none"
              />
            </div>

            <div className="flex gap-2.5 pt-1">
              <DuoButton type="button" variant="ghost" onClick={onClose}>
                Hủy
              </DuoButton>
              <DuoButton type="submit" variant="primary">
                {isEdit ? 'Lưu thay đổi' : 'Lưu & đọc ngay'}
              </DuoButton>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

const StoriesPage = () => {
  const navigate = useNavigate();
  const [stories, setStories] = useState([]);
  const [activeCategory, setActiveCategory] = useState('Tất cả');
  const [activeLevel, setActiveLevel] = useState('ALL');
  const [search, setSearch] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [editingStory, setEditingStory] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const refresh = () => setStories(getAllStories());

  useEffect(() => {
    refresh();
    const handleSynced = () => refresh();
    window.addEventListener('le-state-synced', handleSynced);
    return () => window.removeEventListener('le-state-synced', handleSynced);
  }, []);

  const filtered = stories.filter((s) => {
    const matchCat =
      activeCategory === 'Tất cả'
        ? true
        : activeCategory === 'Tự tải lên'
        ? s.isCustom || s.category === 'Tự tải lên'
        : s.category === activeCategory;
    const matchLevel = activeLevel === 'ALL' || s.level === activeLevel;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      s.title.toLowerCase().includes(q) ||
      (s.subtitle || '').toLowerCase().includes(q) ||
      s.content.toLowerCase().includes(q);
    return matchCat && matchLevel && matchSearch;
  });

  const handleDelete = (id) => {
    deleteCustomStory(id);
    setConfirmDeleteId(null);
    refresh();
  };

  return (
    <div className="w-full max-w-[960px] mx-auto px-4 md:px-6 py-5 pb-10 flex flex-col gap-5">
      {/* Top Banner */}
      <div className="bg-white border-2 border-[#E5E5E5] rounded-[22px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-black text-[#3C3C3C]">
            Đọc truyện tiếng Anh
          </h1>
          <p className="text-[14px] font-semibold text-[#525252] mt-1">
            Chạm vào bất kỳ từ nào để xem nghĩa tiếng Việt, nghe phát âm và lưu vào sổ từ vựng.
          </p>
        </div>
        <div className="w-full sm:w-[200px] shrink-0">
          <DuoButton variant="primary" onClick={() => setShowUpload(true)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            Tải truyện lên
          </DuoButton>
        </div>
      </div>

      {/* Category pills */}
      <div className="hide-scrollbar flex items-center gap-2 overflow-x-auto py-0.5">
        {STORY_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCategory(cat)}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-[13px] font-extrabold border-2 transition-colors whitespace-nowrap ${
              activeCategory === cat
                ? 'bg-[#006BB3] border-[#006BB3] text-white'
                : 'bg-white border-[#E5E5E5] text-[#4A4A4A] hover:border-[#CFCFCF]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Search + Level filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm truyện theo tên hoặc nội dung..."
            className="app-input h-[42px] pl-10 pr-3 text-[14px] bg-white"
          />
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#595959"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </div>

        <div className="hide-scrollbar flex items-center gap-1.5 overflow-x-auto">
          {['ALL', ...STORY_LEVELS].map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => setActiveLevel(lv)}
              className={`shrink-0 px-3 h-[42px] rounded-xl text-[13px] font-extrabold border-2 transition-colors ${
                activeLevel === lv
                  ? 'bg-[#2E7D00] border-[#2E7D00] text-white'
                  : 'bg-white border-[#E5E5E5] text-[#4A4A4A] hover:border-[#CFCFCF]'
              }`}
            >
              {lv === 'ALL' ? 'Mọi cấp' : lv}
            </button>
          ))}
        </div>
      </div>

      {/* Story grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border-2 border-[#E5E5E5] rounded-[20px] p-8 text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-full bg-[#E8F6FD] text-[#005E9E] flex items-center justify-center mb-3">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
          </div>
          <p className="text-[16px] font-black text-[#3C3C3C] mb-1">
            Chưa có truyện nào phù hợp
          </p>
          <p className="text-[14px] font-semibold text-[#525252] mb-5">
            Thử đổi danh mục hoặc tự tải câu chuyện của bạn lên nhé.
          </p>
          <div className="w-full max-w-[210px]">
            <DuoButton variant="primary" onClick={() => setShowUpload(true)}>
              Tải truyện lên
            </DuoButton>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((story) => {
            const words = estimateWordCount(story.content);
            const mins = estimateReadingMinutes(story.content);
            const levelClass = LEVEL_STYLES[story.level] || LEVEL_STYLES.A2;
            const preview = story.content.replace(/\n+/g, ' ').slice(0, 125);

            return (
              <article
                key={story.id}
                className="bg-white border-2 border-[#E5E5E5] hover:border-[#006BB3] rounded-[20px] p-5 flex flex-col gap-3 transition-all hover:shadow-[0_6px_18px_rgba(0,0,0,0.06)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: story.accentBg || '#EDFBD0', color: story.accent || '#256600' }}
                  >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                    </svg>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    <span className={`text-[12px] font-extrabold px-2.5 py-0.5 rounded-full ${levelClass}`}>
                      {story.level}
                    </span>
                    <span className="text-[12px] font-bold px-2.5 py-0.5 rounded-full bg-[#F5F5F5] text-[#4A4A4A]">
                      {story.category}
                    </span>
                  </div>
                </div>

                <div>
                  <h2 className="text-[18px] font-black text-[#3C3C3C] leading-snug">
                    {story.title}
                  </h2>
                  {story.subtitle && (
                    <p className="text-[13px] font-bold text-[#525252] mt-0.5">
                      {story.subtitle}
                    </p>
                  )}
                </div>

                <p className="text-[14px] font-semibold text-[#525252] leading-relaxed line-clamp-2">
                  {preview}...
                </p>

                <div className="flex items-center justify-between gap-2 pt-2 mt-auto border-t border-[#EEEEEE]">
                  <span className="text-[12px] font-bold text-[#525252] tabular-nums">
                    {words} từ · ~{mins} phút
                  </span>

                  <div className="flex items-center gap-2">
                    {story.isCustom &&
                      (confirmDeleteId === story.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(story.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#C62828] text-white text-[12px] font-extrabold"
                          >
                            Xóa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#F5F5F5] text-[#4A4A4A] text-[12px] font-bold"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            aria-label={`Chỉnh sửa truyện ${story.title}`}
                            onClick={() => setEditingStory(story)}
                            className="w-8 h-8 rounded-lg bg-[#F7F7F7] text-[#595959] hover:bg-[#E8F6FD] hover:text-[#005E9E] flex items-center justify-center transition-colors"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            aria-label={`Xóa truyện ${story.title}`}
                            onClick={() => setConfirmDeleteId(story.id)}
                            className="w-8 h-8 rounded-lg bg-[#F7F7F7] text-[#595959] hover:bg-[#FFF0F0] hover:text-[#B71C1C] flex items-center justify-center transition-colors"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                          </button>
                        </>
                      ))}

                    <button
                      type="button"
                      onClick={() => navigate(`/stories/${story.id}`)}
                      className="duo-press px-4 py-1.5 rounded-xl bg-[#006BB3] hover:bg-[#005794] text-white text-[13px] font-extrabold"
                    >
                      Đọc truyện
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showUpload && (
        <StoryFormModal
          onClose={() => setShowUpload(false)}
          onSaved={(created) => {
            setShowUpload(false);
            refresh();
            navigate(`/stories/${created.id}`);
          }}
        />
      )}

      {editingStory && (
        <StoryFormModal
          initialStory={editingStory}
          onClose={() => setEditingStory(null)}
          onSaved={() => {
            setEditingStory(null);
            refresh();
          }}
        />
      )}
    </div>
  );
};

export default StoriesPage;
