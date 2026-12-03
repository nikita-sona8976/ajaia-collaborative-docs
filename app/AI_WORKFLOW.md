# AI Development Workflow

## How AI Was Used

- **Scaffolding & Decoupling:** Used AI to structure the Next.js App Router layout, separate client-safe types (`lib/types.ts`) from server file storage (`lib/store.ts`), and implement REST route handlers under `app/api/documents`.
- **Editor & Import Logic:** Built the TipTap toolbar integration and client-side `.txt`/`.md` text-to-HTML conversion with size (`2 MB`) and extension checks.
- **Iterative Debugging:** Caught and fixed TypeScript/JSX syntax and string-escaping issues in `app/page.tsx` using editor diagnostics (`Problems`) and live browser testing.

## Verification & Human Oversight

- Every generated change was reviewed in `app/page.tsx` and API routes before testing end-to-end in the browser at `http://localhost:3000`.
- Verified document creation, rich-text formatting and persistence across `F5` refreshes, `.txt`/`.md` file import, and `VIEW` vs. `EDIT` role enforcement across demo users.