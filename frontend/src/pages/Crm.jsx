import { useCallback, useEffect, useState } from 'react';
import AssistantPanel from '../components/crm/AssistantPanel';
import CustomersPanel from '../components/crm/CustomersPanel';
import DocumentsPanel from '../components/crm/DocumentsPanel';
import { Button, Notice } from '../components/crm/Common';
import { crm, errorMessage } from '../services/crmService';
import '../styles/crm.css';

const TABS = [
  ['customers', 'Customers & extraction'],
  ['assistant', 'CRM assistant'],
  ['documents', 'Documents & Q&A'],
];

export default function Crm() {
  const [tab, setTab] = useState('customers');
  const [customers, setCustomers] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refreshCustomers = useCallback(async () => setCustomers(await crm.customers()), []);
  const refreshDocuments = useCallback(async () => setDocuments(await crm.documents()), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [currentStatus, customerList, documentList] = await Promise.all([
        crm.status(), crm.customers(), crm.documents(),
      ]);
      setStatus(currentStatus);
      setCustomers(customerList);
      setDocuments(documentList);
    } catch (err) {
      setError({ type: 'error', text: errorMessage(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="crm-page">
      <div className="crm-row">
        <div>
          <h1 className="card-title">AI workspace</h1>
          <p className="card-subtitle">Manage customer information and find answers in your documents.</p>
        </div>
        {status && (
          <span className="crm-badge">
            {status.demo ? 'Offline demo mode' : `${status.provider} · ${status.chat_model}`}
          </span>
        )}
      </div>

      {status?.demo && (
        <div className="status-banner info crm-notice">
          Offline demo mode uses basic text matching to demonstrate these features. Configure an AI provider in the backend to enable AI-generated answers and semantic search.
        </div>
      )}

      <Notice notice={error} />
      {loading ? (
        <div className="route-loader" role="status">
          <span className="spinner" aria-hidden="true" />
          <span className="loading-label">Loading your workspace…</span>
        </div>
      ) : error ? (
        <div className="crm-actions"><Button onClick={load}>Retry</Button></div>
      ) : (
        <>
          <div className="crm-tabs" role="tablist" aria-label="AI workspace sections">
            {TABS.map(([id, label]) => (
              <button
                key={id}
                id={`tab-${id}`}
                type="button"
                role="tab"
                aria-selected={tab === id}
                aria-controls={`panel-${id}`}
                className={`btn ${tab === id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div id="panel-customers" role="tabpanel" aria-labelledby="tab-customers" hidden={tab !== 'customers'}>
            <CustomersPanel customers={customers} refreshCustomers={refreshCustomers} />
          </div>
          <div id="panel-assistant" role="tabpanel" aria-labelledby="tab-assistant" hidden={tab !== 'assistant'}>
            <AssistantPanel />
          </div>
          <div id="panel-documents" role="tabpanel" aria-labelledby="tab-documents" hidden={tab !== 'documents'}>
            <DocumentsPanel documents={documents} refreshDocuments={refreshDocuments} />
          </div>
        </>
      )}
    </div>
  );
}
