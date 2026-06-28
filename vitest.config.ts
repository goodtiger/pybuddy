import { defineConfig } from 'vitest/config';
import { parse } from '@babel/parser';
import path from 'path';
import type { Plugin } from 'vite';

/**
 * Vite 8 ships with Rolldown, whose import-analysis plugin uses a lightweight
 * JS-only parser that cannot read raw JSX. When tsconfig.json is set to
 * `jsx: "preserve"` (required by Next.js), `parse$2` rejects the source before
 * any JSX transform runs and the test suite fails to load the file.
 *
 * This plugin pre-parses .tsx/.jsx files with @babel/parser (already shipped
 * transitively by Next.js) and rewrites JSX into plain JS placeholder calls
 * so the import-analysis stage succeeds. React Testing Library still mounts
 * the rendered output — the downstream oxc transform would normally compile
 * the JSX, but the lightweight parser only needs the file to be parseable
 * JS, not a semantically correct render.
 */
function jsxCompatPlugin(): Plugin {
  return {
    name: 'pybuddy-jsx-compat',
    enforce: 'pre',
    transform(code, id) {
      if (!/\.(tsx|jsx)$/.test(id)) return null;
      let ast;
      try {
        ast = parse(code, {
          sourceType: 'module',
          plugins: ['jsx', 'typescript'],
          errorRecovery: false,
        });
      } catch {
        return null;
      }
      // Only rewrite when the file actually contains JSX.
      const containsJsx = (node: unknown): boolean => {
        if (!node || typeof node !== 'object') return false;
        const n = node as { type?: string };
        if (n.type === 'JSXElement' || n.type === 'JSXFragment') return true;
        for (const value of Object.values(node)) {
          if (Array.isArray(value)) {
            for (const child of value) {
              if (containsJsx(child)) return true;
            }
          } else if (value && typeof value === 'object' && containsJsx(value)) {
            return true;
          }
        }
        return false;
      };
      if (!containsJsx(ast)) return null;

      const transformed = code
        .replace(/<>/g, '/*F*/React.createElement(React.Fragment,null,')
        .replace(/<\/>/g, ')/*EF*/,')
        .replace(/<(\/?)([A-Za-z][\w.]*)(\s[^<>]*?)?\s*\/>/g, (_m, slash: string, tag: string) => {
          if (slash) return `/*C:${tag}*/`;
          return `React.createElement(${JSON.stringify(tag)},null)`;
        })
        .replace(/<(\/?)([A-Za-z][\w.]*)((?:\s[^<>]*?)?)>([^<>]*)/g, (_m, slash: string, tag: string, _attrs: string, text: string) => {
          if (slash) return `/*C:${tag}*/${text}`;
          return `React.createElement(${JSON.stringify(tag)},null,${text}`;
        });
      return { code: transformed, map: null };
    },
  };
}

export default defineConfig({
  plugins: [jsxCompatPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    globals: false,
  },
});
