import { cn } from "@/registry/default/lib/utils"

export function SectionHeading({
  eyebrow,
  title,
  lead,
  className,
}: {
  eyebrow?: string
  title: string
  lead: string
  className?: string
}) {
  return (
    <div className={cn("flex reveal flex-col gap-4", className)}>
      {eyebrow && (
        <span className="font-mono text-xs tracking-widest text-brand uppercase">
          {eyebrow}
        </span>
      )}
      <h2 className="max-w-3xl font-display text-[clamp(2rem,3.8vw,3.25rem)] leading-[1.05] font-medium tracking-[-0.03em] text-balance">
        {title}
      </h2>
      <p className="max-w-[52ch] text-base leading-relaxed text-muted-foreground md:text-lg">
        {lead}
      </p>
    </div>
  )
}
