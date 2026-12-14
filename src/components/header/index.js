import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

const MAIN_TABS = ['/', '/practice', '/skills', '/stories', '/leaderboard', '/quests', '/profile'];

const ROUTE_TITLES = {
  '/add-word': 'Thêm từ mới',
  '/test': 'Kiểm tra từ vựng',
  '/practice': 'Ôn tập',
  '/skills': '4 Kỹ năng',
  '/skills/practice': 'Luyện kỹ năng',
  '/stories': 'Đọc truyện',
  '/leaderboard': 'Bảng xếp hạng',
  '/quests': 'Nhiệm vụ',
  '/profile': 'Hồ sơ',
};

const Header = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const showBack = !MAIN_TABS.includes(location.pathname);
  const pageTitle =
    ROUTE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/stories/') ? 'Đọc truyện' : undefined);

  const streak = user?.streak ?? 0;
  const xp = user?.xp ?? 0;
  const totalWords = user?.total_words ?? 0;

  return (
    <header className="shrink-0 w-full bg-white border-b-2 border-[#E5E5E5] safe-top z-20">
      <div className="h-[60px] md:h-[64px] w-full max-w-[960px] mx-auto px-4 md:px-6 flex items-center justify-between gap-3">
        {/* Left: Back button or Brand / Flag */}
        <div className="flex items-center gap-3 min-w-0">
          {showBack ? (
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Quay lại"
              className="w-10 h-10 -ml-2 rounded-xl flex items-center justify-center text-[#525252] hover:bg-[#F7F7F7] hover:text-[#3C3C3C] transition-colors shrink-0"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="Trang chủ Learn E"
              className="flex items-center gap-2 md:hidden shrink-0"
            >
              <span className="w-8 h-8 rounded-lg bg-[#2E7D00] flex items-center justify-center text-white font-black text-base shadow-[0_2px_8px_rgba(46,125,0,0.24)]">
                E
              </span>
              <span className="font-black text-[18px] text-[#256600] tracking-tight">
                Learn E
              </span>
            </button>
          )}

          {pageTitle && (
            <span className="font-extrabold text-[16px] md:text-[18px] text-[#3C3C3C] truncate">
              {pageTitle}
            </span>
          )}
        </div>

        {/* Right: Real user stats */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/quests')}
            title="Chuỗi ngày học liên tiếp"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-[#FFF3E0] transition-colors"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="#C25E00" aria-hidden="true">
              <path d="M12 2c.5 4.2-2.2 6.5-2.2 9.4 0 1.4 1 2.6 2.4 2.6 1.8 0 3.1-1.7 3.1-4.1 2.3 1.9 3.7 4.4 3.7 7.1 0 3.9-3.1 7-7 7s-7-3.1-7-7c0-3.4 2.2-6.1 4.1-8.8C10.5 6.1 11.7 4.1 12 2z" />
            </svg>
            <span className="text-[14px] font-extrabold text-[#9A4E00] tabular-nums">
              {streak}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/leaderboard')}
            title="Tổng điểm kinh nghiệm (XP)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-[#FFF8E0] transition-colors"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="#FFC800" stroke="#D4A600" strokeWidth="1.2" aria-hidden="true">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
            </svg>
            <span className="text-[14px] font-extrabold text-[#7A4F00] tabular-nums">
              {xp.toLocaleString()}
            </span>
          </button>

          {totalWords > 0 && (
            <button
              type="button"
              onClick={() => navigate('/')}
              title="Từ vựng đã lưu"
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-[#E8F6FD] transition-colors"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#006BB3" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
              <span className="text-[14px] font-extrabold text-[#005E9E] tabular-nums">
                {totalWords}
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
