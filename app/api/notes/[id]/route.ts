import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { parseNoteInput } from "@/lib/note-validation";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to edit notes." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const note = parseNoteInput(body);
  if (!note) return NextResponse.json({ error: "Check the note fields and try again." }, { status: 400 });

  const { id } = await params;
  const result = await prisma.note.updateMany({ where: { id, userId: user.id }, data: note });
  if (!result.count) return NextResponse.json({ error: "Note not found." }, { status: 404 });

  const updated = await prisma.note.findFirstOrThrow({
    where: { id, userId: user.id },
    select: { id: true, subject: true, topic: true, question: true, answer: true, category: true, updated_at: true }
  });
  return NextResponse.json({ note: updated });
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to delete notes." }, { status: 401 });

  const { id } = await params;
  const result = await prisma.note.deleteMany({ where: { id, userId: user.id } });
  if (!result.count) return NextResponse.json({ error: "Note not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
