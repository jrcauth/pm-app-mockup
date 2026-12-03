# Urban PM mock-up

A clickable mock-up of Urban PM, the engineering PM and time-tracking app. It is built in the app's own stack (React, TypeScript, Vite, Tailwind), so the parts carry straight into the real build.

**Live:** https://jrcauth.github.io/pm-app-mockup/

**Made-up data only.** This repo is public: no real people, customers, hours or spec files.

## How it's organised

| Path | What it is |
|---|---|
| `src/styles/tokens.css` | Design tokens from the Design Bible. Components use `var(--…)` through Tailwind classes, never raw hex. |
| `src/ui/` | Shared pieces, built once: Button, Tabs, StatusPill, NextStepButton, StageTrack, HourCell, PaceBar, StatTile, Dialog, Toast, PeekPanel… |
| `src/features/<page>/` | One folder per page. Each exports a list of design options. |
| `src/app/` | Shell (top bar, role menus), routes, the black mock-up bar, app-wide actions. |
| `src/mock/data.ts` | Made-up sample data. |
| `public/` | The earlier mock-ups, kept at their old links (`earlier.html`). |

## Design options per page

Every page is a list of options (`ScreenOption[]`). The first is the current pick. To try alternatives, add `B`, `C` … to the page's `index.tsx`; the mock-up bar then shows **This page: A · B · C** and `?opt=B` in the link opens that one. When a winner is chosen, it becomes `A` and the others are deleted.

## Run it

```
npm install
npm run dev
```

`npm run deploy` builds and publishes to the `gh-pages` branch, which GitHub Pages serves. Commit source changes to `main` as usual.
