import styles from "./health.module.css";

type ComponentHealth = {
  name: string;
  status: string;
  detail?: string;
};

type HealthPayload = {
  status: string;
  version: string;
  components: ComponentHealth[];
  checkedAt: string;
};

async function fetchHealth(): Promise<HealthPayload | null> {
  const base = process.env.API_URL ?? "http://localhost:4000";
  try {
    const res = await fetch(`${base}/health`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as HealthPayload;
  } catch {
    return null;
  }
}

export default async function HealthPage() {
  const health = await fetchHealth();

  return (
    <main className={styles.shell}>
      <a className={styles.back} href="/">
        ← AtlasCall
      </a>
      <h1 className={styles.title}>System status</h1>
      {!health ? (
        <p className={styles.warn}>
          API not reachable at {process.env.API_URL ?? "http://localhost:4000"}.
          Start it with <code>pnpm --filter @atlascall/api dev</code>.
        </p>
      ) : (
        <>
          <p className={styles.summary}>
            Overall: <strong>{health.status}</strong> · v{health.version}
          </p>
          <ul className={styles.list}>
            {health.components.map((c) => (
              <li key={c.name} className={styles.item}>
                <span className={styles.name}>{c.name}</span>
                <span className={styles.status}>{c.status}</span>
                <span className={styles.detail}>{c.detail ?? ""}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
