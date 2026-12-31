import { useState } from 'react'
import { X } from 'lucide-react'
import type { Media } from '../types.ts'

export function MediaGrid({ media }: { media: Media[] }) {
  const [active, setActive] = useState<Media | null>(null)

  if (!media.length) return null

  const gridClass =
    media.length === 1
      ? 'grid-cols-1'
      : media.length === 2
        ? 'grid-cols-2'
        : 'grid-cols-2'

  return (
    <>
      <div
        className={`mt-2.5 grid gap-1.5 overflow-hidden rounded-2xl border ${gridClass}`}
        style={{ borderColor: 'var(--color-border)' }}
      >
        {media.map((item, idx) => {
          const isTallSingle = media.length === 3 && idx === 0
          return (
            <button
              key={item.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setActive(item)
              }}
              className={`group relative overflow-hidden text-left ${isTallSingle ? 'row-span-2' : ''}`}
              style={{ backgroundColor: 'var(--color-surface-hover)' }}
              aria-label={item.alt ? `View image: ${item.alt}` : 'View image'}
            >
              <img
                src={item.url}
                alt={item.alt || 'Attached image'}
                loading="lazy"
                className={`w-full object-cover ${
                  media.length === 1 ? 'max-h-[420px]' : isTallSingle ? 'h-full min-h-[220px]' : 'h-44'
                }`}
              />
              {item.alt && (
                <span className="absolute bottom-2 left-2 rounded bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-white">
                  ALT
                </span>
              )}
            </button>
          )
        })}
      </div>

      {active && (
        <dialog
          open
          aria-modal="true"
          aria-label="Image preview"
          className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none flex-col items-center justify-center bg-transparent p-4"
        >
          <button
            type="button"
            onClick={() => setActive(null)}
            aria-label="Close image preview"
            className="fixed inset-0 bg-black/85"
          />
          <button
            type="button"
            onClick={() => setActive(null)}
            aria-label="Close image preview"
            className="fixed right-4 top-4 z-20 rounded-full bg-black/60 p-2 text-white hover:bg-black/80"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={active.url}
            alt={active.alt || 'Full size image'}
            className="relative z-10 max-h-[82vh] max-w-[92vw] rounded-xl object-contain"
          />
          {active.alt && (
            <p className="relative z-10 mt-3 max-w-2xl rounded-lg bg-black/75 px-3 py-2 text-sm text-white">
              {active.alt}
            </p>
          )}
        </dialog>
      )}
    </>
  )
}
