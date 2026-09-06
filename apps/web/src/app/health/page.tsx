import { LanguageSwitcher } from "@/components/language-switcher";
import { getDictionary, getLocale, t } from "@/i18n/get-dictionary";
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
  const token = process.env.HEALTH_INTERNAL_SECRET?.trim();
  try {
    if (token) {
      const res = await fetch(`${base}/health/detail`, {
        cache: "no-store",
        headers: { "X-Health-Token": token },
      });
      if (res.ok) return (await res.json()) as HealthPayload;
    }

    const live = await fetch(`${base}/health/live`, { cache: "no-store" });
    if (!live.ok) return null;
    const body = (await live.json()) as { status?: string };
    if (body.status !== "ok") return null;

    return {
      status: "ok",
      version: "—",
      components: [{ name: "api", status: "ok", detail: "Live probe" }],
      checkedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export default async function HealthPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const health = await fetchHealth();
  const apiUrl = process.env.API_URL ?? "http://localhost:4000";

  return (
    <main className={styles.shell}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "1rem",
          alignItems: "center",
        }}
      >
        <a className={styles.back} href="/">
          ← {dict.brand}
        </a>
        <LanguageSwitcher locale={locale} label={dict.language} />
      </div>
      <h1 className={styles.title}>{dict.health.title}</h1>
      {!health ? (
        <p className={styles.warn}>
          {t(dict, "health.unreachable", { url: apiUrl })}
        </p>
      ) : (
        <>
          <p className={styles.summary}>
            {t(dict, "health.overall", {
              status: health.status,
              version: health.version,
            })}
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
