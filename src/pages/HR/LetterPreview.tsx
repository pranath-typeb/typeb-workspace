import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { DownloadIcon } from '../../components/icons'
import Breadcrumb from '../../components/Breadcrumb'
import LetterPaper from '../../components/LetterPaper'
import { personById } from '../../data/people'
import { useSignatureRequests } from '../../data/letterAssets'
import { showToast } from '../../data/toast'
import { letterRequestById, useLetterRequests } from '../../data/letters'

export default function LetterPreview() {
  const { id } = useParams<{ id: string }>()
  useLetterRequests() // subscribe so this re-renders if the request list changes
  const letter = id ? letterRequestById(id) : undefined
  const person = letter ? personById(letter.requestedBy) : undefined
  const requests = useSignatureRequests().filter((r) => r.letterId === id)
  const waiting = requests.filter((r) => r.status === 'Pending').length
  const [downloading, setDownloading] = useState(false)
  const [search] = useSearchParams()
  const signatories = requests
    .filter((r) => r.status === 'Signed' && r.signature)
    .map((r) => ({ signature: r.signature!, name: personById(r.signerId)?.name ?? '', title: personById(r.signerId)?.title }))

  function download() {
    setDownloading(true)
    window.setTimeout(() => {
      window.print()
      setDownloading(false)
      showToast('Letter downloaded', 'success')
    }, 600)
  }

  useEffect(() => {
    if (search.get('download') === '1' && letter && person && waiting === 0) download()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letter?.id])

  if (!letter || !person) {
    return (
      <section className="stage">
        <div className="canvas" style={{ maxWidth: 700, padding: 24 }}>
          <div className="card">
            <div style={{ fontWeight: 600, marginBottom: 8 }}>We couldn't find that letter.</div>
            <Link to="/hr/letters" className="btn-outline">Back to My Letters</Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="stage" style={{ background: 'var(--color-background-subtle)' }}>
      <div style={{ width: '100%', maxWidth: 680, padding: '24px 16px 60px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Breadcrumb items={[{ label: 'My Letters', to: '/hr/letters' }, { label: letter.type }]} />
          <button className="btn-dark" disabled={downloading || waiting > 0} onClick={download}>
            <DownloadIcon size={14} color="var(--color-text-inverse)" /> {downloading ? 'Downloading…' : 'Download PDF'}
          </button>
        </div>

        {waiting > 0 && (
          <div className="card no-print" style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
            Waiting for {waiting} more signature{waiting === 1 ? '' : 's'} — you can download it once everyone has signed.
          </div>
        )}
        <LetterPaper letter={letter} person={person} signatories={signatories} />
      </div>
    </section>
  )
}
