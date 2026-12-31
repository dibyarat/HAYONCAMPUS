import { Link } from 'react-router-dom'
import { BrandMark } from '../components/BrandMark.tsx'
import { ThemeToggle } from '../components/ThemeToggle.tsx'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <div className="mb-8 flex items-center gap-4">
        <BrandMark to="/" />
        <ThemeToggle />
      </div>
      <h1 className="text-5xl font-extrabold" style={{ color: 'var(--color-btn-primary)' }}>
        404
      </h1>
      <p className="mt-2 text-lg font-semibold">Page not found</p>
      <p className="mt-1 max-w-sm text-sm" style={{ color: 'var(--color-muted)' }}>
        The page you’re looking for doesn’t exist or may have been moved.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/home" className="hc-btn-primary text-sm">
          Go to Home
        </Link>
        <Link to="/" className="hc-btn-secondary text-sm">
          Landing page
        </Link>
      </div>
    </div>
  )
}
