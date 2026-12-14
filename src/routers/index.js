import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Footer, { DesktopSidebar } from '../components/footer';
import Header from '../components/header';
import { useAuth } from '../contexts/AuthContext';
import LoginPage from '../pages/auth/Login';
import SignupPage from '../pages/auth/Signup';
import HomePage from '../pages/home';
import OnboardPage from '../pages/onboard';
import ProfilePage from '../pages/profile';
import PracticePage from '../pages/practice';
import LeaderboardPage from '../pages/leaderboard';
import QuestsPage from '../pages/quests';
import AddWordPage from '../pages/vocabulary/AddWord';
import TestPage from '../pages/test';
import StoriesPage from '../pages/stories';
import StoryReader from '../pages/stories/StoryReader';
import SkillsPage from '../pages/skills';
import SkillPracticePage from '../pages/skills/SkillPractice';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const hasSeenOnboard = localStorage.getItem('hasSeenOnboard');

  if (loading) return null;

  if (!isAuthenticated) {
    if (!hasSeenOnboard) {
      return <Navigate to="/onboard" replace />;
    }
    return <Navigate to="/login" replace />;
  }
  return children;
};

const PublicRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) return null;

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return children;
};

/* Main responsive layout: Bottom bar on mobile, Left sidebar on tablet/desktop */
const MainLayout = ({ children }) => {
  return (
    <div className="h-[100dvh] w-full flex bg-[#F7F7F7] overflow-hidden">
      <DesktopSidebar />
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto overflow-x-hidden">
          {children}
        </main>
        <Footer />
      </div>
    </div>
  );
};

/* Auth & Onboarding layout: full-screen on mobile, centered card on desktop */
const AuthLayout = ({ children, variant = 'green' }) => {
  const bgClass = variant === 'white' ? 'bg-white md:bg-[#F7F7F7]' : 'bg-[#2E7D00] md:bg-[#256600]';
  return (
    <div
      className={`min-h-[100dvh] w-full flex items-stretch md:items-center justify-center md:p-6 ${bgClass}`}
    >
      <div className="w-full md:max-w-[460px] md:min-h-[600px] bg-white md:rounded-[28px] md:shadow-[0_18px_48px_rgba(0,0,0,0.16)] flex flex-col overflow-hidden">
        {children}
      </div>
    </div>
  );
};

export const Routers = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Protected Routes */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <MainLayout>
                <HomePage />
              </MainLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <MainLayout>
                <ProfilePage />
              </MainLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/practice"
          element={
            <ProtectedRoute>
              <MainLayout>
                <PracticePage />
              </MainLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/add-word"
          element={
            <ProtectedRoute>
              <MainLayout>
                <AddWordPage />
              </MainLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/test"
          element={
            <ProtectedRoute>
              <MainLayout>
                <TestPage />
              </MainLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/skills"
          element={
            <ProtectedRoute>
              <MainLayout>
                <SkillsPage />
              </MainLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/skills/practice"
          element={
            <ProtectedRoute>
              <MainLayout>
                <SkillPracticePage />
              </MainLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/stories"
          element={
            <ProtectedRoute>
              <MainLayout>
                <StoriesPage />
              </MainLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/stories/:id"
          element={
            <ProtectedRoute>
              <MainLayout>
                <StoryReader />
              </MainLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/leaderboard"
          element={
            <ProtectedRoute>
              <MainLayout>
                <LeaderboardPage />
              </MainLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/quests"
          element={
            <ProtectedRoute>
              <MainLayout>
                <QuestsPage />
              </MainLayout>
            </ProtectedRoute>
          }
        />

        {/* Public Routes */}
        <Route
          path="/onboard"
          element={
            <PublicRoute>
              <AuthLayout variant="white">
                <OnboardPage />
              </AuthLayout>
            </PublicRoute>
          }
        />
        <Route
          path="/login"
          element={
            <PublicRoute>
              <AuthLayout>
                <LoginPage />
              </AuthLayout>
            </PublicRoute>
          }
        />
        <Route
          path="/signup"
          element={
            <PublicRoute>
              <AuthLayout>
                <SignupPage />
              </AuthLayout>
            </PublicRoute>
          }
        />

        {/* Catch all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
