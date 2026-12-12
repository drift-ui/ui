import {
  AtSignIcon,
  BoldIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
} from "lucide-react"

import { Button } from "@/registry/default/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/default/ui/tooltip"

const ACTIONS = [
  { label: "Bold", shortcut: "⌘B", icon: BoldIcon },
  { label: "Italic", shortcut: "⌘I", icon: ItalicIcon },
  { label: "Link", shortcut: "⌘K", icon: LinkIcon },
  { label: "Bulleted list", shortcut: "⌘⇧8", icon: ListIcon },
  { label: "Mention someone", shortcut: "@", icon: AtSignIcon },
]

export function TooltipPreview() {
  return (
    <div className="flex items-center gap-0.5 rounded-control border bg-background p-1 shadow-control">
      {ACTIONS.map(({ label, shortcut, icon: Icon }) => (
        <Tooltip key={label}>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={label}>
              <Icon />
            </Button>
          </TooltipTrigger>
          <TooltipContent className="flex items-center gap-2">
            {label}
            <kbd className="font-sans text-background/60">{shortcut}</kbd>
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}
