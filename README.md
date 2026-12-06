# TakeSix diagrams to HTML

A GitHub Action that turns every [TakeSix](https://takesix.vapnik.de/) diagram in your repository (`*.takesix.json`) into a clickable HTML page, with an index page that lists them. Put the result on GitHub Pages and anyone can read your architecture diagram without installing anything.

TakeSix is an open format that lets an AI agent answer with a diagram you can click into: at most six blocks per screen, and any block opens into up to six more.

**Demo:** the diagrams in [`examples/`](examples) on [vvapnik.github.io/takesix-action](https://vvapnik.github.io/takesix-action/).

## Publish your diagrams to GitHub Pages

1. In the repository settings, under **Pages → Build and deployment → Source**, choose **GitHub Actions**.
2. Add `.github/workflows/diagrams.yml`:

```yaml
name: Diagrams

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: vvapnik/takesix-action@v1
      - uses: actions/upload-pages-artifact@v3
      - id: deployment
        uses: actions/deploy-pages@v4
```

3. Push. `ARCHITECTURE.takesix.json` becomes `https://<owner>.github.io/<repo>/ARCHITECTURE.html`, and `docs/flow.takesix.json` becomes `…/docs/flow.html`. The site root lists every diagram.

A diagram that is not valid fails the run, with the problem shown on the file in the run summary; the valid ones are still built.

### Next to an existing site

If the repository already publishes a site, build the diagrams into a folder of it before uploading:

```yaml
      - run: npm ci && npm run build          # your site, into dist/
      - uses: vvapnik/takesix-action@v1
        with:
          output: dist/diagrams
          index: 'true'
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
```

## Inputs

| Input | Default | What it does |
|---|---|---|
| `path` | `.` | Folder to search. `node_modules` and `.git` are skipped. |
| `pattern` | `.takesix.json` | File name ending that marks a diagram. |
| `output` | `_site` | Folder to write the pages to; `actions/upload-pages-artifact` uploads `_site` by default. |
| `index` | `true` | Write `index.html` with a list of the diagrams. |
| `title` | repository name | Title of the index page. |
| `version` | `1` | Version or range of [`@takesix/react`](https://www.npmjs.com/package/@takesix/react) that builds the pages. |

Outputs: `count`, the number of diagrams built, and `output`, the folder.

Each page is one self-contained HTML file: no requests to other sites, works offline and on any static host.

## A "View diagram" button without Pages

The [TakeSix view page](https://takesix.vapnik.de/view/) opens a diagram straight from a public repository: put the link to the file on GitHub after `?src=`. No workflow needed. For a README:

```markdown
[![View diagram](https://img.shields.io/badge/TakeSix-View_diagram-2f6feb)](https://takesix.vapnik.de/view/?src=https://github.com/OWNER/REPO/blob/main/ARCHITECTURE.takesix.json)
```

[![View diagram](https://img.shields.io/badge/TakeSix-View_diagram-2f6feb)](https://takesix.vapnik.de/view/?src=https://github.com/vvapnik/takesix-action/blob/main/examples/architecture.takesix.json)

The reader's browser fetches the file from GitHub, so this works for public repositories only. For a private one, publish with the action above (GitHub Pages of a private repository needs a paid plan).

## Make a diagram

Ask your AI agent with the TakeSix skill or MCP server ([guide](https://takesix.vapnik.de/agents/)), or draw one in [the editor](https://takesix.vapnik.de/editor/). The format: [in plain words](https://takesix.vapnik.de/format/).

## License

MIT. This project is developed with the help of [Claude Code](https://claude.com/claude-code) (Anthropic).
