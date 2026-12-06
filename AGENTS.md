# AGENTS.md

Notes for AI coding agents working in this repository. This project is developed with the help of [Claude Code](https://claude.com/claude-code) (Anthropic). Commits are authored and reviewed by the maintainer.

- A composite GitHub Action: `action.yml` runs `build.mjs` with Node, nothing else. Keep `build.mjs` free of npm dependencies; the TakeSix CLI comes from `@takesix/react` on npm at run time.
- Tests: `npm test`. The build tests need a local CLI: `TAKESIX_CLI=../takesix-react/dist/cli.js npm test`.
- Users pin `@v1`: changes to inputs and outputs must stay backward compatible within v1. Move the `v1` tag after each release.
- Commits follow Conventional Commits, in English.
