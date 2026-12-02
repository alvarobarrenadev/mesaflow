import { AlertCircle } from 'lucide-react'
import type { ReactNode } from 'react'

export function ErrorAlert({ children }: { children: ReactNode }) {
  return (
    <div className="alert alert--error" role="alert">
      <AlertCircle size={16} aria-hidden="true" />
      <div>{children}</div>
    </div>
  )
}
