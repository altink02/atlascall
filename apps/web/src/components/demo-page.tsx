import { AppShell } from "@/components/app-shell";
import { getAppContext } from "@/auth/app-context";
import styles from "../app/app/app.module.css";

type Props = {
  active: string;
  title: string;
  lead: string;
  children?: React.ReactNode;
};

export async function DemoPage({ active, title, lead, children }: Props) {
  const { locale, dict, role } = await getAppContext();
  return (
    <AppShell dict={dict} locale={locale} role={role} active={active}>
      <h1>{title}</h1>
      <p className={styles.lead}>{lead}</p>
      {children}
    </AppShell>
  );
}
