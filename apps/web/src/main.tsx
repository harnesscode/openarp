import React from 'react';
import ReactDOM from 'react-dom/client';
import { message } from 'antd';
import App from './App';

// Global toast message noise reduction and limits:
// 1. Limit max concurrent notifications to 2 to prevent popups from stacking over core UI
// 2. Keep critical notices (message.error, message.warning), suppress generic message.info toasts
message.config({
  maxCount: 2,
  duration: 2.5,
  top: 64,
});

const originalOpen = message.open.bind(message);
(message as any).open = (args: any) => {
  if (args && args.type === 'info') {
    // Suppress generic informational toasts
    console.debug('[Message info suppressed]:', args.content || args);
    return () => {};
  }
  return originalOpen(args);
};

(message as any).info = (...args: any[]) => {
  console.debug('[Message info suppressed]:', ...args);
  return () => {};
};

// Ant Design v5 uses CSS-in-JS (no manual CSS import needed),
// OpenARP Twenty-Style Design System (Light & Dark Theme Tokens)
const style = document.createElement('style');
style.textContent = `
  :root {
    color-scheme: light;
    --openarp-bg: #fbfbfb;
    --openarp-surface: #ffffff;
    --openarp-surface-secondary: #f7f7f8;
    --openarp-surface-elevated: #ffffff;
    --openarp-border: #e4e4e7;
    --openarp-border-subtle: #f1f1f4;
    --openarp-primary: #2563eb;
    --openarp-primary-hover: #1d4ed8;
    --openarp-text-primary: #18181b;
    --openarp-text-secondary: #71717a;
    --openarp-text-tertiary: #a1a1aa;
  }

  :root[data-theme='dark'],
  body.dark-mode {
    color-scheme: dark;
    --openarp-bg: #111113;
    --openarp-surface: #19191c;
    --openarp-surface-secondary: #151518;
    --openarp-surface-elevated: #202024;
    --openarp-border: #27272a;
    --openarp-border-subtle: #212124;
    --openarp-primary: #3b82f6;
    --openarp-primary-hover: #2563eb;
    --openarp-text-primary: #f4f4f5;
    --openarp-text-secondary: #9ca3af;
    --openarp-text-tertiary: #71717a;
  }

  html, body {
    margin: 0;
    padding: 0;
    background-color: var(--openarp-bg);
    color: var(--openarp-text-primary);
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    letter-spacing: -0.01em;
    transition: background-color 0.2s ease, color 0.2s ease;
  }
  #root {
    height: 100vh;
    background-color: var(--openarp-bg);
  }

  /* OpenARP Table Design (Twenty CRM High-Density Crisp Table) */
  .ant-table-wrapper,
  .ant-table {
    background: var(--openarp-surface) !important;
    color: var(--openarp-text-primary) !important;
    border-radius: 8px !important;
  }
  .ant-table-container,
  .ant-table-content {
    background: var(--openarp-surface) !important;
    border-radius: 8px !important;
  }
  .ant-table-thead > tr > th,
  .ant-table-thead th {
    background: var(--openarp-surface-secondary) !important;
    color: var(--openarp-text-secondary) !important;
    font-size: 11.5px !important;
    font-weight: 600 !important;
    text-transform: uppercase !important;
    letter-spacing: 0.04em !important;
    border-bottom: 1px solid var(--openarp-border) !important;
    padding: 10px 14px !important;
  }
  .ant-table-tbody > tr > td,
  .ant-table-tbody td {
    background: var(--openarp-surface) !important;
    color: var(--openarp-text-primary) !important;
    border-bottom: 1px solid var(--openarp-border-subtle) !important;
    font-size: 13px !important;
    padding: 10px 14px !important;
    transition: background 0.12s ease !important;
  }
  .ant-table-tbody > tr:hover > td,
  .ant-table-tbody > tr.ant-table-row-hover > td,
  .ant-table-cell-row-hover {
    background: var(--openarp-surface-secondary) !important;
  }
  .ant-table-tbody > tr.ant-table-row-selected > td {
    background: rgba(37, 99, 235, 0.08) !important;
  }
  .ant-table-placeholder .ant-table-cell {
    background: var(--openarp-surface) !important;
    color: var(--openarp-text-tertiary) !important;
    border-bottom: 1px solid var(--openarp-border) !important;
  }

  /* OpenARP Minimal Pagination */
  .ant-pagination .ant-pagination-item {
    background: var(--openarp-surface) !important;
    border-color: var(--openarp-border) !important;
    border-radius: 6px !important;
    height: 30px !important;
    line-height: 28px !important;
  }
  .ant-pagination .ant-pagination-item a {
    color: var(--openarp-text-secondary) !important;
    font-size: 12px !important;
  }
  .ant-pagination .ant-pagination-item-active {
    border-color: var(--openarp-border) !important;
    background: var(--openarp-surface-secondary) !important;
  }
  .ant-pagination .ant-pagination-item-active a {
    color: var(--openarp-text-primary) !important;
    font-weight: 600 !important;
  }
  .ant-pagination .ant-pagination-prev .ant-pagination-item-link,
  .ant-pagination .ant-pagination-next .ant-pagination-item-link {
    background: var(--openarp-surface) !important;
    color: var(--openarp-text-secondary) !important;
    border-color: var(--openarp-border) !important;
    border-radius: 6px !important;
    height: 30px !important;
    line-height: 28px !important;
  }

  /* OpenARP Card Aesthetics */
  .ant-card {
    border-radius: 8px !important;
    border: 1px solid var(--openarp-border) !important;
    background: var(--openarp-surface) !important;
    transition: background 0.2s ease, border-color 0.2s ease;
  }
  .ant-card-head {
    border-bottom: 1px solid var(--openarp-border-subtle) !important;
    min-height: 44px !important;
    padding: 0 16px !important;
  }
  .ant-card-head-title {
    font-size: 13.5px !important;
    font-weight: 600 !important;
    color: var(--openarp-text-primary) !important;
    letter-spacing: -0.01em !important;
  }
  .ant-card-body {
    padding: 16px !important;
  }

  /* OpenARP Form Controls & Inputs */
  .ant-input,
  .ant-input-password,
  .ant-input-number,
  .ant-select-selector {
    border-radius: 6px !important;
    font-size: 13px !important;
    background-color: var(--openarp-surface-secondary) !important;
    border-color: var(--openarp-border) !important;
    color: var(--openarp-text-primary) !important;
  }

  /* OpenARP Buttons */
  .ant-btn {
    border-radius: 6px !important;
    font-weight: 500 !important;
    font-size: 13px !important;
  }
  .ant-btn-primary {
    background-color: var(--openarp-primary) !important;
    border-color: var(--openarp-primary) !important;
    color: #ffffff !important;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08) !important;
  }
  .ant-btn-primary:hover {
    background-color: var(--openarp-primary-hover) !important;
    border-color: var(--openarp-primary-hover) !important;
  }
  .ant-btn-default {
    background: var(--openarp-surface) !important;
    border-color: var(--openarp-border) !important;
    color: var(--openarp-text-primary) !important;
  }
  .ant-btn-default:hover {
    background: var(--openarp-surface-secondary) !important;
    border-color: var(--openarp-border) !important;
    color: var(--openarp-text-primary) !important;
  }

  /* OpenARP Tags */
  .ant-tag {
    border-radius: 4px !important;
    font-weight: 500 !important;
    font-size: 11px !important;
    border: 1px solid var(--openarp-border-subtle) !important;
  }

  /* Custom Sleek OpenARP Scrollbars */
  ::-webkit-scrollbar {
    width: 5px;
    height: 5px;
  }
  ::-webkit-scrollbar-track {
    background: transparent;
  }
  ::-webkit-scrollbar-thumb {
    background: var(--openarp-border);
    border-radius: 4px;
  }
  ::-webkit-scrollbar-thumb:hover {
    background: var(--openarp-text-tertiary);
  }

  /* Global Page Container Sizing */
  .openarp-page-container {
    padding: 20px 24px 28px;
    background: var(--openarp-bg);
  }

  /* Responsive Overrides for Mobile Viewports */
  @media (max-width: 768px) {
    .openarp-page-container {
      padding: 12px 12px 16px !important;
    }
    .ant-card {
      border-radius: 6px !important;
    }
    .ant-card-body {
      padding: 12px !important;
    }
    .ant-card-head {
      padding: 0 12px !important;
      min-height: 38px !important;
    }
    .ant-table-wrapper {
      width: 100% !important;
      overflow-x: auto !important;
    }
    .ant-table {
      font-size: 12.5px !important;
    }
  }
`;
document.head.appendChild(style);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
