import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import './tg.css';
import { initTelegram } from './telegram';
import { TgApp } from './TgApp';

// Telegram'ga ilova tayyorligini darhol bildiramiz (yuklanish ekrani yopiladi).
initTelegram();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TgApp />
  </StrictMode>,
);
