"use client"

import type { CategoryId } from "@/lib/catalog"
import { Avatar, AvatarFallback } from "@/registry/default/ui/avatar"
import { Badge } from "@/registry/default/ui/badge"
import {
  BulkActionBar,
  BulkActionBarButton,
} from "@/registry/default/ui/bulk-action-bar"
import { Button } from "@/registry/default/ui/button"
import { DurationInput } from "@/registry/default/ui/duration-input"
import {
  PasswordInput,
  PasswordStrength,
} from "@/registry/default/ui/password-input"
import { Rating } from "@/registry/default/ui/rating"
import {
  Stepper,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from "@/registry/default/ui/stepper"
import { TagsInput } from "@/registry/default/ui/tags-input"
import { TimeField } from "@/registry/default/ui/time-field"

const PASSWORD = "harbor-Lamp-42"
const STEPS = ["Plan", "Build", "Ship"]

function InputsExample() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <TagsInput
        aria-label="Environments"
        defaultValue={["staging", "production", "eu-west"]}
        className="sm:col-span-2"
      />
      <div className="grid gap-2">
        <PasswordInput aria-label="Password" defaultValue={PASSWORD} />
        <PasswordStrength value={PASSWORD} />
      </div>
      <div className="flex items-start sm:justify-end">
        <Rating
          aria-label="Rating"
          defaultValue={4}
          readOnly
          className="text-brand"
        />
      </div>
      <DurationInput aria-label="Timeout" defaultValue={5_400_000} />
      <div className="flex sm:justify-end">
        <TimeField aria-label="Start time" defaultValue="09:30" />
      </div>
    </div>
  )
}

function StructureExample() {
  return (
    <Stepper defaultValue={1}>
      <StepperList aria-label="Import">
        {STEPS.map((title, index) => (
          <StepperItem key={title} step={index}>
            <StepperTrigger>
              <StepperIndicator />
              <StepperTitle>{title}</StepperTitle>
            </StepperTrigger>
            <StepperSeparator />
          </StepperItem>
        ))}
      </StepperList>
    </Stepper>
  )
}

function WorkflowExample() {
  return (
    <div className="relative h-16">
      <BulkActionBar selectedCount={3} onClear={() => {}} placement="container">
        <BulkActionBarButton variant="destructive">Delete</BulkActionBarButton>
      </BulkActionBar>
    </div>
  )
}

function PrimitivesExample() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Avatar>
        <AvatarFallback>IV</AvatarFallback>
      </Avatar>
      <Badge variant="secondary">Pro plan</Badge>
      <Button size="sm" variant="outline">
        Cancel
      </Button>
      <Button size="sm">Upgrade</Button>
    </div>
  )
}

const EXAMPLES: Record<CategoryId, () => React.ReactNode> = {
  inputs: InputsExample,
  structure: StructureExample,
  workflow: WorkflowExample,
  primitives: PrimitivesExample,
}

export function CategoryExample({ category }: { category: CategoryId }) {
  const Example = EXAMPLES[category]
  return <Example />
}
