import fs from "node:fs/promises";
import path from "node:path";
import { DEMO_USERS, DocShare, DocumentItem, ShareRole } from "@/lib/types";

export { DEMO_USERS };
export type { DocShare, DocumentItem, ShareRole };

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "docs.json");

const DEFAULT_DOCS: DocumentItem[] = [
    {
        id: "doc-welcome",
        title: "Product Spec & Notes",
        content:
            "<h2>Welcome to Ajaia Doc Workspace</h2><p>Create, rename, format text (<strong>Bold</strong>, <em>Italic</em>, <u>Underline</u>, lists), import <code>.txt</code> or <code>.md</code> files, and share with another user.</p>",
        ownerEmail: "nikita@ajaia-demo.local",
        shares: [{ userEmail: "reviewer@ajaia-demo.local", role: "VIEW" }],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    },
];

async function ensureStore(): Promise<void> {
    await fs.mkdir(DATA_DIR, { recursive: true });
    try {
        await fs.access(DATA_FILE);
    } catch {
        await fs.writeFile(DATA_FILE, JSON.stringify(DEFAULT_DOCS, null, 2), "utf8");
    }
}

export async function readDocs(): Promise<DocumentItem[]> {
    await ensureStore();
    const raw = await fs.readFile(DATA_FILE, "utf8");
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : DEFAULT_DOCS;
    } catch {
        return DEFAULT_DOCS;
    }
}

export async function writeDocs(docs: DocumentItem[]): Promise<void> {
    await ensureStore();
    await fs.writeFile(DATA_FILE, JSON.stringify(docs, null, 2), "utf8");
}

export function canViewDoc(doc: DocumentItem, userEmail: string): boolean {
    const email = userEmail.trim().toLowerCase();
    return (
        doc.ownerEmail.toLowerCase() === email ||
        doc.shares.some((s) => s.userEmail.toLowerCase() === email)
    );
}

export function canEditDoc(doc: DocumentItem, userEmail: string): boolean {
    const email = userEmail.trim().toLowerCase();
    if (doc.ownerEmail.toLowerCase() === email) return true;
    return doc.shares.some(
        (s) => s.userEmail.toLowerCase() === email && s.role === "EDIT"
    );
}