import { Button } from "@/registry/base/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/base/ui/tooltip"

export function TooltipDisabledPreview() {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            tabIndex={0}
            className="inline-flex rounded-control outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
        }
      >
        <Button variant="destructive" disabled>
          Delete workspace
        </Button>
      </TooltipTrigger>
      <TooltipContent>Only the workspace owner can delete it</TooltipContent>
    </Tooltip>
  )
}
