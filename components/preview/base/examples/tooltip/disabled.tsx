import { useId } from "react"

import { Button } from "@/registry/base/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/base/ui/tooltip"

const REASON = "Only the workspace owner can delete it"

export function TooltipDisabledPreview() {
  const reasonId = useId()

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            tabIndex={0}
            role="group"
            aria-label="Delete workspace"
            aria-describedby={reasonId}
            className="inline-flex rounded-control outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
        }
      >
        <Button variant="destructive" disabled>
          Delete workspace
        </Button>
        <span id={reasonId} className="sr-only">
          {REASON}
        </span>
      </TooltipTrigger>
      <TooltipContent>{REASON}</TooltipContent>
    </Tooltip>
  )
}
