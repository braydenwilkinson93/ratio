"use client";
import { useEffect, useState } from "react";

interface ResultsData {
  total: number;
  byQuestion: {
    id: number;
    question: string;
    total: number;
    options: { option: string; count: number; pct: number }[];
  }[];
}

export function AlreadyVoted() {
  const [data, setData] = useState<ResultsData | null>(null);

  useEffect(() => {
    fetch("/api/results")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .catch(() => {});
  }, []);

  const q1 = data?.byQuestion.find((q) => q.id === 1);

  return (
    <div className="capsule-interface is-visible">
      <div className="capsule-handle" />
      <div className="capsule-ceremony is-complete">
        <p className="capsule-kicker">Already counted</p>
        <h1>You&rsquo;ve already responded.</h1>
        <p className="capsule-copy">
          One response per device keeps the count honest. Here&rsquo;s where Spencer County
          stands so far:
        </p>
        {q1 && q1.total > 0 ? (
          <div className="capsule-copy" style={{ textAlign: "left", marginTop: "12px" }}>
            <p style={{ fontSize: "14px", opacity: 0.8 }}>{q1.question}</p>
            {q1.options.map((o) => (
              <div key={o.option} style={{ display: "flex", justifyContent: "space-between", fontSize: "15px", padding: "4px 0" }}>
                <span>{o.option}</span>
                <strong>{o.pct}%</strong>
              </div>
            ))}
            <p className="capsule-whisper">{data!.total.toLocaleString()} responses</p>
          </div>
        ) : (
          <p className="capsule-whisper">Results will appear here as responses come in.</p>
        )}
      </div>
    </div>
  );
}
