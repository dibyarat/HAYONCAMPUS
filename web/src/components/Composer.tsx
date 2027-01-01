import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { ImagePlus, Loader2, ShieldCheck, X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Avatar } from './Avatar.tsx'
import { VerifiedBadge } from './VerifiedBadge.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { useMe } from '../lib/auth.ts'
import { queryKeys } from '../lib/queryKeys.ts'
import { useToast } from '../lib/toastContext.ts'
import { LIMITS, MEDIA_TYPES, type Media, type Post } from '../types.ts'

type PendingImage = {
  localId: string
  file: File
  previewUrl: string
  alt: string
  uploaded: Media | null
  uploading: boolean
  error: string | null
}

type ComposerProps = {
  replyTo?: Post
  quoteOf?: Post
  placeholder?: string
  submitLabel?: string
  draftRequest?: { text: string; seq: number } | null
  onPosted?: (post: Post) => void
}

export function Composer({
  replyTo,
  quoteOf,
  placeholder,
  submitLabel,
  draftRequest,
  onPosted,
}: ComposerProps) {
  const { data: me } = useMe()
  const queryClient = useQueryClient()
  const toast = useToast()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const exifNoteId = useId()

  const [body, setBody] = useState('')
  const [appliedDraftSeq, setAppliedDraftSeq] = useState<number>(0)
  const [images, setImages] = useState<PendingImage[]>([])
  const [submitting, setSubmitting] = useState(false)

  if (draftRequest && draftRequest.seq !== appliedDraftSeq) {
    setAppliedDraftSeq(draftRequest.seq)
    setBody(draftRequest.text)
  }

  useEffect(() => {
    if (!draftRequest) return
    const el = textareaRef.current
    if (el) {
      el.focus()
      const len = draftRequest.text.length
      el.setSelectionRange(len, len)
    }
  }, [draftRequest])

  const remaining = LIMITS.postBodyMax - body.length
  const anyUploading = images.some((img) => img.uploading)
  const anyFailed = images.some((img) => img.error !== null)
  const hasContent = body.trim().length > 0 || images.length > 0 || Boolean(quoteOf)
  const canSubmit = hasContent && remaining >= 0 && !anyUploading && !anyFailed && !submitting

  const uploadOne = async (localId: string, file: File, alt: string) => {
    try {
      const media = await api.uploadMedia(file, alt)
      setImages((prev) =>
        prev.map((img) =>
          img.localId === localId ? { ...img, uploaded: media, uploading: false, error: null } : img,
        ),
      )
    } catch (err) {
      const msg = getErrorMessage(err, 'Upload failed')
      setImages((prev) =>
        prev.map((img) =>
          img.localId === localId ? { ...img, uploading: false, error: msg } : img,
        ),
      )
      toast.error(msg)
    }
  }

  const handleFilesSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!files.length) return

    const availableSlots = LIMITS.postMediaMax - images.length
    if (availableSlots <= 0) {
      toast.error(`You can attach up to ${LIMITS.postMediaMax} images.`)
      return
    }

    const accepted: PendingImage[] = []
    for (const file of files.slice(0, availableSlots)) {
      if (!MEDIA_TYPES.includes(file.type as (typeof MEDIA_TYPES)[number])) {
        toast.error(`Unsupported file type: ${file.name}. Use JPEG, PNG, WebP, or GIF.`)
        continue
      }
      if (file.size > LIMITS.mediaBytesMax) {
        toast.error(`${file.name} exceeds the 8 MB limit.`)
        continue
      }
      accepted.push({
        localId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        alt: '',
        uploaded: null,
        uploading: true,
        error: null,
      })
    }

    if (!accepted.length) return
    setImages((prev) => [...prev, ...accepted])
    for (const item of accepted) {
      void uploadOne(item.localId, item.file, item.alt)
    }
  }

  const removeImage = (localId: string) => {
    setImages((prev) => {
      const found = prev.find((i) => i.localId === localId)
      if (found) URL.revokeObjectURL(found.previewUrl)
      return prev.filter((i) => i.localId !== localId)
    })
  }

  const updateAlt = (localId: string, alt: string) => {
    setImages((prev) => prev.map((img) => (img.localId === localId ? { ...img, alt } : img)))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    setSubmitting(true)
    try {
      // If user edited alt text after initial upload, re-upload only if alt changed from uploaded.alt
      const mediaIds: string[] = []
      for (const img of images) {
        if (img.uploaded && img.alt.trim() === img.uploaded.alt) {
          mediaIds.push(img.uploaded.id)
        } else {
          const uploaded = await api.uploadMedia(img.file, img.alt)
          mediaIds.push(uploaded.id)
        }
      }

      const created = await api.createPost({
        body: body.trim(),
        mediaIds: mediaIds.length ? mediaIds : undefined,
        replyToId: replyTo?.id,
        quoteOfId: quoteOf?.id,
      })

      for (const img of images) {
        URL.revokeObjectURL(img.previewUrl)
      }
      setBody('')
      setImages([])

      void queryClient.invalidateQueries({ queryKey: queryKeys.feedHome })
      void queryClient.invalidateQueries({ queryKey: queryKeys.feedForYou })
      if (me) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.userPosts(me.handle) })
        void queryClient.invalidateQueries({ queryKey: queryKeys.userReplies(me.handle) })
        void queryClient.invalidateQueries({ queryKey: queryKeys.user(me.handle) })
      }
      if (replyTo) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.postReplies(replyTo.id) })
        void queryClient.invalidateQueries({ queryKey: queryKeys.post(replyTo.id) })
      }

      toast.success(replyTo ? 'Reply posted' : 'Post published')
      onPosted?.(created)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not publish post.'))
    } finally {
      setSubmitting(false)
    }
  }

  const defaultPlaceholder = replyTo
    ? `Reply to @${replyTo.author.handle}...`
    : quoteOf
      ? 'Add a comment...'
      : "What's happening on campus?"

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {replyTo && (
        <div
          className="rounded border p-3 text-sm"
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-hover)' }}
        >
          <div className="mb-1 flex items-center gap-1.5 text-xs" style={{ color: 'var(--color-muted)' }}>
            <span>Replying to</span>
            <span className="font-semibold" style={{ color: 'var(--color-link)' }}>
              @{replyTo.author.handle}
            </span>
          </div>
          <p className="line-clamp-3 text-sm">{replyTo.body || 'Media post'}</p>
        </div>
      )}

      <div className="flex gap-3">
        <Avatar src={me?.avatarUrl} name={me?.displayName ?? 'You'} size="md" />
        <div className="min-w-0 flex-1">
          <textarea
            ref={textareaRef}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={placeholder ?? defaultPlaceholder}
            rows={replyTo ? 3 : 3}
            maxLength={LIMITS.postBodyMax + 20}
            aria-label={replyTo ? 'Reply text' : 'Post text'}
            className="w-full resize-none border-0 bg-transparent text-[15px] leading-relaxed focus:outline-none"
            style={{ backgroundColor: 'transparent', color: 'var(--color-text)' }}
          />

          {images.length > 0 && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              {images.map((img) => (
                <div
                  key={img.localId}
                  className="overflow-hidden rounded border"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  <div className="relative">
                    <img
                      src={img.previewUrl}
                      alt={img.alt || 'Upload preview'}
                      className="h-32 w-full object-cover"
                    />
                    {img.uploading && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                        <Loader2 className="h-5 w-5 animate-spin" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => removeImage(img.localId)}
                      aria-label="Remove image"
                      className="absolute right-1.5 top-1.5 rounded bg-black/80 p-1 text-white hover:bg-black"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="p-1.5">
                    <input
                      type="text"
                      value={img.alt}
                      onChange={(e) => updateAlt(img.localId, e.target.value)}
                      placeholder="Add alt text (optional)"
                      maxLength={300}
                      aria-label="Image alt text"
                      className="w-full rounded border px-2 py-1 text-xs"
                    />
                    {img.error && (
                      <p className="mt-1 text-[11px]" style={{ color: 'var(--color-danger)' }}>
                        {img.error}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {quoteOf && (
            <div
              className="mt-2 rounded border p-3 text-sm"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <div className="flex items-center gap-1.5">
                <Avatar src={quoteOf.author.avatarUrl} name={quoteOf.author.displayName} size="xs" />
                <span className="truncate font-semibold">{quoteOf.author.displayName}</span>
                <VerifiedBadge verified={quoteOf.author.verified} />
                <span className="truncate text-xs" style={{ color: 'var(--color-muted)' }}>
                  @{quoteOf.author.handle}
                </span>
              </div>
              <p className="mt-1 line-clamp-3 text-sm">{quoteOf.body}</p>
            </div>
          )}

          <div
            className="mt-3 flex items-center justify-between border-t pt-2.5"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept={MEDIA_TYPES.join(',')}
                multiple
                onChange={handleFilesSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={images.length >= LIMITS.postMediaMax || submitting}
                aria-label="Attach images"
                aria-describedby={exifNoteId}
                title={`Attach images (${images.length}/${LIMITS.postMediaMax}) — EXIF metadata stripped automatically`}
                className="hc-btn-secondary gap-1.5 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Photo</span>
              </button>
              <span
                id={exifNoteId}
                className="inline-flex items-center gap-1 text-[11px]"
                style={{ color: 'var(--color-muted)' }}
                title="Location and camera EXIF metadata are stripped automatically from uploaded images."
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">EXIF stripped</span>
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span
                className="text-xs font-medium tabular-nums"
                style={{
                  color:
                    remaining < 0
                      ? 'var(--color-danger)'
                      : remaining <= 50
                        ? 'var(--color-warning)'
                        : 'var(--color-muted)',
                }}
              >
                {remaining}
              </span>
              <button type="submit" disabled={!canSubmit} className="hc-btn-primary px-4 py-1.5 text-sm">
                {submitting ? 'Posting...' : submitLabel ?? (replyTo ? 'Reply' : 'Post')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  )
}
