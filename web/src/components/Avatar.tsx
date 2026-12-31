type AvatarProps = {
  src: string | null | undefined
  name: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

const sizeClasses: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-24 w-24 text-2xl',
}

function getInitials(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return '?'
  const parts = trimmed.split(/\s+/)
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase()
  }
  return trimmed.slice(0, 2).toUpperCase()
}

export function Avatar({ src, name, size = 'md', className = '' }: AvatarProps) {
  const dims = sizeClasses[size]
  if (src) {
    return (
      <img
        src={src}
        alt={`${name} avatar`}
        className={`${dims} shrink-0 rounded-full object-cover ${className}`}
        style={{ backgroundColor: 'var(--color-surface-hover)' }}
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      className={`${dims} inline-flex shrink-0 items-center justify-center rounded-full font-semibold select-none ${className}`}
      style={{
        backgroundColor: 'var(--color-btn-primary)',
        color: 'var(--color-btn-primary-text)',
      }}
    >
      {getInitials(name)}
    </span>
  )
}
