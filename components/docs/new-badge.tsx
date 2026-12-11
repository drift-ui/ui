import { cn } from "@/registry/default/lib/utils"

export function NewBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-4.5 items-center rounded-full bg-brand/10 px-1.5 font-mono text-[10px] font-medium tracking-wide text-brand uppercase select-none",
        className
      )}
    >
      New
    </span>
  )
}
