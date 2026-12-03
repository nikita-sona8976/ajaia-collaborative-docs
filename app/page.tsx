"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import { DEMO_USERS, DocumentItem, ShareRole } from "@/lib/types";

const MAX_FILE_BYTES = 2 * 1024 * 1024;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, "&quot;");
}

function fileTextToHtml(rawText: string, fileName: string): string {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return `<p><em>Imported empty file (${escapeHtml(fileName)})</em></p>`;
  }
  return normalized
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br />")}</p>`)
    .join("");
}

export default function HomePage() {
  const [currentUser, setCurrentUser] = useState<string>(DEMO_USERS[0].email);
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [title, setTitle] = useState<string>("");
  const [filterTab, setFilterTab] = useState<"ALL" | "OWNED" | "SHARED">("ALL");
  const [newTitle, setNewTitle] = useState<string>("");
  const [shareEmail, setShareEmail] = useState<string>(DEMO_USERS[1].email);
  const [shareRole, setShareRole] = useState<ShareRole>("VIEW");
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const activeDoc = useMemo(
    () => docs.find((d) => d.id === activeDocId) ?? null,
    [docs, activeDocId]
  );

  const isOwner = useMemo(() => {
    if (!activeDoc) return false;
    return activeDoc.ownerEmail.toLowerCase() === currentUser.toLowerCase();
  }, [activeDoc, currentUser]);

  const canEdit = useMemo(() => {
    if (!activeDoc) return false;
    if (isOwner) return true;
    return activeDoc.shares.some(
      (s) =>
        s.userEmail.toLowerCase() === currentUser.toLowerCase() &&
        s.role === "EDIT"
    );
  }, [activeDoc, currentUser, isOwner]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit, Underline],
    content: "<p></p>",
    editable: false,
    editorProps: {
      attributes: {
        class:
          "min-h-[280px] w-full rounded-b-lg border border-t-0 border-slate-300 bg-white p-4 text-slate-900 focus:outline-none [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:mb-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-2",
      },
    },
  });

  const loadDocuments = useCallback(
    async (preferredId?: string | null) => {
      setLoading(true);
      setErrorMsg("");
      try {
        const res = await fetch(
          `/api/documents?user=${encodeURIComponent(currentUser)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Could not load documents");
        const list: DocumentItem[] = data.documents ?? [];
        setDocs(list);
        const nextDoc =
          list.find((d) => d.id === (preferredId ?? activeDocId)) ??
          list[0] ??
          null;
        setActiveDocId(nextDoc ? nextDoc.id : null);
        if (nextDoc) {
          setTitle(nextDoc.title);
          if (editor && editor.getHTML() !== nextDoc.content) {
            editor.commands.setContent(nextDoc.content, { emitUpdate: false });
          }
        } else {
          setTitle("");
          editor?.commands.setContent("<p></p>", { emitUpdate: false });
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Failed to load documents"
        );
      } finally {
        setLoading(false);
      }
    },
    [currentUser, activeDocId, editor]
  );

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(canEdit);
  }, [editor, canEdit]);

  const selectDocument = (doc: DocumentItem) => {
    setErrorMsg("");
    setStatusMsg("");
    setActiveDocId(doc.id);
    setTitle(doc.title);
    editor?.commands.setContent(doc.content || "<p></p>", { emitUpdate: false });
  };

  const handleCreateDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    setSaving(true);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim() || "Untitled Document",
          content: "<p>Start writing here...</p>",
          ownerEmail: currentUser,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to create document");
      setNewTitle("");
      setStatusMsg("Document created.");
      await loadDocuments(data.document.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error creating doc");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDoc = async () => {
    if (!activeDoc || !editor) return;
    if (!title.trim()) {
      setErrorMsg("Document title cannot be empty.");
      return;
    }
    setErrorMsg("");
    setStatusMsg("");
    setSaving(true);
    try {
      const res = await fetch(`/api/documents/${activeDoc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actorEmail: currentUser,
          title: title.trim(),
          content: editor.getHTML(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to save document");
      setStatusMsg("Saved and persisted.");
      await loadDocuments(activeDoc.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error saving doc");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    setErrorMsg("");
    setStatusMsg("");
    setSaving(true);
    try {
      const res = await fetch(
        `/api/documents/${docId}?actor=${encodeURIComponent(currentUser)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to delete document");
      setStatusMsg("Document deleted.");
      await loadDocuments(activeDocId === docId ? null : activeDocId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error deleting doc");
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErrorMsg("");
    setStatusMsg("");

    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".txt") && !lower.endsWith(".md")) {
      setErrorMsg("Unsupported file type. Please upload a .txt or .md file.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg("File exceeds the 2 MB limit.");
      return;
    }

    try {
      const text = await file.text();
      const docTitle =
        file.name.replace(/\.(txt|md)$/i, "").trim() || "Imported Doc";
      setSaving(true);
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: docTitle,
          content: fileTextToHtml(text, file.name),
          ownerEmail: currentUser,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to import file");
      setStatusMsg(`Imported "${file.name}".`);
      await loadDocuments(data.document.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "File import failed");
    } finally {
      setSaving(false);
    }
  };

  const handleShareSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoc) return;
    const email = shareEmail.trim().toLowerCase();
    if (!email.includes("@")) {
      setErrorMsg("Enter a valid email address.");
      return;
    }
    if (email === activeDoc.ownerEmail.toLowerCase()) {
      setErrorMsg("Owner already has access.");
      return;
    }
    setErrorMsg("");
    setStatusMsg("");
    setSaving(true);
    try {
      const shares = [
        ...activeDoc.shares.filter((s) => s.userEmail.toLowerCase() !== email),
        { userEmail: email, role: shareRole },
      ];
      const res = await fetch(`/api/documents/${activeDoc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actorEmail: currentUser, shares }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Sharing failed");
      setStatusMsg(`Shared with ${email} (${shareRole}).`);
      await loadDocuments(activeDoc.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Sharing error");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveShare = async (targetEmail: string) => {
    if (!activeDoc) return;
    setErrorMsg("");
    setStatusMsg("");
    setSaving(true);
    try {
      const shares = activeDoc.shares.filter(
        (s) => s.userEmail.toLowerCase() !== targetEmail.toLowerCase()
      );
      const res = await fetch(`/api/documents/${activeDoc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actorEmail: currentUser, shares }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to remove share");
      setStatusMsg(`Removed ${targetEmail}.`);
      await loadDocuments(activeDoc.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Remove failed");
    } finally {
      setSaving(false);
    }
  };

  const filteredDocs = useMemo(() => {
    return docs.filter((d) => {
      const owned = d.ownerEmail.toLowerCase() === currentUser.toLowerCase();
      if (filterTab === "OWNED") return owned;
      if (filterTab === "SHARED") return !owned;
      return true;
    });
  }, [docs, currentUser, filterTab]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold">Ajaia Collaborative Docs</h1>
            <p className="text-xs text-slate-500">
              Rich-text editor, .txt/.md import, sharing & persisted storage
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={currentUser}
              onChange={(e) => setCurrentUser(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium"
            >
              {DEMO_USERS.map((u) => (
                <option key={u.email} value={u.email}>
                  {u.label} ({u.email})
                </option>
              ))}
            </select>
            <label className="cursor-pointer rounded-md border border-slate-300 bg-slate-100 px-3 py-1.5 text-sm font-medium hover:bg-slate-200">
              Import .txt / .md
              <input
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </header>

      {(errorMsg || statusMsg) && (
        <div className="mx-auto mt-4 max-w-7xl px-6">
          {errorMsg && (
            <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
              {errorMsg}
            </div>
          )}
          {statusMsg && !errorMsg && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
              {statusMsg}
            </div>
          )}
        </div>
      )}

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-12">
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <form onSubmit={handleCreateDoc} className="flex gap-2">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="New document title..."
                className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                disabled={saving}
                className="rounded-md bg-slate-900 px-3.5 py-1.5 text-sm font-medium text-white disabled:opacity-50"
              >
                + New
              </button>
            </form>
            <p className="mt-2 text-[11px] text-slate-500">
              Supported formats: <strong>.txt</strong>, <strong>.md</strong> (max 2 MB)
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Documents</h2>
              <div className="flex rounded-md bg-slate-100 p-0.5 text-xs">
                {(["ALL", "OWNED", "SHARED"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilterTab(tab)}
                    className={`rounded px-2 py-1 font-medium ${filterTab === tab
                      ? "bg-white text-slate-900"
                      : "text-slate-600"
                      }`}
                  >
                    {tab === "ALL" ? "All" : tab === "OWNED" ? "Owned" : "Shared"}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Loading...
              </p>
            ) : filteredDocs.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No documents found.
              </p>
            ) : (
              <ul className="space-y-2">
                {filteredDocs.map((doc) => {
                  const docOwned =
                    doc.ownerEmail.toLowerCase() === currentUser.toLowerCase();
                  const sharedEntry = doc.shares.find(
                    (s) =>
                      s.userEmail.toLowerCase() === currentUser.toLowerCase()
                  );
                  return (
                    <li
                      key={doc.id}
                      onClick={() => selectDocument(doc)}
                      className={`cursor-pointer rounded-md border p-3 ${doc.id === activeDocId
                        ? "border-slate-900 bg-slate-50"
                        : "border-slate-200 hover:bg-slate-50"
                        }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="line-clamp-1 text-sm font-semibold">
                          {doc.title}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${docOwned
                            ? "bg-blue-100 text-blue-800"
                            : "bg-amber-100 text-amber-800"
                            }`}
                        >
                          {docOwned
                            ? "Owned"
                            : `Shared (${sharedEntry?.role ?? "VIEW"})`}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Owner: {doc.ownerEmail}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        <section className="space-y-6 lg:col-span-8">
          {!activeDoc ? (
            <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Select or create a document to begin.
            </div>
          ) : (
            <>
              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    disabled={!canEdit}
                    aria-label="Document title"
                    className="min-w-[220px] flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-lg font-semibold disabled:bg-slate-100"
                  />
                  <div className="flex items-center gap-2">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={handleSaveDoc}
                        disabled={saving}
                        className="rounded-md bg-slate-900 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
                      >
                        {saving ? "Saving..." : "Save"}
                      </button>
                    )}
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(activeDoc.id)}
                        disabled={saving}
                        className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 disabled:opacity-50"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                {!canEdit && (
                  <div className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    Read-only mode (VIEW access).
                  </div>
                )}

                {editor && (
                  <div>
                    <div className="flex flex-wrap gap-1.5 rounded-t-lg border border-slate-300 bg-slate-50 p-2">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => editor.chain().focus().toggleBold().run()}
                        className={`rounded px-2.5 py-1 text-xs font-bold disabled:opacity-40 ${editor.isActive("bold")
                          ? "bg-slate-900 text-white"
                          : "bg-white border border-slate-200"
                          }`}
                      >
                        B
                      </button>
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => editor.chain().focus().toggleItalic().run()}
                        className={`rounded px-2.5 py-1 text-xs italic disabled:opacity-40 ${editor.isActive("italic")
                          ? "bg-slate-900 text-white"
                          : "bg-white border border-slate-200"
                          }`}
                      >
                        I
                      </button>
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() =>
                          editor.chain().focus().toggleUnderline().run()
                        }
                        className={`rounded px-2.5 py-1 text-xs underline disabled:opacity-40 ${editor.isActive("underline")
                          ? "bg-slate-900 text-white"
                          : "bg-white border border-slate-200"
                          }`}
                      >
                        U
                      </button>
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() =>
                          editor.chain().focus().toggleHeading({ level: 2 }).run()
                        }
                        className={`rounded px-2.5 py-1 text-xs font-semibold disabled:opacity-40 ${editor.isActive("heading", { level: 2 })
                          ? "bg-slate-900 text-white"
                          : "bg-white border border-slate-200"
                          }`}
                      >
                        H2
                      </button>
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() =>
                          editor.chain().focus().toggleBulletList().run()
                        }
                        className={`rounded px-2.5 py-1 text-xs disabled:opacity-40 ${editor.isActive("bulletList")
                          ? "bg-slate-900 text-white"
                          : "bg-white border border-slate-200"
                          }`}
                      >
                        • List
                      </button>
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() =>
                          editor.chain().focus().toggleOrderedList().run()
                        }
                        className={`rounded px-2.5 py-1 text-xs disabled:opacity-40 ${editor.isActive("orderedList")
                          ? "bg-slate-900 text-white"
                          : "bg-white border border-slate-200"
                          }`}
                      >
                        1. List
                      </button>
                    </div>
                    <EditorContent editor={editor} />
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <h2 className="text-base font-semibold">Sharing & Access</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Owner: <strong>{activeDoc.ownerEmail}</strong>
                </p>

                {isOwner && (
                  <form
                    onSubmit={handleShareSave}
                    className="mt-4 flex flex-wrap gap-2"
                  >
                    <input
                      type="email"
                      value={shareEmail}
                      onChange={(e) => setShareEmail(e.target.value)}
                      placeholder="user@example.com"
                      className="min-w-[210px] flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                    />
                    <select
                      value={shareRole}
                      onChange={(e) =>
                        setShareRole(e.target.value as ShareRole)
                      }
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="VIEW">VIEW (Read-only)</option>
                      <option value="EDIT">EDIT (Can edit)</option>
                    </select>
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-md bg-slate-900 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
                    >
                      Share
                    </button>
                  </form>
                )}

                <div className="mt-4">
                  <h3 className="text-xs font-semibold uppercase text-slate-500">
                    Shared Users
                  </h3>
                  {activeDoc.shares.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">
                      Not shared yet.
                    </p>
                  ) : (
                    <ul className="mt-2 divide-y divide-slate-100">
                      {activeDoc.shares.map((s) => (
                        <li
                          key={s.userEmail}
                          className="flex items-center justify-between py-2 text-sm"
                        >
                          <div>
                            <span className="font-medium">{s.userEmail}</span>
                            <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs">
                              {s.role}
                            </span>
                          </div>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => handleRemoveShare(s.userEmail)}
                              className="text-xs font-medium text-red-600 hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}