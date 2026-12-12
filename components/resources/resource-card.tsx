import Image from "next/image"
import { ArrowRightIcon } from "lucide-react"

import { cn } from "@/registry/default/lib/utils"
import { Badge } from "@/registry/default/ui/badge"
import {
  formatResourceDate,
  resourcePath,
  resourceTagPath,
  type Resource,
} from "@/lib/resources"
import { IntentLink } from "@/components/intent-link"

export function ResourceMeta({
  resource,
  author = resource.author.name,
  className,
}: {
  resource: Resource
  author?: React.ReactNode
  className?: string
}) {
  return (
    <p
      className={cn(
        "flex flex-wrap items-center gap-x-2 font-mono text-xs text-muted-foreground",
        className
      )}
    >
      {author}
      <span aria-hidden>·</span>
      <time dateTime={resource.publishedAt}>
        {formatResourceDate(resource.publishedAt)}
      </time>
      <span aria-hidden>·</span>
      <span>{resource.readMinutes} min read</span>
    </p>
  )
}

function ResourceTags({ tags }: Pick<Resource, "tags">) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <Badge key={tag} variant="outline" className="text-muted-foreground">
          {tag}
        </Badge>
      ))}
    </span>
  )
}

export function ResourceTagLinks({
  tags,
  className,
}: Pick<Resource, "tags"> & { className?: string }) {
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {tags.map((tag) => (
        <Badge key={tag} asChild variant="outline" className="h-7 px-2.5">
          <IntentLink href={resourceTagPath(tag)}>{tag}</IntentLink>
        </Badge>
      ))}
    </div>
  )
}

export function ResourceFeature({ resource }: { resource: Resource }) {
  return (
    <IntentLink
      href={resourcePath(resource.slug)}
      className="group grid overflow-hidden rounded-2xl border bg-card/40 transition-colors outline-none hover:border-foreground/25 focus-visible:ring-[3px] focus-visible:ring-ring/50 lg:grid-cols-12"
    >
      {resource.image && (
        <span className="overflow-hidden border-b lg:col-span-7 lg:border-r lg:border-b-0">
          <Image
            src={resource.image.src}
            alt={resource.image.alt}
            width={1600}
            height={840}
            sizes="(min-width: 1024px) 58vw, 100vw"
            priority
            fetchPriority="high"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02] motion-reduce:transform-none"
          />
        </span>
      )}
      <span className="flex flex-col justify-center gap-4 p-6 md:p-8 lg:col-span-5 lg:p-10">
        <ResourceMeta resource={resource} />
        <h2 className="font-display text-3xl leading-[1.05] font-medium tracking-tight text-balance transition-colors group-hover:text-brand md:text-4xl">
          {resource.title}
        </h2>
        <span className="leading-relaxed text-muted-foreground md:text-lg">
          {resource.description}
        </span>
        <ResourceTags tags={resource.tags} />
        <span className="flex items-center gap-1.5 text-sm font-medium">
          Read the post
          <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </span>
    </IntentLink>
  )
}

export function ResourceCard({ resource }: { resource: Resource }) {
  return (
    <IntentLink
      href={resourcePath(resource.slug)}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-card/40 transition-colors outline-none hover:border-foreground/25 focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {resource.image && (
        <span className="overflow-hidden border-b">
          <Image
            src={resource.image.src}
            alt=""
            width={1600}
            height={840}
            sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
            className="w-full transition-transform duration-500 group-hover:scale-[1.02] motion-reduce:transform-none"
          />
        </span>
      )}
      <span className="flex flex-1 flex-col gap-3 p-5 md:p-6">
        <ResourceMeta resource={resource} />
        <h2 className="font-display text-xl leading-snug font-medium tracking-tight text-balance transition-colors group-hover:text-brand">
          {resource.title}
        </h2>
        <span className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
          {resource.description}
        </span>
        <span className="mt-auto pt-2">
          <ResourceTags tags={resource.tags} />
        </span>
      </span>
    </IntentLink>
  )
}
