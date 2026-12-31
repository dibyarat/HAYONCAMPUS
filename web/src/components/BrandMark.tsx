import { Link } from 'react-router-dom'

type BrandMarkProps = {
  to?: string
  showText?: boolean
  size?: 'sm' | 'md' | 'lg'
}

export function BrandMark({ to = '/', showText = true, size = 'md' }: BrandMarkProps) {
  const iconSize = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8'
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl'

  const content = (
    <span className="inline-flex items-center gap-2.5">
      <img
        src="/hayoncampus-icon.png"
        alt="HayonCampus"
        className={`${iconSize} rounded-lg object-contain`}
      />
      {showText && (
        <span className={`font-wordmark ${textSize} font-extrabold tracking-tight leading-none`}>
          <span style={{ color: 'var(--color-text)' }}>Hayon</span>
          <span style={{ color: 'var(--color-btn-primary)' }}>Campus</span>
        </span>
      )}
    </span>
  )

  return (
    <Link to={to} aria-label="HayonCampus Home" className="inline-flex items-center rounded-lg">
      {content}
    </Link>
  )
}
