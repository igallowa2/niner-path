/**
 * Reads the text out of a resume file, in the browser only. The file is never uploaded or saved:
 * PDF text comes from pdfjs-dist and Word (.docx) text from mammoth, both running on this page.
 * Both libraries are loaded only when a student picks a file, so they don't slow down the app.
 */

export const MAX_RESUME_BYTES = 5 * 1024 * 1024
/** For the file picker's `accept`. */
export const RESUME_ACCEPT = '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** A problem we can explain to the student. */
export class ResumeError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ResumeError'
  }
}

export const RESUME_MESSAGES = {
  type: 'Pick a PDF (.pdf) or Word (.docx) file.',
  size: 'That file is over 5 MB. Try a smaller copy of your resume.',
  unreadable: "We couldn't read that file. It may be damaged. Try saving it again as a PDF or Word file.",
  password: 'That PDF is password-protected. Save a copy without a password and try again.',
  scanned: "This PDF looks like a scanned image, so there's no text to read. Upload the original Word file or a PDF saved from it.",
}

type Kind = 'pdf' | 'docx'

function kindOf(file: File): Kind | null {
  const name = file.name.toLowerCase()
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return 'pdf'
  if (name.endsWith('.docx') || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx'
  return null
}

/** Checks the file type and size before reading anything. Returns '' when it's fine. */
export function checkResumeFile(file: File): string {
  if (!kindOf(file)) return RESUME_MESSAGES.type
  if (file.size > MAX_RESUME_BYTES) return RESUME_MESSAGES.size
  return ''
}

async function pdfText(data: ArrayBuffer): Promise<string> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  // Text only: fonts aren't loaded.
  const task = pdfjs.getDocument({ data: new Uint8Array(data), disableFontFace: true, useSystemFonts: false })
  let doc
  try {
    doc = await task.promise
  } catch (err) {
    throw new ResumeError((err as { name?: string })?.name === 'PasswordException' ? RESUME_MESSAGES.password : RESUME_MESSAGES.unreadable)
  }
  const pages: string[] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent()
    pages.push(content.items.map((item) => ('str' in item ? `${item.str}${item.hasEOL ? '\n' : ' '}` : '')).join(''))
  }
  await task.destroy()
  return pages.join('\n')
}

async function docxText(data: ArrayBuffer): Promise<string> {
  const mammoth = (await import('mammoth')).default
  try {
    return (await mammoth.extractRawText({ arrayBuffer: data })).value
  } catch {
    throw new ResumeError(RESUME_MESSAGES.unreadable)
  }
}

/** The resume's text. Throws ResumeError with a friendly message if it can't be read. */
export async function readResumeText(file: File): Promise<string> {
  const problem = checkResumeFile(file)
  if (problem) throw new ResumeError(problem)
  const kind = kindOf(file)!
  let data: ArrayBuffer
  try {
    data = await file.arrayBuffer()
  } catch {
    throw new ResumeError(RESUME_MESSAGES.unreadable)
  }
  const text = kind === 'pdf' ? await pdfText(data) : await docxText(data)
  // A scanned resume is just pictures of pages: almost no text comes out.
  if (text.replace(/\s+/g, '').length < 20) throw new ResumeError(kind === 'pdf' ? RESUME_MESSAGES.scanned : RESUME_MESSAGES.unreadable)
  return text
}
