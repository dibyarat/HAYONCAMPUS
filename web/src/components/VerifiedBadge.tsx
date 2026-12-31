import { BadgeCheck } from 'lucide-react'

type VerifiedBadgeProps = {
  verified?: boolean
  size?: 'sm' | 'md'
}

export function VerifiedBadge({ verified = true, size = 'sm' }: VerifiedBadgeProps) {
  if (!verified) return null
  const cls = size === 'md' ? 'h-4.5 w-4.5' : 'h-4 w-4'
  return (
    <span
      title="Verified student"
      aria-label="Verified student"
      className="inline-flex shrink-0 items-center"
      style={{ color: 'var(--color-btn-primary)' }}
    >
      <BadgeCheck className={cls} aria-hidden="true" />
    </span>
  )
}
