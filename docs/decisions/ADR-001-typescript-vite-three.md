# ADR-001: TypeScript strict, Vite, Three.js pinned

**Status:** accepted

**Context:** Browser game, must host under any sub-path, install as a PWA, and stay maintainable.

**Decision:** TypeScript in strict mode, Vite with `base: './'`, Three.js pinned to an exact version
(0.187.0). ESLint with typescript-eslint and Prettier.

**Consequences:** Upgrading Three is a deliberate change with a screenshot comparison.
