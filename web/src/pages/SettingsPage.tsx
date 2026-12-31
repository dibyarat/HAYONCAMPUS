import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { LogOut, Trash2, Upload } from 'lucide-react'
import { Avatar } from '../components/Avatar.tsx'
import { VerifiedBadge } from '../components/VerifiedBadge.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { useMe } from '../lib/auth.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { useToast } from '../lib/toastContext.ts'
import { LIMITS, MEDIA_TYPES } from '../types.ts'

export function SettingsPage() {
  const { data: me } = useMe()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()

  const avatarInputRef = useRef<HTMLInputElement | null>(null)
  const bannerInputRef = useRef<HTMLInputElement | null>(null)

  const [displayName, setDisplayName] = useState(me?.displayName ?? '')
  const [bio, setBio] = useState(me?.bio ?? '')
  const [savingProfile, setSavingProfile] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [uploadingBanner, setUploadingBanner] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [changingPw, setChangingPw] = useState(false)

  const [deletePassword, setDeletePassword] = useState('')
  const [deleting, setDeleting] = useState(false)

  const blocksQuery = useInfiniteQuery({
    queryKey: queryKeys.myBlocks,
    queryFn: ({ pageParam }) => api.getMyBlocks(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
  })

  const mutesQuery = useInfiniteQuery({
    queryKey: queryKeys.myMutes,
    queryFn: ({ pageParam }) => api.getMyMutes(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (p) => p.nextCursor,
  })

  const blockedUsers = blocksQuery.data?.pages.flatMap((p) => p.items) ?? []
  const mutedUsers = mutesQuery.data?.pages.flatMap((p) => p.items) ?? []

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      const updated = await api.updateProfile({
        displayName: displayName.trim(),
        bio: bio.trim(),
      })
      queryClient.setQueryData(queryKeys.me, updated)
      void queryClient.invalidateQueries({ queryKey: queryKeys.user(updated.handle) })
      toast.success('Profile updated')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save profile.'))
    } finally {
      setSavingProfile(false)
    }
  }

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadingAvatar(true)
    try {
      const updated = await api.uploadAvatar(file)
      queryClient.setQueryData(queryKeys.me, updated)
      void queryClient.invalidateQueries({ queryKey: queryKeys.user(updated.handle) })
      toast.success('Avatar updated')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not upload avatar.'))
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleDeleteAvatar = async () => {
    setUploadingAvatar(true)
    try {
      const updated = await api.deleteAvatar()
      queryClient.setQueryData(queryKeys.me, updated)
      void queryClient.invalidateQueries({ queryKey: queryKeys.user(updated.handle) })
      toast.success('Avatar removed')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not remove avatar.'))
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleBannerUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadingBanner(true)
    try {
      const updated = await api.uploadBanner(file)
      queryClient.setQueryData(queryKeys.me, updated)
      void queryClient.invalidateQueries({ queryKey: queryKeys.user(updated.handle) })
      toast.success('Banner updated')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not upload banner.'))
    } finally {
      setUploadingBanner(false)
    }
  }

  const handleDeleteBanner = async () => {
    setUploadingBanner(true)
    try {
      const updated = await api.deleteBanner()
      queryClient.setQueryData(queryKeys.me, updated)
      void queryClient.invalidateQueries({ queryKey: queryKeys.user(updated.handle) })
      toast.success('Banner removed')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not remove banner.'))
    } finally {
      setUploadingBanner(false)
    }
  }

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (newPassword.length < LIMITS.passwordMin || newPassword.length > LIMITS.passwordMax) {
      toast.error(`Password must be ${LIMITS.passwordMin}–${LIMITS.passwordMax} characters.`)
      return
    }
    setChangingPw(true)
    try {
      await api.changePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      toast.success('Password changed')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not change password.'))
    } finally {
      setChangingPw(false)
    }
  }

  const handleUnblock = async (handle: string) => {
    try {
      await api.unblockUser(handle)
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBlocks })
      toast.success(`Unblocked @${handle}`)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not unblock user.'))
    }
  }

  const handleUnmute = async (handle: string) => {
    try {
      await api.unmuteUser(handle)
      void queryClient.invalidateQueries({ queryKey: queryKeys.myMutes })
      toast.success(`Unmuted @${handle}`)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not unmute user.'))
    }
  }

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault()
    if (!window.confirm('Permanently delete your account? Your PII will be erased and posts anonymised.')) {
      return
    }
    setDeleting(true)
    try {
      await api.deleteAccount(deletePassword)
      queryClient.clear()
      toast.info('Your account has been deleted.')
      navigate('/', { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete account. Check your password.'))
      setDeleting(false)
    }
  }

  const handleLogout = async () => {
    try {
      await api.logout()
    } finally {
      queryClient.clear()
      navigate('/login', { replace: true })
    }
  }

  if (!me) return null

  return (
    <div>
      <header
        className="hc-glass sticky top-0 z-20 border-b px-4 py-3"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <h1 className="text-lg font-bold">Settings</h1>
      </header>

      <div className="space-y-6 p-4">
        {/* Edit Profile */}
        <section className="hc-card rounded-2xl p-5">
          <h2 className="text-base font-bold">Edit profile</h2>

          {/* Banner & Avatar */}
          <div className="mt-4 space-y-4">
            <div>
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--color-muted)' }}>
                Banner
              </span>
              <div
                className="h-28 w-full overflow-hidden rounded-xl border"
                style={{
                  borderColor: 'var(--color-border)',
                  backgroundColor: 'var(--color-btn-primary-soft)',
                }}
              >
                {me.bannerUrl && (
                  <img src={me.bannerUrl} alt="Profile banner" className="h-full w-full object-cover" />
                )}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  ref={bannerInputRef}
                  type="file"
                  accept={MEDIA_TYPES.join(',')}
                  onChange={handleBannerUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => bannerInputRef.current?.click()}
                  disabled={uploadingBanner}
                  className="hc-btn-secondary px-3 py-1 text-xs"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingBanner ? 'Uploading...' : 'Upload banner'}
                </button>
                {me.bannerUrl && (
                  <button
                    type="button"
                    onClick={handleDeleteBanner}
                    disabled={uploadingBanner}
                    className="hc-btn-ghost px-3 py-1 text-xs"
                    style={{ color: 'var(--color-danger)' }}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4">
              <Avatar src={me.avatarUrl} name={me.displayName} size="lg" />
              <div className="flex flex-wrap gap-2">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept={MEDIA_TYPES.join(',')}
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="hc-btn-secondary px-3 py-1 text-xs"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingAvatar ? 'Uploading...' : 'Change avatar'}
                </button>
                {me.avatarUrl && (
                  <button
                    type="button"
                    onClick={handleDeleteAvatar}
                    disabled={uploadingAvatar}
                    className="hc-btn-ghost px-3 py-1 text-xs"
                    style={{ color: 'var(--color-danger)' }}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div>
              <label htmlFor="settings-display-name" className="mb-1 block text-sm font-medium">
                Display name
              </label>
              <input
                id="settings-display-name"
                type="text"
                required
                maxLength={LIMITS.displayNameMax}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="hc-input"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="settings-bio" className="text-sm font-medium">
                  Bio
                </label>
                <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                  {bio.length}/{LIMITS.bioMax}
                </span>
              </div>
              <textarea
                id="settings-bio"
                rows={3}
                maxLength={LIMITS.bioMax}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="hc-input resize-none"
                placeholder="Tell other students about your interests (no college needed)"
              />
            </div>

            <button type="submit" disabled={savingProfile} className="hc-btn-primary text-sm">
              {savingProfile ? 'Saving...' : 'Save profile'}
            </button>
          </form>
        </section>

        {/* Account */}
        <section className="hc-card rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-bold">Account</h2>

          <div>
            <label htmlFor="settings-email" className="mb-1 block text-sm font-medium">
              Email <span className="text-xs font-normal" style={{ color: 'var(--color-muted)' }}>(private — never shown publicly)</span>
            </label>
            <input
              id="settings-email"
              type="email"
              value={me.email}
              readOnly
              className="hc-input opacity-75"
            />
          </div>

          <form onSubmit={handleChangePassword} className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--color-border)' }}>
            <h3 className="text-sm font-semibold">Change password</h3>
            <div>
              <label htmlFor="current-pw" className="mb-1 block text-xs font-medium">
                Current password
              </label>
              <input
                id="current-pw"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="hc-input"
              />
            </div>
            <div>
              <label htmlFor="new-pw" className="mb-1 block text-xs font-medium">
                New password
              </label>
              <input
                id="new-pw"
                type="password"
                autoComplete="new-password"
                required
                minLength={LIMITS.passwordMin}
                maxLength={LIMITS.passwordMax}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="hc-input"
                placeholder="At least 10 characters"
              />
            </div>
            <button type="submit" disabled={changingPw} className="hc-btn-secondary text-sm">
              {changingPw ? 'Updating...' : 'Update password'}
            </button>
          </form>
        </section>

        {/* Privacy & Safety: Blocked & Muted */}
        <section className="hc-card rounded-2xl p-5 space-y-5">
          <h2 className="text-base font-bold">Privacy &amp; safety</h2>

          <div>
            <h3 className="mb-2 text-sm font-semibold">Blocked accounts</h3>
            {blockedUsers.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                You haven’t blocked anyone.
              </p>
            ) : (
              <ul className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                {blockedUsers.map((u) => (
                  <li key={u.id} className="flex items-center justify-between py-2.5">
                    <Link to={`/${encodeURIComponent(u.handle)}`} className="flex items-center gap-2.5">
                      <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
                      <div>
                        <div className="flex items-center gap-1 text-sm font-semibold">
                          <span>{u.displayName}</span>
                          <VerifiedBadge verified={u.verified} />
                        </div>
                        <div className="text-xs" style={{ color: 'var(--color-muted)' }}>
                          @{u.handle}
                        </div>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleUnblock(u.handle)}
                      className="hc-btn-secondary px-3 py-1 text-xs"
                    >
                      Unblock
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t pt-4" style={{ borderColor: 'var(--color-border)' }}>
            <h3 className="mb-2 text-sm font-semibold">Muted accounts</h3>
            {mutedUsers.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                You haven’t muted anyone.
              </p>
            ) : (
              <ul className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
                {mutedUsers.map((u) => (
                  <li key={u.id} className="flex items-center justify-between py-2.5">
                    <Link to={`/${encodeURIComponent(u.handle)}`} className="flex items-center gap-2.5">
                      <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
                      <div>
                        <div className="flex items-center gap-1 text-sm font-semibold">
                          <span>{u.displayName}</span>
                          <VerifiedBadge verified={u.verified} />
                        </div>
                        <div className="text-xs" style={{ color: 'var(--color-muted)' }}>
                          @{u.handle}
                        </div>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleUnmute(u.handle)}
                      className="hc-btn-secondary px-3 py-1 text-xs"
                    >
                      Unmute
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Session & Danger Zone */}
        <section className="hc-card rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Sign out</h2>
              <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                End your current session on this browser.
              </p>
            </div>
            <button type="button" onClick={handleLogout} className="hc-btn-secondary text-sm">
              <LogOut className="h-4 w-4" />
              Log out
            </button>
          </div>

          <form
            onSubmit={handleDeleteAccount}
            className="space-y-3 border-t pt-4"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <h3 className="text-sm font-bold" style={{ color: 'var(--color-danger)' }}>
              Delete account
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
              Permanently erases your email, profile, and personal information. Your posts will be
              anonymised. Enter your password to confirm.
            </p>
            <div>
              <label htmlFor="delete-pw" className="mb-1 block text-xs font-medium">
                Confirm password
              </label>
              <input
                id="delete-pw"
                type="password"
                required
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                className="hc-input"
              />
            </div>
            <button type="submit" disabled={deleting} className="hc-btn-danger text-sm">
              <Trash2 className="h-4 w-4" />
              {deleting ? 'Deleting...' : 'Delete my account'}
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
