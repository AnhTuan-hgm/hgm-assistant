import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { toText } from './convert.mjs'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'convert-test-'))
after(() => fs.rmSync(root, { recursive: true, force: true }))

// A zip with just the parts the converter reads, built by Python's own zipfile.
const zip = (file, parts) =>
  execFileSync('python3', [
    '-c',
    'import json, sys, zipfile\nwith zipfile.ZipFile(sys.argv[1], "w") as z:\n    [z.writestr(k, v) for k, v in json.loads(sys.argv[2]).items()]',
    file,
    JSON.stringify(parts),
  ])
const S = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const A = 'http://schemas.openxmlformats.org/drawingml/2006/main'

test('a Word file gets a text twin through textutil', async () => {
  const txt = path.join(root, 'note.txt')
  fs.writeFileSync(txt, 'Remove the Revenue section from the site.')
  const docx = path.join(root, 'note.docx')
  execFileSync('textutil', ['-convert', 'docx', '-output', docx, txt])
  const out = await toText(docx)
  assert.equal(out, `${docx}.txt`)
  assert.match(fs.readFileSync(out, 'utf8'), /Remove the Revenue section/)
})

test('an Excel file becomes one tab-separated block per sheet, shared strings resolved', async () => {
  const xlsx = path.join(root, 'leads.xlsx')
  zip(xlsx, {
    'xl/workbook.xml': `<workbook xmlns="${S}"><sheets><sheet name="Leads"/></sheets></workbook>`,
    'xl/sharedStrings.xml': `<sst xmlns="${S}"><si><t>Name</t></si><si><t>Paradise Pointe</t></si></sst>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${S}"><sheetData><row><c t="s"><v>0</v></c><c><v>12</v></c></row><row><c t="s"><v>1</v></c><c><f>A1</f><v>40</v></c></row></sheetData></worksheet>`,
  })
  assert.equal(fs.readFileSync(await toText(xlsx), 'utf8'), '## Sheet: Leads\nName\t12\nParadise Pointe\t40\n')
})

test('a PowerPoint file becomes the text of each slide, in slide order', async () => {
  const pptx = path.join(root, 'deck.pptx')
  const slide = (t) => `<sld xmlns:a="${A}"><a:p><a:r><a:t>${t}</a:t></a:r></a:p></sld>`
  zip(pptx, { 'ppt/slides/slide2.xml': slide('Second'), 'ppt/slides/slide10.xml': slide('Tenth'), 'ppt/slides/slide1.xml': slide('First') })
  assert.equal(fs.readFileSync(await toText(pptx), 'utf8'), '## Slide 1\nFirst\n\n## Slide 2\nSecond\n\n## Slide 3\nTenth\n')
})

test('PDFs and text files need no twin; a broken Office file gives none', async () => {
  assert.equal(await toText(path.join(root, 'a.pdf')), null)
  const bad = path.join(root, 'bad.xlsx')
  fs.writeFileSync(bad, 'not a zip')
  assert.equal(await toText(bad), null)
})

test('the Chat download hook names the text twin of an Office file and stays quiet for anything else', async () => {
  const txt = path.join(root, 'terms.txt')
  fs.writeFileSync(txt, 'Applicable Law. The laws of the State of Florida.')
  const docx = path.join(root, 'terms_1234.docx')
  execFileSync('textutil', ['-convert', 'docx', '-output', docx, txt])
  // The shape download_chat_attachment answers in: JSON text inside a content block.
  const answer = (file) => JSON.stringify({ tool_response: [{ type: 'text', text: JSON.stringify({ result: `Attachment downloaded: x\nType: y\n\nSaved to: ${file}\n\nThe file has been saved.` }) }] })
  const hook = (file) => execFileSync('node', [path.join(import.meta.dirname, 'twin-hook.mjs')], { input: answer(file) }).toString()
  const out = JSON.parse(hook(docx)).hookSpecificOutput
  assert.equal(out.hookEventName, 'PostToolUse')
  assert.ok(out.additionalContext.includes(`${docx}.txt`))
  assert.match(fs.readFileSync(`${docx}.txt`, 'utf8'), /State of Florida/)
  assert.equal(hook(path.join(root, 'photo.png')), '')
})
