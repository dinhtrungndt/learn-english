import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { getLeaderboard } from '../../services/authService';

const getLeagueData = (xp) => {
  if (xp >= 500) return { name: 'Vàng', color: '#7A4F00', bg: '#FFF8E0' };
  if (xp >= 100) return { name: 'Bạc', color: '#5F6368', bg: '#F1F3F4' };
  return { name: 'Đồng', color: '#8C4E1F', bg: '#FCEEE3' };
};

const AVATAR_COLORS = ['#7E22CE', '#006BB3', '#C25E00', '#2E7D00', '#C62828', '#0F766E'];
const getAvatarColor = (index) => AVATAR_COLORS[index % AVATAR_COLORS.length];

const Podium = ({ top3 }) => {
  if (top3.length === 0) return null;

  const order = [1, 0, 2]; // 2nd, 1st, 3rd
  const heights = ['h-[78px]', 'h-[108px]', 'h-[62px]'];
  const sizes = ['w-12 h-12 text-lg', 'w-16 h-16 text-2xl', 'w-12 h-12 text-base'];
  const blockBg = [
    'bg-gradient-to-b from-[#FFE566] to-[#FFC800] text-[#5F4300]',
    'bg-gradient-to-b from-[#E5E7EB] to-[#B0B7C3] text-[#374151]',
    'bg-gradient-to-b from-[#E8A87C] to-[#C87634] text-[#4A2508]',
  ];

  return (
    <div className="flex items-end justify-center gap-3 pt-6 px-4">
      {order.map((rankIdx) => {
        const player = top3[rankIdx];
        if (!player) return <div key={rankIdx} className="flex-1" />;
        const isFirst = rankIdx === 0;
        const firstLetter = player.name ? player.name.charAt(0).toUpperCase() : 'U';

        return (
          <div key={player.id} className="flex-1 max-w-[140px] flex flex-col items-center gap-1.5 min-w-0">
            <div
              className={`${sizes[rankIdx]} rounded-full flex items-center justify-center font-black text-white border-[3px] border-white ${
                isFirst ? 'ring-[3px] ring-[#FFC800]' : ''
              }`}
              style={{ backgroundColor: getAvatarColor(rankIdx) }}
            >
              {firstLetter}
            </div>

            <span
              className={`${
                isFirst ? 'text-[14px]' : 'text-[12px]'
              } font-extrabold text-[#3C3C3C] truncate max-w-full text-center`}
            >
              {player.name}
            </span>

            <span className="text-[12px] font-extrabold text-[#7A4F00] bg-[#FFF8E0] px-2 py-0.5 rounded-md tabular-nums">
              {(player.xp || 0).toLocaleString()} XP
            </span>

            <div
              className={`w-full ${heights[rankIdx]} ${blockBg[rankIdx]} rounded-t-xl flex items-center justify-center font-black text-[22px] mt-1 tabular-nums`}
            >
              #{rankIdx + 1}
            </div>
          </div>
        );
      })}
    </div>
  );
};

const PlayerRow = ({ player, index, isMe }) => {
  const league = getLeagueData(player.xp || 0);
  const firstLetter = player.name ? player.name.charAt(0).toUpperCase() : 'U';

  return (
    <div
      className={`flex items-center gap-3 px-4 py-3 rounded-[18px] border-2 transition-colors ${
        isMe
          ? 'bg-[#E8F6FD] border-[#006BB3]'
          : 'bg-white border-[#E5E5E5]'
      }`}
    >
      <span className="w-8 text-center text-[14px] font-black text-[#525252] shrink-0 tabular-nums">
        #{index + 1}
      </span>

      <div
        className="w-11 h-11 rounded-full flex items-center justify-center text-[17px] font-black text-white shrink-0"
        style={{ backgroundColor: getAvatarColor(index) }}
      >
        {firstLetter}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span
            className={`text-[15px] font-black truncate ${
              isMe ? 'text-[#005E9E]' : 'text-[#3C3C3C]'
            }`}
          >
            {player.name}
          </span>
          {isMe && (
            <span className="text-[12px] font-extrabold text-white bg-[#006BB3] px-1.5 py-0.5 rounded shrink-0">
              BẠN
            </span>
          )}
        </div>
        <span
          className="inline-block text-[12px] font-bold px-2 py-0.5 rounded mt-0.5"
          style={{ color: league.color, backgroundColor: league.bg }}
        >
          Giải {league.name}
        </span>
      </div>

      <div className="text-right shrink-0">
        <div className="text-[16px] font-black text-[#7A4F00] tabular-nums leading-tight">
          {(player.xp || 0).toLocaleString()}
        </div>
        <div className="text-[12px] font-bold text-[#525252]">XP</div>
      </div>
    </div>
  );
};

const LeaderboardPage = () => {
  const { user } = useAuth();
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLeaderboard = async () => {
      try {
        setLoading(true);
        const data = await getLeaderboard();
        setLeaderboard(data);
      } catch (err) {
        console.error('Lỗi tải bảng xếp hạng:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchLeaderboard();
  }, []);

  const top3 = leaderboard.slice(0, 3);
  const rest = leaderboard.slice(3);
  const myRank = leaderboard.findIndex((p) => p.id === user?.id);

  return (
    <div className="w-full max-w-[760px] mx-auto px-4 md:px-6 py-5 pb-10 flex flex-col gap-5">
      {/* Header banner */}
      <div className="bg-white border-2 border-[#E5E5E5] rounded-[22px] overflow-hidden">
        <div className="px-5 pt-6 pb-3 text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-[#FFF8E0] text-[#7A4F00] flex items-center justify-center mb-2.5">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
              <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
              <path d="M4 22h16" />
              <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
              <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
              <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
            </svg>
          </div>
          <h1 className="text-[22px] font-black text-[#3C3C3C]">
            Bảng xếp hạng
          </h1>
          <p className="text-[14px] font-semibold text-[#525252] mt-0.5">
            Cạnh tranh điểm XP với các học viên khác
          </p>
          {!loading && myRank >= 0 && (
            <span className="mt-3 px-4 py-1 bg-[#E8F6FD] text-[#005E9E] rounded-full text-[13px] font-extrabold tabular-nums">
              Xếp hạng của bạn: #{myRank + 1}
            </span>
          )}
        </div>

        {!loading && top3.length > 0 && (
          <div className="border-t-2 border-[#E5E5E5] bg-[#FAFAFA]">
            <Podium top3={top3} />
          </div>
        )}
      </div>

      {/* Loading / Empty / Rest */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-9 h-9 rounded-full border-4 border-[#006BB3] border-t-transparent animate-spin" />
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="bg-white border-2 border-[#E5E5E5] rounded-[20px] p-8 text-center">
          <p className="text-[16px] font-black text-[#3C3C3C] mb-1">
            Chưa có dữ liệu xếp hạng
          </p>
          <p className="text-[14px] text-[#525252] font-semibold">
            Hãy là người đầu tiên ghi điểm XP hôm nay!
          </p>
        </div>
      ) : (
        rest.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <h2 className="text-[13px] font-extrabold text-[#525252] uppercase tracking-wider px-1">
              Những học viên khác
            </h2>
            {rest.map((player, i) => (
              <div
                key={player.id}
                className="animate-fade-in-up"
                style={{ animationDelay: `${i * 0.03}s` }}
              >
                <PlayerRow
                  player={player}
                  index={i + 3}
                  isMe={player.id === user?.id}
                />
              </div>
            ))}
          </section>
        )
      )}
    </div>
  );
};

export default LeaderboardPage;
