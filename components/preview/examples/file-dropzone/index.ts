import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "single-file",
    title: "One file",
    description:
      "multiple={false} limits the picker to one file, for an avatar or a CSV import.",
  },
  {
    id: "upload-states",
    title: "Upload states",
    description:
      "FileDropzoneItem shows a bar while progress is below 100 and marks the row invalid when error is set. Your upload code owns both values.",
  },
  {
    id: "disabled",
    title: "Disabled",
    description:
      "disabled ignores drops and clicks, for example while an upload runs.",
  },
]
