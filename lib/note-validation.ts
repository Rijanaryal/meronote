export const subjects = ["Mathematics", "IIT", "C Programming", "Digital Logic", "Physics"] as const;
export const categories = ["Question 1", "Question 2", "Important", "Very Important", "Frequently Asked", "General", "Short Notes"] as const;

export type NoteInput = {
  subject: typeof subjects[number];
  topic: string;
  question: string;
  answer: string;
  category: typeof categories[number];
};

export function parseNoteInput(value: unknown): NoteInput | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  if (
    typeof input.subject !== "string" || !subjects.includes(input.subject as NoteInput["subject"]) ||
    typeof input.topic !== "string" || input.topic.length > 300 ||
    typeof input.question !== "string" || !input.question.trim() || input.question.length > 10000 ||
    typeof input.answer !== "string" || !input.answer.trim() || input.answer.length > 200000 ||
    typeof input.category !== "string" || !categories.includes(input.category as NoteInput["category"])
  ) return null;

  return {
    subject: input.subject as NoteInput["subject"],
    topic: input.topic,
    question: input.question,
    answer: input.answer,
    category: input.category as NoteInput["category"]
  };
}
