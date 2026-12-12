import { useId } from "react"

import { Button } from "@/registry/default/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/default/ui/tooltip"

const REASON = "Only the workspace owner can delete it"

export function TooltipDisabledPreview() {
  const reasonId = useId()

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          role="group"
          aria-label="Delete workspace"
          aria-describedby={reasonId}
          className="inline-flex rounded-control outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Button variant="destructive" disabled>
            Delete workspace
          </Button>
          <span id={reasonId} className="sr-only">
            {REASON}
          </span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{REASON}</TooltipContent>
    </Tooltip>
  )
}
