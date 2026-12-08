// The PDF and Word libraries are faked here, so no real files are read.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { checkResumeFile, MAX_RESUME_BYTES, readResumeText, RESUME_MESSAGES } from './extract'

const pdf = vi.hoisted(() => ({
  pages: [] as string[][],
  fail: '' as '' | 'PasswordException' | 'InvalidPDFException',
}))
const docx = vi.hoisted(() => ({ text: '', fail: false }))

vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({ default: '/pdf.worker.js' }))
vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(() => ({
    promise: pdf.fail
      ? Promise.reject(Object.assign(new Error('bad'), { name: pdf.fail }))
      : Promise.resolve({
        numPages: pdf.pages.length,
        getPage: async (n: number) => ({
          getTextContent: async () => ({ items: pdf.pages[n - 1].map((str) => ({ str, hasEOL: true })) }),
        }),
      }),
    destroy: async () => {},
  })),
}))
vi.mock('mammoth', () => ({
  default: {
    extractRawText: vi.fn(async () => {
      if (docx.fail) throw new Error('not a zip')
      return { value: docx.text }
    }),
  },
}))

const file = (name: string, size = 1000, type = '') => {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'size', { value: size })
  return f
}

beforeEach(() => {
  pdf.pages = [['Sam Rivera', 'Skills: Python, SQL, Power BI'], ['Experience: Data Analyst Intern at Truist']]
  pdf.fail = ''
  docx.text = 'Skills: Tableau, Excel, C++ and financial modeling'
  docx.fail = false
})

describe('checkResumeFile', () => {
  it('accepts PDF and Word files up to 5 MB', () => {
    expect(checkResumeFile(file('resume.pdf'))).toBe('')
    expect(checkResumeFile(file('Resume.DOCX'))).toBe('')
    expect(checkResumeFile(file('resume.doc'))).toBe(RESUME_MESSAGES.type)
    expect(checkResumeFile(file('photo.png', 10, 'image/png'))).toBe(RESUME_MESSAGES.type)
    expect(checkResumeFile(file('resume.pdf', MAX_RESUME_BYTES + 1))).toBe(RESUME_MESSAGES.size)
  })
})

describe('readResumeText', () => {
  it('reads every page of a PDF', async () => {
    const text = await readResumeText(file('resume.pdf'))
    expect(text).toContain('Python, SQL, Power BI')
    expect(text).toContain('Data Analyst Intern at Truist')
  })

  it('reads a Word file', async () => {
    expect(await readResumeText(file('resume.docx'))).toBe(docx.text)
  })

  it('explains a scanned (image-only) PDF', async () => {
    pdf.pages = [[''], [' ']]
    await expect(readResumeText(file('scan.pdf'))).rejects.toThrow(RESUME_MESSAGES.scanned)
  })

  it('explains damaged and password-protected files', async () => {
    pdf.fail = 'InvalidPDFException'
    await expect(readResumeText(file('broken.pdf'))).rejects.toThrow(RESUME_MESSAGES.unreadable)
    pdf.fail = 'PasswordException'
    await expect(readResumeText(file('locked.pdf'))).rejects.toThrow(RESUME_MESSAGES.password)
    docx.fail = true
    await expect(readResumeText(file('broken.docx'))).rejects.toThrow(RESUME_MESSAGES.unreadable)
  })

  it('checks the size before reading', async () => {
    await expect(readResumeText(file('big.pdf', MAX_RESUME_BYTES + 1))).rejects.toThrow(RESUME_MESSAGES.size)
  })
})
