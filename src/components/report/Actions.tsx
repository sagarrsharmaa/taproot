/**
 * "What next?" actions: repair the top root, retake, export for a teacher, print.
 */
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Button, ButtonLink } from '../ui';
import { downloadJson, exportPayload, isoDate, type RootCauseView } from './model';
import type { SavedSession } from '../../state/store';

interface Props {
  session: SavedSession;
  /** Next root to repair, if any. */
  next?: RootCauseView;
  /** Hands-on lab route to suggest when there is nothing left to repair. */
  labTo?: string;
  /** The session exactly as stored — what gets exported (the view may be adjusted for display). */
  exportSession?: SavedSession;
}

export default function Actions({ session, next, labTo, exportSession }: Props) {
  const [exporting, setExporting] = useState(false);
  const [name, setName] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();

  const openExport = () => {
    setExporting(true);
    setDone(null);
  };
  // Focus the name field as soon as the export form has rendered.
  useEffect(() => {
    if (exporting) inputRef.current?.focus();
  }, [exporting]);

  /** Closing the form removes the focused control — hand focus back to the button that opened it. */
  const closeExport = () => {
    setExporting(false);
    requestAnimationFrame(() => document.getElementById(`${id}-open`)?.focus());
  };

  const onDownload = (e: FormEvent) => {
    e.preventDefault();
    const file = `taproot-${session.domainId}-${isoDate(session.createdAt)}.json`;
    downloadJson(file, exportPayload(exportSession ?? session, name));
    setDone(file);
    closeExport();
  };

  return (
    <div className="rp-actions">
      <div className="rp-actions__row">
        {next?.repairTarget && (
          <ButtonLink variant="root" size="lg" to={`/repair/${session.id}/${next.repairTarget}`}>
            {next.rank === 1 ? 'Repair your top root' : `Repair root #${next.rank}`}
          </ButtonLink>
        )}
        {!next?.repairTarget && labTo && (
          <ButtonLink variant="root" size="lg" to={labTo}>
            {labTo === '/labs' ? 'Explore the conflict labs' : 'Try a related lab'}
          </ButtonLink>
        )}
        <ButtonLink variant={!next?.repairTarget && !labTo ? 'root' : 'secondary'} size={!next?.repairTarget && !labTo ? 'lg' : undefined} to={`/diagnose/${session.domainId}`}>
          Retake the diagnosis
        </ButtonLink>
        <Button id={`${id}-open`} variant="secondary" onClick={openExport} aria-expanded={exporting} aria-controls={exporting ? `${id}-export` : undefined}>
          Export for teacher
        </Button>
        <Button variant="ghost" onClick={() => window.print()}>
          Print report
        </Button>
      </div>

      {exporting && (
        <form
          id={`${id}-export`}
          className="rp-export"
          onSubmit={onDownload}
          onKeyDown={(e) => {
            if (e.key === 'Escape') closeExport();
          }}
        >
          <label htmlFor={`${id}-name`} className="rp-export__label">
            Your name <span className="muted">(optional — so your teacher knows whose roots these are)</span>
          </label>
          <div className="rp-export__row">
            <input
              ref={inputRef}
              id={`${id}-name`}
              className="rp-export__input"
              type="text"
              autoComplete="name"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sam R."
            />
            <Button type="submit">Download file</Button>
            <Button type="button" variant="ghost" onClick={closeExport}>
              Cancel
            </Button>
          </div>
          <p className="muted rp-export__note">
            Creates a small <code>.json</code> file on your device. Nothing is uploaded — you choose who to share it with, and your
            teacher opens it in Taproot’s teacher view.
          </p>
        </form>
      )}
      <p className="rp-export__done" role="status">
        {done && (
          <>
            Saved <code>{done}</code> — share it with your teacher however you like.
          </>
        )}
      </p>
    </div>
  );
}
