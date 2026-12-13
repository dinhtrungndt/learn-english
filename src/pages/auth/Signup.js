import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DuoButton from '../../components/ui/DuoButton';
import { useAuth } from '../../contexts/AuthContext';

const EyeIcon = ({ open }) =>
  open ? (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );

const SignupPage = () => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { register } = useAuth();

  const handleSignup = async (e) => {
    e.preventDefault();
    if (!agreed) {
      setError('Vui lòng đồng ý với Chính sách bảo mật để tiếp tục.');
      return;
    }
    if (!username.trim() || !email.trim() || !password) {
      setError('Vui lòng điền đầy đủ thông tin.');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu nhập lại không khớp.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await register({
        email: email.trim(),
        password,
        username: username.trim(),
        name: username.trim(),
        role: 'student',
      });
      navigate('/login');
    } catch (err) {
      setError(err.detail || 'Có lỗi xảy ra khi đăng ký.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 w-full bg-[#2E7D00] flex flex-col min-h-[100dvh] md:min-h-[600px] overflow-y-auto">
      {/* Top green branding */}
      <div className="pt-10 pb-6 px-6 flex flex-col items-center gap-2.5 shrink-0 safe-top">
        <div className="w-[64px] h-[64px] bg-white rounded-[20px] flex items-center justify-center text-[#256600] font-black text-[34px] shadow-[0_6px_20px_rgba(0,0,0,0.14)]">
          E
        </div>
        <h1 className="text-white text-[28px] font-black tracking-tight leading-none">
          Learn E
        </h1>
      </div>

      {/* White card */}
      <div className="flex-1 w-full bg-white rounded-t-[32px] px-6 pt-7 pb-8 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] flex flex-col safe-bottom">
        <div className="text-center mb-5">
          <h2 className="text-[22px] font-black text-[#3C3C3C]">Tạo tài khoản</h2>
          <p className="text-[14px] text-[#525252] font-semibold mt-1">
            và bắt đầu học tập ngay hôm nay!
          </p>
        </div>

        <form onSubmit={handleSignup} className="flex flex-col gap-3" noValidate>
          {error && (
            <div
              role="alert"
              className="text-[#B71C1C] text-[14px] font-bold text-center bg-[#FFF0F0] border border-[#C62828]/30 px-4 py-3 rounded-xl animate-fade-in-down"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="signup-username" className="sr-only">
              Tên đăng nhập
            </label>
            <input
              id="signup-username"
              type="text"
              autoComplete="username"
              placeholder="Tên đăng nhập"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="app-input h-[50px]"
            />
          </div>

          <div>
            <label htmlFor="signup-email" className="sr-only">
              Email
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="app-input h-[50px]"
            />
          </div>

          <div className="relative flex items-center">
            <label htmlFor="signup-password" className="sr-only">
              Mật khẩu
            </label>
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Mật khẩu (tối thiểu 6 ký tự)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="app-input h-[50px] pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              className="absolute right-2 w-9 h-9 rounded-lg flex items-center justify-center text-[#595959] hover:text-[#3C3C3C] hover:bg-[#EFEFEF] transition-colors"
            >
              <EyeIcon open={showPassword} />
            </button>
          </div>

          <div className="relative flex items-center">
            <label htmlFor="signup-confirm" className="sr-only">
              Nhập lại mật khẩu
            </label>
            <input
              id="signup-confirm"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="app-input h-[50px] pr-12"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((v) => !v)}
              aria-label={showConfirmPassword ? 'Ẩn mật khẩu nhập lại' : 'Hiện mật khẩu nhập lại'}
              className="absolute right-2 w-9 h-9 rounded-lg flex items-center justify-center text-[#595959] hover:text-[#3C3C3C] hover:bg-[#EFEFEF] transition-colors"
            >
              <EyeIcon open={showConfirmPassword} />
            </button>
          </div>

          <label className="flex items-start gap-3 cursor-pointer select-none mt-2">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 w-5 h-5 rounded-md accent-[#2E7D00] shrink-0 cursor-pointer"
            />
            <span className="text-[13px] text-[#4A4A4A] font-semibold leading-snug">
              Tôi đã đọc và đồng ý với{' '}
              <span className="text-[#256600] font-bold">Chính sách bảo mật</span>{' '}
              của ứng dụng.
            </span>
          </label>

          <DuoButton
            type="submit"
            variant="primary"
            disabled={!agreed || loading}
            className="mt-2"
          >
            {loading ? 'Đang xử lý...' : 'Đăng ký'}
          </DuoButton>
        </form>

        <div className="text-center mt-auto pt-6 text-[14px] text-[#525252] font-semibold">
          Đã có tài khoản?{' '}
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="text-[#256600] hover:underline font-black"
          >
            Đăng nhập
          </button>
        </div>
      </div>
    </div>
  );
};

export default SignupPage;
