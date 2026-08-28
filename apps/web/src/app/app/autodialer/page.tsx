"use client";

import { useState, useEffect, useRef } from "react";
import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import { DEMO_LEADS } from "@/demo/seed";
import { DEMO_CAMPAIGNS } from "@/demo/seed";
import type { DemoLead } from "@/demo/seed";

type DialState = "idle" | "queued" | "dialing" | "ringing" | "connected" | "failed";

const CAMPAIGN = DEMO_CAMPAIGNS[0]!;

export default function AutodialerPage() {
  const { locale, dict, role } = getAppContext();
  const [dialState, setDialState] = useState<DialState>("idle");
  const [queueSize, setQueueSize] = useState(DEMO_LEADS.length);
  const [callCount, setCallCount] = useState(0);
  const [connectedCount, setConnectedCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [currentLead, setCurrentLead] = useState<DemoLead | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const [selectedMode, setSelectedMode] = useState("preview");
  const [concurrency, setConcurrency] = useState(1);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (dialState === "connected") {
      timerRef.current = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      if (dialState === "idle") setCallSeconds(0);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [dialState]);

  const startQueue = () => {
    setDialState("queued");
    const next = DEMO_LEADS[callCount % DEMO_LEADS.length]!;
    setCurrentLead(next);
    setTimeout(() => {
      setDialState("dialing");
      setTimeout(() => {
        setDialState("ringing");
        setTimeout(() => {
          setDialState("connected");
          setCallCount((c) => c + 1);
          setConnectedCount((c) => c + 1);
        }, 2000);
      }, 1000);
    }, 500);
  };

  const hangup = () => {
    if (dialState === "connected" || dialState === "ringing" || dialState === "dialing") {
      setDialState("failed");
      setFailedCount((c) => c + 1);
      setTimeout(() => setDialState("idle"), 500);
    }
  };

  const handleDisposition = (result: string) => {
    setQueueSize((q) => Math.max(0, q - 1));
    setDialState("idle");
    if (queueSize <= 1) setCurrentLead(null);
  };

  const fmtTime = (s: number) => `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  return (
    <AppShell dict={dict} locale={locale} role={role} active="/app/autodialer">
      <div>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "1.5rem", flexWrap: "wrap", gap: "0.75rem" }}>
          <div>
            <h1 style={{ margin: "0 0 0.25rem" }}>Autodialer</h1>
            <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.88rem" }}>
              Campaign: <strong>{CAMPAIGN.name}</strong> · Mode: <strong>{selectedMode}</strong>
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>Mode:</span>
            {["manual", "preview", "progressive"].map((mode) => (
              <button
                key={mode}
                onClick={() => setSelectedMode(mode)}
                style={{
                  padding: "0.35rem 0.75rem",
                  borderRadius: "0.4rem",
                  border: `1px solid ${selectedMode === mode ? "var(--accent)" : "var(--line)"}`,
                  background: selectedMode === mode ? "var(--accent)" : "transparent",
                  color: selectedMode === mode ? "#fff" : "var(--fg)",
                  font: "inherit",
                  fontSize: "0.82rem",
                  fontWeight: 500,
                  cursor: "pointer",
                  textTransform: "capitalize",
                }}
                type="button"
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "0.75rem", marginBottom: "1.5rem" }}>
          {[
            { label: "In Queue", value: queueSize.toString(), color: "#3b82f6" },
            { label: "Calls Made", value: callCount.toString(), color: "var(--fg)" },
            { label: "Connected", value: connectedCount.toString(), color: "#22c55e" },
            { label: "Failed / No Answer", value: failedCount.toString(), color: "#f59e0b" },
            { label: "Conversion", value: callCount > 0 ? `${Math.round(connectedCount / callCount * 100)}%` : "—", color: "var(--accent)" },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ padding: "0.85rem", borderRadius: "0.6rem", border: "1px solid var(--line)", background: "var(--panel)", textAlign: "center" }}>
              <div style={{ fontSize: "1.8rem", fontWeight: 700, color, letterSpacing: "-0.03em" }}>{value}</div>
              <div style={{ fontSize: "0.72rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.04em", marginTop: "0.2rem" }}>{label}</div>
            </div>
          ))}
        </div>

        {/* Main dialer panel */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: "1rem" }}>
          {/* Left: Current call */}
          <div style={{ border: "1px solid var(--line)", borderRadius: "0.9rem", overflow: "hidden" }}>
            <div style={{ padding: "0.85rem 1.1rem", borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--panel) 80%, transparent)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>Current Call</span>
              <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                {dialState === "idle" ? "Ready" :
                 dialState === "queued" ? "In queue..." :
                 dialState === "dialing" ? "Dialing..." :
                 dialState === "ringing" ? "Ringing..." :
                 dialState === "connected" ? "Connected" :
                 "Failed"}
              </span>
            </div>

            <div style={{ padding: "1.5rem" }}>
              {currentLead ? (
                <div style={{ textAlign: "center" }}>
                  {/* Caller ID */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", marginBottom: "1.5rem" }}>
                    <span style={{ fontSize: "1.1rem", fontFamily: "monospace", fontWeight: 700, color: "var(--accent)" }}>
                      {CAMPAIGN.dialerNumber}
                    </span>
                    <span style={{ fontSize: "0.72rem", color: "var(--muted)", padding: "0.15rem 0.4rem", borderRadius: "0.3rem", border: "1px solid var(--line)", textTransform: "uppercase" }}>CLI</span>
                  </div>

                  {/* Status ring animation */}
                  <div style={{ margin: "0 auto 1.5rem", width: 80, height: 80, borderRadius: "50%", border: `3px solid ${dialState === "connected" ? "#22c55e" : dialState === "ringing" ? "#3b82f6" : "var(--line)"}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "2rem", animation: (dialState === "ringing" || dialState === "dialing") ? "ring 1.5s infinite" : "none" }}>
                    {dialState === "idle" ? "📞" : dialState === "connected" ? "🔊" : dialState === "ringing" ? "📲" : "📞"}
                  </div>

                  {/* Lead info */}
                  <h2 style={{ margin: "0 0 0.25rem", fontSize: "1.3rem" }}>{currentLead.name}</h2>
                  <p style={{ margin: "0 0 0.5rem", color: "var(--muted)", fontSize: "0.9rem" }}>{currentLead.company}</p>
                  <p style={{ margin: "0 0 1rem", fontFamily: "monospace", fontSize: "1.1rem", fontWeight: 700, color: "var(--accent)" }}>{currentLead.phone}</p>

                  {/* Timer */}
                  {dialState === "connected" && (
                    <div style={{ fontSize: "2.5rem", fontFamily: "monospace", fontWeight: 700, color: "#3b82f6", marginBottom: "1rem" }}>
                      {fmtTime(callSeconds)}
                    </div>
                  )}

                  {/* Controls */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", maxWidth: 280, margin: "0 auto" }}>
                    {dialState === "idle" && (
                      <button
                        onClick={startQueue}
                        style={{ height: 52, borderRadius: "0.6rem", border: "none", background: "#22c55e", color: "#fff", font: "inherit", fontSize: "1rem", fontWeight: 700, cursor: "pointer" }}
                        type="button"
                      >
                        📞 Start Queue ({queueSize} leads)
                      </button>
                    )}
                    {(dialState === "dialing" || dialState === "ringing") && (
                      <button
                        onClick={hangup}
                        style={{ height: 52, borderRadius: "0.6rem", border: "none", background: "#ef4444", color: "#fff", font: "inherit", fontSize: "1rem", fontWeight: 700, cursor: "pointer" }}
                        type="button"
                      >
                        ↩ Cancel
                      </button>
                    )}
                    {dialState === "connected" && (
                      <>
                        <button
                          onClick={hangup}
                          style={{ height: 52, borderRadius: "0.6rem", border: "none", background: "#ef4444", color: "#fff", font: "inherit", fontSize: "1rem", fontWeight: 700, cursor: "pointer" }}
                          type="button"
                        >
                          📴 End Call
                        </button>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.4rem" }}>
                          {["Interested", "Callback", "No Answer", "Busy"].map((disp) => (
                            <button
                              key={disp}
                              onClick={() => handleDisposition(disp)}
                              style={{ height: 40, borderRadius: "0.45rem", border: "1px solid var(--line)", background: "var(--panel)", font: "inherit", fontSize: "0.82rem", fontWeight: 600, cursor: "pointer", color: "var(--fg)" }}
                              type="button"
                            >
                              {disp}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    {dialState === "queued" && (
                      <p style={{ color: "var(--muted)", fontSize: "0.88rem" }}>Waiting for next lead...</p>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: "center", padding: "3rem", color: "var(--muted)" }}>
                  <div style={{ fontSize: "3rem", opacity: 0.3 }}>📞</div>
                  <p style={{ fontSize: "0.95rem", marginTop: "0.75rem" }}>Queue is empty</p>
                  <p style={{ fontSize: "0.82rem", marginTop: "0.25rem" }}>No more leads to dial for this campaign.</p>
                </div>
              )}
            </div>
          </div>

          {/* Right: Queue list */}
          <div style={{ border: "1px solid var(--line)", borderRadius: "0.9rem", overflow: "hidden" }}>
            <div style={{ padding: "0.85rem 1.1rem", borderBottom: "1px solid var(--line)", background: "color-mix(in srgb, var(--panel) 80%, transparent)" }}>
              <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>Queue</span>
              <span style={{ marginLeft: "0.5rem", fontSize: "0.78rem", color: "var(--muted)" }}>({queueSize} leads)</span>
            </div>
            <div style={{ overflowY: "auto", maxHeight: 400 }}>
              {DEMO_LEADS.slice(0, Math.min(queueSize, 10)).map((lead, idx) => (
                <div
                  key={lead.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.75rem",
                    padding: "0.7rem 1rem",
                    borderBottom: "1px solid var(--line)",
                    opacity: idx === 0 && dialState !== "idle" ? 1 : 0.7,
                    background: idx === 0 && dialState !== "idle" ? "color-mix(in srgb, var(--accent) 8%, transparent)" : "transparent",
                  }}
                >
                  <span style={{ width: 22, height: 22, borderRadius: "50%", border: `2px solid ${idx === 0 && dialState !== "idle" ? "var(--accent)" : "var(--line)"}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.72rem", fontWeight: 700, color: idx === 0 && dialState !== "idle" ? "var(--accent)" : "var(--muted)", flexShrink: 0 }}>
                    {idx + 1}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ margin: 0, fontWeight: 600, fontSize: "0.88rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{lead.name}</p>
                    <p style={{ margin: 0, fontSize: "0.75rem", color: "var(--muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{lead.phone}</p>
                  </div>
                  <span style={{ marginLeft: "auto", fontSize: "0.72rem", color: "var(--muted)", fontFamily: "monospace", flexShrink: 0 }}>{lead.attempts}x</span>
                </div>
              ))}
              {queueSize > 10 && (
                <p style={{ padding: "0.75rem 1rem", fontSize: "0.82rem", color: "var(--muted)", textAlign: "center" }}>
                  +{queueSize - 10} more leads
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes ring {
          0% { transform: scale(1); }
          50% { transform: scale(1.08); }
          100% { transform: scale(1); }
        }
      `}</style>
    </AppShell>
  );
}
