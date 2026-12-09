/**
 * (g) Import real results: drag-and-drop or pick any number of student export files
 * ("taproot-session/v1"). Parsed entirely in this browser — nothing is uploaded or stored.
 */
import { useId, useRef, useState, type DragEvent } from 'react';
import { Button } from '../ui';
import type { ClassStudent } from './classData';
import { mergeStudents, parseFiles, type ImportIssue } from './importer';
import { getImported, setImported } from './importStore';

interface Result {
  added: number;
  files: number;
  issues: ImportIssue[];
}

export default function ImportPanel({
  onImported,
  onSample,
  sampleLabel,
  onDone,
}: {
  /** Called after a successful import with the merged class. */
  onImported: (students: ClassStudent[], added: ClassStudent[]) => void;
  /** Downloads a sample export bundle (generated from the simulated class). */
  onSample?: () => void;
  sampleLabel?: string;
  /** Closes the panel and jumps to the dashboard. */
  onDone?: () => void;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const depth = useRef(0);

  const handle = async (list: FileList | File[] | null) => {
    const files = list ? Array.from(list) : [];
    if (!files.length) return;
    setBusy(true);
    try {
      const parsed = await parseFiles(files);
      const before = getImported();
      const merged = mergeStudents(before, parsed.students);
      const added = merged.students.filter((s) => !before.includes(s));
      setResult({ added: added.length, files: files.length, issues: [...parsed.issues, ...merged.issues] });
      if (added.length) {
        setImported(merged.students);
        onImported(merged.students, added);
      }
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    depth.current = 0;
    setDrag(false);
    void handle(e.dataTransfer.files);
  };

  const errors = result?.issues.filter((i) => i.kind === 'error') ?? [];
  const warnings = result?.issues.filter((i) => i.kind === 'warning') ?? [];

  return (
    <div className="td-import">
      <div
        className={`td-drop ${drag ? 'is-drag' : ''} ${busy ? 'is-busy' : ''}`}
        onDragEnter={(e) => {
          e.preventDefault();
          depth.current += 1;
          setDrag(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }}
        onDragLeave={() => {
          depth.current = Math.max(0, depth.current - 1);
          if (depth.current === 0) setDrag(false);
        }}
        onDrop={onDrop}
      >
        <svg className="td-drop__icon" viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" focusable="false">
          <path d="M14 6h14l10 10v24a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="var(--surface)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M28 6v10h10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M24 36V22m0 0-5 5m5-5 5 5" fill="none" stroke="var(--leaf)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <p className="td-drop__title">{busy ? 'Reading files…' : drag ? 'Drop to import' : 'Drop student export files here'}</p>
        <p className="td-drop__sub muted">
          Any number of <code>taproot-*.json</code> files from students’ “Export for teacher” button.
        </p>
        <input
          ref={inputRef}
          id={`${id}-file`}
          type="file"
          accept=".json,application/json"
          multiple
          className="sr-only"
          onChange={(e) => void handle(e.target.files)}
        />
        <div className="td-drop__actions">
          <Button type="button" onClick={() => inputRef.current?.click()} disabled={busy}>
            Choose files…
          </Button>
          {onSample && (
            <Button type="button" variant="ghost" onClick={onSample} className="td-drop__sample">
              {sampleLabel ?? 'Download sample files'}
            </Button>
          )}
        </div>
      </div>
      <p className="td-import__privacy">
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false">
          <path d="M10 2l6 2.5v5c0 4-2.6 6.9-6 8.5-3.4-1.6-6-4.5-6-8.5v-5L10 2z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M7 10l2 2 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Files are read on this device only. Nothing is uploaded, and imported results are kept only in this tab’s memory — reloading the page clears them.
      </p>

      <div role="status" aria-live="polite" className="td-import__status">
        {result && (
          <>
            {result.added > 0 ? (
              <p className="td-import__ok">
                ✓ Imported {result.added} student{result.added === 1 ? '' : 's'} from {result.files} file{result.files === 1 ? '' : 's'}.
                {onDone && (
                  <>
                    {' '}
                    <button type="button" className="td-linkbtn" onClick={onDone}>
                      See the dashboard ↓
                    </button>
                  </>
                )}
              </p>
            ) : (
              <p className="td-import__none">No new students were imported.</p>
            )}
            {(errors.length > 0 || warnings.length > 0) && (
              <ul className="td-import__issues">
                {errors.map((i, k) => (
                  <li key={`e${k}`} className="is-error">
                    <span className="td-import__glyph" aria-hidden="true">
                      ✕
                    </span>
                    <span>
                      <span className="sr-only">Error: </span>
                      <span className="mono">{i.file}</span> — {i.message}
                    </span>
                  </li>
                ))}
                {warnings.map((i, k) => (
                  <li key={`w${k}`} className="is-warning">
                    <span className="td-import__glyph" aria-hidden="true">
                      !
                    </span>
                    <span>
                      <span className="sr-only">Note: </span>
                      <span className="mono">{i.file}</span> — {i.message}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
