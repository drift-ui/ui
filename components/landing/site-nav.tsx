import { DownloadIcon, StarIcon, UsersIcon } from "lucide-react"
import { siDiscord, siGithub } from "simple-icons"

import { LogoMark } from "@/components/landing/logo-mark"
import { MobileNav } from "@/components/landing/mobile-nav"
import { NavIconLink } from "@/components/landing/nav-icon-link"
import { NavTooltipProvider } from "@/components/landing/nav-tooltip"
import { ScrollAwareHeader } from "@/components/landing/scroll-aware-header"
import { ThemeScopeBadge } from "@/components/landing/theme-scope-badge"
import { ThemeToggle } from "@/components/landing/theme-toggle"
import { siteConfig } from "@/lib/site-config"
import { Button } from "@/registry/default/ui/button"
import { IntentLink } from "@/components/intent-link"
import { cn } from "@/registry/default/lib/utils"

const DESKTOP_LINKS = [
  { href: "/docs", label: "Docs" },
  { href: "/themes", label: "Themes" },
  { href: "/resources", label: "Resources" },
  { href: "/contributors", label: "Contributors" },
]

const MOBILE_LINKS = [
  ...DESKTOP_LINKS,
  { href: "/docs/installation", label: "Install" },
]

const FLOATING_PANEL =
  "border-border/70 bg-background/70 shadow-lg shadow-foreground/[0.04] backdrop-blur-xl"

const FLOATING_PANEL_ON_SCROLL =
  "border-transparent shadow-none transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 ease-out motion-reduce:transition-none group-data-scrolled/header:border-border/70 group-data-scrolled/header:bg-background/70 group-data-scrolled/header:shadow-lg group-data-scrolled/header:shadow-foreground/[0.04] group-data-scrolled/header:backdrop-blur-xl"

export function SiteNav({
  search,
  floating = false,
}: {
  search?: React.ReactNode
  floating?: boolean | "on-scroll"
}) {
  const Header = floating === "on-scroll" ? ScrollAwareHeader : "header"

  return (
    <Header
      className={cn(
        "sticky z-40",
        floating
          ? "pointer-events-none top-0 px-3 pt-3 md:pt-4 [&>nav]:pointer-events-auto"
          : "top-0 border-b border-border/60 bg-background/80 backdrop-blur-md"
      )}
    >
      <nav
        className={cn(
          "relative mx-auto flex items-center justify-between",
          floating
            ? "h-14 max-w-6xl rounded-2xl border pr-2 pl-4 md:pr-3 md:pl-5"
            : "h-16 max-w-7xl px-4 md:px-10",
          floating === true && FLOATING_PANEL,
          floating === "on-scroll" && FLOATING_PANEL_ON_SCROLL
        )}
      >
        <IntentLink
          href="/"
          className="flex shrink-0 items-center gap-2.5 font-display text-lg font-medium tracking-tight"
        >
          <LogoMark />
          drift-ui
        </IntentLink>
        <div className="flex items-center gap-1 md:gap-6">
          <ul className="hidden items-center gap-6 text-sm text-muted-foreground lg:flex">
            {DESKTOP_LINKS.map((link) => (
              <li key={link.href}>
                <IntentLink
                  href={link.href}
                  className="transition-colors hover:text-foreground"
                >
                  {link.label}
                </IntentLink>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-1">
            <NavTooltipProvider>
              {search}
              <ThemeScopeBadge className="mr-1 hidden sm:flex" />
              <NavIconLink
                href={siteConfig.discord}
                label="Join the drift-ui Discord"
                iconPath={siDiscord.path}
              >
                <UsersIcon className="size-3.5 text-brand" />
                Come build with us on Discord
              </NavIconLink>
              <NavIconLink
                href={siteConfig.repo}
                label="Star drift-ui on GitHub"
                iconPath={siGithub.path}
              >
                <StarIcon className="size-3.5 fill-current text-brand" />
                Like drift-ui? Star it on GitHub
              </NavIconLink>
            </NavTooltipProvider>
            <ThemeToggle />
            <Button asChild className="ml-2 hidden sm:inline-flex">
              <IntentLink href="/docs/installation">
                <DownloadIcon />
                Install
              </IntentLink>
            </Button>
          </div>
          <MobileNav links={MOBILE_LINKS} className="lg:hidden" />
        </div>
      </nav>
    </Header>
  )
}
