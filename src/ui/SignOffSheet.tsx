'use client';
/**
 * Scope-Locked Sign-Off, saved as a PDF through the browser's print dialog (Round 3 improvement 2).
 * The sheet is rendered into <body> only while printing; print CSS in globals.css then hides
 * everything else. The browser's own PDF engine keeps every script (Devanagari, ₹) intact and needs
 * no library or server: nothing leaves the device.
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { TRANSCRIBED_LABEL } from '@/core/brief';
import type { SignOffDoc } from '@/core/signoff';

export const SIGNOFF_SHEET_ID = 'signoff-sheet';

function Sheet({ doc }: { doc: SignOffDoc }) {
  return (
    <div id={SIGNOFF_SHEET_ID} data-testid="signoff-sheet" className="signoff-sheet">
      <header>
        <p className="signoff-kicker">BriefReady</p>
        <h1>{doc.title}</h1>
        <p className="signoff-meta">Project: {doc.project}</p>
        <p className="signoff-agreed">{doc.agreedLine}</p>
      </header>
      <h2>Agreed scope</h2>
      {doc.sections.map((s) => (
        <section key={s.title}>
          <h3>{s.title}</h3>
          <ul>
            {s.lines.map((l, k) => (
              <li key={k}>
                {l.text}
                {l.quote && <span className="signoff-quote"> (client: “{l.quote}”{l.transcribed ? `, ${TRANSCRIBED_LABEL[l.transcribed]}` : ''})</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {doc.acceptedChanges.length > 0 && (
        <section>
          <h2>Accepted after agreement</h2>
          <ul>{doc.acceptedChanges.map((c, k) => <li key={k}>{c.display} <span className="signoff-quote">(from Reply {c.doc.slice(6)})</span></li>)}</ul>
        </section>
      )}
      {doc.pendingChanges.length > 0 && (
        <section>
          <h2>Requested after agreement — not included</h2>
          <ul>{doc.pendingChanges.map((c, k) => <li key={k}>{c.display} <span className="signoff-quote">(from Reply {c.doc.slice(6)})</span></li>)}</ul>
        </section>
      )}
      {doc.open.length > 0 && (
        <section>
          <h2>Still to agree — not part of this scope</h2>
          <p>{doc.open.join(', ')}</p>
        </section>
      )}
      <footer>
        <p className="signoff-lock">Lock code: <strong>{doc.lockCode}</strong></p>
        <p>{doc.footer}</p>
      </footer>
    </div>
  );
}

/** "Save Sign-Off as PDF": renders the sheet, opens the print dialog, then removes it again. */
export function SignOffButton({ doc, className, announce }: { doc: SignOffDoc; className: string; announce: (m: string) => void }) {
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    if (!printing) return;
    const title = document.title;
    document.title = `${doc.title} · ${doc.project} · ${doc.lockCode}`;
    document.body.dataset.print = 'signoff';
    const done = () => {
      delete document.body.dataset.print;
      document.title = title;
      setPrinting(false);
    };
    // print() blocks until the dialog closes in every major browser; afterprint covers the rest.
    window.addEventListener('afterprint', done, { once: true });
    window.print();
    done();
    return () => window.removeEventListener('afterprint', done);
  }, [printing, doc]);

  return (
    <>
      <button
        type="button"
        className={className}
        aria-describedby="signoff-hint"
        onClick={() => {
          announce('Opening the print dialog. Choose Save as PDF.');
          setPrinting(true);
        }}
      >
        Save Sign-Off as PDF
      </button>
      <span id="signoff-hint" className="text-[0.95rem] text-ink-muted">Opens your print dialog — choose “Save as PDF”.</span>
      {printing && createPortal(<Sheet doc={doc} />, document.body)}
    </>
  );
}
