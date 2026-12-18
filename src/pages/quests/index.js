import { useEffect, useState } from 'react';
import DuoButton from '../../components/ui/DuoButton';
import { addCustomXP } from '../../services/authService';
import { claimQuestReward, getDailyQuests } from '../../services/questService';

const QUEST_THEMES = {
  xp: {
    bar: '#FFC800',
    barBg: '#FFF8E0',
    iconBg: '#FFF8E0',
    accentText: '#9A6700',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="#FFC800" stroke="#7A4F00" strokeWidth="1.4">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    ),
  },
  sessions: {
    bar: '#FF9600',
    barBg: '#FFF3E0',
    iconBg: '#FFF3E0',
    accentText: '#9A4E00',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="#C25E00">
        <path d="M12 2c.5 4.2-2.2 6.5-2.2 9.4 0 1.4 1 2.6 2.4 2.6 1.8 0 3.1-1.7 3.1-4.1 2.3 1.9 3.7 4.4 3.7 7.1 0 3.9-3.1 7-7 7s-7-3.1-7-7c0-3.4 2.2-6.1 4.1-8.8C10.5 6.1 11.7 4.1 12 2z" />
      </svg>
    ),
  },
  words: {
    bar: '#2E7D00',
    barBg: '#EDFBD0',
    iconBg: '#EDFBD0',
    accentText: '#256600',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#256600" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
};

const Countdown = () => {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const calc = () => {
      const now = new Date();
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      const diff = midnight - now;
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setTimeLeft(
        `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      );
    };
    calc();
    const id = setInterval(calc, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="inline-flex items-center gap-1.5 bg-[#F5EEFF] text-[#7E22CE] rounded-full px-3.5 py-1 text-[12px] font-extrabold tabular-nums">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
      Reset sau {timeLeft}
    </div>
  );
};

const QuestCard = ({ quest, onClaim, claimingId }) => {
  const { id, title, desc, target, current, isClaimed } = quest;
  const theme = QUEST_THEMES[id] || QUEST_THEMES.xp;
  const pct = Math.min(100, (current / target) * 100);
  const isCompleted = current >= target;
  const isClaiming = claimingId === id;

  return (
    <div
      className={`bg-white rounded-[20px] p-4 md:p-5 border-2 flex flex-col gap-3.5 transition-colors ${
        isClaimed
          ? 'border-[#E5E5E5] opacity-80'
          : isCompleted
          ? 'border-[#FFC800]'
          : 'border-[#E5E5E5]'
      }`}
    >
      <div className="flex items-center gap-3.5">
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: theme.iconBg }}
        >
          {theme.icon}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-[16px] font-black text-[#3C3C3C]">{title}</h3>
            {isClaimed && (
              <span className="text-[12px] font-extrabold bg-[#EDFBD0] text-[#256600] px-2 py-0.5 rounded-md">
                XONG
              </span>
            )}
          </div>
          <p className="text-[13px] font-semibold text-[#525252] mt-0.5">
            {desc}
          </p>
        </div>

        <div className="shrink-0 bg-[#FFF8E0] rounded-xl px-3 py-1.5 text-center">
          <div className="text-[14px] font-black text-[#7A4F00] leading-none tabular-nums">
            +15
          </div>
          <div className="text-[12px] font-extrabold text-[#7A4F00] mt-0.5">
            XP
          </div>
        </div>
      </div>

      {/* Progress */}
      <div>
        <div className="flex justify-between text-[12px] font-extrabold mb-1.5">
          <span className="text-[#525252]">Tiến độ</span>
          <span
            className="tabular-nums"
            style={{ color: isCompleted ? theme.accentText : '#525252' }}
          >
            {Math.min(current, target)} / {target}
          </span>
        </div>
        <div
          className="h-3.5 rounded-full overflow-hidden"
          style={{ backgroundColor: theme.barBg }}
        >
          <div
            className="h-full rounded-full transition-all duration-500 ease-out"
            style={{ width: `${pct}%`, backgroundColor: theme.bar }}
          />
        </div>
      </div>

      {isCompleted && !isClaimed && (
        <DuoButton
          variant="yellow"
          disabled={isClaiming}
          onClick={() => onClaim(id)}
        >
          {isClaiming ? 'Đang nhận...' : 'Nhận thưởng +15 XP'}
        </DuoButton>
      )}

      {isClaimed && (
        <div className="h-[46px] rounded-[14px] border-2 border-[#E5E5E5] bg-[#F7F7F7] flex items-center justify-center text-[14px] font-extrabold text-[#525252]">
          Đã nhận thưởng hôm nay
        </div>
      )}
    </div>
  );
};

const QuestsPage = () => {
  const [quests, setQuests] = useState(null);
  const [claimingId, setClaimingId] = useState(null);

  useEffect(() => {
    setQuests(getDailyQuests());
    const handleSynced = () => setQuests(getDailyQuests());
    window.addEventListener('le-state-synced', handleSynced);
    return () => window.removeEventListener('le-state-synced', handleSynced);
  }, []);

  const handleClaim = async (type) => {
    setClaimingId(type);
    try {
      if (claimQuestReward(type)) {
        await addCustomXP(15);
        setQuests(getDailyQuests());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setClaimingId(null);
    }
  };

  if (!quests) return null;

  const questList = [
    {
      id: 'xp',
      title: 'Thợ săn điểm số',
      desc: 'Đạt 50 XP trong ngày',
      target: 50,
      current: quests.xp,
      isClaimed: quests.claimed.xp,
    },
    {
      id: 'sessions',
      title: 'Kỷ luật thép',
      desc: 'Hoàn thành 3 vòng ôn tập',
      target: 3,
      current: quests.sessions,
      isClaimed: quests.claimed.sessions,
    },
    {
      id: 'words',
      title: 'Mở rộng vốn từ',
      desc: 'Thêm 5 từ vựng mới',
      target: 5,
      current: quests.words,
      isClaimed: quests.claimed.words,
    },
  ];

  const doneCount = questList.filter((q) => q.isClaimed).length;
  const allClaimed = doneCount === questList.length;

  return (
    <div className="w-full max-w-[680px] mx-auto px-4 md:px-6 py-5 pb-10 flex flex-col gap-4">
      <div className="bg-white border-2 border-[#E5E5E5] rounded-[22px] p-5 text-center flex flex-col items-center gap-2">
        <h1 className="text-[22px] font-black text-[#3C3C3C]">
          Nhiệm vụ hằng ngày
        </h1>
        <Countdown />
        <p className="text-[13px] font-bold text-[#525252] mt-1 tabular-nums">
          Đã hoàn thành {doneCount} / {questList.length} nhiệm vụ
        </p>
      </div>

      {allClaimed && (
        <div className="bg-[#EDFBD0] border-2 border-[#2E7D00] rounded-[20px] p-4 flex items-center gap-3 animate-fade-in-up">
          <div className="w-10 h-10 rounded-xl bg-[#2E7D00] text-white flex items-center justify-center shrink-0">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <div>
            <div className="text-[15px] font-black text-[#357D00]">
              Hoàn thành tất cả!
            </div>
            <div className="text-[13px] font-semibold text-[#256600]">
              Quay lại ngày mai để nhận nhiệm vụ mới.
            </div>
          </div>
        </div>
      )}

      {questList.map((q, i) => (
        <div
          key={q.id}
          className="animate-fade-in-up"
          style={{ animationDelay: `${i * 0.05}s` }}
        >
          <QuestCard
            quest={q}
            onClaim={handleClaim}
            claimingId={claimingId}
          />
        </div>
      ))}
    </div>
  );
};

export default QuestsPage;
