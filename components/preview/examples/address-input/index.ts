import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "country-layouts",
    title: "Field order by country",
    description:
      "defaultCountry picks the starting layout. Japan starts with the postal code and asks for the prefecture, Germany puts the postal code before the city, and the United Kingdom has no state field.",
  },
  {
    id: "countries",
    title: "Limit the country list",
    description:
      "countries lists only these, in this order, for a store that ships to a few countries. If the current country is not in the list, it is added at the top. Without countries, every country is listed by name.",
  },
  {
    id: "custom-layouts",
    title: "Add a country layout",
    description:
      "Countries without a built-in layout get a generic one. Pass layouts to give one its own field order, required fields, labels and postal code pattern, here Brazil's CEP.",
  },
  {
    id: "form",
    title: "In a form",
    description:
      'name submits each field as name.field, and addressType="billing" scopes the autofill tokens so a page with shipping and billing addresses fills each one correctly. A bad postal code blocks submit and shows its message.',
  },
]
