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

const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHint, setShowForgotHint] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await login(username.trim(), password);
      navigate('/');
    } catch (err) {
      setError(err.detail || 'Tài khoản hoặc mật khẩu không đúng.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 w-full bg-[#2E7D00] flex flex-col min-h-[100dvh] md:min-h-[600px] overflow-y-auto">
      {/* Top green branding */}
      <div className="pt-12 pb-8 px-6 flex flex-col items-center gap-3 shrink-0 safe-top">
        <div className="w-[72px] h-[72px] bg-white rounded-[22px] flex items-center justify-center text-[#256600] font-black text-[38px] shadow-[0_6px_20px_rgba(0,0,0,0.14)]">
          E
        </div>
        <h1 className="text-white text-[32px] font-black tracking-tight leading-none">
          Learn E
        </h1>
      </div>

      {/* White card */}
      <div className="flex-1 w-full bg-white rounded-t-[32px] px-6 pt-8 pb-8 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] flex flex-col safe-bottom">
        <div className="text-center mb-6">
          <h2 className="text-[22px] font-black text-[#3C3C3C]">Đăng nhập</h2>
          <p className="text-[14px] text-[#525252] font-semibold mt-1">
            để tiếp tục vươn tới mục tiêu!
          </p>
        </div>

        <form onSubmit={handleLogin} className="flex flex-col gap-3.5" noValidate>
          {error && (
            <div
              role="alert"
              className="text-[#B71C1C] text-[14px] font-bold text-center bg-[#FFF0F0] border border-[#C62828]/30 px-4 py-3 rounded-xl animate-fade-in-down"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="login-username" className="sr-only">
              Tên đăng nhập hoặc Email
            </label>
            <input
              id="login-username"
              type="text"
              autoComplete="username"
              placeholder="Tên đăng nhập / Email"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="app-input h-[52px]"
            />
          </div>

          <div className="relative flex items-center">
            <label htmlFor="login-password" className="sr-only">
              Mật khẩu
            </label>
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Mật khẩu"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="app-input h-[52px] pr-12"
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

          <div className="text-right -mt-1">
            <button
              type="button"
              onClick={() => setShowForgotHint((v) => !v)}
              className="text-[13px] text-[#4A4A4A] hover:text-[#005E9E] font-bold transition-colors"
            >
              Quên mật khẩu?
            </button>
          </div>

          {showForgotHint && (
            <div className="text-[13px] font-semibold text-[#005E9E] bg-[#E8F6FD] rounded-xl px-4 py-2.5 animate-fade-in-down">
              Vui lòng liên hệ giáo viên ZEN hoặc hotline <strong className="tabular-nums">0889.541.507</strong> để được cấp lại mật khẩu.
            </div>
          )}

          <DuoButton type="submit" variant="primary" disabled={loading} className="mt-2">
            {loading ? 'Đang xử lý...' : 'Đăng nhập'}
          </DuoButton>
        </form>

        <div className="text-center mt-auto pt-8 text-[14px] text-[#525252] font-semibold">
          Chưa có tài khoản?{' '}
          <button
            type="button"
            onClick={() => navigate('/signup')}
            className="text-[#256600] hover:underline font-black"
          >
            Đăng ký ngay
          </button>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
