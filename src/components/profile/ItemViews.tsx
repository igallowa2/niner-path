/** How each kind of profile item is shown, LinkedIn-style. */
import type { ReactNode } from 'react'
import type { ProfileData, SectionItem, SectionKey } from '../../../shared/profile'
import { dateRange, formatMonth } from '../../lib/monthYear'
import { CollapsibleText, Initial, ItemSkills, PencilIcon } from './parts'
import { associationLabel, byNewest, groupExperience, totalTime, type Experience } from './profileHelpers'
import { itemName } from './sections'

function EditItem({ label, onEdit }: { label: string; onEdit: () => void }) {
  return (
    <button type="button" className="icon-button pf-item-edit" aria-label={`Edit ${label}`} onClick={onEdit}>
      <PencilIcon />
    </button>
  )
}

function Row({ name, editing, onEdit, editLabel, children, noInitial = false }: {
  name: string
  editing: boolean
  onEdit: () => void
  editLabel: string
  children: ReactNode
  noInitial?: boolean
}) {
  return (
    <li className="pf-item">
      {!noInitial && <Initial name={name} />}
      <div className="pf-item-body">{children}</div>
      {editing && <EditItem label={editLabel} onEdit={onEdit} />}
    </li>
  )
}

const join = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' · ')

function PresentBadge({ current }: { current?: boolean }) {
  return current ? <span className="pf-badge">Present</span> : null
}

interface ListProps {
  editing: boolean
  onEdit: (section: SectionKey, item: SectionItem<SectionKey>) => void
  now: Date
}

export function ExperienceList({ items, editing, onEdit, now }: ListProps & { items: Experience[] }) {
  return (
    <ul className="pf-items">
      {groupExperience(items, now).map((roles) => {
        if (roles.length === 1) {
          const r = roles[0]
          return (
            <Row key={r.id} name={r.organization} editing={editing} editLabel={itemName('experience', r)} onEdit={() => onEdit('experience', r)}>
              <h3 className="pf-item-title">{r.title}</h3>
              <p className="pf-item-sub">{join(r.organization, r.employmentType)}</p>
              <p className="pf-item-meta">{dateRange(r.startMonth, r.endMonth, r.current, now)} <PresentBadge current={r.current} /></p>
              {(r.location || r.locationType) && <p className="pf-item-meta">{join(r.location, r.locationType)}</p>}
              <CollapsibleText text={r.description} />
              <ItemSkills skills={r.skills} />
            </Row>
          )
        }
        const org = roles[0].organization
        return (
          <li key={roles[0].id} className="pf-item pf-group">
            <Initial name={org} />
            <div className="pf-item-body">
              <h3 className="pf-item-title">{org}</h3>
              <p className="pf-item-meta">{totalTime(roles, now)}</p>
              <ol className="pf-timeline" aria-label={`Roles at ${org}`}>
                {roles.map((r) => (
                  <li key={r.id} className="pf-role">
                    <div className="pf-item-body">
                      <h4 className="pf-item-title">{r.title}</h4>
                      {r.employmentType && <p className="pf-item-sub">{r.employmentType}</p>}
                      <p className="pf-item-meta">{dateRange(r.startMonth, r.endMonth, r.current, now)} <PresentBadge current={r.current} /></p>
                      {(r.location || r.locationType) && <p className="pf-item-meta">{join(r.location, r.locationType)}</p>}
                      <CollapsibleText text={r.description} />
                      <ItemSkills skills={r.skills} />
                    </div>
                    {editing && <EditItem label={itemName('experience', r)} onEdit={() => onEdit('experience', r)} />}
                  </li>
                ))}
              </ol>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function EducationList({ items, editing, onEdit, now }: ListProps & { items: SectionItem<'education'>[] }) {
  return (
    <ul className="pf-items">
      {byNewest(items, now).map((e) => (
        <Row key={e.id} name={e.school} editing={editing} editLabel={e.school} onEdit={() => onEdit('education', e)}>
          <h3 className="pf-item-title">{e.school}</h3>
          {(e.degree || e.fieldOfStudy) && <p className="pf-item-sub">{[e.degree, e.fieldOfStudy].filter(Boolean).join(', ')}</p>}
          {(e.startMonth || e.endMonth) && <p className="pf-item-meta">{dateRange(e.startMonth, e.endMonth, false, now, false)}</p>}
          {e.activities && <p className="pf-item-meta">Activities and societies: {e.activities}</p>}
          <CollapsibleText text={e.description} />
          <ItemSkills skills={e.skills} />
        </Row>
      ))}
    </ul>
  )
}

export function CertificationList({ items, editing, onEdit }: ListProps & { items: SectionItem<'certifications'>[] }) {
  const sorted = [...items].sort((a, b) => b.issueMonth.localeCompare(a.issueMonth))
  return (
    <ul className="pf-items">
      {sorted.map((c) => (
        <Row key={c.id} name={c.issuer} editing={editing} editLabel={c.name} onEdit={() => onEdit('certifications', c)}>
          <h3 className="pf-item-title">{c.name}</h3>
          <p className="pf-item-sub">{c.issuer}</p>
          <p className="pf-item-meta">
            {join(c.issueMonth && `Issued ${formatMonth(c.issueMonth)}`, c.expirationMonth && `Expires ${formatMonth(c.expirationMonth)}`)}
          </p>
          {c.credentialId && <p className="pf-item-meta">Credential ID {c.credentialId}</p>}
          {c.credentialUrl && (
            <a className="np-button secondary pf-link-button" href={c.credentialUrl} target="_blank" rel="noopener noreferrer">
              Show credential ↗<span className="sr-only"> for {c.name} (opens in a new tab)</span>
            </a>
          )}
          <ItemSkills skills={c.skills} />
        </Row>
      ))}
    </ul>
  )
}

export function ProjectList({ items, editing, onEdit, now, data }: ListProps & { items: SectionItem<'projects'>[]; data: ProfileData }) {
  return (
    <ul className="pf-items">
      {byNewest(items, now).map((p) => {
        const associated = p.associatedWith ? associationLabel(p.associatedWith, data) : ''
        const dates = p.startMonth || p.current ? dateRange(p.startMonth, p.endMonth, p.current, now, false) : ''
        return (
          <Row key={p.id} name={p.name} editing={editing} editLabel={p.name} onEdit={() => onEdit('projects', p)} noInitial>
            <h3 className="pf-item-title">{p.name}</h3>
            {dates && <p className="pf-item-meta">{dates}</p>}
            {associated && <p className="pf-item-meta">Associated with {associated}</p>}
            <CollapsibleText text={p.description} />
            {p.url && (
              <a className="np-button secondary pf-link-button" href={p.url} target="_blank" rel="noopener noreferrer">
                Show project ↗<span className="sr-only"> {p.name} (opens in a new tab)</span>
              </a>
            )}
            <ItemSkills skills={p.skills} />
          </Row>
        )
      })}
    </ul>
  )
}

export function OrganizationList({ items, editing, onEdit, now, data }: ListProps & { items: SectionItem<'organizations'>[]; data: ProfileData }) {
  return (
    <ul className="pf-items">
      {byNewest(items, now).map((o) => {
        const associated = o.associatedWith ? associationLabel(o.associatedWith, data) : ''
        const dates = o.startMonth || o.current ? dateRange(o.startMonth, o.endMonth, o.current, now, false) : ''
        return (
          <Row key={o.id} name={o.name} editing={editing} editLabel={o.name} onEdit={() => onEdit('organizations', o)}>
            <h3 className="pf-item-title">{o.name}</h3>
            {o.position && <p className="pf-item-sub">{o.position}</p>}
            {dates && <p className="pf-item-meta">{dates}</p>}
            {associated && <p className="pf-item-meta">Associated with {associated}</p>}
            <CollapsibleText text={o.description} />
          </Row>
        )
      })}
    </ul>
  )
}
