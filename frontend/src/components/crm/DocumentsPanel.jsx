import { useRef, useState } from 'react';
import InputField from '../InputField';
import { crm } from '../../services/crmService';
import { Button, Notice, Sources, TextArea, useAction } from './Common';

const SAMPLE_TITLE = 'Customer support policy';
const SAMPLE_CONTENT = `Refund policy
Customers can request a full refund within 30 days of purchase. Refunds are processed to the original payment method within 5 to 7 business days.

Support hours
Our customer support team is available Monday to Friday, from 9 AM to 6 PM. Customers can contact support at support@example.com.

Pricing
The Starter plan costs $10 per user each month. The Business plan costs $25 per user each month and includes priority support.

Cancellation
Customers can cancel their subscription at any time. Access continues until the end of the current billing period.`;

export default function DocumentsPanel({ documents, refreshDocuments }) {
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [query, setQuery] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [topK, setTopK] = useState(4);
  const [result, setResult] = useState(null);
  const library = useAction();
  const search = useAction();

  const upload = (event) => {
    event.preventDefault();
    if (!file) {
      library.setNotice({ type: 'error', text: 'Choose a file to upload.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      library.setNotice({ type: 'error', text: 'Files must be 5 MB or smaller.' });
      return;
    }
    library.run('upload', async () => {
      await crm.upload(file);
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      setResult(null);
      await refreshDocuments();
    }, 'Document uploaded and indexed.');
  };

  const addText = (event) => {
    event.preventDefault();
    if (!title.trim() || !content.trim()) {
      library.setNotice({ type: 'error', text: 'Enter both a document title and its content.' });
      return;
    }
    library.run('text', async () => {
      await crm.addText(title.trim(), content.trim());
      setTitle('');
      setContent('');
      setResult(null);
      await refreshDocuments();
    }, 'Document saved and indexed.');
  };

  const remove = (doc) => {
    if (!window.confirm(`Delete "${doc.title}"?`)) return;
    library.run(`delete-${doc.id}`, async () => {
      await crm.deleteDocument(doc.id);
      if (documentId === String(doc.id)) setDocumentId('');
      setResult(null);
      await refreshDocuments();
    }, 'Document deleted.');
  };

  const reindex = (doc) => library.run(`reindex-${doc.id}`, async () => {
    await crm.reindex(doc.id);
    setResult(null);
    await refreshDocuments();
  }, 'Document reindexed.');

  const queryDocuments = (mode) => {
    if (!query.trim()) {
      search.setNotice({ type: 'error', text: 'Enter a search query or question.' });
      return;
    }
    search.run(mode, async () => {
      const payload = {
        query: query.trim(),
        top_k: Number(topK),
        document_id: documentId ? Number(documentId) : null,
      };
      const data = mode === 'ask' ? await crm.ask(payload) : await crm.search(payload);
      setResult({ mode, data });
    });
  };

  return (
    <div className="crm-grid">
      <div className="crm-stack">
        <section className="crm-card crm-stack">
          <div>
            <h2 className="card-title">Add documents</h2>
            <p className="card-subtitle">Documents are split into chunks and stored as vectors so you can search them and ask questions.</p>
          </div>
          <Notice notice={library.notice} />
          <form className="crm-stack" onSubmit={upload}>
            <div className="field-group">
              <label className="field-label" htmlFor="document-file">Upload a file</label>
              <input
                ref={fileRef}
                id="document-file"
                type="file"
                className="field-input"
                accept=".pdf,.docx,.txt,.md,.csv,.json"
                disabled={Boolean(library.busy)}
                onChange={(event) => setFile(event.target.files?.[0] || null)}
              />
              <p className="crm-text crm-muted">PDF, DOCX, TXT, MD, CSV, or JSON. Maximum file size: 5 MB.</p>
            </div>
            <div className="crm-actions">
              <Button type="submit" loading={library.busy === 'upload'} loadingText="Uploading…" disabled={Boolean(library.busy)}>Upload and index</Button>
            </div>
          </form>

          <form className="crm-stack crm-divider" onSubmit={addText}>
            <h3 className="crm-subheading">Or paste text</h3>
            <InputField id="document-title" name="title" label="Document title" value={title} onChange={(e) => setTitle(e.target.value.slice(0, 255))} required disabled={Boolean(library.busy)} />
            <TextArea id="document-content" label="Document content" value={content} onChange={setContent} rows={6} maxLength={100000} disabled={Boolean(library.busy)} />
            <div className="crm-actions">
              <Button type="submit" loading={library.busy === 'text'} loadingText="Indexing…" disabled={Boolean(library.busy)}>Save and index</Button>
              <Button className="btn-secondary" disabled={Boolean(library.busy)} onClick={() => { setTitle(SAMPLE_TITLE); setContent(SAMPLE_CONTENT); }}>Use sample document</Button>
            </div>
          </form>
        </section>

        <section className="crm-card crm-stack">
          <div className="crm-row">
            <h2 className="card-title crm-no-margin">Your documents</h2>
            <span className="crm-badge">{documents.length} saved</span>
          </div>
          {documents.length === 0 && <p className="crm-text crm-muted">No documents yet.</p>}
          {documents.map((doc) => (
            <article className="crm-item" key={doc.id}>
              <h3 className="crm-subheading">{doc.title}</h3>
              <span className="crm-meta">{doc.chunk_count} chunk(s) · {doc.embedding_model}</span>
              {doc.needs_reindex && <p className="crm-status-error">The embedding model has changed. Reindex this document to include it in search.</p>}
              <div className="crm-actions">
                <Button className="btn-secondary" loading={library.busy === `reindex-${doc.id}`} loadingText="Reindexing…" disabled={Boolean(library.busy)} onClick={() => reindex(doc)}>Reindex</Button>
                <Button className="btn-secondary" loading={library.busy === `delete-${doc.id}`} loadingText="Deleting…" disabled={Boolean(library.busy)} onClick={() => remove(doc)}>Delete</Button>
              </div>
            </article>
          ))}
        </section>
      </div>

      <section className="crm-card crm-stack crm-align-start">
        <div>
          <h2 className="card-title">Search and ask documents</h2>
          <p className="card-subtitle">Find relevant passages or get an answer with supporting sources.</p>
        </div>
        <form className="crm-stack" onSubmit={(event) => { event.preventDefault(); queryDocuments('ask'); }}>
          <TextArea id="document-query" label="Search query or question" value={query} onChange={setQuery} rows={3} maxLength={2000} disabled={Boolean(search.busy)} placeholder="How long do customers have to request a refund?" />
          <div className="crm-fields">
            <div className="field-group">
              <label className="field-label" htmlFor="document-scope">Document</label>
              <select id="document-scope" className="field-input" value={documentId} disabled={Boolean(search.busy)} onChange={(e) => setDocumentId(e.target.value)}>
                <option value="">All documents</option>
                {documents.map((doc) => <option key={doc.id} value={doc.id}>{doc.title}</option>)}
              </select>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="document-count">Number of passages</label>
              <select id="document-count" className="field-input" value={topK} disabled={Boolean(search.busy)} onChange={(e) => setTopK(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>
          <div className="crm-actions">
            <Button type="submit" loading={search.busy === 'ask'} loadingText="Answering…" disabled={Boolean(search.busy)}>Ask a question</Button>
            <Button className="btn-secondary" loading={search.busy === 'search'} loadingText="Searching…" disabled={Boolean(search.busy)} onClick={() => queryDocuments('search')}>Search passages</Button>
          </div>
        </form>

        <Notice notice={search.notice} />
        {result && (
          <div className="crm-stack crm-divider" aria-live="polite">
            {result.data.skipped_documents > 0 && (
              <p className="crm-status-error">{result.data.skipped_documents} document(s) were skipped because they need to be reindexed.</p>
            )}
            {result.mode === 'ask' ? (
              <>
                <div className="crm-answer">
                  <h3 className="crm-subheading">Answer</h3>
                  <p className="crm-text">{result.data.answer}</p>
                </div>
                {result.data.sources.length > 0 && (
                  <>
                    <h3 className="crm-subheading">Sources</h3>
                    <Sources sources={result.data.sources} />
                  </>
                )}
              </>
            ) : (
              <>
                <h3 className="crm-subheading">Search results</h3>
                {result.data.embedding_dimensions > 0 && (
                  <span className="crm-meta">Compared vectors with {result.data.embedding_dimensions} dimensions using cosine similarity.</span>
                )}
                {result.data.results.length > 0
                  ? <Sources sources={result.data.results} />
                  : <p className="crm-text crm-muted">No relevant passages found. Try a different query or add a document.</p>}
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
