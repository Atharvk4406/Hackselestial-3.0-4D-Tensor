<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project structure

- `src/routes/index.tsx` is the login page; every signed-in page lives in `src/routes/_owner/` and shares the `src/routes/_owner.tsx` layout. Why: the login page must not show the sidebar.
- Sample data lives in `src/data/`, one file per kind, typed by `src/data/types.ts`. Why: a real backend later replaces these files without touching the pages.
- Business rules (student status, class attention, the teaching-aid prompt, anonymous numbering, report figures) are pure functions in `src/lib/`, covered by tests in `src/test/`. Pages only call them and render. Why: rules stay testable and easy for a beginner to find.
- Components: `src/components/common/` for pieces used on several pages, `src/components/layout/` for navigation, and one folder per feature for the rest. Why: keeps pages short.
- Every file starts with a one- or two-line comment saying what it is for. Why: the owner is a beginner developer.
- Figures shown as live come from real camera frames read by the face model; no simulated AI output. Sample sessions are labelled as samples.
- Camera frames are analysed only in the browser (`src/lib/face-detector.ts`, loaded with a dynamic import) and are never sent to a server or saved; stored data holds class-level figures only, never names, faces or per-student records. Why: the owner's privacy rules.
- Inside signed-in pages, responsive classes use container variants (`@xl:`, `@2xl:`, `@4xl:`) measured against the `@container` in `src/routes/_owner.tsx`, not screen variants (`sm:`, `md:`, `lg:`). Why: the sidebar changes how much room a page has, so screen width alone hides table columns at the wrong time. Navigation and the login page still use screen variants.
