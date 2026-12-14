import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

export const NAV_TABS = [
  {
    id: 'home',
    path: '/',
    label: 'Trang chủ',
    mobileLabel: 'Nhà',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
  },
  {
    id: 'practice',
    path: '/practice',
    label: 'Luyện tập',
    mobileLabel: 'Ôn tập',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
      </svg>
    ),
  },
  {
    id: 'skills',
    path: '/skills',
    label: '4 Kỹ năng',
    mobileLabel: 'Kỹ năng',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    id: 'stories',
    path: '/stories',
    label: 'Đọc truyện',
    mobileLabel: 'Truyện',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </svg>
    ),
  },
  {
    id: 'leaderboard',
    path: '/leaderboard',
    label: 'Xếp hạng',
    mobileLabel: 'Top',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="13" width="5" height="9" rx="1.5" />
        <rect x="9.5" y="8" width="5" height="14" rx="1.5" />
        <rect x="17" y="4" width="5" height="18" rx="1.5" />
      </svg>
    ),
  },
  {
    id: 'quests',
    path: '/quests',
    label: 'Nhiệm vụ',
    mobileLabel: 'Nhiệm vụ',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
      </svg>
    ),
  },
  {
    id: 'profile',
    path: '/profile',
    label: 'Hồ sơ',
    mobileLabel: 'Hồ sơ',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
];

/* Desktop Left Sidebar */
export const DesktopSidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <aside className="hidden md:flex md:flex-col md:w-[232px] lg:w-[256px] shrink-0 bg-white border-r-2 border-[#E5E5E5] h-full p-4">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="flex items-center gap-3 px-3 py-2 mb-6 text-left rounded-xl hover:bg-[#F7F7F7] transition-colors"
      >
        <span className="w-10 h-10 rounded-xl bg-[#2E7D00] flex items-center justify-center text-white font-black text-xl shadow-[0_3px_10px_rgba(46,125,0,0.26)]">
          E
        </span>
        <div>
          <div className="font-black text-[20px] leading-tight text-[#256600] tracking-tight">
            Learn E
          </div>
          <div className="text-[12px] font-bold text-[#595959]">
            by ZEN
          </div>
        </div>
      </button>

      <nav className="flex flex-col gap-1.5 flex-1" aria-label="Điều hướng chính">
        {NAV_TABS.map((tab) => {
          const isActive =
            tab.path === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(tab.path);

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigate(tab.path)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex items-center gap-3.5 px-3.5 py-3 rounded-xl font-extrabold text-[15px] transition-all border-2 ${
                isActive
                  ? 'bg-[#EDFBD0] text-[#256600] border-[#B8EB78]'
                  : 'bg-transparent text-[#4A4A4A] border-transparent hover:bg-[#F7F7F7] hover:text-[#3C3C3C]'
              }`}
            >
              <span className="shrink-0">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={() => navigate('/add-word')}
        className="duo-press mt-4 w-full h-[46px] rounded-xl bg-[#006BB3] text-white font-extrabold text-[14px] shadow-[0_4px_12px_rgba(0,107,179,0.26)] hover:bg-[#005794] flex items-center justify-center gap-2"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        Thêm từ mới
      </button>
    </aside>
  );
};

/* Mobile Bottom Tab Bar (docked inside flex column, never overlaps content) */
const Footer = () => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <nav
      aria-label="Thanh điều hướng di động"
      className="md:hidden shrink-0 w-full bg-white border-t-2 border-[#E5E5E5] safe-bottom z-20"
    >
      <div className="flex items-center justify-between h-[64px] px-1 overflow-x-auto hide-scrollbar">
        {NAV_TABS.map((tab) => {
          const isActive =
            tab.path === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(tab.path);

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigate(tab.path)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex-1 min-w-[56px] h-[54px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors relative shrink-0 ${
                isActive ? 'text-[#256600]' : 'text-[#595959]'
              }`}
            >
              <span
                className={`w-10 h-7 flex items-center justify-center rounded-lg transition-colors ${
                  isActive ? 'bg-[#EDFBD0] text-[#256600]' : ''
                }`}
              >
                {tab.icon}
              </span>
              <span
                className={`text-[12px] leading-none tracking-[-0.01em] whitespace-nowrap ${
                  isActive ? 'font-extrabold' : 'font-bold'
                }`}
              >
                {tab.mobileLabel || tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default Footer;
