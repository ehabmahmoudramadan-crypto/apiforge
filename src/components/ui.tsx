import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy } from './icons';

const TOKEN = /("(?:\\.|[^"\\])*"\s*:?|\btrue\b|\bfalse\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\],:])/g;

/** Minimal JSON colouring. It tokenises a string; it never reformats one. */
export function JsonView({ text, className = '' }: { text: string; className?: string }) {
  const parts = text.split(TOKEN);
  return (
    <pre className={`code-block ${className}`}>
      {parts.map((part, index) => {
        if (!part) return null;
        let cls = '';
        if (/^".*":?$/.test(part)) cls = part.endsWith(':') ? 'tok-key' : 'tok-str';
        else if (part === 'true' || part === 'false') cls = 'tok-bool';
        else if (part === 'null') cls = 'tok-null';
        else if (/^-?\d/.test(part)) cls = 'tok-num';
        else if (/^[{}\[\],:]$/.test(part)) cls = 'tok-punct';
        return (
          <span key={index} className={cls}>
            {part}
          </span>
        );
      })}
    </pre>
  );
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          window.setTimeout(() => setDone(false), 1600);
        } catch {
          setDone(false);
        }
      }}
    >
      {done ? <Check size={12} /> : <Copy size={12} />}
      {done ? 'Copied' : label}
    </button>
  );
}

export function CodeShell({ name, text, children }: { name: string; text: string; children?: ReactNode }) {
  return (
    <div className="code-shell">
      <div className="code-shell-head">
        <span className="name">{name}</span>
        <div style={{ display: 'flex', gap: 4 }}>
          {children}
          <CopyButton text={text} />
        </div>
      </div>
      <div style={{ maxHeight: 320, overflow: 'auto' }}>
        <JsonView text={text} />
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
  icon,
}: {
  title: string;
  body: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="empty fade-in">
      <div className="empty-mark">{icon}</div>
      <h3>{title}</h3>
      <p>{body}</p>
      {action ? <div className="empty-actions">{action}</div> : null}
    </div>
  );
}

export function Ring({ percent, size = 78 }: { percent: number; size?: number }) {
  const radius = (size - 10) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const dash = (clamped / 100) * circumference;
  const colour = clamped >= 80 ? 'var(--mint)' : clamped >= 50 ? 'var(--amber)' : 'var(--rose)';
  return (
    <svg className="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${clamped} percent`}>
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--line)" strokeWidth="5" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={colour}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${circumference - dash}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        x="50%"
        y="52%"
        textAnchor="middle"
        dominantBaseline="middle"
        fill="var(--bone)"
        fontFamily="var(--font-mono)"
        fontSize={size / 4.4}
      >
        {clamped}%
      </text>
    </svg>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span className="label">{label}</span>
      {children}
      {hint ? <span style={{ fontSize: 11, color: 'var(--dim)' }}>{hint}</span> : null}
    </label>
  );
}

export function InlineError({ message }: { message: string }) {
  return (
    <div className="error-card" role="alert">
      <h4>That request did not come back</h4>
      <p>{message}</p>
    </div>
  );
}

/** Counts a number up once when it appears. Respects reduced motion by
 *  jumping straight to the value. */
export function useCountUp(value: number, durationMs = 520): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || value === from.current) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    const origin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(origin + (value - origin) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, durationMs]);
  return shown;
}
