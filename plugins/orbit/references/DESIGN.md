---
# DESIGN.md skeleton from the Orbit plugin. Format: https://github.com/google-labs-code/design.md (version "alpha").
# Every "TODO" is a decision the team hasn't made yet. While any remains, this file is NOT a design system:
# agents must not use its values, and `npx @google/design.md lint DESIGN.md` fails on purpose.
# Fill it in with /orbit:create-epic (UI design stage) or by hand; the tech lead approves it.
version: alpha
name: TODO product or brand name
description: TODO one sentence on the look and feel
colors:
  primary: "TODO"      # main brand color: headings, key actions
  on-primary: "TODO"   # text and icons placed on primary
  secondary: "TODO"    # supporting color: borders, captions, metadata
  neutral: "TODO"      # page background
  surface: "TODO"      # cards, panels, inputs
  on-surface: "TODO"   # body text on surface and neutral
  error: "TODO"        # validation errors, destructive actions
  on-error: "TODO"     # text on error
typography:
  headline-lg:
    fontFamily: TODO
    fontSize: TODO
    fontWeight: TODO
    lineHeight: TODO
  body-md:
    fontFamily: TODO
    fontSize: TODO
    lineHeight: TODO
  label-md:
    fontFamily: TODO
    fontSize: TODO
    fontWeight: TODO
rounded:
  sm: TODO
  md: TODO
  lg: TODO
spacing:
  xs: TODO
  sm: TODO
  md: TODO
  lg: TODO
  xl: TODO
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    padding: TODO
  button-primary-hover:
    backgroundColor: "TODO"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.sm}"
    padding: TODO
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
---

# TODO product or brand name

<!--
How to fill this file in:
- Sections may be left out when they don't apply, but the ones present keep this order (the format requires it).
  To leave one out on purpose, list it under `omitted:` in the front matter instead of deleting it silently.
- Tokens (the YAML above) are the exact values; the prose says why they exist and when to use each one.
- Write the prose in the team's language. Keep the `##` headings in English: tools find sections by these names.
- Each section's questions are a guide. Delete them once answered. "TODO" means "not decided yet":
  never replace it with a guess.
-->

## Overview

TODO

<!-- Who uses the product and in what situation (on the move, at a desk, in a hurry)? Which three words should
the interface evoke? Which existing product is the closest reference, and what should be different? -->

## Colors

TODO

<!-- For each color token: what it's used for, and what it must never be used for. Which color is the only one
that means "you can act here"? Which text/background pairs must pass WCAG AA (4.5:1 for body text)? -->

## Typography

TODO

<!-- Which typefaces, and where do they come from (system, Google Fonts, licensed)? What is the type scale, from
the largest heading to the smallest label? When is bold allowed? -->

## Layout

TODO

<!-- Spacing scale and grid: columns, gutters, maximum content width. Breakpoints (mobile, tablet, desktop) and
what changes at each one. How dense is the interface: lots of data per screen, or lots of air? -->

## Elevation & Depth

TODO

<!-- Flat, or layered with shadows? Which elements float (menus, dialogs, toasts) and how is that shown? -->

## Shapes

TODO

<!-- Corner radius per kind of element (buttons, inputs, cards, dialogs). Any shape that is part of the brand? -->

## Motion & Micro-interaction

TODO

<!-- Durations and easing. What moves (transitions, feedback on tap) and what never does. Honor the user's
"reduce motion" setting. -->

## Voice & Content Strategy

TODO

<!-- Formal or informal address (tú, usted, vos)? How are errors written: what happened and what to do next?
Words the product always uses, and words it never uses (link to the project's glossary if it has one). -->

## Components

TODO

<!-- The building blocks the stories reuse: buttons, inputs, selects, tables, cards, dialogs, alerts, empty
states. For each: its variants (primary, secondary, disabled, error) as separate component tokens, and when to
use it. If the code already has a component library, point to it with `@path/to/component` instead of
describing it again. -->

## Do's and Don'ts

TODO

<!-- Rules a reviewer can check in a screenshot. For example: "Do: one primary button per screen."
"Don't: color as the only way to signal an error." -->
