// Shared poll definition + validation. Single source of truth for the
// Spencer County CenterPoint poll. Facts here are verified as of 2026-10-01.

export const POLL_ID = "spencer-centerpoint-2026";

export interface Question {
  id: number;
  kicker: string;
  question: string;
  options?: string[];
  type: "choice" | "zip";
  optional?: boolean;
}

export const QUESTIONS: Question[] = [
  {
    id: 1,
    kicker: "Fairness",
    question:
      "CenterPoint's average residential bill went from $177 to $221/month in one year (now about $225), the 2nd-highest in Indiana. Do you believe these rates are fair?",
    options: ["Yes", "No", "Not sure"],
    type: "choice",
  },
  {
    id: 2,
    kicker: "Action",
    question: "Should the IURC roll back CenterPoint's rates or block future increases?",
    options: ["Support", "Oppose", "Not sure"],
    type: "choice",
  },
  {
    id: 3,
    kicker: "Your bill",
    question: "About how much is your typical monthly electric bill?",
    options: ["Under $150", "$150–$250", "$250–$400", "Over $400"],
    type: "choice",
  },
  {
    id: 4,
    kicker: "Hardship",
    question: "Has your household struggled to pay the electric bill in the last year?",
    options: ["Yes", "No"],
    type: "choice",
  },
  {
    id: 5,
    kicker: "Where",
    question: "What is your ZIP code?",
    type: "zip",
    optional: true,
  },
];

export const ZIP_RE = /^\d{5}$/;

/** Returns true if the answer is a valid option for the given question. */
export function isValidAnswer(questionId: number, answer: string): boolean {
  const q = QUESTIONS.find((x) => x.id === questionId);
  if (!q) return false;
  if (q.type === "zip") return answer === "" || ZIP_RE.test(answer);
  return q.options?.includes(answer) ?? false;
}

/** Server-side validation of a full submission. Returns normalized answers. */
export function validateSubmission(
  raw: unknown
): { ok: true; answers: Record<number, string> } | { ok: false; error: string } {
  if (typeof raw !== "object" || raw === null) {
    return { ok: false, error: "Invalid body" };
  }
  const body = raw as { answers?: Record<string, unknown> };
  if (typeof body.answers !== "object" || body.answers === null) {
    return { ok: false, error: "Missing answers" };
  }
  const answers: Record<number, string> = {};
  for (const q of QUESTIONS) {
    const v = body.answers[String(q.id)];
    if (v === undefined || v === null) {
      if (q.type === "zip" && q.optional) {
        answers[q.id] = "";
        continue;
      }
      return { ok: false, error: `Missing answer for question ${q.id}` };
    }
    if (typeof v !== "string") {
      return { ok: false, error: `Invalid answer type for question ${q.id}` };
    }
    const trimmed = v.trim().slice(0, 20);
    if (q.type === "zip" && q.optional && trimmed === "") {
      answers[q.id] = "";
      continue;
    }
    if (!isValidAnswer(q.id, trimmed)) {
      return { ok: false, error: `Invalid answer for question ${q.id}` };
    }
    answers[q.id] = trimmed;
  }
  return { ok: true, answers };
}
