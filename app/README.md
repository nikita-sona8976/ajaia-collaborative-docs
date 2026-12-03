# Ajaia Collaborative Docs

A lightweight collaborative document workspace built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **TipTap**, backed by persistent JSON storage on the server.

## Features

- **Document Management (CRUD):** Create new documents, switch between owned and shared documents, filter by `All`, `Owned`, or `Shared`, update titles and rich-text content, and delete owned documents.
- **Rich-Text Editor (TipTap):** Supports **Bold (`B`)**, **Italic (`I`)**, **Underline (`U`)**, **Heading 2 (`H2`)**, **Bullet Lists**, and **Ordered Lists**.
- **File Import (`.txt` & `.md`):** Import plain text or Markdown files up to **2 MB** directly into new documents with HTML escaping and paragraph formatting.
- **Role-Based Sharing & Access Control:** Share documents with collaborator email addresses using `VIEW` (read-only) or `EDIT` (can edit) roles, update permissions, or revoke access.
- **Persistent JSON Storage:** Documents and share entries are persisted on disk via Node.js `fs/promises` (`data/documents.json`).

## Tech Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **Editor:** TipTap (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-underline`)
- **Storage:** Local JSON file via `fs/promises`

## Getting Started

1. Install dependencies:
   ```bash
   npm install