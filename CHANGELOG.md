# Changelog

Notable changes to drift-ui. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org). Until 1.0, a minor version can change a component's API.

## [Unreleased]

## [0.2.0] - 2026-12-31

13 new components, bringing the total to 83, and fixes to components from 0.1.0. To update a component you already installed, run `npx shadcn add @drift-ui/<name> --overwrite`, which replaces any local edits to its files.

### New components

| Category   | Components                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inputs     | Formula Input (#228)                                                                                                                                    |
| Structure  | Data Grid (#230), Event Calendar (#193), Gantt Chart (#260, #273), Org Chart (#252), Relative Time (#229), Schema Viewer (#192), Version History (#194) |
| Workflow   | Confirm Destructive (#199), Copy Button (#215), Share Dialog (#201), Unsaved Changes Bar (#197)                                                         |
| Primitives | Tooltip (#204). Same API as shadcn/ui                                                                                                                   |

### Added

- `mention-textarea` draws mentions in color, except while an IME is composing. Style them with `mentionClassName` (#221).
- `cron-input` accepts `@yearly`, `@annually`, `@monthly`, `@weekly`, `@daily`, `@midnight` and `@hourly` (#189).
- `cron-input` and `recurrence-editor` warn when a schedule has no matching dates, such as Feb 30 (#189, #191).
- Docs: an introduction, an installation guide and a themes page (#204), plus an Expand button on the previews of large components.

### Changed

These can affect how an existing screen looks or behaves after you update.

- `mention-textarea` now sits in a full-width wrapper. Put width and layout classes such as `max-w-md` or `flex-1` on a parent element, since `className` no longer sizes the whole field (#221).
- `log-viewer` lists levels by severity, where it used to sort them alphabetically. `getLogLevels` returns the same order (#232).
- `activity-heatmap` opens scrolled to the latest week (#232).
- `kanban-board` columns can shrink from 18rem to 15rem before the board scrolls (#232).
- `merge-resolver` marks conflicts in amber, because red is also the color for removed text (#232).
- `filter-builder` deletes a group with a trash icon, and the button's label says how many filters go with it (#227).
- `password-input` keeps "Show password" as the toggle's label in both states and reports the state through `aria-pressed`. Tests that look for "Hide password" need updating (#251).
- `cron-input` lists upcoming runs only in the browser, so they are missing from server-rendered HTML (#189).

### Fixed

- `filter-builder`: a malformed or deeply nested share link no longer crashes the page. `parseFilters` drops entries it can't read and stops at 8 levels of nesting. Focus moves to the Add filter button after a filter is removed (#190).
- `recurrence-editor`: a yearly rule with a `BYSETPOS` that never matches no longer freezes the page, and hourly, minutely and secondly rules are kept when you edit them (#191).
- `cron-input`: descriptions no longer contain raw cron syntax such as "At 9:\*" (#189).
- `log-viewer`: timestamps no longer cause a hydration mismatch (#232).
- `csv-importer`: the wizard fits on phones, and its last step shows header names in place of `col-0` (#232).
- `mention-textarea`: screen readers hear how many suggestions match and when a mention is removed. The list no longer opens in the middle of an IME composition (#219).
- `tags-input`: Enter no longer adds an unfinished tag when typing with an IME (#247).
- `number-input`: editing a negative number keeps its sign in locales such as sv-SE (#248).
- `number-input` and `time-field`: disabled fields are left out of form submissions (#249).
- `file-dropzone`: `*/*` accepts every file, and stray commas in `accept` are ignored (#254).
- `avatar-group`: initials work for names that start with an emoji or a rare CJK character (#246).
- Native selects in `address-input`, `csv-importer`, `recurrence-editor` and `unit-input` have a themed chevron (#204).
- Installed files compile with TypeScript's `noUncheckedIndexedAccess` turned on (#216).

### Thanks

Thanks to [@veerabrahmam05](https://github.com/veerabrahmam05) for Copy Button (#215), [@SanvithGG](https://github.com/SanvithGG) for the Password Input and File Dropzone fixes (#251, #254), [@jay23606](https://github.com/jay23606) for the Avatar Group, Tags Input, Number Input and Time Field fixes (#246, #247, #248, #249), and [@ii0iiSaRTHaK](https://github.com/ii0iiSaRTHaK) for the live Relative Time example (#258).

## [0.1.0] - 2026-11-28

The first tagged release, covering everything from the first commit on Aug 27, 2026. Install any component with `npx shadcn add @drift-ui/<name>`.

### Components

70 components, each with a Radix build and a Base UI build.

| Category   | Count | Components                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Inputs     | 33    | Address Input, Color Picker, Cron Input, Date-Time Range, Duration Input, Emoji Picker, File Dropzone, Histogram Range, Icon Picker, Image Cropper, Inline Edit, Key Value Editor, Locale Picker, Masked Input, Mention Textarea, Multi Select, Number Input, Password Input, Phone Input, Query Input, Rating, Recurrence Editor, Regex Input, Secret Field, Shortcut Recorder, Signature Pad, Snooze Picker, Tags Input, Template Input, Time Field, Timezone Picker, Unit Input, Weekly Hours |
| Structure  | 16    | Activity Heatmap, Avatar Group, Description List, Diff Viewer, JSON Viewer, Kanban Board, Log Viewer, Request Inspector, Sortable List, Stepper, Timeline, Trace Waterfall, Tree View, Uptime Bar, Usage Meter, Virtual List                                                                                                                                                                                                                                                                     |
| Workflow   | 13    | Bulk Action Bar, Comment Thread, CSV Importer, Filter Builder, Merge Resolver, Notification Inbox, Onboarding Checklist, Permission Matrix, Saved Views, Shortcut Cheatsheet, Toast, Tour, Transfer List                                                                                                                                                                                                                                                                                         |
| Primitives | 8     | Avatar, Badge, Button, Card, Dialog, Input, Label, Popover. Same API as shadcn/ui                                                                                                                                                                                                                                                                                                                                                                                                                |

### Added

- Base UI builds. A `base-*` style in `components.json` gets the Base UI build and never installs `radix-ui`; any other style gets Radix (#23).
- Shape tokens for the shadcn create styles (Vega, Nova, Maia, Lyra, Mira, Luma, Sera, Rhea), so control height, corners and shadows follow your style (#150).
- A `warning` color token, used by every warning state.
- `/llms.txt` and `/llms-full.txt` for coding agents, plus setup steps for the shadcn MCP server.
- `key-value-editor-utils` published as a `registry:lib` item (#146).
- Docs: a live preview, source, install steps, API reference and Open in v0 link on every component page, with separate Radix and Base UI pages.

### Fixed

- `use-controllable-state` no longer drops the earlier of two functional updates made in the same tick (#178).
- Registry lib files that share a basename with their UI file now install without clashing (#136, #142).
- `key-value-editor` keeps backslashes that are not escape sequences in quoted values (#148).
- `regex-input` runs matching in a worker that can be interrupted, so a slow pattern can't freeze the page.
- `address-input` no longer breaks hydration on country names.
- Accessibility tree repairs across the docs site (#56) and CodeQL alerts (#141).

### Thanks

Thanks to [@KomalSrinivasan](https://github.com/KomalSrinivasan) for Secret Field (#91), Timezone Picker (#93), Key Value Editor (#130), Unit Input (#144), the Mention Textarea rework (#94), the flagship Diff Viewer (#129) and the registry fixes in #136, #142 and #146. Thanks to [@ananthanarayanan431](https://github.com/ananthanarayanan431) for Address Input (#111) and typed ranges such as "last 7 days" in Date-Time Range (#110).

[Unreleased]: https://github.com/drift-ui/ui/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/drift-ui/ui/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/drift-ui/ui/releases/tag/v0.1.0
