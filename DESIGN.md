# Design system

Tokens live in `src/app/globals.css`; components in `src/components/ui`. Change a value there and every page follows. Views should not override radius, colour or button shape.

## Colour (from the logo)

| Token | Value | Use |
| --- | --- | --- |
| `primary`, `brand-blue` | `#0857d8` | actions, links, selected state |
| `navy-950` | `#061a44` | text, footer, ticket header |
| `background` | `#ffffff` | pages |
| `slate-*` | blue-tinted neutrals | secondary text, borders, fills |

Red, amber and emerald are kept for status only.

## Type

Satoshi (`src/app/fonts`), Noto Sans Devanagari for Nepali. Headings: `font-medium tracking-tight`. Page title: use `PageHeading`.

## Shape and spacing

- Buttons and chips: `rounded-full`. Inputs and selects: `rounded-xl` (12px). Both 40px high by default.
- Tiles and notices: `rounded-xl` (12px). Cards, dialogs, panels and the menu bar: `rounded-2xl` (16px).
- Pages: `PageContainer` sets gutters and vertical padding. Page heading has `mb-6`.

## Buttons

`default` (primary), `outline` (secondary), `ghost`, `link`, `destructive`, and `glass` for surfaces on a photo only (`bg-glass`, `border-glass-border`).
