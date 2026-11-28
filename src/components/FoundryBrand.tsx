import { cn } from '@/lib/utils'

export function FoundryBrand({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-2', className)}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true" focusable="false">
        <path d="M3 4h26l-4.5 7H11v4h12l-4.5 7H11v6H3z" fill="var(--foundry-blue)" />
        <path d="M18 4h11l-4.5 7H13z" fill="var(--foundry-teal)" />
      </svg>
      <span className="font-display text-lg font-semibold tracking-tight">Foundry</span>
    </span>
  )
}
