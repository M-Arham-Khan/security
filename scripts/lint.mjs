import { readdir, readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'

const root = join(process.cwd(), 'src')
const findings = []

const rules = [
  { name: 'eval', re: /\beval\s*\(/ },
  { name: 'new Function', re: /new\s+Function\s*\(/ },
  { name: 'document.write', re: /document\.write\s*\(/ },
  { name: 'innerHTML', re: /\.innerHTML\s*=/ },
  { name: 'dangerouslySetInnerHTML', re: /dangerouslySetInnerHTML/ },
  { name: 'console.log', re: /\bconsole\.log\s*\(/ },
  { name: 'remote script', re: /<script[^>]+src=["']https?:/i },
  { name: 'placeholder text', re: /\blorem ipsum\b|\bTODO\b|\bFIXME\b/i },
  { name: 'machine path', re: /[A-Za-z]:\\\\Users\\\\|\/home\/[a-z]+\// },
  { name: 'secret-like token', re: /ghp_[A-Za-z0-9]{10,}|sk-[A-Za-z0-9]{16,}|BEGIN (RSA |OPENSSH )?PRIVATE KEY|AKIA[0-9A-Z]{16}/ },
  { name: 'password literal', re: /password\s*[:=]\s*['"][^'"]+['"]/i },
]

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) await walk(full)
    else if (/\.(ts|tsx|css|md|html)$/.test(entry.name)) {
      const text = await readFile(full, 'utf8')
      const lines = text.split('\n')
      for (const rule of rules) {
        lines.forEach((line, i) => {
          if (rule.re.test(line)) findings.push(`${relative(process.cwd(), full)}:${i + 1} [${rule.name}] ${line.trim().slice(0, 120)}`)
        })
      }
      if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(text)) {
        findings.push(`${relative(process.cwd(), full)} [control characters]`)
      }
    }
  }
}

await walk(root)

// Check third-party request surfaces in the HTML shell (anchors and canonical links are allowed).
const html = await readFile(join(process.cwd(), 'index.html'), 'utf8')
for (const m of html.matchAll(/<(?:script|img|iframe|source|video|audio)[^>]*\bsrc=["'](?:https?:)?\/\/[^"']+/gi)) {
  findings.push(`index.html [remote asset or runtime dependency] ${m[0]}`)
}
for (const m of html.matchAll(/<link\b[^>]*rel=["'](?:stylesheet|preload|modulepreload|preconnect|dns-prefetch|icon)["'][^>]*href=["'](?:https?:)?\/\/[^"']+/gi)) {
  findings.push(`index.html [remote asset or runtime dependency] ${m[0]}`)
}

if (findings.length) {
  console.error('Lint failed:')
  for (const f of findings) console.error('  ' + f)
  process.exit(1)
}
console.log('Lint passed: no risky patterns, placeholders, machine paths, or secret-like strings in src/.')
