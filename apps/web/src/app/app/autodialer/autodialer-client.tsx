"use client";

import { useMemo, useState } from "react";
import {
  DEMO_LEADS,
  type DemoLead,
} from "@/demo/seed";
import { appendDemoRecording } from "@/demo/recordings-store";
import type { Dictionary } from "@/i18n/types";
import styles from "../app.module.css";
import dial from "./autodialer.module.css";

type CallPhase = "idle" | "dialing" | "ringing" | "talking" | "ended";

type Props = {
  dict: Dictionary;
  demoNumber: string;
};

export function AutodialerClient({ dict, demoNumber }: Props) {
  const [running, setRunning] = useState(false);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<CallPhase>("idle");
  const [disposition, setDisposition] = useState("interested");
  const [log, setLog] = useState<string[]>([]);
  const [talkStartedAt, setTalkStartedAt] = useState<number | null>(null);

  const queue = useMemo(() => DEMO_LEADS, []);
  const current: DemoLead | undefined = queue[index];

  const phaseLabel: Record<CallPhase, string> = {
    idle: dict.demo.callIdle,
    dialing: dict.demo.callDialing,
    ringing: dict.demo.callRinging,
    talking: dict.demo.callTalking,
    ended: dict.demo.callEnded,
  };

  function pushLog(line: string) {
    setLog((prev) => [line, ...prev].slice(0, 12));
  }

  async function simulateCall() {
    if (!current || phase === "dialing" || phase === "ringing" || phase === "talking") {
      return;
    }
    setPhase("dialing");
    pushLog(`${dict.demo.callDialing} ${current.phone}`);
    await wait(700);
    setPhase("ringing");
    pushLog(dict.demo.callRinging);
    await wait(900);
    setPhase("talking");
    setTalkStartedAt(Date.now());
    pushLog(`${dict.demo.callTalking} — ${current.name}`);
  }

  function hangup() {
    if (phase === "idle") return;
    setPhase("ended");
    pushLog(dict.demo.callEnded);
  }

  function saveDisposition() {
    if (current && (phase === "ended" || phase === "talking")) {
      const durationSec = talkStartedAt
        ? Math.max(5, Math.round((Date.now() - talkStartedAt) / 1000))
        : 30;
      const saved = appendDemoRecording({
        callId: `call_${current.id}_${Date.now()}`,
        agentName: "Demo User",
        leadName: current.name,
        campaignName: "Demo Autodialer — FR Growth",
        durationSec,
      });
      pushLog(
        `${dict.nav.recordings}: ${saved.id} (${durationSec}s) · ${disposition}`,
      );
    } else {
      pushLog(`${dict.demo.disposition}: ${disposition} → ${current?.name ?? "?"}`);
    }
    setTalkStartedAt(null);
    setPhase("idle");
    setIndex((i) => (i + 1) % queue.length);
  }

  function nextLead() {
    setPhase("idle");
    setIndex((i) => (i + 1) % queue.length);
  }

  return (
    <div className={dial.wrap}>
      <p className={styles.lead}>{dict.demo.noRealCall}</p>
      <p className={dial.meta}>
        {dict.demo.usingDemoNumber.replace("{number}", demoNumber)} ·{" "}
        {dict.demo.queueDepth.replace("{count}", String(queue.length))} ·{" "}
        {dict.demo.connectedAs}
      </p>

      <div className={dial.panel}>
        <div>
          <h2>{dict.demo.pageAutodialer}</h2>
          <p className={dial.phase}>{phaseLabel[phase]}</p>
          {current ? (
            <dl className={dial.card}>
              <div>
                <dt>{dict.demo.colName}</dt>
                <dd>{current.name}</dd>
              </div>
              <div>
                <dt>{dict.demo.colCompany}</dt>
                <dd>{current.company}</dd>
              </div>
              <div>
                <dt>{dict.demo.colPhone}</dt>
                <dd>{current.phone}</dd>
              </div>
              <div>
                <dt>{dict.demo.colAttempts}</dt>
                <dd>{current.attempts}</dd>
              </div>
            </dl>
          ) : null}

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primary}
              style={{ border: 0, cursor: "pointer" }}
              onClick={() => setRunning((v) => !v)}
            >
              {running ? dict.demo.pauseQueue : dict.demo.startQueue}
            </button>
            <button
              type="button"
              className={styles.secondary}
              style={{ cursor: "pointer", background: "transparent" }}
              onClick={() => void simulateCall()}
            >
              {dict.demo.simulateCall}
            </button>
            <button
              type="button"
              className={styles.secondary}
              style={{ cursor: "pointer", background: "transparent" }}
              onClick={hangup}
            >
              {dict.demo.hangup}
            </button>
            <button
              type="button"
              className={styles.secondary}
              style={{ cursor: "pointer", background: "transparent" }}
              onClick={nextLead}
            >
              {dict.demo.nextLead}
            </button>
          </div>

          <label className={dial.disp}>
            <span>{dict.demo.disposition}</span>
            <select
              value={disposition}
              onChange={(e) => setDisposition(e.target.value)}
            >
              <option value="interested">interested</option>
              <option value="callback">callback</option>
              <option value="no_answer">no_answer</option>
              <option value="do_not_call">do_not_call</option>
              <option value="sale">sale</option>
            </select>
            <button
              type="button"
              className={styles.primary}
              style={{ border: 0, cursor: "pointer" }}
              onClick={saveDisposition}
            >
              {dict.demo.disposition}
            </button>
          </label>
        </div>

        <div>
          <h3>{dict.nav.leads}</h3>
          <ul className={dial.queue}>
            {queue.map((lead, i) => (
              <li
                key={lead.id}
                className={i === index ? dial.active : undefined}
              >
                <strong>{lead.name}</strong>
                <span>{lead.phone}</span>
                <span>{lead.status}</span>
              </li>
            ))}
          </ul>
          <h3>Event log</h3>
          <ul className={dial.log}>
            {log.map((line, i) => (
              <li key={`${i}-${line}`}>{line}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
