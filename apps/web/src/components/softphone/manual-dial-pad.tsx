"use client";

import styles from "./manual-dial-pad.module.css";

const KEYS: ReadonlyArray<{ digit: string; letters?: string }> = [
  { digit: "1" },
  { digit: "2", letters: "ABC" },
  { digit: "3", letters: "DEF" },
  { digit: "4", letters: "GHI" },
  { digit: "5", letters: "JKL" },
  { digit: "6", letters: "MNO" },
  { digit: "7", letters: "PQRS" },
  { digit: "8", letters: "TUV" },
  { digit: "9", letters: "WXYZ" },
  { digit: "*" },
  { digit: "0", letters: "+" },
  { digit: "#" },
];

type Props = {
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  onDial: () => void;
  labels: {
    title: string;
    mode: string;
    hint: string;
    placeholder: string;
    dial: string;
    backspace: string;
    clear: string;
  };
  testId?: string;
};

function PhoneIcon() {
  return (
    <svg className={styles.callIcon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1.1-.2 1.2.4 2.5.6 3.8.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.6.6 3.8.1.4 0 .8-.3 1.1l-2.2 2.2z"
      />
    </svg>
  );
}

function BackspaceIcon() {
  return (
    <svg className={styles.toolIcon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M22 7v10a2 2 0 0 1-2 2H8.4a2 2 0 0 1-1.5-.7L2 12l4.9-6.3A2 2 0 0 1 8.4 5H20a2 2 0 0 1 2 2zm-6.3 2.3-1.4-1.4L12 10.2 9.7 7.9 8.3 9.3 10.6 11.6 8.3 13.9l1.4 1.4L12 13l2.3 2.3 1.4-1.4-2.3-2.3 2.3-2.3z"
      />
    </svg>
  );
}

export function ManualDialPad({
  value,
  disabled,
  onChange,
  onDial,
  labels,
  testId,
}: Props) {
  const append = (digit: string) => {
    if (disabled) return;
    if (digit === "0" && value.length === 0) {
      onChange("+");
      return;
    }
    onChange(`${value}${digit}`);
  };

  const backspace = () => {
    if (disabled || !value) return;
    onChange(value.slice(0, -1));
  };

  const clear = () => {
    if (disabled) return;
    onChange("");
  };

  return (
    <form
      className={styles.pad}
      data-testid={testId}
      onSubmit={(e) => {
        e.preventDefault();
        if (!disabled) onDial();
      }}
    >
      <header className={styles.head}>
        <div>
          <span className={styles.mode}>{labels.mode}</span>
          <h3 className={styles.title}>{labels.title}</h3>
        </div>
        <p className={styles.hint}>{labels.hint}</p>
      </header>

      <div className={styles.displayShell}>
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          className={styles.display}
          value={value}
          placeholder={labels.placeholder}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          aria-label={labels.title}
        />
        <div className={styles.displayTools}>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={backspace}
            disabled={disabled || !value}
            aria-label={labels.backspace}
          >
            <BackspaceIcon />
          </button>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={clear}
            disabled={disabled || !value}
          >
            {labels.clear}
          </button>
        </div>
      </div>

      <div className={styles.keys} role="group" aria-label={labels.title}>
        {KEYS.map(({ digit, letters }) => (
          <button
            key={digit}
            type="button"
            className={styles.key}
            disabled={disabled}
            onClick={() => append(digit)}
          >
            <span className={styles.keyDigit}>{digit}</span>
            {letters ? <span className={styles.keyLetters}>{letters}</span> : null}
          </button>
        ))}
      </div>

      <button type="submit" className={styles.callBtn} disabled={disabled}>
        <PhoneIcon />
        <span>{labels.dial}</span>
      </button>
    </form>
  );
}
