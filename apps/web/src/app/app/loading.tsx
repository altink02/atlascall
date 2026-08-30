import shared from "@/components/module-page.module.css";

export default function AppLoading() {
  return (
    <div className={shared.page} style={{ padding: "2rem 0" }}>
      <div
        style={{
          height: "1.5rem",
          width: "12rem",
          borderRadius: "0.4rem",
          background: "color-mix(in srgb, var(--line) 80%, transparent)",
          marginBottom: "1rem",
          animation: "pulse 1.2s ease-in-out infinite",
        }}
      />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: "0.65rem",
          marginBottom: "1.25rem",
        }}
      >
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{
              height: "4.5rem",
              borderRadius: "0.7rem",
              border: "1px solid var(--line)",
              background: "color-mix(in srgb, var(--panel) 60%, transparent)",
              animation: "pulse 1.2s ease-in-out infinite",
            }}
          />
        ))}
      </div>
      <div
        style={{
          height: "320px",
          borderRadius: "0.85rem",
          border: "1px solid var(--line)",
          background: "color-mix(in srgb, var(--panel) 50%, transparent)",
          animation: "pulse 1.2s ease-in-out infinite",
        }}
      />
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.55} }`}</style>
    </div>
  );
}
