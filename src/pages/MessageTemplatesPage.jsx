import { useState } from 'react'
import useFocusFirstError from '../hooks/useFocusFirstError'
import toast from 'react-hot-toast'

import usePermission from '../hooks/usePermission'
import { useGetMessageTemplatesQuery, useUpdateMessageTemplateMutation } from '../../features/messages/messagesApi'
import Modal from '../componenets/ui/Modal'

function EditModal({ template, onClose }) {
  const [name, setName] = useState(template.name)
  const [body, setBody] = useState(template.body)
  const [provider, setProvider] = useState(template.provider_template_name ?? '')
  const [language, setLanguage] = useState(template.language || 'en')
  const [active, setActive] = useState(template.is_active)
  const [errors, setErrors] = useState({})
  useFocusFirstError(errors)
  const [update, { isLoading }] = useUpdateMessageTemplateMutation()

  const submit = async (e) => {
    e.preventDefault()
    try {
      await update({ id: template.id, name: name.trim(), body: body.trim(), provider_template_name: provider.trim() || null, language: language.trim(), is_active: active }).unwrap()
      toast.success('Template saved.')
      onClose()
    } catch (err) {
      if (err?.data?.errors) setErrors(Object.fromEntries(Object.entries(err.data.errors).map(([k, v]) => [k, v[0]])))
    }
  }

  return (
    <Modal title={`Edit: ${template.key}`} onClose={onClose} locked={isLoading}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label mb-1.5 block">Name</label>
          <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className="input" />
        </div>
        <div>
          <label className="label mb-1.5 block">Text</label>
          <textarea rows={4} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} className={`input ${errors.body ? 'input-error' : ''}`} />
          {errors.body && <p className="mt-1 text-xs text-red-600">{errors.body}</p>}
          <p className="mt-1 text-xs text-slate-500">
            Placeholders: {template.variables.map((v) => `{${v}}`).join(' ')}. {'{company}'} is always available.
            {template.default_body && (
              <button type="button" onClick={() => setBody(template.default_body)} className="link-action ml-2">Reset to default</button>
            )}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="label mb-1.5 block">WhatsApp approved template name (optional)</label>
            <input value={provider} maxLength={100} onChange={(e) => setProvider(e.target.value)} placeholder="e.g. delivery_otp" className={`input ${errors.provider_template_name ? 'input-error' : ''}`} />
            {errors.provider_template_name && <p className="mt-1 text-xs text-red-600">{errors.provider_template_name}</p>}
          </div>
          <div>
            <label className="label mb-1.5 block">Language</label>
            <input value={language} maxLength={10} onChange={(e) => setLanguage(e.target.value)} className={`input ${errors.language ? 'input-error' : ''}`} />
            {errors.language && <p className="mt-1 text-xs text-red-600">{errors.language}</p>}
          </div>
        </div>
        <p className="text-xs text-slate-500">
          With mart2meta, only the customer messages go on WhatsApp (OTP, sale / demo delivery, pickup done, sale confirmed, bill), using the
          template names set on the server (wp.md). Leave this empty unless you named a template differently in mart2meta.
          The text above is what is saved in the Message log.
        </p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active (inactive = default text is used)</label>
        <div className="flex justify-end gap-2 border-t pt-4">
          <button type="button" onClick={onClose} disabled={isLoading} className="btn btn-secondary">Cancel</button>
          <button type="submit" disabled={isLoading} className="btn btn-primary">{isLoading ? 'Saving...' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  )
}

export default function MessageTemplatesPage() {
  const { can } = usePermission()
  const [editing, setEditing] = useState(null)
  const { data, isLoading, isError, refetch } = useGetMessageTemplatesQuery()
  const rows = data?.data ?? []

  return (
    <div>
      <h1 className="page-title mb-1">Message templates</h1>
      <p className="mb-4 text-sm text-slate-600">Texts for OTP, acknowledgements, bills, staff jobs and reminders. Customer messages go on WhatsApp when WHATSAPP_DRIVER=mart2meta; the rest are only logged.</p>
      {isLoading && <p className="text-slate-500">Loading...</p>}
      {isError && <div className="card p-6"><p className="text-red-600">Could not load templates.</p><button onClick={refetch} className="mt-2 btn btn-secondary btn-sm">Retry</button></div>}
      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map((t) => (
          <div key={t.id} className="card p-4 text-sm">
            <div className="mb-1 flex items-center justify-between gap-2">
              <div>
                <span className="font-semibold">{t.name}</span>
                <span className="ml-2 font-mono text-xs text-slate-500">{t.key}</span>
              </div>
              <div className="flex items-center gap-2">
                {!t.is_active && <span className="badge badge-gray">Inactive</span>}
                {t.provider_template_name ? <span className="badge badge-green">WA: {t.provider_template_name}</span> : <span className="badge bg-amber-50 text-amber-700">No WA template</span>}
                {can('settings.update') && <button onClick={() => setEditing(t)} className="btn btn-secondary btn-sm">Edit</button>}
              </div>
            </div>
            <p className="whitespace-pre-line text-slate-700">{t.body}</p>
          </div>
        ))}
      </div>
      {editing && <EditModal template={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
