import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { findDiagrams, htmlPath, indexHtml } from '../build.mjs'

const BUILD = resolve('build.mjs')
const CLI = process.env.TAKESIX_CLI && resolve(process.env.TAKESIX_CLI)

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'takesix-action-'))
  mkdirSync(join(dir, 'docs/deep'), { recursive: true })
  mkdirSync(join(dir, 'node_modules/pkg'), { recursive: true })
  cpSync('examples/architecture.takesix.json', join(dir, 'ARCHITECTURE.takesix.json'))
  cpSync('examples/data-model.takesix.json', join(dir, 'docs/deep/data-model.takesix.json'))
  cpSync('examples/data-model.takesix.json', join(dir, 'node_modules/pkg/skip.takesix.json'))
  writeFileSync(join(dir, 'package.json'), '{}')
  return dir
}

test('htmlPath swaps the extension and keeps folders', () => {
  assert.equal(htmlPath('ARCHITECTURE.takesix.json'), 'ARCHITECTURE.html')
  assert.equal(htmlPath('docs/a.takesix.json'), 'docs/a.html')
})

test('findDiagrams walks folders and skips node_modules and the output', () => {
  const dir = repo()
  mkdirSync(join(dir, '_site'))
  cpSync('examples/architecture.takesix.json', join(dir, '_site/old.takesix.json'))
  assert.deepEqual(findDiagrams(dir, dir, join(dir, '_site')), ['ARCHITECTURE.takesix.json', 'docs/deep/data-model.takesix.json'])
})

test('indexHtml escapes titles', () => {
  const html = indexHtml('A <b>', [{ file: 'x.takesix.json', href: 'x.html', title: '<script>', description: 'a & b' }])
  assert.match(html, /&lt;script&gt;/)
  assert.match(html, /a &amp; b/)
  assert.doesNotMatch(html, /<script>/)
})

test('builds every diagram and an index', { skip: !CLI && 'set TAKESIX_CLI to a local @takesix/react dist/cli.js' }, () => {
  const dir = repo()
  const outFile = join(dir, 'out.txt')
  writeFileSync(outFile, '')
  execFileSync(process.execPath, [BUILD], { cwd: dir, env: { ...process.env, TAKESIX_CLI: CLI, GITHUB_OUTPUT: outFile, GITHUB_REPOSITORY: 'acme/shop' } })
  assert.ok(existsSync(join(dir, '_site/ARCHITECTURE.html')))
  assert.ok(existsSync(join(dir, '_site/docs/deep/data-model.html')))
  const index = readFileSync(join(dir, '_site/index.html'), 'utf8')
  assert.match(index, /<title>shop · diagrams<\/title>/)
  assert.match(index, /href="docs\/deep\/data-model.html"/)
  assert.match(readFileSync(outFile, 'utf8'), /count=2/)
})

test('fails with an annotation on an invalid diagram', { skip: !CLI && 'set TAKESIX_CLI' }, () => {
  const dir = repo()
  writeFileSync(join(dir, 'broken.takesix.json'), '{"takesix":"1.0","blocks":[]}')
  let error
  try {
    execFileSync(process.execPath, [BUILD], { cwd: dir, env: { ...process.env, TAKESIX_CLI: CLI }, stdio: 'pipe' })
  } catch (e) { error = e }
  assert.ok(error, 'exits non-zero')
  assert.match(String(error.stdout), /::error file=broken.takesix.json::/)
  assert.ok(existsSync(join(dir, '_site/ARCHITECTURE.html')), 'still builds the valid ones')
})
