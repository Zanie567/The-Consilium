import type { ReactNode } from 'react'

/**
 * The frame for sign-in, sign-up and password pages: a narrow paper column with a title and the
 * form under a rule, as the FT and the Guardian set their account pages. The navbar above already
 * carries the masthead, so the page does not repeat it.
 */
export function AuthPage({
  title,
  standfirst,
  children,
  footer,
}: {
  title: string
  standfirst?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="auth-page">
      <p className="kicker">Your account</p>
      <h1 className="mt-2 font-serif text-[length:var(--step-3)] font-semibold leading-tight text-ink">{title}</h1>
      {standfirst && <p className="mt-3 text-ui text-muted">{standfirst}</p>}
      <div className="mt-8 border-t border-rule-strong pt-8">{children}</div>
      {footer && <p className="mt-8 border-t border-rule pt-4 text-ui text-muted">{footer}</p>}
    </div>
  )
}
