#!/usr/bin/env bash
# check.sh — type-check one sketch folder against the Threshold declaration file and measure it.
#
#   bash check.sh <folder> [path-to-d.ts]
#
# Checks every .ts and .d.ts file directly inside <folder> together with the declaration file
# (default: threshold.d.ts beside this script), using the repository's own compiler with
# --noEmit --strict --target ES2022 and the options in tsconfig.json beside this script.
#
# stdout: exactly one JSON line
#   {"folder":"<absolute path>","tsc_errors":N,"plain_lines":N,"personalized_lines":N,"escapes":N}
#     tsc_errors          compiler errors. Anything that stops the check (no such folder, nothing to check,
#                         no compiler) counts as 1, so a check that did not happen never reads as a pass.
#     plain_lines         lines of plain.ts that hold code: not blank, not only a comment (0 if absent)
#     personalized_lines  the same for personalized.ts
#     escapes             declarations in ESCAPES.d.ts (0 if absent or empty). A `declare module '…' { }`
#                         or `declare global { }` wrapper is not counted; each declaration inside it is.
# stderr: the compiler's error lines, and any note about a check that could not run.
# Exit status: always 0. The JSON carries the result. Works from any directory.

set -u

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd "$here/../../.." && pwd)"

folder_arg="${1:-}"
dts_arg="${2:-$here/threshold.d.ts}"

# Without node nothing can be checked: say so in the JSON, never pass silently.
if ! command -v node >/dev/null 2>&1; then
  echo "check.sh: node is not on PATH; nothing was checked" >&2
  esc="$(printf '%s' "$folder_arg" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g')"
  printf '{"folder":"%s","tsc_errors":1,"plain_lines":0,"personalized_lines":0,"escapes":0}\n' "$esc"
  exit 0
fi

node - "$folder_arg" "$dts_arg" "$here" "$repo" <<'JS'
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawnSync } = require('child_process')

const [folderArg, dtsArg, here, repo] = process.argv.slice(2)
const folder = path.resolve(folderArg || '.')
const dts = path.resolve(dtsArg)
const result = { folder, tsc_errors: 0, plain_lines: 0, personalized_lines: 0, escapes: 0 }
// Synchronous writes, so nothing is lost when the process exits straight after.
const note = (text) => fs.writeSync(2, `check.sh: ${text}\n`)
const finish = () => { fs.writeSync(1, JSON.stringify(result) + '\n'); process.exit(0) }
// A check that could not run is reported as one error.
const stop = (text) => { note(text); result.tsc_errors = Math.max(result.tsc_errors, 1); finish() }
// Whatever goes wrong in here, the one JSON line is still printed.
process.on('uncaughtException', (error) => stop(`the check itself failed: ${error && error.stack || error}`))

if (!folderArg) stop('usage: check.sh <folder> [path-to-d.ts]')
if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) stop(`no such folder: ${folder}`)

let ts
try { ts = require(path.join(repo, 'node_modules', 'typescript')) } catch { stop(`cannot load the repository's TypeScript from ${repo}/node_modules`) }

// ── Measures ─────────────────────────────────────────────────────────────────────────────────────
const parse = (file) => ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, /* setParentNodes */ true)

// Lines that hold at least one token of code. Comments are not tokens; blank lines hold none.
const codeLines = (file) => {
  if (!fs.existsSync(file)) return 0
  const source = parse(file)
  const text = source.text.split(/\r?\n/)
  const lines = new Set()
  const visit = (node) => {
    if (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode) return
    const children = node.getChildren(source)
    if (children.length > 0) return children.forEach(visit)
    if (node.kind === ts.SyntaxKind.EndOfFileToken || node.getEnd() === node.getStart(source)) return
    const first = source.getLineAndCharacterOfPosition(node.getStart(source)).line
    const last = source.getLineAndCharacterOfPosition(node.getEnd()).line
    for (let line = first; line <= last; line++) if ((text[line] || '').trim() !== '') lines.add(line)
  }
  visit(source)
  return lines.size
}

// Declarations in an escapes file. Module and global wrappers are looked through; imports and exports are not declarations.
const declarations = (statements) => {
  let count = 0
  for (const statement of statements) {
    const wrapper = ts.isModuleDeclaration(statement) && statement.body && ts.isModuleBlock(statement.body) &&
      (ts.isStringLiteral(statement.name) || (statement.flags & ts.NodeFlags.GlobalAugmentation) !== 0)
    if (wrapper) count += declarations(statement.body.statements)
    else if (ts.isVariableStatement(statement)) count += statement.declarationList.declarations.length
    else if (ts.isImportDeclaration(statement) || ts.isImportEqualsDeclaration(statement) || ts.isExportDeclaration(statement) ||
      ts.isExportAssignment(statement) || statement.kind === ts.SyntaxKind.EmptyStatement) continue
    else count += 1
  }
  return count
}

result.plain_lines = codeLines(path.join(folder, 'plain.ts'))
result.personalized_lines = codeLines(path.join(folder, 'personalized.ts'))
const escapes = path.join(folder, 'ESCAPES.d.ts')
if (fs.existsSync(escapes)) result.escapes = declarations(parse(escapes).statements)

// ── Type check ───────────────────────────────────────────────────────────────────────────────────
const sources = fs.readdirSync(folder)
  .filter((name) => name.endsWith('.ts') && fs.statSync(path.join(folder, name)).isFile())
  .sort()
  .map((name) => path.join(folder, name))
  .filter((file) => file !== dts)
if (sources.length === 0) stop(`nothing to check: no .ts or .d.ts file in ${folder}`)

const tsc = path.join(repo, 'node_modules', '.bin', 'tsc')
if (!fs.existsSync(tsc)) stop(`no compiler at ${tsc}`)

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'threshold-check-'))
let run
try {
  const project = path.join(work, 'tsconfig.json')
  fs.writeFileSync(project, JSON.stringify({ extends: path.join(here, 'tsconfig.json'), files: [dts, ...sources] }))
  run = spawnSync(tsc, ['-p', project, '--noEmit', '--strict', '--target', 'ES2022', '--pretty', 'false'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
} finally {
  fs.rmSync(work, { recursive: true, force: true })
}

const output = `${run.stdout || ''}${run.stderr || ''}`
if (output) fs.writeSync(2, output.endsWith('\n') ? output : output + '\n')
// One error per line that carries an error code; the indented lines under it only elaborate.
result.tsc_errors = output.split(/\r?\n/).filter((line) => /^\S.*\berror TS\d+:/.test(line) || /^error TS\d+:/.test(line)).length
if (run.error) stop(`could not run the compiler: ${run.error.message}`)
if (run.status !== 0 && result.tsc_errors === 0) stop(`the compiler exited with status ${run.status} and reported no error line`)
finish()
JS

exit 0
