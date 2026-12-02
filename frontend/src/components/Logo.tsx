export function Logo({ light = false, className = '' }: { light?: boolean; className?: string }) {
  return (
    <div className={`logo${light ? ' logo--light' : ''} ${className}`.trim()}>
      <span className="logo__mark" aria-hidden="true" />
      <span className="logo__text">MesaFlow</span>
    </div>
  )
}
