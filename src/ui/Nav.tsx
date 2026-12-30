import type { ReactNode } from 'react'
import { encodeRoute, type Route } from '../domain/route'
import type { NavigateOptions } from '../state/useApp'

export function NavA({
  to,
  navigate,
  className,
  children,
  ariaCurrent,
  onNavigate,
}: {
  to: Route
  navigate: (route: Route, opts?: NavigateOptions) => void
  className?: string
  children: ReactNode
  ariaCurrent?: 'page' | 'true' | undefined
  onNavigate?: () => void
}) {
  const hash = encodeRoute(to)
  return (
    <a
      href={hash}
      className={className}
      aria-current={ariaCurrent}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
        e.preventDefault()
        onNavigate?.()
        navigate(to)
      }}
    >
      {children}
    </a>
  )
}

export function ExternalA({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const safe = /^(https?:|mailto:)/i.test(href)
  if (!safe) return <span>{children}</span>
  return (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  )
}
