import { useState } from 'react';
import { errorMessage } from '../../services/crmService';

export function useAction() {
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState(null);

  async function run(key, action, success = '') {
    setBusy(key);
    setNotice(null);
    try {
      await action();
      if (success) setNotice({ type: 'success', text: success });
      return true;
    } catch (error) {
      setNotice({ type: 'error', text: errorMessage(error) });
      return false;
    } finally {
      setBusy('');
    }
  }

  return { busy, notice, setNotice, run };
}

export function Notice({ notice }) {
  if (!notice) return null;
  return (
    <div className={`status-banner crm-notice ${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
      {notice.text}
    </div>
  );
}

export function Button({ loading = false, loadingText = 'Working…', children, className = '', disabled, type = 'button', ...props }) {
  return (
    <button type={type} className={`btn btn-primary ${className}`} disabled={disabled || loading} {...props}>
      {loading ? (
        <>
          <span className="spinner" aria-hidden="true" />
          <span>{loadingText}</span>
        </>
      ) : children}
    </button>
  );
}

export function TextArea({ id, label, value, onChange, rows = 5, maxLength, disabled, placeholder }) {
  return (
    <div className="field-group">
      <label className="field-label" htmlFor={id}>{label}</label>
      <textarea
        id={id}
        className="field-input crm-textarea"
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        disabled={disabled}
        placeholder={placeholder}
      />
    </div>
  );
}

export function JsonView({ label = 'View JSON', value }) {
  return (
    <details className="crm-details">
      <summary>{label}</summary>
      <pre className="crm-json">{JSON.stringify(value, null, 2)}</pre>
    </details>
  );
}

export function Sources({ sources }) {
  if (!sources?.length) return null;
  return (
    <div className="crm-stack">
      {sources.map((source) => (
        <article className="crm-item" key={source.chunk_id}>
          <div className="crm-row">
            <h4 className="crm-subheading">{source.title}</h4>
            <span className="crm-badge">Similarity {(source.score * 100).toFixed(1)}%</span>
          </div>
          <p className="crm-text">{source.content}</p>
          <span className="crm-meta">Chunk {source.chunk_index + 1}</span>
        </article>
      ))}
    </div>
  );
}
