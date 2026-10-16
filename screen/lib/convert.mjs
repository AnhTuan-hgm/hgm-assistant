import fs from 'node:fs'
import path from 'node:path'
import { run } from './watch.mjs'

/**
 * The brain reads PDFs and text as they are, but not Office files. On upload these get a text twin next to them,
 * `<file>.txt`: Word, RTF and OpenDocument text through macOS's own textutil; Excel (each sheet as tab-separated rows)
 * and PowerPoint (each slide's text) through the Python standard library, so nothing new is installed.
 */

// ponytail: Excel cells are read in order, so a row with an empty cell in the middle shifts left; column letters if it matters.
const OFFICE_PY = `
import re, sys, zipfile
import xml.etree.ElementTree as ET
local = lambda tag: tag.rsplit('}', 1)[-1]
num = lambda name: int(re.findall(r'\\d+', name)[-1])
def xlsx(z):
    shared = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for si in ET.fromstring(z.read('xl/sharedStrings.xml')):
            shared.append(''.join(t.text or '' for t in si.iter() if local(t.tag) == 't'))
    names = [s.get('name') for s in ET.fromstring(z.read('xl/workbook.xml')).iter() if local(s.tag) == 'sheet']
    out = []
    for i, part in enumerate(sorted((n for n in z.namelist() if re.match(r'xl/worksheets/sheet\\d+\\.xml$', n)), key=num)):
        out.append('## Sheet: %s' % (names[i] if i < len(names) else i + 1))
        for row in ET.fromstring(z.read(part)).iter():
            if local(row.tag) != 'row':
                continue
            cells = []
            for c in row:
                if local(c.tag) != 'c':
                    continue
                v = next((x.text for x in c.iter() if local(x.tag) in ('v', 't')), '') or ''
                if c.get('t') == 's' and v.isdigit() and int(v) < len(shared):
                    v = shared[int(v)]
                cells.append(v.replace('\\t', ' ').replace('\\n', ' '))
            if any(cells):
                out.append('\\t'.join(cells))
        out.append('')
    return '\\n'.join(out)
def pptx(z):
    out = []
    for i, part in enumerate(sorted((n for n in z.namelist() if re.match(r'ppt/slides/slide\\d+\\.xml$', n)), key=num), 1):
        out.append('## Slide %d' % i)
        for p in ET.fromstring(z.read(part)).iter():
            if local(p.tag) == 'p':
                line = ''.join(t.text or '' for t in p.iter() if local(t.tag) == 't')
                if line.strip():
                    out.append(line)
        out.append('')
    return '\\n'.join(out)
with zipfile.ZipFile(sys.argv[1]) as z:
    sys.stdout.write(xlsx(z) if sys.argv[1].lower().endswith('.xlsx') else pptx(z))
`

/** The text twin of a Word, RTF, OpenDocument, Excel or PowerPoint file, or null for other files or when it fails. */
export async function toText(file) {
  const ext = path.extname(file).slice(1).toLowerCase()
  const out = `${file}.txt`
  if (['doc', 'docx', 'rtf', 'odt'].includes(ext)) {
    await run('textutil', ['-convert', 'txt', '-output', out, file], 60_000)
  } else if (['xlsx', 'pptx'].includes(ext)) {
    const r = await run('python3', ['-c', OFFICE_PY, file], 60_000)
    if (r.code === 0) fs.writeFileSync(out, r.stdout, { mode: 0o600 })
  } else {
    return null
  }
  return fs.existsSync(out) && fs.statSync(out).size > 0 ? out : null
}
