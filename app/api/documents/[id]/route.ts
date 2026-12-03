import { NextRequest, NextResponse } from "next/server";
import {
    canEditDoc,
    DocShare,
    readDocs,
    ShareRole,
    writeDocs,
} from "@/lib/store";

export async function PATCH(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const body = await req.json();
        const actorEmail = String(
            body?.actorEmail ?? "nikita@ajaia-demo.local"
        ).trim();

        const docs = await readDocs();
        const idx = docs.findIndex((d) => d.id === id);
        if (idx === -1) {
            return NextResponse.json(
                { error: "Document not found" },
                { status: 404 }
            );
        }

        const doc = docs[idx];
        const isOwner = doc.ownerEmail.toLowerCase() === actorEmail.toLowerCase();

        // Sharing update: only owner can update shares
        if (Array.isArray(body?.shares)) {
            if (!isOwner) {
                return NextResponse.json(
                    { error: "Only the document owner can update sharing settings" },
                    { status: 403 }
                );
            }

            const cleanShares: DocShare[] = body.shares
                .map((item: { userEmail?: string; role?: string }) => {
                    const email = String(item?.userEmail ?? "")
                        .trim()
                        .toLowerCase();
                    const role: ShareRole = item?.role === "EDIT" ? "EDIT" : "VIEW";
                    return { userEmail: email, role };
                })
                .filter(
                    (s: DocShare) =>
                        s.userEmail.includes("@") &&
                        s.userEmail !== doc.ownerEmail.toLowerCase()
                );

            doc.shares = cleanShares;
        }

        // Content / Title update: requires owner or EDIT permission
        if (body?.title !== undefined || body?.content !== undefined) {
            if (!canEditDoc(doc, actorEmail)) {
                return NextResponse.json(
                    { error: "You have read-only (VIEW) access to this document" },
                    { status: 403 }
                );
            }

            if (body?.title !== undefined) {
                const nextTitle = String(body.title).trim();
                if (!nextTitle) {
                    return NextResponse.json(
                        { error: "Title cannot be empty" },
                        { status: 400 }
                    );
                }
                doc.title = nextTitle.slice(0, 120);
            }

            if (body?.content !== undefined) {
                doc.content = String(body.content);
            }
        }

        doc.updatedAt = new Date().toISOString();
        docs[idx] = doc;
        await writeDocs(docs);

        return NextResponse.json({ document: doc });
    } catch (err) {
        console.error("PATCH /api/documents/[id] error:", err);
        return NextResponse.json(
            { error: "Failed to update document" },
            { status: 400 }
        );
    }
}

export async function DELETE(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const actorEmail =
            req.nextUrl.searchParams.get("actor") || "nikita@ajaia-demo.local";

        const docs = await readDocs();
        const target = docs.find((d) => d.id === id);
        if (!target) {
            return NextResponse.json(
                { error: "Document not found" },
                { status: 404 }
            );
        }

        if (target.ownerEmail.toLowerCase() !== actorEmail.toLowerCase()) {
            return NextResponse.json(
                { error: "Only the document owner can delete this document" },
                { status: 403 }
            );
        }

        const remaining = docs.filter((d) => d.id !== id);
        await writeDocs(remaining);

        return NextResponse.json({ deletedId: id });
    } catch (err) {
        console.error("DELETE /api/documents/[id] error:", err);
        return NextResponse.json(
            { error: "Failed to delete document" },
            { status: 500 }
        );
    }
}