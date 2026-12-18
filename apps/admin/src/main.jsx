import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import '@foodhub/ui/styles';
import './admin.css';
import { ToastHost, usePersisted } from '@foodhub/ui';
import { ADMIN_ROLE_SECTIONS } from '@foodhub/data';
import { useLive } from '@foodhub/api';
import Layout from './Layout.jsx';
import { AdminStore } from './store.jsx';

const SESSION_HOURS = 8;

// Admins sign in on the one FoodHub sign-in page (Admin tab), which saves the session and comes back here.
function SignIn() { window.location.replace('/login?as=admin'); return null; }

function App() {
  useLive(); // admin screens follow new orders, complaints and requests as they arrive
  const [session, setSession] = usePersisted('foodhub.admin.session', null);
  const admin = session && Date.now() - session.at < SESSION_HOURS * 3600e3 ? session.user : null;
  const home = admin ? '/' + ADMIN_ROLE_SECTIONS[admin.role][0] : '/login';
  return (
    <AdminStore user={admin}>
      <Routes>
        <Route path="/login" element={admin ? <Navigate to={home} replace /> : <SignIn />} />
        <Route path="/:section" element={admin ? <Layout admin={admin} onLogout={() => setSession(null)} /> : <Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to={home} replace />} />
      </Routes>
    </AdminStore>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <ToastHost>
        <App />
      </ToastHost>
    </BrowserRouter>
  </React.StrictMode>
);
