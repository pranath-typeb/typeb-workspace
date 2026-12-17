// Minimal .docx → HTML reader (no dependency): a .docx is a zip; we inflate word/document.xml
// and map paragraphs, bold/italic/underline runs, line breaks and simple lists to HTML.

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function readZipEntry(buf: ArrayBuffer, wanted: string): Promise<Uint8Array | null> {
  const dv = new DataView(buf)
  const bytes = new Uint8Array(buf)
  // End of central directory record
  let eocd = -1
  for (let i = buf.byteLength - 22; i >= 0; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) return null
  const count = dv.getUint16(eocd + 10, true)
  let p = dv.getUint32(eocd + 16, true)
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break
    const method = dv.getUint16(p + 10, true)
    const compSize = dv.getUint32(p + 20, true)
    const nameLen = dv.getUint16(p + 28, true)
    const extraLen = dv.getUint16(p + 30, true)
    const commentLen = dv.getUint16(p + 32, true)
    const localOffset = dv.getUint32(p + 42, true)
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen))
    if (name === wanted) {
      const lhNameLen = dv.getUint16(localOffset + 26, true)
      const lhExtraLen = dv.getUint16(localOffset + 28, true)
      const start = localOffset + 30 + lhNameLen + lhExtraLen
      const raw = bytes.subarray(start, start + compSize)
      return method === 0 ? raw : inflateRaw(raw)
    }
    p += 46 + nameLen + extraLen + commentLen
  }
  return null
}

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] as string)

export async function docxToHtml(file: File): Promise<string> {
  const xmlBytes = await readZipEntry(await file.arrayBuffer(), 'word/document.xml')
  if (!xmlBytes) throw new Error('This does not look like a Word (.docx) file.')
  const doc = new DOMParser().parseFromString(new TextDecoder().decode(xmlBytes), 'application/xml')
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
  const out: string[] = []
  let listOpen = false
  for (const para of Array.from(doc.getElementsByTagNameNS(W, 'p'))) {
    let html = ''
    for (const run of Array.from(para.getElementsByTagNameNS(W, 'r'))) {
      let text = ''
      for (const node of Array.from(run.childNodes)) {
        const el = node as Element
        if (el.localName === 't') text += esc(el.textContent ?? '')
        else if (el.localName === 'br' || el.localName === 'cr') text += '<br>'
        else if (el.localName === 'tab') text += '&emsp;'
      }
      if (!text) continue
      const rPr = run.getElementsByTagNameNS(W, 'rPr')[0]
      const on = (tag: string) => {
        const el = rPr?.getElementsByTagNameNS(W, tag)[0]
        return !!el && el.getAttributeNS(W, 'val') !== 'false' && el.getAttributeNS(W, 'val') !== '0'
      }
      if (on('b')) text = `<b>${text}</b>`
      if (on('i')) text = `<i>${text}</i>`
      if (on('u')) text = `<u>${text}</u>`
      html += text
    }
    const isList = para.getElementsByTagNameNS(W, 'numPr').length > 0
    if (isList && !listOpen) {
      out.push('<ul>')
      listOpen = true
    }
    if (!isList && listOpen) {
      out.push('</ul>')
      listOpen = false
    }
    if (!html.trim()) {
      if (!isList) out.push('<p><br></p>')
      continue
    }
    const jc = para.getElementsByTagNameNS(W, 'jc')[0]?.getAttributeNS(W, 'val')
    const align = jc === 'center' ? ' style="text-align:center"' : jc === 'right' ? ' style="text-align:right"' : jc === 'both' ? ' style="text-align:justify"' : ''
    out.push(isList ? `<li>${html}</li>` : `<p${align}>${html}</p>`)
  }
  if (listOpen) out.push('</ul>')
  return out.join('')
}
