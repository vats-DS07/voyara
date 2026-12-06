// Labelled form controls wired for useForm(): <TextField form={form} name="title" label="Title" />
import { useState } from 'react'
import { Plus, X, ImagePlus } from 'lucide-react'
import { photo } from '../../lib/format'
import { PHOTO_LIBRARY } from '../../data/photoLibrary'

export function FieldShell({ id, label, error, hint, children, className = '', optional }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="field-label">
          {label}
          {optional && <span className="ml-1 font-normal text-mist">(optional)</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger-500">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-sm text-mist">{hint}</p>
      )}
    </div>
  )
}

export function TextField({ form, name, label, hint, optional, className, ...props }) {
  const b = form.bind(name)
  return (
    <FieldShell id={b.id} label={label} error={form.errors[name]} hint={hint} optional={optional} className={className}>
      <input className="field-input" {...b} {...props} />
    </FieldShell>
  )
}

export function TextAreaField({ form, name, label, hint, optional, className, rows = 4, ...props }) {
  const b = form.bind(name)
  return (
    <FieldShell id={b.id} label={label} error={form.errors[name]} hint={hint} optional={optional} className={className}>
      <textarea className="field-input resize-y" rows={rows} {...b} {...props} />
    </FieldShell>
  )
}

export function SelectField({ form, name, label, hint, optional, className, children, ...props }) {
  const b = form.bind(name)
  return (
    <FieldShell id={b.id} label={label} error={form.errors[name]} hint={hint} optional={optional} className={className}>
      <select className="field-input" {...b} {...props}>
        {children}
      </select>
    </FieldShell>
  )
}

export function FormError({ message }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-[var(--radius-control)] bg-danger-50 px-4 py-3 text-sm text-danger-500">
      {message}
    </p>
  )
}

/** Editable list of short strings (inclusions, highlights…). */
export function ListEditor({ id, label, items, onChange, placeholder, error, max = 12 }) {
  const [draft, setDraft] = useState('')
  const add = () => {
    const v = draft.trim()
    if (!v || items.length >= max) return
    onChange([...items, v])
    setDraft('')
  }
  return (
    <FieldShell id={id} label={label} error={error} hint={`${items.length} of up to ${max}`}>
      <ul className="mb-2 space-y-1.5">
        {items.map((item, i) => (
          <li key={`${item}-${i}`} className="flex items-center justify-between gap-2 rounded-lg border border-ivory-200 bg-ivory-50 px-3 py-2 text-sm">
            <span className="min-w-0 break-words">{item}</span>
            <button type="button" onClick={() => onChange(items.filter((_, x) => x !== i))} className="shrink-0 rounded p-1 text-mist hover:text-danger-500" aria-label={`Remove ${item}`}>
              <X className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <input
          id={id}
          className="field-input"
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          aria-invalid={error ? true : undefined}
        />
        <button type="button" onClick={add} disabled={!draft.trim() || items.length >= max} className="flex shrink-0 items-center gap-1 rounded-[var(--radius-control)] border border-ivory-300 bg-white px-3 text-sm font-medium hover:border-navy-600 disabled:opacity-50">
          <Plus className="size-4" /> Add
        </button>
      </div>
    </FieldShell>
  )
}

/**
 * Pick photos from Voyara's licensed library (Unsplash). Real file uploads
 * need backend storage, which arrives with your API.
 */
export function PhotoPicker({ id, label, value, onChange, error, max = 8 }) {
  const toggle = (pid) => {
    if (value.includes(pid)) onChange(value.filter((x) => x !== pid))
    else if (value.length < max) onChange([...value, pid])
  }
  return (
    <FieldShell id={id} label={label} error={error} hint={`${value.length} selected · the first photo is the cover. File uploads arrive with the backend.`}>
      <div id={id} role="group" aria-label={label} className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {PHOTO_LIBRARY.map((p) => {
          const index = value.indexOf(p.id)
          const on = index >= 0
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={on}
              aria-label={`${p.label}${on ? `, selected ${index + 1}` : ''}`}
              onClick={() => toggle(p.id)}
              className={`relative aspect-[4/3] overflow-hidden rounded-lg bg-ivory-100 ring-offset-2 ${on ? 'ring-2 ring-navy-900' : 'hover:opacity-90'}`}
            >
              <img src={photo(p.id, 300)} alt="" loading="lazy" className="img-cover" />
              <span className="absolute inset-x-0 bottom-0 truncate bg-navy-950/60 px-1.5 py-0.5 text-left text-[11px] text-white">{p.label}</span>
              {on && (
                <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-navy-900 text-xs font-bold text-white">
                  {index === 0 ? <ImagePlus className="size-3.5" aria-hidden /> : index + 1}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </FieldShell>
  )
}
