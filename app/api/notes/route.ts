import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { parseNoteInput } from "@/lib/note-validation";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to load your notes." }, { status: 401 });

  const notes = await prisma.note.findMany({
    where: { userId: user.id },
    orderBy: { updated_at: "desc" },
    select: { id: true, subject: true, topic: true, question: true, answer: true, category: true, updated_at: true }
  });
  return NextResponse.json({ notes });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to save notes." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const note = parseNoteInput(body);
  if (!note) return NextResponse.json({ error: "Check the note fields and try again." }, { status: 400 });

  const saved = await prisma.note.create({ data: { ...note, userId: user.id } });
  return NextResponse.json({ note: saved }, { status: 201 });
}
