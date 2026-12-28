"use client"

import { Button } from "@/registry/default/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/default/ui/dialog"

function OrgChartMoveDialog({
  label,
  parentLabel,
  descendantCount,
  onConfirm,
  onCancel,
}: {
  label: string
  parentLabel: string
  descendantCount: number
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onCancel()}>
      <DialogContent
        data-slot="org-chart-move-dialog"
        showCloseButton={false}
        className="sm:max-w-md"
      >
        <DialogHeader className="text-left">
          <DialogTitle>
            Move {label} under {parentLabel}?
          </DialogTitle>
          <DialogDescription>
            {descendantCount === 0
              ? `${label} will report to ${parentLabel}.`
              : `${label} will report to ${parentLabel}. Everyone below ${label} (${descendantCount}) moves too.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" onClick={onConfirm}>
            Move
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export { OrgChartMoveDialog }
