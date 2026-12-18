import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DuoButton from '../../components/ui/DuoButton';
import {
  createCategory,
  deleteCategory,
  getCategories,
  saveCategoryOrder,
  updateCategory,
} from '../../services/categoryService';
import {
  getMistakeWordIds,
  getRecentWordIds,
  loadPracticeSession,
  purgeWordFromStorage,
} from '../../services/practiceStorage';
import { deleteVocabulary, getAllVocabularies, matchCategory, updateVocabulary } from '../../services/vocabService';
import { playAudio, playFeedbackSound, stopAudio } from '../../utils/speech';
import { isTypedWordMatch } from '../../utils/wordMatch';

/* ─── Small accessible UI controls ─── */
const SpeakerBtn = ({ word }) => (
  <button
    type="button"
    aria-label={`Nghe phát âm từ ${word}`}
    onClick={(e) => {
      e.stopPropagation();
      playAudio(word);
    }}
    className="w-8 h-8 rounded-lg bg-[#E8F6FD] text-[#005E9E] hover:bg-[#D2EFFB] flex items-center justify-center shrink-0 transition-colors"
  >
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  </button>
);

const IconBtn = ({ type, label, onClick }) => {
  const isEdit = type === 'edit';
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`w-8 h-8 rounded-lg bg-[#F7F7F7] text-[#595959] flex items-center justify-center transition-colors shrink-0 ${
        isEdit
          ? 'hover:bg-[#E8F6FD] hover:text-[#005E9E]'
          : 'hover:bg-[#FFF0F0] hover:text-[#B71C1C]'
      }`}
    >
      {isEdit ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
      )}
    </button>
  );
};

const CloseBtn = ({ onClick }) => (
  <button
    type="button"
    aria-label="Đóng"
    onClick={onClick}
    className="w-8 h-8 rounded-full bg-[#F7F7F7] text-[#525252] hover:bg-[#EAEAEA] flex items-center justify-center shrink-0 transition-colors"
  >
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  </button>
);

const Overlay = ({ onClose, children }) => (
  <div
    onClick={onClose}
    className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className="bg-white rounded-t-[24px] sm:rounded-[24px] w-full sm:max-w-[480px] pt-2 safe-bottom max-h-[92dvh] flex flex-col animate-slide-up shadow-2xl"
    >
      <div className="sm:hidden w-10 h-1 rounded-full bg-[#E5E5E5] mx-auto my-2" />
      {children}
    </div>
  </div>
);

/* ─── Edit Modal ─── */
const EditModal = ({ vocab, categories, onClose, onSave }) => {
  const [form, setForm] = useState({
    word: vocab.word,
    meaning: vocab.meaning,
    example: vocab.example || '',
    category_id: vocab.category_id || '',
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.word.trim() || !form.meaning.trim()) return;
    setSaving(true);
    const dataToSave = {
      ...form,
      word: form.word.trim(),
      meaning: form.meaning.trim(),
      example: form.example.trim(),
      category_id: form.category_id === '' ? null : form.category_id,
    };
    await onSave(dataToSave);
    setSaving(false);
  };

  return (
    <Overlay onClose={onClose}>
      <div className="px-5 pt-2 pb-6 overflow-y-auto flex-1">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-[20px] font-black text-[#3C3C3C]">Sửa từ vựng</h2>
          <CloseBtn onClick={onClose} />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-[12px] font-extrabold text-[#525252] uppercase tracking-wider mb-1.5">
              Từ tiếng Anh <span className="text-[#B71C1C]">*</span>
            </label>
            <input
              type="text"
              required
              value={form.word}
              onChange={(e) => setForm({ ...form, word: e.target.value })}
              placeholder="Ví dụ: resilient"
              className="app-input h-[50px]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-extrabold text-[#525252] uppercase tracking-wider mb-1.5">
              Nghĩa tiếng Việt <span className="text-[#B71C1C]">*</span>
            </label>
            <input
              type="text"
              required
              value={form.meaning}
              onChange={(e) => setForm({ ...form, meaning: e.target.value })}
              placeholder="Ví dụ: kiên cường"
              className="app-input h-[50px]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-extrabold text-[#525252] uppercase tracking-wider mb-1.5">
              Câu ví dụ (không bắt buộc)
            </label>
            <textarea
              rows={3}
              value={form.example}
              onChange={(e) => setForm({ ...form, example: e.target.value })}
              placeholder="Ví dụ: She is resilient in difficult times."
              className="app-input py-3 resize-none leading-relaxed"
            />
          </div>

          <div>
            <label className="block text-[12px] font-extrabold text-[#525252] uppercase tracking-wider mb-1.5">
              Thư mục
            </label>
            <div className="relative">
              <select
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="app-input h-[50px] pr-10 appearance-none cursor-pointer"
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
          </div>

          <DuoButton type="submit" variant="primary" disabled={saving} className="mt-1">
            {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </DuoButton>
        </form>
      </div>
    </Overlay>
  );
};

/* ─── Delete Vocab Modal ─── */
const DeleteModal = ({ vocab, onClose, onConfirm, isDeleting }) => (
  <Overlay onClose={onClose}>
    <div className="px-5 pt-4 pb-6 flex flex-col items-center text-center">
      <div className="w-16 h-16 rounded-full bg-[#FFF0F0] text-[#B71C1C] flex items-center justify-center mb-4">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
      </div>
      <h2 className="text-[20px] font-black text-[#3C3C3C] mb-2">Xóa từ này?</h2>
      <p className="text-[14px] text-[#4A4A4A] font-semibold leading-relaxed mb-6">
        Bạn đang xóa từ <strong className="text-[#3C3C3C]">"{vocab.word}"</strong>. Tiến trình học của từ này sẽ mất vĩnh viễn.
      </p>
      <div className="flex flex-col gap-2.5 w-full">
        <DuoButton variant="danger" onClick={onConfirm} disabled={isDeleting}>
          {isDeleting ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
        </DuoButton>
        <DuoButton variant="ghost" onClick={onClose} disabled={isDeleting}>
          Giữ lại
        </DuoButton>
      </div>
    </div>
  </Overlay>
);

/* ─── Categories Modal (inline confirm + rename + reorder, no window.confirm) ─── */
const CategoriesModal = ({ categories, onClose, onAdd, onRename, onDelete, onReorder }) => {
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const handleAdd = async () => {
    if (!name.trim()) return;
    setAdding(true);
    await onAdd(name.trim());
    setName('');
    setAdding(false);
  };

  const handleSaveRename = async (id) => {
    if (!editingName.trim() || savingEdit) return;
    setSavingEdit(true);
    await onRename(id, editingName.trim());
    setSavingEdit(false);
    setEditingId(null);
  };

  const moveCategory = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= categories.length) return;
    const next = [...categories];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onReorder(next);
  };

  return (
    <Overlay onClose={onClose}>
      <div className="px-5 pt-2 pb-6 flex flex-col max-h-[75dvh]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[20px] font-black text-[#3C3C3C]">Quản lý thư mục</h2>
          <CloseBtn onClick={onClose} />
        </div>

        <div className="flex gap-2 mb-4">
          <input
            type="text"
            placeholder="Tên thư mục mới..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            className="app-input flex-1 h-[46px]"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={adding || !name.trim()}
            aria-label="Tạo thư mục"
            className="duo-press w-[46px] h-[46px] rounded-[14px] bg-[#006BB3] text-white text-[22px] font-black flex items-center justify-center shadow-[0_4px_12px_rgba(0,107,179,0.26)] disabled:opacity-40 disabled:shadow-none shrink-0"
          >
            +
          </button>
        </div>

        <div className="overflow-y-auto flex-1">
          {categories.length === 0 ? (
            <p className="text-center text-[#595959] font-bold py-6">
              Chưa có thư mục nào
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {categories.map((cat, idx) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[#F7F7F7] rounded-[14px]"
                >
                  {editingId === cat.id ? (
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <input
                        type="text"
                        autoFocus
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRename(cat.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="app-input flex-1 h-[36px] text-[14px] bg-white px-2.5"
                      />
                      <button
                        type="button"
                        disabled={savingEdit || !editingName.trim()}
                        onClick={() => handleSaveRename(cat.id)}
                        className="px-2.5 h-[36px] rounded-lg bg-[#2E7D00] text-white text-[12px] font-extrabold disabled:opacity-45 shrink-0"
                      >
                        Lưu
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 h-[36px] rounded-lg bg-white border border-[#E5E5E5] text-[#4A4A4A] text-[12px] font-bold shrink-0"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[12px] font-extrabold text-[#595959] w-5 text-center tabular-nums shrink-0">
                          {idx + 1}
                        </span>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#006BB3" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                        </svg>
                        <span className="text-[15px] font-extrabold text-[#3C3C3C] truncate">
                          {cat.name}
                        </span>
                      </div>

                      {confirmId === cat.id ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDelete(cat.id);
                              setConfirmId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#C62828] text-white text-[12px] font-extrabold"
                          >
                            Xóa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmId(null)}
                            className="px-2 py-1 rounded-lg bg-white border border-[#E5E5E5] text-[#4A4A4A] text-[12px] font-bold"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            aria-label={`Đưa thư mục ${cat.name} lên trên`}
                            onClick={() => moveCategory(idx, -1)}
                            className="w-8 h-8 rounded-lg bg-white border border-[#E5E5E5] text-[#4A4A4A] hover:border-[#006BB3] hover:text-[#005E9E] disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center transition-colors"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="18 15 12 9 6 15" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            disabled={idx === categories.length - 1}
                            aria-label={`Đưa thư mục ${cat.name} xuống dưới`}
                            onClick={() => moveCategory(idx, 1)}
                            className="w-8 h-8 rounded-lg bg-white border border-[#E5E5E5] text-[#4A4A4A] hover:border-[#006BB3] hover:text-[#005E9E] disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center transition-colors"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="6 9 12 15 18 9" />
                            </svg>
                          </button>
                          <IconBtn
                            type="edit"
                            label={`Đổi tên thư mục ${cat.name}`}
                            onClick={() => {
                              setConfirmId(null);
                              setEditingId(cat.id);
                              setEditingName(cat.name);
                            }}
                          />
                          <IconBtn
                            type="delete"
                            label={`Xóa thư mục ${cat.name}`}
                            onClick={() => {
                              setEditingId(null);
                              setConfirmId(cat.id);
                            }}
                          />
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Overlay>
  );
};

/* ─── Action Card ─── */
const ActionCard = ({ icon, title, subtitle, bgTint, accentText, borderHover, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full text-left bg-white border-2 border-[#E5E5E5] rounded-[18px] p-4 flex sm:flex-col items-center sm:items-start gap-3.5 sm:gap-2.5 transition-all hover:-translate-y-0.5 ${borderHover}`}
  >
    <div
      className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
      style={{ backgroundColor: bgTint, color: accentText }}
    >
      {icon}
    </div>
    <div className="min-w-0">
      <div className="text-[15px] font-black text-[#3C3C3C] leading-snug">
        {title}
      </div>
      <div className="text-[13px] font-semibold text-[#525252] leading-snug mt-0.5">
        {subtitle}
      </div>
    </div>
  </button>
);

/* ─── Single Word Infinite Loop Modal ─── */
const SingleWordLoopModal = ({ vocab, onClose }) => {
  const [typed, setTyped] = useState('');
  const [hideWord, setHideWord] = useState(false);
  const [reps, setReps] = useState(0);
  const [feedback, setFeedback] = useState(null); // 'correct' | 'incorrect' | null
  const [ipa, setIpa] = useState(vocab.phonetic || '');
  const inputRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    playAudio(vocab.word);
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 60);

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
      clearTimeout(focusTimer);
      if (timerRef.current) clearTimeout(timerRef.current);
      stopAudio();
    };
  }, [vocab]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = typed.trim();
    if (!clean) return;

    const ok = isTypedWordMatch(clean, vocab.word);

    playFeedbackSound(ok);

    if (ok) {
      setReps((r) => r + 1);
      setFeedback('correct');
      setTyped('');
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setFeedback(null);
        inputRef.current?.focus();
      }, 650);
    } else {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => playAudio(vocab.word), 180);
      setFeedback('incorrect');
      setTyped('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  };

  return (
    <Overlay onClose={onClose}>
      <div className="px-5 pt-2 pb-6 overflow-y-auto flex-1 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-[19px] font-black text-[#3C3C3C]">Luyện lặp 1 từ</h2>
            <span className="text-[12px] font-extrabold text-[#256600] bg-[#EDFBD0] px-2.5 py-0.5 rounded-full tabular-nums">
              Đã lặp: {reps}×
            </span>
          </div>
          <CloseBtn onClick={onClose} />
        </div>

        <div className="bg-[#F7F7F7] border-2 border-[#E5E5E5] rounded-2xl p-5 text-center flex flex-col items-center gap-2">
          {hideWord ? (
            <div className="text-[13px] font-extrabold text-[#6B21A8] bg-[#F5EEFF] px-3 py-1 rounded-full">
              Đang che từ — tự nhớ lại
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <span className="text-[30px] font-black text-[#3C3C3C] leading-tight">
                {vocab.word}
              </span>
            </div>
          )}

          {ipa && !hideWord && (
            <span className="text-[13px] font-bold text-[#005E9E]">{ipa}</span>
          )}

          <p className="text-[17px] font-extrabold text-[#256600]">
            {vocab.meaning}
          </p>

          {vocab.example && (
            <p className="text-[13px] font-semibold text-[#525252] italic">
              "{vocab.example}"
            </p>
          )}

          <div className="flex items-center gap-2 mt-2">
            <button
              type="button"
              onClick={() => playAudio(vocab.word, 'slow')}
              className="px-3 h-8 rounded-lg bg-[#E8F6FD] text-[#005E9E] text-[12px] font-extrabold"
            >
              0.5x
            </button>
            <button
              type="button"
              onClick={() => playAudio(vocab.word, 'normal')}
              className="px-4 h-8 rounded-lg bg-[#006BB3] text-white text-[12px] font-extrabold flex items-center gap-1.5"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Nghe
            </button>
            <button
              type="button"
              onClick={() => {
                setHideWord((v) => !v);
                setTimeout(() => inputRef.current?.focus(), 40);
              }}
              className={`px-3 h-8 rounded-lg text-[12px] font-extrabold border ${
                hideWord
                  ? 'bg-[#F5EEFF] border-[#7E22CE]/40 text-[#6B21A8]'
                  : 'bg-white border-[#E5E5E5] text-[#4A4A4A]'
              }`}
            >
              {hideWord ? 'Hiện từ' : 'Che từ'}
            </button>
          </div>
        </div>

        {feedback === 'incorrect' && (
          <div
            role="alert"
            className="px-4 py-2.5 rounded-xl bg-[#FFF0F0] border border-[#C62828]/40 text-[#B71C1C] text-[13px] font-extrabold text-center"
          >
            Chưa đúng! Đáp án: <strong>{vocab.word}</strong> — thử gõ lại nhé.
          </div>
        )}

        {feedback === 'correct' && (
          <div
            role="status"
            className="px-4 py-2.5 rounded-xl bg-[#EDFBD0] border border-[#2E7D00]/40 text-[#256600] text-[13px] font-extrabold text-center"
          >
            Chính xác! Tiếp tục gõ để lặp lại...
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            ref={inputRef}
            type="text"
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={
              hideWord ? 'Nhập từ tiếng Anh...' : `Gõ lại "${vocab.word}"...`
            }
            className={`w-full h-[54px] rounded-[14px] border-2 px-4 text-[19px] font-extrabold text-center outline-none transition-colors ${
              feedback === 'correct'
                ? 'border-[#2E7D00] bg-[#EDFBD0] text-[#256600]'
                : feedback === 'incorrect'
                ? 'border-[#C62828] bg-[#FFF0F0] text-[#3C3C3C] focus:bg-white'
                : 'border-[#E5E5E5] bg-[#F7F7F7] text-[#3C3C3C] focus:border-[#006BB3] focus:bg-white'
            }`}
          />
          <DuoButton type="submit" variant="primary">
            Kiểm tra & Lặp tiếp
          </DuoButton>
        </form>
      </div>
    </Overlay>
  );
};

/* ─── Vocab Card ─── */
const VocabCard = ({ vocab, onDrill, onEdit, onDelete }) => (
  <article className="bg-white border-2 border-[#E5E5E5] hover:border-[#006BB3] rounded-[18px] p-4 transition-colors flex flex-col gap-1.5">
    <div className="flex items-start justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-[18px] font-black text-[#3C3C3C] break-words">
          {vocab.word}
        </span>
        <SpeakerBtn word={vocab.word} />
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="text-[12px] font-extrabold text-[#005E9E] bg-[#E8F6FD] px-2 py-1 rounded-md tabular-nums">
          Cấp {vocab.level}
        </span>
        <button
          type="button"
          aria-label={`Luyện lặp từ ${vocab.word}`}
          title="Luyện lặp từ này"
          onClick={onDrill}
          className="w-8 h-8 rounded-lg bg-[#EDFBD0] text-[#256600] hover:bg-[#DCF5B0] flex items-center justify-center transition-colors shrink-0"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="17 1 21 5 17 9" />
            <path d="M3 11V9a4 4 0 0 1 4-4h14" />
            <polyline points="7 23 3 19 7 15" />
            <path d="M21 13v2a4 4 0 0 1-4 4H3" />
          </svg>
        </button>
        <IconBtn type="edit" label={`Sửa từ ${vocab.word}`} onClick={onEdit} />
        <IconBtn type="delete" label={`Xóa từ ${vocab.word}`} onClick={onDelete} />
      </div>
    </div>

    <div className="text-[14px] font-bold text-[#5C5C5C]">
      {vocab.meaning}
    </div>

    {vocab.example && (
      <div className="text-[13px] font-semibold text-[#525252] italic leading-relaxed">
        "{vocab.example}"
      </div>
    )}
  </article>
);

/* ─── Main Page ─── */
const HomePage = () => {
  const navigate = useNavigate();
  const [vocabularies, setVocabularies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const [editingVocab, setEditingVocab] = useState(null);
  const [deletingVocab, setDeletingVocab] = useState(null);
  const [drillingVocab, setDrillingVocab] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showCategories, setShowCategories] = useState(false);
  const [resumeInfo, setResumeInfo] = useState(null);
  const [, setSyncTick] = useState(0);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  useEffect(() => {
    const syncLocalViews = () => {
      const saved = loadPracticeSession('all');
      if (saved && saved.currentIndex > 0 && saved.currentIndex < saved.exercises.length) {
        setResumeInfo({
          current: saved.currentIndex + 1,
          total: saved.exercises.length,
        });
      } else {
        setResumeInfo(null);
      }
      setSyncTick((t) => t + 1);
    };

    fetchVocabs();
    getCategories().then(setCategories).catch(() => {});
    syncLocalViews();

    const handleSynced = () => {
      syncLocalViews();
      getCategories().then(setCategories).catch(() => {});
    };
    window.addEventListener('le-state-synced', handleSynced);
    return () => window.removeEventListener('le-state-synced', handleSynced);
  }, []);

  const fetchVocabs = async () => {
    try {
      setLoading(true);
      setVocabularies(await getAllVocabularies());
    } catch (err) {
      console.error(err);
      showToast('Không thể tải danh sách từ vựng.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (form) => {
    try {
      const updated = await updateVocabulary(editingVocab.id, form);
      setVocabularies((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
      setEditingVocab(null);
    } catch {
      showToast('Lỗi khi cập nhật từ vựng.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingVocab) return;
    try {
      setIsDeleting(true);
      await deleteVocabulary(deletingVocab.id);
      purgeWordFromStorage(deletingVocab.id);
      setVocabularies((prev) => prev.filter((v) => v.id !== deletingVocab.id));
      setDeletingVocab(null);
    } catch {
      showToast('Lỗi khi xóa từ vựng.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleAddCategory = async (name) => {
    try {
      const cat = await createCategory(name);
      setCategories((prev) => [cat, ...prev]);
    } catch {
      showToast('Lỗi khi thêm thư mục.');
    }
  };

  const handleRenameCategory = async (id, newName) => {
    try {
      const updated = await updateCategory(id, newName);
      setCategories((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch {
      showToast('Lỗi khi đổi tên thư mục.');
    }
  };

  const handleDeleteCategory = async (id) => {
    try {
      await deleteCategory(id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
      if (activeCategory === id) setActiveCategory('all');
      fetchVocabs();
    } catch {
      showToast('Lỗi khi xóa thư mục.');
    }
  };

  const handleReorderCategories = (reordered) => {
    setCategories(reordered);
    saveCategoryOrder(reordered.map((c) => String(c.id)));
  };

  const filteredVocabs = vocabularies.filter((v) => {
    const matchCat = matchCategory(v, activeCategory);
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      v.word?.toLowerCase().includes(q) ||
      v.meaning?.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });

  const activeCatName =
    categories.find((c) => c.id === activeCategory)?.name || 'Thư mục';
  const catQuery = activeCategory !== 'all' ? `?category=${activeCategory}` : '';
  const existingIdSet = new Set(vocabularies.map((v) => v.id));
  const mistakeCount = getMistakeWordIds().filter((id) => existingIdSet.has(id)).length;
  const recentCount = getRecentWordIds().filter((id) => existingIdSet.has(id)).length;
  const newWordsCount = (
    activeCategory === 'all' ? vocabularies : filteredVocabs
  ).filter((v) => (v.level ?? 0) <= 1).length;

  return (
    <div className="w-full max-w-[960px] mx-auto px-4 md:px-6 py-5 pb-8 flex flex-col gap-5">
      {toast && (
        <div
          role="alert"
          className="bg-[#FFF0F0] border border-[#C62828]/40 text-[#B71C1C] font-bold text-[14px] px-4 py-3 rounded-xl animate-fade-in-down"
        >
          {toast}
        </div>
      )}

      {/* Quick Actions */}
      <section aria-label="Hành động nhanh" className="flex flex-col gap-3">
        {(resumeInfo || recentCount > 0 || newWordsCount > 0 || mistakeCount > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {resumeInfo && (
              <button
                type="button"
                onClick={() => navigate('/practice')}
                className="w-full text-left bg-[#E8F6FD] border-2 border-[#006BB3]/40 hover:border-[#006BB3] rounded-[18px] px-4 py-3 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[14px] font-black text-[#005E9E]">
                    Tiếp tục phiên học dở
                  </div>
                  <div className="text-[13px] font-bold text-[#005E9E]/90 tabular-nums">
                    Đang ở câu {resumeInfo.current} / {resumeInfo.total}
                  </div>
                </div>
                <span className="shrink-0 px-3 py-1.5 rounded-xl bg-[#006BB3] text-white text-[13px] font-extrabold">
                  Học tiếp
                </span>
              </button>
            )}
            {recentCount > 0 && (
              <button
                type="button"
                onClick={() => navigate('/practice?mode=recent')}
                className="w-full text-left bg-[#EDFBD0] border-2 border-[#2E7D00]/40 hover:border-[#2E7D00] rounded-[18px] px-4 py-3 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[14px] font-black text-[#256600]">
                    Học dợt từ vừa thêm
                  </div>
                  <div className="text-[13px] font-bold text-[#256600]/90 tabular-nums">
                    {recentCount} từ mới thêm sẵn sàng học
                  </div>
                </div>
                <span className="shrink-0 px-3 py-1.5 rounded-xl bg-[#2E7D00] text-white text-[13px] font-extrabold">
                  Học dợt
                </span>
              </button>
            )}
            {newWordsCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  navigate(`/practice?mode=new${activeCategory !== 'all' ? `&category=${activeCategory}` : ''}`)
                }
                className="w-full text-left bg-[#F5EEFF] border-2 border-[#7E22CE]/35 hover:border-[#7E22CE] rounded-[18px] px-4 py-3 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[14px] font-black text-[#6B21A8]">
                    Từ mới chưa thuộc
                  </div>
                  <div className="text-[13px] font-bold text-[#6B21A8]/90 tabular-nums">
                    {newWordsCount} từ cấp độ mới (Cấp 0–1)
                  </div>
                </div>
                <span className="shrink-0 px-3 py-1.5 rounded-xl bg-[#7E22CE] text-white text-[13px] font-extrabold">
                  Luyện ngay
                </span>
              </button>
            )}
            {mistakeCount > 0 && (
              <button
                type="button"
                onClick={() => navigate('/practice?mode=mistakes')}
                className="w-full text-left bg-[#FFF0F0] border-2 border-[#C62828]/35 hover:border-[#C62828] rounded-[18px] px-4 py-3 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[14px] font-black text-[#B71C1C]">
                    Ôn lại từ hay sai
                  </div>
                  <div className="text-[13px] font-bold text-[#B71C1C]/90 tabular-nums">
                    {mistakeCount} từ cần luyện thêm
                  </div>
                </div>
                <span className="shrink-0 px-3 py-1.5 rounded-xl bg-[#C62828] text-white text-[13px] font-extrabold">
                  Ôn ngay
                </span>
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <ActionCard
            title="Ôn tập từ vựng"
            subtitle="Lật thẻ, nghe & gõ từ"
            bgTint="#FFF3E0"
            accentText="#C97300"
            borderHover="hover:border-[#FF9600]"
            onClick={() => navigate(`/practice${catQuery}`)}
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2c.5 4.2-2.2 6.5-2.2 9.4 0 1.4 1 2.6 2.4 2.6 1.8 0 3.1-1.7 3.1-4.1 2.3 1.9 3.7 4.4 3.7 7.1 0 3.9-3.1 7-7 7s-7-3.1-7-7c0-3.4 2.2-6.1 4.1-8.8C10.5 6.1 11.7 4.1 12 2z" />
              </svg>
            }
          />
          <ActionCard
            title="Thêm từ mới"
            subtitle="Lưu từ & tự động tra nghĩa"
            bgTint="#EDFBD0"
            accentText="#256600"
            borderHover="hover:border-[#2E7D00]"
            onClick={() => navigate('/add-word')}
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            }
          />
          <ActionCard
            title="Làm bài kiểm tra"
            subtitle="Đánh giá nhanh vốn từ"
            bgTint="#F5EEFF"
            accentText="#8E3CC0"
            borderHover="hover:border-[#CE82FF]"
            onClick={() => navigate(`/test${catQuery}`)}
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
            }
          />
        </div>
      </section>

      {/* Category filter + Manage button */}
      <div className="flex items-center gap-2">
        <div className="hide-scrollbar flex-1 flex items-center gap-2 overflow-x-auto py-0.5">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-[13px] font-extrabold border-2 transition-colors whitespace-nowrap ${
              activeCategory === 'all'
                ? 'bg-[#006BB3] border-[#006BB3] text-white'
                : 'bg-white border-[#E5E5E5] text-[#4A4A4A] hover:border-[#CFCFCF]'
            }`}
          >
            Tất cả
          </button>

          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-[13px] font-extrabold border-2 transition-colors whitespace-nowrap ${
                activeCategory === cat.id
                  ? 'bg-[#006BB3] border-[#006BB3] text-white'
                  : 'bg-white border-[#E5E5E5] text-[#4A4A4A] hover:border-[#CFCFCF]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowCategories(true)}
          aria-label="Quản lý thư mục"
          className="w-9 h-9 shrink-0 bg-white border-2 border-[#E5E5E5] hover:border-[#006BB3] hover:text-[#005E9E] text-[#525252] rounded-full flex items-center justify-center transition-colors"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>

      {/* Section header + search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <h1 className="text-[19px] font-black text-[#3C3C3C]">
            {activeCategory === 'all' ? 'Từ vựng của bạn' : activeCatName}
          </h1>
          <span className="text-[13px] font-bold text-[#525252] tabular-nums">
            {filteredVocabs.length} từ
          </span>
        </div>

        {vocabularies.length > 0 && (
          <div className="relative w-full sm:w-[240px]">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm từ hoặc nghĩa..."
              className="app-input h-[40px] pl-9 pr-3 text-[14px] bg-white"
            />
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#595959"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>
        )}
      </div>

      {/* Vocabulary list / grid */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-9 h-9 rounded-full border-4 border-[#006BB3] border-t-transparent animate-spin" />
        </div>
      ) : filteredVocabs.length === 0 ? (
        <div className="bg-white border-2 border-[#E5E5E5] rounded-[20px] p-8 text-center flex flex-col items-center">
          <div className="w-16 h-16 rounded-full bg-[#EDFBD0] text-[#256600] flex items-center justify-center mb-4">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
          </div>
          <p className="text-[16px] font-black text-[#3C3C3C] mb-1">
            {search.trim() ? 'Không tìm thấy từ phù hợp' : 'Chưa có từ vựng nào'}
          </p>
          <p className="text-[14px] text-[#525252] font-semibold mb-5 max-w-[300px]">
            {search.trim()
              ? 'Thử tìm bằng từ khóa khác nhé.'
              : activeCategory === 'all'
              ? 'Bấm "Thêm từ mới" để bắt đầu hành trình học tiếng Anh.'
              : 'Thư mục này chưa có từ nào.'}
          </p>
          {!search.trim() && (
            <div className="w-full max-w-[220px]">
              <DuoButton variant="primary" onClick={() => navigate('/add-word')}>
                Thêm từ mới
              </DuoButton>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredVocabs.map((vocab) => (
            <VocabCard
              key={vocab.id}
              vocab={vocab}
              onDrill={() => setDrillingVocab(vocab)}
              onEdit={() => setEditingVocab(vocab)}
              onDelete={() => setDeletingVocab(vocab)}
            />
          ))}
        </div>
      )}

      {/* Modals */}
      {drillingVocab && (
        <SingleWordLoopModal
          vocab={drillingVocab}
          onClose={() => setDrillingVocab(null)}
        />
      )}
      {editingVocab && (
        <EditModal
          vocab={editingVocab}
          categories={categories}
          onClose={() => setEditingVocab(null)}
          onSave={handleSave}
        />
      )}
      {deletingVocab && (
        <DeleteModal
          vocab={deletingVocab}
          onClose={() => setDeletingVocab(null)}
          onConfirm={handleConfirmDelete}
          isDeleting={isDeleting}
        />
      )}
      {showCategories && (
        <CategoriesModal
          categories={categories}
          onClose={() => setShowCategories(false)}
          onAdd={handleAddCategory}
          onRename={handleRenameCategory}
          onDelete={handleDeleteCategory}
          onReorder={handleReorderCategories}
        />
      )}
    </div>
  );
};

export default HomePage;
