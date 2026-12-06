// Builds every TakeSix diagram in the repository into a self-contained HTML
// page, plus an index page that lists them. Runs on Node 20+ with no
// dependencies of its own: the TakeSix CLI comes from npm (@takesix/react).
//
// Environment (set by action.yml from the inputs):
//   TAKESIX_PATTERN   file name suffix to look for, default ".takesix.json"
//   TAKESIX_ROOT      folder to search, default "."
//   TAKESIX_OUTPUT    folder to write, default "_site"
//   TAKESIX_VERSION   @takesix/react version or range, default "1"
//   TAKESIX_TITLE     title of the index page, default the repository name
//   TAKESIX_INDEX     "false" to skip the index page
//   TAKESIX_CLI       path to a local cli.js (tests); skips the npm install

import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'

const env = process.env
const pattern = env.TAKESIX_PATTERN || '.takesix.json'
const root = resolve(env.TAKESIX_ROOT || '.')
const output = resolve(env.TAKESIX_OUTPUT || '_site')
const version = env.TAKESIX_VERSION || '1'
const repo = env.GITHUB_REPOSITORY || ''
const title = env.TAKESIX_TITLE || (repo ? repo.split('/')[1] : 'Diagrams')

const SKIP = new Set(['.git', 'node_modules'])

/** Every file under `dir` whose name ends with `pattern`, as paths relative to `root`, sorted. */
export function findDiagrams(dir, base = dir, outDir = output) {
  const found = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (SKIP.has(entry.name) || resolve(path) === outDir) continue
      found.push(...findDiagrams(path, base, outDir))
    } else if (entry.isFile() && entry.name.endsWith(pattern)) {
      found.push(relative(base, path).split(sep).join('/'))
    }
  }
  return found.sort()
}

/** docs/arch.takesix.json → docs/arch.html */
export function htmlPath(file) {
  return file.replace(/(\.takesix)?\.json$/i, '') + '.html'
}

const escape = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

/** The index page: one link per diagram with its title and description. */
export function indexHtml(pageTitle, diagrams) {
  const items = diagrams
    .map(d => `    <li><a href="${escape(d.href)}">${escape(d.title)}</a>${d.description ? `<p>${escape(d.description)}</p>` : ''}<code>${escape(d.file)}</code></li>`)
    .join('\n')
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(pageTitle)} · diagrams</title>
  <style>
    :root { color-scheme: light dark; font: 16px/1.5 system-ui, sans-serif; }
    body { max-width: 46rem; margin: 3rem auto; padding: 0 1.25rem; }
    h1 { font-size: 1.6rem; margin-bottom: 0.25rem; }
    ul { list-style: none; padding: 0; }
    li { padding: 0.9rem 0; border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent); }
    a { font-weight: 600; font-size: 1.1rem; }
    p { margin: 0.2rem 0; }
    code { font-size: 0.8rem; opacity: 0.6; }
    footer { margin-top: 2rem; font-size: 0.85rem; opacity: 0.7; }
  </style>
</head>
<body>
  <h1>${escape(pageTitle)}</h1>
  <p>${diagrams.length} ${diagrams.length === 1 ? 'diagram' : 'diagrams'}. Open one, then click a block to look inside.</p>
  <ul>
${items}
  </ul>
  <footer>Built with <a href="https://takesix.vapnik.de/">TakeSix</a>.</footer>
</body>
</html>
`
}

function installCli() {
  if (env.TAKESIX_CLI) return resolve(env.TAKESIX_CLI)
  const prefix = join(env.RUNNER_TEMP || join(output, '..', '.takesix-tmp'), 'takesix-cli')
  mkdirSync(prefix, { recursive: true })
  execFileSync('npm', ['install', '--prefix', prefix, '--no-save', '--no-audit', '--no-fund', '--silent', `@takesix/react@${version}`], { stdio: 'inherit' })
  return join(prefix, 'node_modules', '@takesix', 'react', 'dist', 'cli.js')
}

function main() {
  const files = findDiagrams(root)
  if (!files.length) {
    console.log(`::warning::No *${pattern} files under ${relative(process.cwd(), root) || '.'}`)
  }
  const cli = files.length ? installCli() : ''
  const built = []
  let failed = 0
  for (const file of files) {
    const out = join(output, htmlPath(file))
    mkdirSync(dirname(out), { recursive: true })
    try {
      execFileSync(process.execPath, [cli, 'build', join(root, file), '-o', out], { stdio: ['ignore', 'ignore', 'pipe'] })
    } catch (e) {
      failed++
      const message = String(e.stderr || e.message).trim().replace(/\r?\n/g, '%0A')
      console.log(`::error file=${relative(process.cwd(), join(root, file))}::${message}`)
      continue
    }
    let doc = {}
    try { doc = JSON.parse(readFileSync(join(root, file), 'utf8')) } catch {}
    built.push({ file, href: htmlPath(file), title: doc.title || file, description: doc.description || '' })
    console.log(`${file} → ${relative(process.cwd(), out)}`)
  }
  mkdirSync(output, { recursive: true })
  if (env.TAKESIX_INDEX !== 'false') writeFileSync(join(output, 'index.html'), indexHtml(title, built))
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `count=${built.length}\noutput=${relative(process.cwd(), output) || '.'}\n`)
  console.log(`Built ${built.length} of ${files.length} diagrams into ${relative(process.cwd(), output) || '.'}`)
  if (failed) process.exit(1)
}

if (import.meta.url === `file://${process.argv[1]}`) main()
