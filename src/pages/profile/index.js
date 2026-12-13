import { useEffect, useState } from 'react';
import DuoButton from '../../components/ui/DuoButton';
import { useAuth } from '../../contexts/AuthContext';
import { getLeaderboard } from '../../services/authService';

const getLeague = (xp) => {
  if (xp >= 500) return { name: 'Vàng', text: '#7A4F00', bg: '#FFF8E0' };
  if (xp >= 100) return { name: 'Bạc', text: '#5F6368', bg: '#F1F3F4' };
  return { name: 'Đồng', text: '#8C4E1F', bg: '#FCEEE3' };
};

const StatCard = ({ value, label, valueColor }) => (
  <div className="bg-white border-2 border-[#E5E5E5] rounded-[18px] p-4 flex flex-col gap-0.5">
    <span
      className="text-[22px] font-black leading-tight tabular-nums truncate"
      style={{ color: valueColor || '#3C3C3C' }}
    >
      {value}
    </span>
    <span className="text-[12px] font-bold text-[#525252]">{label}</span>
  </div>
);

const ProfilePage = () => {
  const { user, logout } = useAuth();
  const [rank, setRank] = useState(null);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const firstLetter = user?.name ? user.name.charAt(0).toUpperCase() : 'U';
  const xp = user?.xp || 0;
  const league = getLeague(xp);

  const joinDate = user?.created_at ? new Date(user.created_at) : null;
  const joinStr = joinDate
    ? joinDate.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' })
    : null;

  useEffect(() => {
    if (!user?.id) return;
    getLeaderboard()
      .then((board) => {
        const idx = board.findIndex((u) => u.id === user.id);
        setRank(idx >= 0 ? idx + 1 : null);
      })
      .catch(console.error);
  }, [user?.id]);

  let nextThreshold = null;
  let nextLabel = '';
  if (xp < 100) {
    nextThreshold = 100;
    nextLabel = 'đến Giải Bạc';
  } else if (xp < 500) {
    nextThreshold = 500;
    nextLabel = 'đến Giải Vàng';
  }
  const pct = nextThreshold ? Math.min((xp / nextThreshold) * 100, 100) : 100;

  return (
    <div className="w-full max-w-[760px] mx-auto px-4 md:px-6 py-5 pb-10 flex flex-col gap-4 animate-fade-in">
      {/* Hero Profile Card */}
      <div className="bg-white border-2 border-[#E5E5E5] rounded-[22px] p-5 md:p-6 flex items-center gap-4">
        <div className="w-[72px] h-[72px] md:w-[84px] md:h-[84px] rounded-full bg-[#7E22CE] flex items-center justify-center text-[30px] md:text-[34px] font-black text-white shrink-0 border-4 border-[#F5EEFF]">
          {firstLetter}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-[22px] font-black text-[#3C3C3C] truncate">
            {user?.name || 'Học viên'}
          </h1>
          <p className="text-[14px] font-bold text-[#525252] truncate">
            @{user?.username || 'user'}
          </p>
          <div className="flex items-center gap-2 flex-wrap mt-2">
            <span
              className="text-[12px] font-extrabold px-2.5 py-0.5 rounded-full"
              style={{ color: league.text, backgroundColor: league.bg }}
            >
              Giải {league.name}
            </span>
            {joinStr && (
              <span className="text-[12px] font-bold text-[#005E9E] bg-[#E8F6FD] px-2.5 py-0.5 rounded-full">
                Tham gia {joinStr}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* League Progress */}
      <div className="bg-white border-2 border-[#E5E5E5] rounded-[22px] p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <div className="text-[16px] font-black" style={{ color: league.text }}>
              Giải {league.name}
            </div>
            <div className="text-[13px] font-bold text-[#525252] tabular-nums">
              {xp.toLocaleString()} XP tích lũy
            </div>
          </div>
          {rank && (
            <div className="bg-[#F5EEFF] rounded-xl px-3.5 py-1.5 text-center shrink-0">
              <div className="text-[18px] font-black text-[#7E22CE] leading-none tabular-nums">
                #{rank}
              </div>
              <div className="text-[12px] font-extrabold text-[#7E22CE]/80 mt-0.5">
                Xếp hạng
              </div>
            </div>
          )}
        </div>

        {nextThreshold ? (
          <>
            <div className="flex justify-between text-[12px] font-bold text-[#525252] mb-1.5 tabular-nums">
              <span>{xp} XP</span>
              <span>
                {nextThreshold} XP {nextLabel}
              </span>
            </div>
            <div className="h-3 rounded-full bg-[#F1F1F1] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FFC800] to-[#FF9600] transition-all duration-700"
                style={{ width: `${pct}%` }}
              />
            </div>
          </>
        ) : (
          <div className="text-[13px] font-extrabold text-[#7A4F00] bg-[#FFF8E0] rounded-xl py-2 px-3 text-center">
            Bạn đã đạt hạng cao nhất: Giải Vàng!
          </div>
        )}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard
          value={user?.streak || 0}
          label="Ngày streak"
          valueColor="#C97300"
        />
        <StatCard
          value={xp.toLocaleString()}
          label="Tổng XP"
          valueColor="#9A6700"
        />
        <StatCard
          value={user?.total_words ?? 0}
          label="Từ vựng"
          valueColor="#005E9E"
        />
        <StatCard
          value={user?.accuracy ? `${user.accuracy}%` : '—'}
          label="Độ chính xác"
          valueColor="#256600"
        />
      </div>

      {/* Logout with inline confirm */}
      <div className="bg-white border-2 border-[#E5E5E5] rounded-[22px] p-5">
        {confirmLogout ? (
          <div className="flex flex-col gap-3">
            <p className="text-[14px] font-bold text-[#3C3C3C] text-center">
              Bạn có chắc chắn muốn đăng xuất khỏi tài khoản?
            </p>
            <div className="flex gap-3">
              <DuoButton variant="ghost" onClick={() => setConfirmLogout(false)}>
                Hủy
              </DuoButton>
              <DuoButton variant="danger" onClick={() => logout()}>
                Đăng xuất
              </DuoButton>
            </div>
          </div>
        ) : (
          <DuoButton variant="danger" onClick={() => setConfirmLogout(true)}>
            Đăng xuất
          </DuoButton>
        )}
      </div>
    </div>
  );
};

export default ProfilePage;
