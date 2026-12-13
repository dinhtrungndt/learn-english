import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DuoButton from '../../components/ui/DuoButton';

const slides = [
  {
    bg: '#EDFBD0',
    accent: '#256600',
    title: 'Lộ trình',
    subtitle: 'linh hoạt',
    desc: 'Nội dung học được cá nhân hóa theo từng mục tiêu để giúp bạn đạt thành quả tốt nhất.',
    icon: (
      <svg width="88" height="88" viewBox="0 0 24 24" fill="none" stroke="#256600" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        <path d="M8 7h8M8 11h6" />
      </svg>
    ),
  },
  {
    bg: '#E8F6FD',
    accent: '#005E9E',
    title: 'Học tập',
    subtitle: 'mọi lúc, mọi nơi',
    desc: 'Không tiện học phát âm ở nơi đông người? Chúng tôi luôn có lựa chọn linh hoạt hơn cho bạn.',
    icon: (
      <svg width="88" height="88" viewBox="0 0 24 24" fill="none" stroke="#005E9E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="5" y="2" width="14" height="20" rx="2.5" ry="2.5" />
        <line x1="12" y1="18" x2="12.01" y2="18" strokeWidth="2.6" />
        <path d="M9 8h6M9 12h4" />
      </svg>
    ),
  },
  {
    bg: '#F5EEFF',
    accent: '#6B21A8',
    title: 'Đánh giá',
    subtitle: 'chuyên sâu',
    desc: 'Theo dõi tiến trình và đánh giá từng kỹ năng dựa trên kết quả thực tế của bạn.',
    icon: (
      <svg width="88" height="88" viewBox="0 0 24 24" fill="none" stroke="#6B21A8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
        <line x1="3" y1="20" x2="21" y2="20" />
      </svg>
    ),
  },
];

const OnboardPage = () => {
  const [current, setCurrent] = useState(0);
  const [direction, setDirection] = useState(1);
  const navigate = useNavigate();
  const slide = slides[current];
  const isLast = current === slides.length - 1;

  const goNext = () => {
    if (current < slides.length - 1) {
      setDirection(1);
      setCurrent((prev) => prev + 1);
    }
  };

  const goBack = () => {
    if (current > 0) {
      setDirection(-1);
      setCurrent((prev) => prev - 1);
    }
  };

  const finish = (path) => {
    localStorage.setItem('hasSeenOnboard', 'true');
    navigate(path);
  };

  const slideAnim = direction >= 0 ? 'animate-slide-in' : 'animate-slide-in-left';

  return (
    <div className="flex-1 w-full bg-white flex flex-col justify-between safe-top safe-bottom min-h-[100dvh] md:min-h-[600px]">
      {/* Top bar */}
      <div className="w-full flex items-center justify-between px-5 pt-5 shrink-0">
        {current > 0 ? (
          <button
            type="button"
            onClick={goBack}
            aria-label="Trang trước"
            className="w-10 h-10 -ml-2 rounded-xl flex items-center justify-center text-[#595959] hover:bg-[#F7F7F7] hover:text-[#3C3C3C] transition-colors"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        ) : (
          <div className="w-10" />
        )}

        {/* Dots */}
        <div className="flex gap-2 items-center" role="tablist" aria-label="Tiến độ giới thiệu">
          {slides.map((_, idx) => (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={current === idx}
              aria-label={`Trang ${idx + 1}`}
              onClick={() => {
                setDirection(idx >= current ? 1 : -1);
                setCurrent(idx);
              }}
              className="h-2 rounded-full transition-all duration-300 border-0 cursor-pointer"
              style={{
                width: current === idx ? 28 : 8,
                backgroundColor: current === idx ? slide.accent : '#E5E5E5',
              }}
            />
          ))}
        </div>

        {!isLast ? (
          <button
            type="button"
            onClick={() => finish('/login')}
            className="text-[14px] font-bold text-[#525252] hover:text-[#3C3C3C] px-2 py-1 rounded-lg hover:bg-[#F7F7F7] transition-colors"
          >
            Bỏ qua
          </button>
        ) : (
          <div className="w-10" />
        )}
      </div>

      {/* Illustration & copy */}
      <div className="flex-1 flex flex-col items-center justify-center px-8 py-8 gap-8">
        <div
          key={`icon-${current}`}
          className="w-[196px] h-[196px] rounded-full flex items-center justify-center shrink-0 animate-pop-in"
          style={{ backgroundColor: slide.bg }}
        >
          {slide.icon}
        </div>

        <div key={`text-${current}`} className={`text-center ${slideAnim}`}>
          <h1 className="text-[30px] font-black text-[#3C3C3C] leading-tight">
            {slide.title}
          </h1>
          <h2
            className="text-[30px] font-black leading-tight mb-4"
            style={{ color: slide.accent }}
          >
            {slide.subtitle}
          </h2>
          <p className="text-[15px] text-[#4A4A4A] font-semibold leading-relaxed max-w-[300px] mx-auto">
            {slide.desc}
          </p>
        </div>
      </div>

      {/* Bottom buttons */}
      <div className="w-full px-6 pb-7 pt-2 shrink-0 flex flex-col gap-3">
        {isLast ? (
          <div className="flex gap-3">
            <DuoButton variant="secondary" className="flex-1" onClick={() => finish('/login')}>
              Đăng nhập
            </DuoButton>
            <DuoButton variant="primary" className="flex-1" onClick={() => finish('/signup')}>
              Đăng ký
            </DuoButton>
          </div>
        ) : (
          <DuoButton variant="primary" onClick={goNext}>
            Tiếp tục
          </DuoButton>
        )}
        <p className="text-center text-[12px] font-bold text-[#595959] tabular-nums">
          {current + 1} / {slides.length}
        </p>
      </div>
    </div>
  );
};

export default OnboardPage;
