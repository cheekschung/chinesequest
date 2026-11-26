import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { db } from './lib/db';
import { SENTENCES } from './data/sentences';

// handy for debugging from the browser console: __cq.db.words.toArray()
(window as unknown as { __cq: unknown }).__cq = { db, SENTENCES };

// Respect a saved light/dark choice before React paints, to avoid a flash.
try {
  if (window.matchMedia?.('(prefers-color-scheme: light)').matches) document.documentElement.classList.remove('dark');
} catch {
  /* ignore */
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
