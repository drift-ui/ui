"use client"

import { CopyCommand } from "@/components/landing/copy-command"
import { usePackageManager } from "@/hooks/use-package-manager"
import { shadcnCommand } from "@/lib/package-manager"

export function ShadcnCommand({ args }: { args: string }) {
  const { packageManager } = usePackageManager()

  return (
    <CopyCommand
      command={shadcnCommand(packageManager, args)}
      className="w-full"
    />
  )
}
