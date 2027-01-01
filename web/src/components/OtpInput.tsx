import { useRef } from 'react'

type OtpInputProps = {
  value: string
  onChange: (next: string) => void
  length?: number
  disabled?: boolean
  idPrefix?: string
}

export function OtpInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  idPrefix = 'otp',
}: OtpInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([])
  const digits = Array.from({ length }, (_, i) => value[i] ?? '')

  const focusIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(length - 1, idx))
    inputsRef.current[clamped]?.focus()
    inputsRef.current[clamped]?.select()
  }

  const handleDigitChange = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, '')
    if (!clean) {
      const arr = [...digits]
      arr[idx] = ''
      onChange(arr.join(''))
      return
    }
    if (clean.length > 1) {
      // Handle multi-digit paste or autofill into any cell
      const next = clean.slice(0, length)
      onChange(next)
      focusIndex(Math.min(next.length, length - 1))
      return
    }
    const arr = [...digits]
    arr[idx] = clean
    onChange(arr.join(''))
    if (idx < length - 1) {
      focusIndex(idx + 1)
    }
  }

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      e.preventDefault()
      const arr = [...digits]
      arr[idx - 1] = ''
      onChange(arr.join(''))
      focusIndex(idx - 1)
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault()
      focusIndex(idx - 1)
    } else if (e.key === 'ArrowRight' && idx < length - 1) {
      e.preventDefault()
      focusIndex(idx + 1)
    }
  }

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!pasted) return
    e.preventDefault()
    onChange(pasted)
    focusIndex(Math.min(pasted.length, length - 1))
  }

  return (
    <div className="grid grid-cols-6 gap-2 sm:gap-2.5" role="group" aria-label="6-digit verification code">
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputsRef.current[idx] = el
          }}
          id={`${idPrefix}-${idx}`}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          maxLength={length}
          disabled={disabled}
          aria-label={`Digit ${idx + 1} of ${length}`}
          value={digit}
          onChange={(e) => handleDigitChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          className="hc-input font-mono-meta h-12 px-0 text-center text-lg font-bold sm:h-13"
        />
      ))}
    </div>
  )
}
