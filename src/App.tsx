import { lazy } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Landing from './screens/Landing';
const Domains = lazy(() => import('./screens/Domains'));
const Probe = lazy(() => import('./screens/Probe'));
const Report = lazy(() => import('./screens/Report'));
const Sessions = lazy(() => import('./screens/Sessions'));
const Repair = lazy(() => import('./screens/Repair'));
const Labs = lazy(() => import('./screens/Labs'));
const LabPlay = lazy(() => import('./screens/LabPlay'));
const Teacher = lazy(() => import('./screens/Teacher'));
const Evidence = lazy(() => import('./screens/Evidence'));
const Settings = lazy(() => import('./screens/Settings'));
import NotFound from './screens/NotFound';
const LabHarness = lazy(() => import('./dev/LabHarness'));
const LabIndex = lazy(() => import('./dev/LabHarness').then((m) => ({ default: m.LabIndex })));

// HashRouter so the static build works on any host (GitHub Pages, Netlify, file server).
export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/diagnose" element={<Domains />} />
          <Route path="/diagnose/:domainId" element={<Probe />} />
          <Route path="/report/:sessionId" element={<Report />} />
          <Route path="/sessions" element={<Sessions />} />
          <Route path="/repair/:sessionId/:misconceptionId" element={<Repair />} />
          <Route path="/labs" element={<Labs />} />
          <Route path="/labs/:labId" element={<LabPlay />} />
          <Route path="/teacher" element={<Teacher />} />
          <Route path="/evidence" element={<Evidence />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/dev/labs" element={<LabIndex />} />
          <Route path="/dev/lab/:labId" element={<LabHarness />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
