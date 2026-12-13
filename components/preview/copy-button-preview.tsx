import { CopyButton } from "@/registry/default/ui/copy-button"

export function CopyButtonPreview() {
  return (
    <div className="flex w-full max-w-sm items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded-control border bg-muted/40 px-3 py-2 font-mono text-sm">
        npx shadcn add @drift-ui/cron-input
      </code>
      <CopyButton
        value="npx shadcn add @drift-ui/cron-input"
        variant="outline"
      />
    </div>
  )
}
