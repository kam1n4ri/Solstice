import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { initTauriBridge } from './lib/tauriBridge';

// Initialize the native Tauri bridge for window.solsticeAPI
initTauriBridge();

// Lock Solstice to Light Mode and clear any legacy theme preference
document.documentElement.classList.remove('dark');
try {
  localStorage.removeItem('solstice-theme');
} catch {
  // Ignore storage access errors
}

// Suppress the default browser/webview context menu (Back / Reload / Inspect Element)
// while keeping custom app context menus and native text-input Copy/Paste working.
window.addEventListener('contextmenu', (e) => {
  if (e.defaultPrevented) return;
  const target = e.target as HTMLElement | null;
  if (
    target &&
    (target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.isContentEditable)
  ) {
    return;
  }
  e.preventDefault();
});

const rootElement = document.getElementById('root');

if (rootElement) {
  ReactDOM.createRoot(rootElement).render(<App />);
}
