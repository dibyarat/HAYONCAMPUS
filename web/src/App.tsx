import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  ModeratorRoute,
  OnboardingRoute,
  PublicOnlyRoute,
  VerifiedAppRoute,
} from './components/RouteGuards.tsx'
import { setApiErrorHandler } from './lib/api.ts'
import { queryKeys } from './lib/queryKeys.ts'
import { useToast } from './lib/toastContext.ts'
import { ExplorePage } from './pages/ExplorePage.tsx'
import { FollowListPage } from './pages/FollowListPage.tsx'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage.tsx'
import { HashtagPage } from './pages/HashtagPage.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { LandingPage } from './pages/LandingPage.tsx'
import { GuidelinesPage, PrivacyPage, TermsPage } from './pages/LegalPages.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { MessagesPage } from './pages/MessagesPage.tsx'
import { ModerationPage } from './pages/ModerationPage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { NotificationsPage } from './pages/NotificationsPage.tsx'
import { PostDetailPage } from './pages/PostDetailPage.tsx'
import { ProfilePage } from './pages/ProfilePage.tsx'
import { ResetPasswordPage } from './pages/ResetPasswordPage.tsx'
import { SettingsPage } from './pages/SettingsPage.tsx'
import { SignupPage } from './pages/SignupPage.tsx'
import { VerifyEmailPage } from './pages/VerifyEmailPage.tsx'
import { VerifyMockPage } from './pages/VerifyMockPage.tsx'
import { VerifyReturnPage } from './pages/VerifyReturnPage.tsx'
import { VerifyStudentPage } from './pages/VerifyStudentPage.tsx'

function AppRoutes() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()

  useEffect(() => {
    setApiErrorHandler((err) => {
      if (err.status === 401) {
        queryClient.setQueryData(queryKeys.me, null)
        navigate('/login', { replace: true })
      } else if (err.code === 'email_unverified') {
        void queryClient.invalidateQueries({ queryKey: queryKeys.me })
        navigate('/verify-email', { replace: true })
      } else if (err.code === 'student_unverified') {
        void queryClient.invalidateQueries({ queryKey: queryKeys.me })
        navigate('/verify-student', { replace: true })
      } else if (err.code === 'suspended') {
        toast.error(err.message || 'Your account is suspended.')
      }
    })
    return () => setApiErrorHandler(null)
  }, [navigate, queryClient, toast])

  return (
    <Routes>
      {/* Public routes */}
      <Route
        path="/"
        element={
          <PublicOnlyRoute>
            <LandingPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <PublicOnlyRoute>
            <SignupPage />
          </PublicOnlyRoute>
        }
      />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/guidelines" element={<GuidelinesPage />} />

      {/* Onboarding & verification routes */}
      <Route
        path="/verify-email"
        element={
          <OnboardingRoute step="email">
            <VerifyEmailPage />
          </OnboardingRoute>
        }
      />
      <Route
        path="/verify-student"
        element={
          <OnboardingRoute step="student">
            <VerifyStudentPage />
          </OnboardingRoute>
        }
      />
      <Route
        path="/verify/mock"
        element={
          <OnboardingRoute step="verify-flow">
            <VerifyMockPage />
          </OnboardingRoute>
        }
      />
      <Route
        path="/verify/return"
        element={
          <OnboardingRoute step="verify-flow">
            <VerifyReturnPage />
          </OnboardingRoute>
        }
      />

      {/* Verified app routes (static routes MUST precede /:handle) */}
      <Route
        path="/home"
        element={
          <VerifiedAppRoute>
            <HomePage />
          </VerifiedAppRoute>
        }
      />
      <Route
        path="/explore"
        element={
          <VerifiedAppRoute>
            <ExplorePage />
          </VerifiedAppRoute>
        }
      />
      <Route
        path="/hashtag/:tag"
        element={
          <VerifiedAppRoute>
            <HashtagPage />
          </VerifiedAppRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <VerifiedAppRoute>
            <NotificationsPage />
          </VerifiedAppRoute>
        }
      />
      <Route
        path="/messages"
        element={
          <VerifiedAppRoute>
            <MessagesPage />
          </VerifiedAppRoute>
        }
      />
      <Route
        path="/messages/:conversationId"
        element={
          <VerifiedAppRoute>
            <MessagesPage />
          </VerifiedAppRoute>
        }
      />
      <Route
        path="/post/:id"
        element={
          <VerifiedAppRoute>
            <PostDetailPage />
          </VerifiedAppRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <VerifiedAppRoute>
            <SettingsPage />
          </VerifiedAppRoute>
        }
      />
      <Route
        path="/moderation"
        element={
          <ModeratorRoute>
            <ModerationPage />
          </ModeratorRoute>
        }
      />

      {/* Profile routes */}
      <Route
        path="/:handle/followers"
        element={
          <VerifiedAppRoute>
            <FollowListPage mode="followers" />
          </VerifiedAppRoute>
        }
      />
      <Route
        path="/:handle/following"
        element={
          <VerifiedAppRoute>
            <FollowListPage mode="following" />
          </VerifiedAppRoute>
        }
      />
      <Route
        path="/:handle"
        element={
          <VerifiedAppRoute>
            <ProfilePage />
          </VerifiedAppRoute>
        }
      />

      {/* 404 fallback */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
