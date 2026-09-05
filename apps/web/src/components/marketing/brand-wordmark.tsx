import styles from "./brand.module.css";

type Variant = "default" | "compact" | "footer";

type Props = {
  variant?: Variant;
  className?: string;
};

export function BrandWordmark({ variant = "default", className }: Props) {
  const sizeClass =
    variant === "compact"
      ? styles.wordmarkCompact
      : variant === "footer"
        ? styles.wordmarkFooter
        : "";

  return (
    <span className={`${styles.wordmark} ${sizeClass} ${className ?? ""}`.trim()}>
      <span className={styles.cheZ}>Chez</span>
      <span className={styles.relais}>Relais</span>
      <span className={styles.badge} aria-label="AK">AK</span>
    </span>
  );
}
