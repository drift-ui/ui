import { HandInstallSteps } from "@/components/landing/hand-install-steps"
import { SectionHeading } from "@/components/landing/section-heading"

export function InstallSection() {
  return (
    <section
      id="install"
      className="mx-auto grid max-w-7xl scroll-mt-24 gap-12 px-4 py-24 md:px-10 md:py-32 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16"
    >
      <SectionHeading
        title="Install with the shadcn CLI"
        lead="The @drift-ui namespace is built into the shadcn CLI, so there is nothing to register. Three steps in a project you already have."
        className="lg:sticky lg:top-28 lg:self-start"
      />
      <div className="reveal">
        <HandInstallSteps />
      </div>
    </section>
  )
}
