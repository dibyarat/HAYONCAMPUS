import { useState, type FormEvent } from 'react'
import { Modal } from './Modal.tsx'
import { api, getErrorMessage } from '../lib/api.ts'
import { useToast } from '../lib/toastContext.ts'
import { REPORT_REASONS, type ReportReason, type ReportTargetType } from '../types.ts'

export type ReportTarget = {
  targetType: ReportTargetType
  targetId: string
  label?: string
}

type ReportModalProps = {
  target: ReportTarget | null
  onClose: () => void
}

export function ReportModal({ target, onClose }: ReportModalProps) {
  const [reason, setReason] = useState<ReportReason>('spam')
  const [details, setDetails] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const toast = useToast()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!target) return
    setSubmitting(true)
    try {
      await api.createReport({
        targetType: target.targetType,
        targetId: target.targetId,
        reason,
        details: details.trim() || undefined,
      })
      toast.success('Report submitted. Thank you for helping keep HayonCampus safe.')
      setDetails('')
      setReason('spam')
      onClose()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not submit report.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={Boolean(target)} onClose={onClose} title={`Report ${target?.label ?? target?.targetType ?? ''}`}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
          Choose the reason that best describes the issue. Reports are reviewed by HayonCampus moderators.
        </p>

        <fieldset className="space-y-2">
          <legend className="sr-only">Report reason</legend>
          {REPORT_REASONS.map((opt) => {
            const inputId = `report-reason-${opt.value}`
            return (
              <label
                key={opt.value}
                htmlFor={inputId}
                className="flex cursor-pointer items-start gap-3 rounded-xl border p-3 hc-hover"
                style={{
                  borderColor: reason === opt.value ? 'var(--color-btn-primary)' : 'var(--color-border)',
                  backgroundColor: reason === opt.value ? 'var(--color-btn-primary-soft)' : 'transparent',
                }}
              >
                <input
                  id={inputId}
                  type="radio"
                  name="report-reason"
                  value={opt.value}
                  checked={reason === opt.value}
                  onChange={() => setReason(opt.value)}
                  className="mt-1 accent-[var(--color-btn-primary)]"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{opt.label}</span>
                  <span className="block text-xs" style={{ color: 'var(--color-muted)' }}>
                    {opt.hint}
                  </span>
                </span>
              </label>
            )
          })}
        </fieldset>

        <div>
          <label htmlFor="report-details" className="mb-1 block text-sm font-medium">
            Additional details <span style={{ color: 'var(--color-muted)' }}>(optional)</span>
          </label>
          <textarea
            id="report-details"
            rows={3}
            maxLength={1000}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Share any context that helps moderators review this report..."
            className="hc-input resize-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="hc-btn-ghost text-sm">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="hc-btn-danger text-sm">
            {submitting ? 'Submitting...' : 'Submit report'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
