import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// index.css fixes the order of the cascade layers, so it comes first.
import '@/styles/index.css';
import App from './App.tsx';

document.documentElement.setAttribute('translate', 'no');
document.documentElement.classList.add('notranslate');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
