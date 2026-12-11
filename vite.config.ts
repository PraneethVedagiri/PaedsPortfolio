import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// In the built site, a Content Security Policy blocks every request that does not go to
// the app's own address. This enforces the privacy rule: nothing can be sent elsewhere.
// It is only added to the production build, because the dev server needs inline scripts.
const csp: Plugin = {
  name: 'privacy-csp',
  apply: 'build',
  transformIndexHtml(html) {
    return html.replace(
      '<!-- CSP -->',
      `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'" />`,
    );
  },
};

export default defineConfig({
  // Relative paths, so the built site works from any folder or sub-path.
  base: './',
  plugins: [react(), csp],
  test: {
    environment: 'node',
    globals: true,
  },
});
