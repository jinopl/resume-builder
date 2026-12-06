import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';

export interface AskAction<T extends string> {
  id: T;
  label: string;
  primary?: boolean;
}

export interface AskOptions<T extends string> {
  title: string;
  body: ReactNode;
  actions: AskAction<T>[];
  /** Label of the button that closes without choosing (Esc does the same). */
  cancelLabel?: string;
}

interface Pending {
  opts: AskOptions<string>;
  resolve: (id: string | null) => void;
}

/**
 * A modal question built on the native <dialog> (focus trap, Esc and the
 * backdrop come from the browser). `ask()` resolves with the chosen action id,
 * or null when cancelled.
 */
export function useAsk() {
  const [pending, setPending] = useState<Pending | null>(null);

  const ask = useCallback(
    <T extends string>(opts: AskOptions<T>) =>
      new Promise<T | null>((resolve) => {
        setPending({ opts: opts as AskOptions<string>, resolve: resolve as (id: string | null) => void });
      }),
    [],
  );

  const finish = (id: string | null) => {
    pending?.resolve(id);
    setPending(null);
  };

  const element = pending ? <AskDialog opts={pending.opts} onDone={finish} /> : null;
  return { ask, element };
}

function AskDialog({ opts, onDone }: { opts: AskOptions<string>; onDone: (id: string | null) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const returnTo = useRef<Element | null>(null);

  useEffect(() => {
    returnTo.current = document.activeElement;
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => {
      (returnTo.current as HTMLElement | null)?.focus?.();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(e) => {
        e.preventDefault();
        onDone(null);
      }}
      onClick={(e) => {
        // A click on the backdrop lands on the <dialog> itself.
        if (e.target === ref.current) onDone(null);
      }}
    >
      <div className="dialog__inner">
        <h2 id={titleId} className="dialog__title">
          {opts.title}
        </h2>
        <div id={bodyId} className="dialog__body">
          {opts.body}
        </div>
        <div className="dialog__actions">
          {opts.actions.map((a) => (
            <button
              key={a.id}
              type="button"
              className={a.primary ? 'btn btn--primary' : 'btn'}
              autoFocus={a.primary}
              onClick={() => onDone(a.id)}
            >
              {a.label}
            </button>
          ))}
          <button type="button" className="btn btn--ghost" onClick={() => onDone(null)}>
            {opts.cancelLabel ?? 'Cancel'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
