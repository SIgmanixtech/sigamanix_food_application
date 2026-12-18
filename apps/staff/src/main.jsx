import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import '@foodhub/ui/styles';
import './staff.css';
import { ToastHost } from '@foodhub/ui';
import { useLive } from '@foodhub/api';
import { Guard, readSession } from './lib/session.jsx';
import Kitchen from './pages/Kitchen.jsx';
import Pos from './pages/Pos.jsx';
import Runner from './pages/Runner.jsx';
import Display from './pages/Display.jsx';

// Re-renders every screen when the shared data changes (admin edits, new orders, sold-out dishes).
function Live({ children }) { useLive(); return children; }

// There is one FoodHub sign-in page for customers, staff and admins. A device with an open shift goes
// straight back to its screen; otherwise it is sent to the sign-in page with the Staff tab open.
function SignIn() {
  const s = readSession();
  const screen = new URLSearchParams(window.location.search).get('screen');
  if (s && (!screen || screen === s.screen)) return <Navigate to={'/' + s.screen} replace />;
  window.location.replace('/login?as=staff' + (screen ? '&screen=' + encodeURIComponent(screen) : ''));
  return null;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <ToastHost>
        <Live>
        <Routes>
          <Route path="/" element={<SignIn />} />
          <Route path="/kitchen" element={<Guard screen="kitchen">{staff => <Kitchen staff={staff} />}</Guard>} />
          <Route path="/pos" element={<Guard screen="pos">{staff => <Pos staff={staff} />}</Guard>} />
          <Route path="/runner" element={<Guard screen="runner">{staff => <Runner staff={staff} />}</Guard>} />
          {/* The pickup TV shows order numbers only, so it needs no PIN. */}
          <Route path="/display" element={<Display />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Live>
      </ToastHost>
    </BrowserRouter>
  </React.StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js'));
}
