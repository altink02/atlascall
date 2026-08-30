import type { ReactNode } from "react";
import shared from "./module-page.module.css";

type Props = {
  eyebrow?: string;
  title: string;
  lead?: ReactNode;
  actions?: ReactNode;
};

export function ModulePageHeader({ eyebrow, title, lead, actions }: Props) {
  return (
    <header className={shared.hero}>
      <div>
        {eyebrow ? <p className={shared.eyebrow}>{eyebrow}</p> : null}
        <h1 className={shared.heroTitle}>{title}</h1>
        {lead ? <p className={shared.heroLead}>{lead}</p> : null}
      </div>
      {actions ? <div className={shared.heroActions}>{actions}</div> : null}
    </header>
  );
}
