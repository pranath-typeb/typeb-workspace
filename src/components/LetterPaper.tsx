import type { Person } from '../data/people'
import type { LetterRequest } from '../data/letters'
import { useCompensationRecords } from '../data/compensation'
import { useLetterTemplates } from '../data/letterTemplates'
import {
  DEFAULT_TEMPLATE_HTML, letterBlockById, useLetterBlocks, useTemplateContents,
  type Signature,
} from '../data/letterAssets'
import { SignatureImage } from './SignaturePad'
import { blockStyle } from './LetterBlocksPanel'

const COMPANY_NAME = 'Type B Digital (Pvt) Ltd'

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)

export function fillPlaceholders(html: string, letter: LetterRequest, person: Person, salary?: number): string {
  const ref = (letter.requestedAt ? fmtDate(letter.requestedAt) : fmtDate(new Date().toISOString().slice(0, 10)))
  const map: Record<string, string> = {
    "[Today's Date]": ref,
    '[To]': letter.addressedTo ? esc(letter.addressedTo) : '',
    '[Name]': esc(person.name),
    '[ID No]': esc(person.employeeId ?? '—'),
    '[Mr/Mrs]': 'Mr/Mrs',
    '[his/her]': 'their',
    '[he/she]': 'they',
    '[Title/Position]': esc(person.title),
    '[Department]': esc(person.department ?? '—'),
    '[Start Date]': fmtDate(person.startDate),
    '[NIC/Passport]': esc(letter.idNumber ?? '—'),
    '[Purpose]': esc(letter.purpose ?? 'general use'),
    '[Salary]': salary ? `USD ${salary.toLocaleString('en-US')}` : 'as on file',
    '[Destination]': esc(letter.details?.destinationCountry ?? '—'),
    '[Visa Type]': esc(letter.details?.visaType ?? 'visa'),
    '[Appointment Date]': letter.details?.appointmentDate ? fmtDate(letter.details.appointmentDate) : '—',
    '[Period]': letter.details?.periodFrom && letter.details?.periodTo ? `${fmtDate(letter.details.periodFrom)} – ${fmtDate(letter.details.periodTo)}` : '—',
  }
  return html.replace(/\[[^\]]+\]/g, (m) => map[m] ?? m)
}

export interface PaperSignature {
  signature: Signature
  name: string
  title?: string
}

interface Props {
  letter: LetterRequest
  person: Person
  signatories?: PaperSignature[]
  signatoryName?: string
}

// The letter as a printable page: header → template body (placeholders filled) → signatures → footer.
export default function LetterPaper({ letter, person, signatories = [], signatoryName }: Props) {
  const comp = useCompensationRecords().find((c) => c.personId === person.id)
  const templates = useLetterTemplates()
  const contents = useTemplateContents()
  useLetterBlocks() // re-render when a header/footer is edited

  const template = templates.find((t) => t.letterType === letter.type && t.status === 'Active')
  const content = template ? contents.find((c) => c.id === template.id) : undefined
  const html = fillPlaceholders(content?.html ?? DEFAULT_TEMPLATE_HTML[letter.type] ?? DEFAULT_TEMPLATE_HTML.Generic, letter, person, comp?.monthlySalary)
  const header = letterBlockById(content?.headerId ?? 'hdr-default')
  const footer = letterBlockById(content?.footerId ?? 'ftr-default')
  const margin = content?.marginPx ?? 44
  const contract = person.employmentType === 'part_time' ? 'part-time' : person.employmentType === 'contract' ? 'fixed-term contract' : 'full-time permanent'

  return (
    <div className="doc-page" style={{ background: '#fff', color: '#0f0f10', borderRadius: 14, border: '1px solid #ececee', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', padding: `32px ${margin}px`, display: 'flex', flexDirection: 'column', gap: 18 }}>
      {header && <div style={blockStyle(header, 'header')} dangerouslySetInnerHTML={{ __html: header.html }} />}

      <div className="letter-body" style={{ fontSize: 13, lineHeight: 1.7 }} dangerouslySetInnerHTML={{ __html: html }} />

      {(letter.includeSalary || letter.includeContract) && (
        <div style={{ fontSize: 13, lineHeight: 1.7 }}>
          {letter.includeContract && <>{person.name} is engaged on a {contract} basis. </>}
          {letter.includeSalary && (comp && !html.includes(`USD ${comp.monthlySalary.toLocaleString('en-US')}`)
            ? <>Current gross monthly salary: <strong>USD {comp.monthlySalary.toLocaleString('en-US')}</strong>.</>
            : null)}
        </div>
      )}

      <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap', marginTop: 8 }}>
        {signatories.length === 0 ? (
          <div>
            <div style={{ height: 40 }} />
            <div style={{ fontSize: 13, fontWeight: 600 }}>{signatoryName ?? 'People Operations'}</div>
            <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.62)' }}>{COMPANY_NAME}</div>
          </div>
        ) : (
          signatories.map((s, i) => (
            <div key={i}>
              <div style={{ height: 48, display: 'flex', alignItems: 'flex-end', borderBottom: '1px solid #111', paddingBottom: 2, minWidth: 140 }}>
                <SignatureImage signature={s.signature} height={40} />
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>{s.name}</div>
              <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.62)' }}>{s.title ?? COMPANY_NAME}</div>
            </div>
          ))
        )}
      </div>

      {footer && <div style={blockStyle(footer, 'footer')} dangerouslySetInnerHTML={{ __html: footer.html }} />}
    </div>
  )
}
