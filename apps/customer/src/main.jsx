import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@foodhub/ui/styles';
import './app.css';
import App from './App.jsx';
import { StoreProvider } from './store.jsx';
import { ToastHost } from '@foodhub/ui';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastHost>
        <StoreProvider>
          <App />
        </StoreProvider>
      </ToastHost>
    </BrowserRouter>
  </React.StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));
}
