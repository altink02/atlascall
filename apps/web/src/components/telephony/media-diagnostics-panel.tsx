"use client";

import { useCallback, useState } from "react";

type CheckState = "idle" | "running" | "pass" | "fail" | "warn";

type CheckRow = {
  id: string;
  label: string;
  state: CheckState;
  detail: string;
};

function secureContext(): boolean {
  return typeof window !== "undefined" && window.isSecureContext;
}

/**
 * Honest browser media diagnostics — never claims SIP talk-path works.
 * LIVE agent audio still requires a media bridge (not implemented).
 */
export function MediaDiagnosticsPanel() {
  const [rows, setRows] = useState<CheckRow[]>([
    { id: "secure", label: "Secure HTTPS context", state: "idle", detail: "Not checked" },
    { id: "mediaDevices", label: "navigator.mediaDevices", state: "idle", detail: "Not checked" },
    { id: "permission", label: "Microphone permission", state: "idle", detail: "Not checked" },
    { id: "capture", label: "Microphone capture test", state: "idle", detail: "Not checked" },
    { id: "devices", label: "Audio input devices", state: "idle", detail: "Not checked" },
    { id: "audioContext", label: "AudioContext", state: "idle", detail: "Not checked" },
    { id: "webrtc", label: "WebRTC PeerConnection", state: "idle", detail: "Not checked" },
    { id: "sipTalk", label: "SIP agent talk path", state: "idle", detail: "Not checked" },
  ]);
  const [level, setLevel] = useState(0);

  const patch = useCallback((id: string, state: CheckState, detail: string) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, state, detail } : r)));
  }, []);

  const runMicTest = useCallback(async () => {
    patch("secure", secureContext() ? "pass" : "fail", secureContext() ? "Secure context OK" : "HTTPS required for getUserMedia");
    const md = navigator.mediaDevices;
    const canGetUserMedia = Boolean(md);
    patch(
      "mediaDevices",
      canGetUserMedia ? "pass" : "fail",
      canGetUserMedia ? "mediaDevices present" : "mediaDevices missing",
    );

    if (!md) {
      patch("permission", "fail", "Cannot query without mediaDevices");
      patch("capture", "fail", "Unavailable");
      return;
    }

    try {
      if (navigator.permissions?.query) {
        const perm = await navigator.permissions.query({ name: "microphone" as PermissionName });
        patch(
          "permission",
          perm.state === "granted" ? "pass" : perm.state === "denied" ? "fail" : "warn",
          `Permission state: ${perm.state}`,
        );
      } else {
        patch("permission", "warn", "Permissions API not supported — will probe via getUserMedia");
      }
    } catch {
      patch("permission", "warn", "Permissions API blocked — will probe via getUserMedia");
    }

    let stream: MediaStream | null = null;
    try {
      stream = await md.getUserMedia({ audio: true, video: false });
      const track = stream.getAudioTracks()[0];
      patch(
        "capture",
        track?.readyState === "live" ? "pass" : "fail",
        track ? `Track live=${track.readyState} label=${track.label || "(unnamed)"}` : "No audio track",
      );

      const devices = await md.enumerateDevices();
      const inputs = devices.filter((d) => d.kind === "audioinput");
      patch(
        "devices",
        inputs.length > 0 ? "pass" : "fail",
        inputs.length ? `${inputs.length} input(s): ${inputs.map((d) => d.label || d.deviceId.slice(0, 8)).join(", ")}` : "No audioinput devices",
      );

      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) {
        patch("audioContext", "fail", "AudioContext unsupported");
      } else {
        const ctx = new Ctx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        await new Promise((r) => setTimeout(r, 400));
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setLevel(Math.round(avg));
        patch(
          "audioContext",
          avg > 1 ? "pass" : "warn",
          avg > 1 ? `Signal level ~${Math.round(avg)} (speak to raise)` : "Near-silence — check mute/device",
        );
        await ctx.close();
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      patch("capture", "fail", msg.includes("Permission") || msg.includes("NotAllowed") ? "Microphone permission blocked by browser." : msg);
      patch("devices", "fail", "Skipped after capture failure");
      patch("audioContext", "fail", "Skipped after capture failure");
    } finally {
      stream?.getTracks().forEach((t) => t.stop());
    }

    try {
      const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
      patch("webrtc", "pass", `PeerConnection created; iceGathering=${pc.iceGatheringState}`);
      pc.close();
    } catch (e) {
      patch("webrtc", "fail", e instanceof Error ? e.message : String(e));
    }

    patch(
      "sipTalk",
      "warn",
      "NOT CONFIGURED — LIVE uses server SIP signaling only. Agent mic is not bridged to the callee yet.",
    );
  }, [patch]);

  const runSpeakerTest = useCallback(async () => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) throw new Error("AudioContext unsupported");
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0.05;
      osc.frequency.value = 880;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      await new Promise((r) => setTimeout(r, 250));
      osc.stop();
      await ctx.close();
      patch("audioContext", "pass", "Speaker beep played (if you heard it, output works)");
    } catch (e) {
      patch("audioContext", "fail", e instanceof Error ? e.message : String(e));
    }
  }, [patch]);

  return (
    <section aria-labelledby="media-diag-title" style={{ marginTop: "1.5rem" }}>
      <h2 id="media-diag-title">Media / microphone diagnostics</h2>
      <p style={{ maxWidth: "42rem", color: "var(--muted, #667)" }}>
        These checks verify browser capture only. Passing them does <strong>not</strong> mean a live SIP talk path exists.
      </p>
      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", margin: "0.75rem 0" }}>
        <button type="button" onClick={() => void runMicTest()}>
          Test microphone
        </button>
        <button type="button" onClick={() => void runSpeakerTest()}>
          Test speakers
        </button>
      </div>
      {level > 0 ? <p>Last mic level sample: {level}</p> : null}
      <ul style={{ listStyle: "none", padding: 0 }}>
        {rows.map((r) => (
          <li key={r.id} style={{ padding: "0.4rem 0", borderBottom: "1px solid #e5e7eb" }}>
            <strong>[{r.state.toUpperCase()}]</strong> {r.label}: {r.detail}
          </li>
        ))}
      </ul>
    </section>
  );
}
