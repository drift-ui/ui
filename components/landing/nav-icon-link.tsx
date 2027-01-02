import { NavTooltip } from "@/components/landing/nav-tooltip"

export function NavIconLink({
  href,
  label,
  iconPath,
  children,
}: {
  href: string
  label: string
  iconPath: string
  children: React.ReactNode
}) {
  return (
    <NavTooltip content={children}>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        aria-label={label}
        className="flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden
          className="size-4"
        >
          <path d={iconPath} />
        </svg>
      </a>
    </NavTooltip>
  )
}
