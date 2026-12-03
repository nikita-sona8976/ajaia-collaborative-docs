import { NextRequest, NextResponse } from "next/server";
import { canViewDoc, DocumentItem, readDocs, writeDocs } from "@/lib/store";

export async function GET(req: NextRequest) {
    try {
        const userEmail =
            req.nextUrl.searchParams.get("user") || "nikita@ajaia-demo.local";
        const docs = await readDocs();
        const visible = docs
            .filter((d) => canViewDoc(d, userEmail))
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

        return NextResponse.json({ documents: visible });
    } catch (err) {
        console.error("GET /api/documents error:", err);
        return NextResponse.json(
            { error: "Failed to load documents" },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const title = String(body?.title ?? "").trim();
        const content = String(body?.content ?? "<p></p>");
        const ownerEmail = String(
            body?.ownerEmail ?? "nikita@ajaia-demo.local"
        ).trim();

        if (!title) {
            return NextResponse.json(
                { error: "Document title is required" },
                { status: 400 }
            );
        }

        if (!ownerEmail.includes("@")) {
            return NextResponse.json(
                { error: "Valid owner email is required" },
                { status: 400 }
            );
        }

        const now = new Date().toISOString();
        const newDoc: DocumentItem = {
            id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            title: title.slice(0, 120),
            content,
            ownerEmail,
            shares: [],
            createdAt: now,
            updatedAt: now,
        };

        const docs = await readDocs();
        docs.unshift(newDoc);
        await writeDocs(docs);

        return NextResponse.json({ document: newDoc }, { status: 201 });
    } catch (err) {
        console.error("POST /api/documents error:", err);
        return NextResponse.json(
            { error: "Invalid request payload" },
            { status: 400 }
        );
    }
}