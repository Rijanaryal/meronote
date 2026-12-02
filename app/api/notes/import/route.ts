import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { parseNoteInput } from "@/lib/note-validation";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to import saved notes." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!Array.isArray(body) || body.length > 500) {
    return NextResponse.json({ error: "The local notes list is invalid or too large to import." }, { status: 400 });
  }

  const notes = body.map((item) => {
    const parsed = parseNoteInput(item);
    if (!parsed) return null;
    const id = item && typeof item === "object" && "id" in item && typeof item.id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.id)
      ? item.id
      : randomUUID();
    return { ...parsed, id, userId: user.id };
  });
  if (notes.some((note) => !note)) return NextResponse.json({ error: "One or more saved notes are invalid." }, { status: 400 });

  const validNotes = notes.filter((note): note is NonNullable<typeof note> => note !== null);
  const uniqueNotes = [...new Map(validNotes.map((note) => [note.id, note])).values()];
  const existingNotes = await prisma.note.findMany({
    where: { id: { in: uniqueNotes.map((note) => note.id) } },
    select: { id: true }
  });
  const existingIds = new Set(existingNotes.map((note) => note.id));
  const result = await prisma.note.createMany({
    data: uniqueNotes.filter((note) => !existingIds.has(note.id))
  });
  return NextResponse.json({ imported: result.count });
}
