import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

// Polyfill ResizeObserver for Recharts ResponsiveContainer in jsdom
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
