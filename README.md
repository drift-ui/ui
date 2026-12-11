# drift-ui

![drift-ui, the components shadcn left out](public/brand/exports/drift-ui-github-social-1280x640.png)

The hard components shadcn/ui doesn't ship: a [cron input](https://drift-ui.dev/components/cron-input) that reads the schedule back in plain English, a [filter builder](https://drift-ui.dev/components/filter-builder) with AND/OR groups that serialize to a URL-safe string for a query parameter, and a [recurrence editor](https://drift-ui.dev/components/recurrence-editor) for RRULE repeat rules. You install them with the shadcn CLI, on Radix or Base UI, with React 19 and Tailwind v4.

```bash
npx shadcn add @drift-ui/theme @drift-ui/cron-input
```

Every component runs live in the [gallery](https://drift-ui.dev/components).

![Tags input, tree view and saved views in use](.github/assets/demo.gif)

## Components

The [gallery](https://drift-ui.dev/components) lists every component, grouped by category. The primitives have the same API as their shadcn/ui counterparts, so skip any you already have. Every component page has a live preview, its source, install steps and an Open in v0 link.

## Usage

In a project that already ran `npx shadcn init`, install the theme and any component:

```bash
npx shadcn add @drift-ui/theme @drift-ui/tags-input @drift-ui/tree-view
```

`@drift-ui` is listed in the [shadcn registry directory](https://ui.shadcn.com/docs/directory), so the CLI knows the namespace without any setup. Registry dependencies such as `utils`, `button` and `use-controllable-state` are installed automatically.

The CLI picks a build from the `style` in your `components.json`. A `base-` style such as `base-nova` gets the Base UI build, which never installs `radix-ui`, and any other style gets Radix. A `@drift-ui` entry under `registries` in `components.json` overrides the directory, so if you registered the older `/r/{name}.json` URL you will keep getting Radix until you delete that entry.

The same `style` picks the shape tokens. Components that need them depend on `@drift-ui/shape`, which adds control height, corner and shadow tokens to the `@theme inline` block in your CSS. A shadcn create style such as `radix-nova` or `base-lyra` gets the matching values for Vega, Nova, Maia, Lyra, Mira, Luma, Sera or Rhea, and any other style, including `new-york`, gets Vega. To switch styles later, change `style` in `components.json` and run `npx shadcn add @drift-ui/shape` again. Try each style on [/themes](https://drift-ui.dev/themes) before you install.

### For AI agents

The site serves [`/llms.txt`](https://drift-ui.dev/llms.txt) with an index of the registry and [`/llms-full.txt`](https://drift-ui.dev/llms-full.txt) with install commands, usage notes and examples for every component.

To let a coding agent search and install components itself, set up the shadcn MCP server in a project that has a `components.json`:

```bash
npx shadcn@latest mcp init --client claude   # or cursor, vscode, codex, opencode
```

Name the namespace when you ask, for example "add @drift-ui/tags-input" or "search @drift-ui for a date picker". The server only searches registries in `components.json` by default, and naming `@drift-ui` makes it look there too.

## Develop

```bash
git clone https://github.com/drift-ui/ui.git
cd ui
bun install
bun run registry:build
bun dev
```

The site runs at <http://localhost:3000> and the built registry at <http://localhost:3000/r/{name}.json>.

| Command                  | What it does                                   |
| ------------------------ | ---------------------------------------------- |
| `bun dev`                | Start the dev server                           |
| `bun run registry:build` | Rebuild `public/r/*.json` from `registry.json` |
| `bun run test`           | Run the Vitest suite                           |
| `bun run typecheck`      | Type-check with `tsc --noEmit`                 |
| `bun run lint`           | Run ESLint                                     |
| `bun run format`         | Format with Prettier                           |
| `bun run build`          | Build the registry, then the production site   |

## Layout

```text
registry.json                  item manifest read by `shadcn build`
registry/default/ui/*.tsx      component source
registry/default/lib/*.ts      cn() helper and pure logic behind components
registry/default/hooks/*.ts    shared hooks such as use-controllable-state
components/preview/*           live demos, also used as usage examples in the docs
components/docs/*              docs site UI
components/landing/*           landing page sections
lib/catalog.ts                 component categories, alphabetical within each
lib/agent-docs/*               content for /llms.txt and /llms-full.txt
tests/                         Vitest suites for components and lib code
public/r/*.json                gitignored build output, served as static files
```

## Contributing

Bug reports, component requests and pull requests are welcome. Open an [issue](https://github.com/drift-ui/ui/issues/new/choose) to report a bug or request a component. Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, the steps to add a component, and the commit conventions. Coding agents start from [AGENTS.md](AGENTS.md). Everyone with a merged pull request is listed on the [contributors page](https://drift-ui.dev/contributors).

## License

[MIT](LICENSE)
