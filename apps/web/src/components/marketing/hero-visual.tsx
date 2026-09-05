import styles from "../../app/page.module.css";

export function HeroVisual() {
  return (
    <div className={styles.heroVisual} aria-hidden="true">
      <div className={styles.heroVisualGlow} />
      <div className={styles.heroMockup}>
        <div className={styles.heroMockupBar}>
          <span className={styles.heroMockupDot} data-tone="red" />
          <span className={styles.heroMockupDot} data-tone="yellow" />
          <span className={styles.heroMockupDot} data-tone="green" />
          <span className={styles.heroMockupUrl}>chezrelaisak.online/app/agent</span>
        </div>
        <div className={styles.heroMockupBody}>
          <aside className={styles.heroMockupSidebar}>
            <div className={styles.heroMockupNavItem} data-active="true" />
            <div className={styles.heroMockupNavItem} />
            <div className={styles.heroMockupNavItem} />
            <div className={styles.heroMockupNavItem} />
          </aside>
          <div className={styles.heroMockupMain}>
            <div className={styles.heroMockupHeader}>
              <div className={styles.heroMockupTitle} />
              <div className={styles.heroMockupBadge} />
            </div>
            <div className={styles.heroMockupGrid}>
              <div className={styles.heroMockupCard}>
                <div className={styles.heroMockupAvatar} />
                <div className={styles.heroMockupLines}>
                  <span /><span /><span />
                </div>
                <div className={styles.heroMockupCallBtn} />
              </div>
              <div className={styles.heroMockupScript}>
                <div className={styles.heroMockupScriptLine} data-w="90" />
                <div className={styles.heroMockupScriptLine} data-w="75" />
                <div className={styles.heroMockupScriptLine} data-w="85" />
                <div className={styles.heroMockupScriptLine} data-w="60" />
              </div>
            </div>
            <div className={styles.heroMockupStats}>
              <div className={styles.heroMockupStat}><span />12 calls</div>
              <div className={styles.heroMockupStat}><span />4:32 avg</div>
              <div className={styles.heroMockupStat}><span />68% connect</div>
            </div>
          </div>
        </div>
      </div>
      <div className={styles.heroFloatingCard} data-pos="tl">
        <span className={styles.heroFloatingIcon} aria-hidden="true">
          <svg viewBox="0 0 16 16" fill="none"><path d="M3 8.5 6.5 12 13 4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </span>
        <div>
          <strong>Compliance OK</strong>
          <small>Calling hours active</small>
        </div>
      </div>
      <div className={styles.heroFloatingCard} data-pos="br">
        <span className={styles.heroFloatingIcon} aria-hidden="true">
          <svg viewBox="0 0 16 16" fill="none"><path d="M8 2v4l2.5 1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/><circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5"/></svg>
        </span>
        <div>
          <strong>Live call</strong>
          <small>Lead: Marie D.</small>
        </div>
      </div>
    </div>
  );
}
