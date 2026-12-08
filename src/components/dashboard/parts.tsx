import type { ReactNode } from 'react'

/** A card heading with a subtitle and an optional action on the right (Figma "WorkspaceTitle"). */
export function CardTitle({ id, title, subtitle, action }: { id: string; title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="card-title">
      <div>
        <h2 id={id}>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

/** A friendly "nothing here yet" message with a button to the page that fixes it. */
export function EmptyState({ text, action, href }: { text: string; action: string; href: string }) {
  return (
    <div className="card-empty">
      <p>{text}</p>
      <a className="np-button secondary" href={href}>{action}</a>
    </div>
  )
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div className="np-progress" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <span style={{ width: `${percent}%` }} />
    </div>
  )
}
