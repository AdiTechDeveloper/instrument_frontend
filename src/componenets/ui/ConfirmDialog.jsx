import Modal from './Modal'

export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Delete',
  confirmClass = 'btn-danger',
  loadingLabel = 'Deleting...',
  loading = false,
  onConfirm,
  onClose,
}) {
  return (
    <Modal title={title} onClose={onClose} locked={loading} size="sm">
      <p className="text-sm text-slate-600">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button onClick={onClose} disabled={loading} className="btn btn-secondary">
          Cancel
        </button>
        <button onClick={onConfirm} disabled={loading} className={`btn ${confirmClass}`}>
          {loading ? loadingLabel : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}