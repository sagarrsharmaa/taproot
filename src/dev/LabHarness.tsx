/**
 * DEV-ONLY lab harness (manager-owned). Lets lab authors exercise a Simulation in
 * both modes without the Repair flow. Route: #/dev/lab/:labId  (index: #/dev/labs)
 */
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LABS, getLab } from '../labs/registry';
import { Card, Pill, RichText } from '../components/ui';

export function LabIndex() {
  return (
    <div className="container" style={{ padding: '32px 24px' }}>
      <h1>Lab harness</h1>
      <ul>
        {LABS.map((l) => (
          <li key={l.id}>
            <Link to={`/dev/lab/${l.id}`}>{l.id}</Link> — {l.title}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function LabHarness() {
  const { labId } = useParams();
  const lab = getLab(labId);
  const [mode, setMode] = useState<'predict' | 'observe'>('predict');
  const [observed, setObserved] = useState(0);
  const [pred, setPred] = useState<string>();
  if (!lab) return <div className="container" style={{ padding: 32 }}>Unknown lab {labId}. <Link to="/dev/labs">All labs</Link></div>;
  const Sim = lab.Simulation;
  return (
    <div className="container" style={{ padding: '32px 24px' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0 }}>{lab.title}</h1>
        <div className="row">
          <button onClick={() => setMode('predict')} data-testid="mode-predict" aria-pressed={mode === 'predict'}>predict</button>
          <button onClick={() => setMode('observe')} data-testid="mode-observe" aria-pressed={mode === 'observe'}>observe</button>
          <Pill color={observed ? 'var(--c-mastery)' : 'var(--c-gap)'}>
            <span data-testid="observed-count">onObserved × {observed}</span>
          </Pill>
        </div>
      </div>
      <p className="soft">{lab.tagline}</p>
      <Card className="stack">
        <RichText text={lab.setup} />
        <div>
          <strong>{lab.prediction.prompt}</strong>
          <div className="row" style={{ marginTop: 8 }}>
            {lab.prediction.options.map((o) => (
              <button key={o.id} onClick={() => setPred(o.id)} aria-pressed={pred === o.id} style={{ fontWeight: pred === o.id ? 700 : 400 }}>
                {o.text} {o.correct ? '✓' : o.misconceptionId ? `(${o.misconceptionId})` : ''}
              </button>
            ))}
          </div>
        </div>
        {mode === 'observe' && <RichText className="muted" text={lab.observeInstructions} />}
        <Sim key={mode} mode={mode} predictionId={pred} onObserved={() => setObserved((n) => n + 1)} />
        {mode === 'observe' && observed > 0 && (
          <Card tone="leaf">
            <RichText text={lab.reveal} />
            <p><em>{lab.explainPrompt}</em></p>
          </Card>
        )}
      </Card>
    </div>
  );
}
