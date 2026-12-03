# Architecture Overview

## High-Level Structure

- **`app/page.tsx` (Client Component):** Renders the workspace header, user switcher, `.txt`/`.md` file importer, document list with `All` / `Owned` / `Shared` filters, TipTap rich-text editor toolbar, and the Sharing & Access panel.
- **`lib/types.ts`:** Defines shared TypeScript interfaces (`DocumentItem`, `ShareRole`, `ShareEntry`) and `DEMO_USERS` so client components can import types and demo identities without pulling Node.js server modules into the browser bundle.
- **`lib/store.ts`:** Encapsulates server-side file persistence using `fs/promises` against `data/documents.json`, handling reading, writing, and initialization safely.
- **`app/api/documents/route.ts`:** Handles `GET` (listing documents accessible to a user as owner or shared collaborator) and `POST` (creating a new document or an imported `.txt`/`.md` document).
- **`app/api/documents/[id]/route.ts`:** Handles `PATCH` (updating title/content when authorized as owner or `EDIT` collaborator, or updating `shares` as owner) and `DELETE` (removing a document when requested by the owner).

## Data Flow & Access Control

1. **Client to API:** `app/page.tsx` calls `/api/documents` and `/api/documents/[id]` with the active `currentUser` email and action payload.
2. **Permission Checks:**
   - **Read:** Visible if `ownerEmail` matches or `shares` includes the user (`VIEW` or `EDIT`).
   - **Edit Content/Title:** Allowed for the document owner or a collaborator with role `EDIT`; `VIEW` users see read-only mode in the UI and are blocked on write operations.
   - **Manage Shares & Delete:** Restricted to the document `ownerEmail`.
3. **Persistence:** Validated updates are written to `data/documents.json` and re-fetched by the client so state survives page reloads (`F5`).