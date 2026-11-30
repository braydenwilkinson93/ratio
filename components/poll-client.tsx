"use client";
import { useEffect, useState } from "react";
import { QUESTIONS, ZIP_RE } from "@/lib/poll";

const POLL_URL = "https://share.ratio.app";

interface ResultsData {
  total: number;
  byQuestion: {
    id: number;
    question: string;
    total: number;
    options: { option: string; count: number; pct: number }[];
  }[];
}

export function PollClient({ kiosk }: { kiosk: boolean }) {
  const [step, setStep] = useState("intro");
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [zipInput, setZipInput] = useState("");
  const [zipError, setZipError] = useState("");
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [shared, setShared] = useState(false);

  const q = QUESTIONS[current];
  const isLast = current === QUESTIONS.length - 1;

  const currentValid =
    q.type === "zip"
      ? (q.optional && zipInput.trim() === "") || ZIP_RE.test(zipInput.trim())
      : selected !== null;

  function currentAnswer(): string | null {
    if (q.type === "zip") {
      const z = zipInput.trim();
      if (z === "" && q.optional) return "";
      return ZIP_RE.test(z) ? z : null;
    }
    return selected;
  }

  function handleNext() {
    const ans = currentAnswer();
    if (ans === null) {
      if (q.type === "zip") setZipError("Enter a 5-digit ZIP, or skip.");
      return;
    }
    setZipError("");
    setAnswers((a) => ({ ...a, [q.id]: ans }));
    setSelected(null);
    setZipInput("");
    setError("");
    if (isLast) {
      void submit({ ...answers, [q.id]: ans });
    } else {
      setCurrent((c) => c + 1);
    }
  }

  function handleBack() {
    if (current === 0) {
      setStep("intro");
      return;
    }
    const prev = QUESTIONS[current - 1];
    const prevAns = answers[prev.id] ?? "";
    if (prev.type === "zip") setZipInput(prevAns);
    else setSelected(prevAns || null);
    setCurrent((c) => c - 1);
    setError("");
    setZipError("");
  }

  async function submit(finalAnswers: Record<number, string>) {
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`/api/vote${kiosk ? "?kiosk=1" : ""}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: finalAnswers }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Submission failed");
      }
      setStep("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Submission failed — your answers are kept, try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetForKiosk() {
    setStep("poll");
    setCurrent(0);
    setSelected(null);
    setZipInput("");
    setAnswers({});
    setError("");
    setZipError("");
    setSubmitting(false);
  }

  async function share() {
    const text = "Spencer County — your electric bill went from $177 to $221/month. Make your voice count (anonymous, 45 seconds):";
    try {
      if (navigator.share) {
        await navigator.share({ title: "Ratio poll", text, url: POLL_URL });
      } else {
        await navigator.clipboard.writeText(`${text} ${POLL_URL}`);
      }
      setShared(true);
    } catch {
      try {
        await navigator.clipboard.writeText(`${text} ${POLL_URL}`);
        setShared(true);
      } catch {
        setShared(false);
      }
    }
  }

  return (
    <>
      {step === "intro" && (
        <div className="capsule-interface is-visible">
          <div className="capsule-handle" />
          <div className="capsule-screen" style={{ minHeight: "660px", alignContent: "center" }}>
            <p className="capsule-kicker">Spencer County</p>
            <h1>Your county.<br />Your bill.<br />Your voice.</h1>
            <p className="capsule-copy">Five questions. Forty-five seconds. Completely anonymous.</p>
            <button className="capsule-action" onClick={() => setStep("edu")}>Begin</button>
            <p className="capsule-whisper">No account. No email. No tracking.</p>
          </div>
        </div>
      )}

      {step === "edu" && (
        <div className="capsule-interface is-visible">
          <div className="capsule-handle" />
          <div className="capsule-screen" style={{ minHeight: "660px", alignContent: "center", textAlign: "left" }}>
            <p className="capsule-kicker">What&rsquo;s going on with your bill</p>
            <div className="capsule-copy" style={{ fontSize: "15px", lineHeight: 1.55 }}>
              <p>
                CenterPoint Energy (Indiana South) customers paid an average of{" "}
                <strong>$176.75/month</strong> in July 2024 and <strong>$220.72/month</strong> in
                July 2025 for 1,000 kWh — a <strong>24.87% jump in one year</strong> (Indiana
                Utility Regulatory Commission bill survey). As of July 2026 it&rsquo;s{" "}
                <strong>$224.90</strong>, the <strong>2nd-highest</strong> residential rate in
                Indiana.
              </p>
              <p>
                The increase came from <strong>IURC Cause No. 45990</strong>, decided February 3,
                2025. Rockport&rsquo;s mayor told regulators the city&rsquo;s own electric bill
                rose about <strong>$100,000 a year</strong> — roughly a third of the city budget.
              </p>
              <p>
                Meanwhile, large industrial and data-center projects are being proposed across
                Indiana. There is <strong>no confirmed data center in Spencer County</strong>, but
                the question of who pays for the grid these projects need is being decided right
                now — a state report on data centers&rsquo; electricity-cost impact is due
                November 2026.
              </p>
            </div>
            <button className="capsule-action" onClick={() => setStep("poll")}>Answer 5 questions</button>
            <button className="capsule-quiet" onClick={() => setStep("intro")}>Back</button>
          </div>
        </div>
      )}

      {step === "poll" && (
        <div className="capsule-interface is-visible stage-counter">
          <div className="capsule-handle" />
          <div className="capsule-screen">
            <p className="capsule-kicker">
              Question {current + 1} of {QUESTIONS.length} &middot; {q.kicker}
              {kiosk && " · Kiosk"}
            </p>
            <h1 style={{ fontSize: "26px" }}>{q.question}</h1>
            {q.type === "choice" && (
              <div className="capsule-choices">
                {q.options!.map((opt) => (
                  <button
                    key={opt}
                    className={"capsule-choice" + (selected === opt ? " is-selected" : "")}
                    onClick={() => setSelected(opt)}
                  >
                    <span>{opt}</span>
                    <i>{selected === opt ? "✓" : ""}</i>
                  </button>
                ))}
              </div>
            )}
            {q.type === "zip" && (
              <div className="capsule-choices">
                <input
                  inputMode="numeric"
                  autoComplete="postal-code"
                  placeholder="e.g. 47635"
                  maxLength={5}
                  value={zipInput}
                  onChange={(e) => {
                    setZipInput(e.target.value.replace(/\D/g, ""));
                    setZipError("");
                  }}
                  className="capsule-choice"
                  style={{ width: "100%", textAlign: "center", fontSize: "24px", letterSpacing: "4px" }}
                  aria-label="ZIP code"
                />
                {zipError && <p className="capsule-whisper" style={{ color: "#ff8080" }}>{zipError}</p>}
                {q.optional && <p className="capsule-whisper">Optional — used only to count Spencer County residents. Skip if you prefer.</p>}
              </div>
            )}
            <button className="capsule-action" disabled={!currentValid || submitting} onClick={handleNext}>
              {submitting ? "Sending…" : isLast ? "Submit anonymously" : "Next"}
            </button>
            {current > 0 && (
              <button className="capsule-quiet" onClick={handleBack} disabled={submitting}>Back</button>
            )}
            {error && <p className="capsule-whisper" style={{ color: "#ff8080" }}>{error}</p>}
            <p className="capsule-whisper">{Math.round((current / QUESTIONS.length) * 100)}% complete</p>
          </div>
        </div>
      )}

      {step === "done" && (
        <div className="capsule-interface is-visible">
          <div className="capsule-handle" />
          <div className="capsule-ceremony is-complete">
            <div className="ratio-eye" style={{ margin: "0 auto 8px" }}>
              <div className="ratio-eye-ring" />
              <div className="ratio-eye-core" />
            </div>
            <p className="capsule-kicker">Response recorded</p>
            <h1>Thank you, Spencer County.</h1>
            <p className="capsule-copy">Your voice has been counted. Results from this community will help shape the conversation around energy costs and who really pays.</p>
            {!kiosk && (
              <>
                <button className="capsule-action" onClick={share}>
                  {shared ? "Link copied ✓" : "Send this to 3 Spencer County neighbors"}
                </button>
                <p className="capsule-whisper">Anonymous. No account. No email. No tracking.</p>
              </>
            )}
            {kiosk && (
              <button className="capsule-action" onClick={resetForKiosk} style={{ marginTop: "16px" }}>
                Next respondent →
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function LiveCounter() {
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => {
    fetch("/api/results")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ResultsData | null) => {
        if (d && typeof d.total === "number") setTotal(d.total);
      })
      .catch(() => {});
  }, []);
  if (total === null || total === 0) return null;
  return (
    <p className="capsule-whisper">
      {total.toLocaleString()} Spencer County {total === 1 ? "voice" : "voices"} so far
    </p>
  );
}
