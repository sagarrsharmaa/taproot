import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DomainId } from '../../content/schema';
import { createDemoSession } from '../../state/demo';

/**
 * Creates a demo session for a domain and opens its report. The simulation is synchronous,
 * so we yield one frame first to paint the busy state.
 */
export function useDemoLauncher(opts: { replace?: boolean } = {}) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState<DomainId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const launch = useCallback(
    (domainId: DomainId) => {
      if (busy) return;
      setBusy(domainId);
      setError(null);
      window.setTimeout(() => {
        try {
          const s = createDemoSession(domainId);
          navigate(`/report/${s.id}`, { replace: opts.replace });
        } catch {
          setError('Sorry — the sample couldn’t be generated. Try another subject or start a diagnosis.');
        } finally {
          setBusy(null);
        }
      }, 30);
    },
    [busy, navigate, opts.replace],
  );
  return { busy, error, launch };
}
