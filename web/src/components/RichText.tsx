import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

const TOKEN_PATTERN = '(https?:\\/\\/[^\\s<]+|#[A-Za-z0-9_]+|@[A-Za-z0-9_]{3,20})'

function trimTrailingPunctuation(url: string): { clean: string; trailing: string } {
  let clean = url
  let trailing = ''
  while (/[.,!?;:)\]]$/.test(clean)) {
    trailing = clean.slice(-1) + trailing
    clean = clean.slice(0, -1)
  }
  return { clean, trailing }
}

export function RichText({ text, className = '' }: { text: string; className?: string }) {
  if (!text) return null

  const tokenRe = new RegExp(TOKEN_PATTERN, 'g')
  const nodes: ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tokenRe.exec(text)) !== null) {
    const start = match.index
    const raw = match[0]
    if (start > lastIndex) {
      nodes.push(<Fragment key={`t-${lastIndex}`}>{text.slice(lastIndex, start)}</Fragment>)
    }

    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      const { clean, trailing } = trimTrailingPunctuation(raw)
      nodes.push(
        <Fragment key={`u-${start}`}>
          <a
            href={clean}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            onClick={(e) => e.stopPropagation()}
            className="break-all hover:underline"
            style={{ color: 'var(--color-link)' }}
          >
            {clean}
          </a>
          {trailing}
        </Fragment>,
      )
    } else if (raw.startsWith('#')) {
      const tag = raw.slice(1).toLowerCase()
      nodes.push(
        <Link
          key={`h-${start}`}
          to={`/hashtag/${encodeURIComponent(tag)}`}
          onClick={(e) => e.stopPropagation()}
          className="hover:underline"
          style={{ color: 'var(--color-link)' }}
        >
          {raw}
        </Link>,
      )
    } else if (raw.startsWith('@')) {
      const handle = raw.slice(1)
      nodes.push(
        <Link
          key={`m-${start}`}
          to={`/${encodeURIComponent(handle)}`}
          onClick={(e) => e.stopPropagation()}
          className="hover:underline"
          style={{ color: 'var(--color-link)' }}
        >
          {raw}
        </Link>,
      )
    }

    lastIndex = start + raw.length
  }

  if (lastIndex < text.length) {
    nodes.push(<Fragment key={`t-${lastIndex}`}>{text.slice(lastIndex)}</Fragment>)
  }

  return <p className={`whitespace-pre-wrap break-words ${className}`}>{nodes}</p>
}
