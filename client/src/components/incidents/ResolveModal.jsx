import { useState } from 'react';
import { Modal } from '../common/Modal';
import { Spinner } from '../common/Feedback';

export default function ResolveModal({ open, onClose, onResolve }) {
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (notes.trim().length < 5) { setError('Describe the resolution (at least 5 characters).'); return; }
    setError(''); setBusy(true);
    try { await onResolve(notes.trim()); setNotes(''); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Resolve incident">
      <form onSubmit={submit} noValidate>
        <label htmlFor="resolution" className="label">Resolution notes <span className="text-red-500">*</span></label>
        <textarea id="resolution" rows={4} className={`input ${error ? 'input-error' : ''}`} value={notes} onChange={(e) => setNotes(e.target.value)}
          placeholder="What was the root cause and what fixed it?" />
        {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Resolve incident</button>
        </div>
      </form>
    </Modal>
  );
}
