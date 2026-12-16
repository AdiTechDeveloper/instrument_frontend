// A small Markdown renderer for AI answers: headings, lists, tables, code, quote, **bold**, *italic*, `code`, links.
// It only builds React elements (no HTML is injected), so the page stays safe whatever the answer contains.

const INLINE = /(\*\*[^*]+\*\*|__[^_]+__|\*(?![\s*])(?:\*\*[^*]+\*\*|[^*])+\*|_[^_\s][^_]*_|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g

function inline(text, keyBase = 'i') {
  const out = []
  let last = 0
  let n = 0
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const t = m[0]
    const key = `${keyBase}-${n++}`
    if (t.startsWith('**') || t.startsWith('__')) out.push(<strong key={key} className="font-semibold">{inline(t.slice(2, -2), key)}</strong>)
    else if (t.startsWith('`')) out.push(<code key={key} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.85em]">{t.slice(1, -1)}</code>)
    else if (t.startsWith('[')) {
      const [, label, href] = t.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/) ?? []
      out.push(/^https?:\/\//.test(href ?? '')
        ? <a key={key} href={href} target="_blank" rel="noreferrer" className="link-action">{label}</a>
        : label)
    } else out.push(<em key={key}>{inline(t.slice(1, -1), key)}</em>)
    last = m.index + t.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

const cells = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
const isTableSep = (line) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line)
const LIST = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/

export default function Markdown({ text }) {
  const lines = String(text ?? '').replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const key = `b${i}`

    if (!line.trim()) { i++; continue }

    // ``` code ```
    if (line.trim().startsWith('```')) {
      const body = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) body.push(lines[i++])
      i++
      blocks.push(<pre key={key} className="overflow-x-auto rounded-lg bg-slate-100 p-3 font-mono text-xs leading-relaxed">{body.join('\n')}</pre>)
      continue
    }

    // # Heading
    const h = line.match(/^(#{1,6})\s+(.*)$/)
    if (h) {
      const size = h[1].length <= 2 ? 'text-base' : 'text-sm'
      blocks.push(<p key={key} className={`${size} mt-1 font-semibold`}>{inline(h[2], key)}</p>)
      i++
      continue
    }

    // --- line
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      blocks.push(<hr key={key} className="border-slate-200" />)
      i++
      continue
    }

    // | table |
    if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const head = cells(line)
      i += 2
      const rows = []
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(cells(lines[i++]))
      blocks.push(
        <div key={key} className="overflow-x-auto rounded-lg border">
          <table className="data-table">
            <thead><tr>{head.map((c, j) => <th key={j} className="px-3 py-2 normal-case">{inline(c, `${key}h${j}`)}</th>)}</tr></thead>
            <tbody className="divide-y">
              {rows.map((r, ri) => (
                <tr key={ri}>{head.map((_, j) => <td key={j} className="px-3 py-1.5 align-top">{inline(r[j] ?? '', `${key}r${ri}c${j}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }

    // > quote
    if (line.startsWith('>')) {
      const body = []
      while (i < lines.length && lines[i].startsWith('>')) body.push(lines[i++].replace(/^>\s?/, ''))
      blocks.push(<blockquote key={key} className="border-l-2 border-slate-300 pl-3 text-slate-600">{inline(body.join(' '), key)}</blockquote>)
      continue
    }

    // - list / 1. list (indent = nesting)
    if (LIST.test(line)) {
      const items = []
      while (i < lines.length && (LIST.test(lines[i]) || (lines[i].trim() && /^\s{2,}/.test(lines[i]) && items.length))) {
        const m = lines[i].match(LIST)
        if (m) items.push({ depth: Math.min(3, Math.floor(m[1].replace(/\t/g, '  ').length / 2)), ordered: /\d/.test(m[2]), num: m[2], text: m[3] })
        else items[items.length - 1].text += ` ${lines[i].trim()}`
        i++
      }
      blocks.push(
        <ul key={key} className="space-y-1">
          {items.map((it, j) => (
            <li key={j} className="flex gap-2" style={{ paddingLeft: `${it.depth * 1.1}rem` }}>
              <span className="shrink-0 text-slate-400">{it.ordered ? it.num : '•'}</span>
              <span className="min-w-0">{inline(it.text, `${key}l${j}`)}</span>
            </li>
          ))}
        </ul>,
      )
      continue
    }

    // Paragraph: up to the next empty line / block
    const body = []
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*([-*+]|\d+[.)])\s)/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1]))) body.push(lines[i++])
    if (!body.length) body.push(lines[i++])
    blocks.push(<p key={key}>{body.flatMap((l, j) => (j ? [<br key={`${key}br${j}`} />, ...inline(l, `${key}p${j}`)] : inline(l, `${key}p${j}`)))}</p>)
  }

  return <div className="space-y-3 text-sm leading-relaxed break-words">{blocks}</div>
}
