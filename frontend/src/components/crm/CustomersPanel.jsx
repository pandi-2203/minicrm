import { useState } from 'react';
import InputField from '../InputField';
import { crm } from '../../services/crmService';
import { Button, JsonView, Notice, TextArea, useAction } from './Common';

const SAMPLE = `Name: Priya Sharma
Email: priya@example.com
Phone: +919876543210
Company: Acme Solutions
Priya is interested in the enterprise CRM plan and needs a demo urgently.
Next action: Schedule a product demo on Friday.`;

export default function CustomersPanel({ customers, refreshCustomers }) {
  const [text, setText] = useState('');
  const [draft, setDraft] = useState(null);
  const [filter, setFilter] = useState('');
  const { busy, notice, setNotice, run } = useAction();

  const extract = (event) => {
    event.preventDefault();
    if (!text.trim()) {
      setNotice({ type: 'error', text: 'Enter a customer note first.' });
      return;
    }
    run('extract', async () => {
      const result = await crm.extract(text.trim());
      setDraft(result.customer);
    });
  };

  const save = (event) => {
    event.preventDefault();
    run('save', async () => {
      await crm.saveCustomer(draft);
      setDraft(null);
      setText('');
      await refreshCustomers();
    }, 'Customer saved.');
  };

  const remove = (customer) => {
    if (!window.confirm(`Delete ${customer.name}?`)) return;
    run(`delete-${customer.id}`, async () => {
      await crm.deleteCustomer(customer.id);
      await refreshCustomers();
    }, 'Customer deleted.');
  };

  const update = (key, value) => setDraft((prev) => ({ ...prev, [key]: value }));
  const visible = customers.filter((customer) =>
    [customer.name, customer.email, customer.company, customer.status, customer.priority]
      .join(' ').toLowerCase().includes(filter.trim().toLowerCase())
  );

  return (
    <div className="crm-grid">
      <section className="crm-card crm-stack">
        <div>
          <h2 className="card-title">Extract customer details</h2>
          <p className="card-subtitle">Turn a customer email or meeting note into structured information, then review and save it.</p>
        </div>
        <Notice notice={notice} />
        <form className="crm-stack" onSubmit={extract}>
          <TextArea
            id="customer-note"
            label="Customer note"
            value={text}
            onChange={setText}
            rows={8}
            maxLength={12000}
            disabled={Boolean(busy)}
            placeholder="Paste a customer email, call summary, or meeting note…"
          />
          <div className="crm-actions">
            <Button type="submit" loading={busy === 'extract'} loadingText="Extracting…" disabled={Boolean(busy)}>Extract details</Button>
            <Button className="btn-secondary" onClick={() => setText(SAMPLE)} disabled={Boolean(busy)}>Use sample note</Button>
          </div>
        </form>

        {draft && (
          <form className="crm-stack crm-divider" onSubmit={save}>
            <h3 className="crm-subheading">Review extracted details</h3>
            <div className="crm-fields">
              {[
                ['name', 'Full Name', 'text', 255],
                ['email', 'Email Address', 'email', 255],
                ['phone', 'Phone Number', 'tel', 50],
                ['company', 'Company', 'text', 255],
              ].map(([key, label, type, maxLength]) => (
                <InputField
                  key={key}
                  id={`customer-${key}`}
                  name={key}
                  label={label}
                  type={type}
                  value={draft[key]}
                  required={key === 'name'}
                  disabled={Boolean(busy)}
                  onChange={(event) => update(key, event.target.value.slice(0, maxLength))}
                />
              ))}
              <div className="field-group">
                <label className="field-label" htmlFor="customer-status">Status</label>
                <select id="customer-status" className="field-input" value={draft.status} disabled={Boolean(busy)} onChange={(e) => update('status', e.target.value)}>
                  {['lead', 'prospect', 'customer', 'inactive'].map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="customer-priority">Priority</label>
                <select id="customer-priority" className="field-input" value={draft.priority} disabled={Boolean(busy)} onChange={(e) => update('priority', e.target.value)}>
                  {['low', 'medium', 'high'].map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
            </div>
            <TextArea id="customer-summary" label="Summary" value={draft.summary} onChange={(v) => update('summary', v)} rows={3} maxLength={4000} disabled={Boolean(busy)} />
            <TextArea id="customer-next" label="Next action" value={draft.next_action} onChange={(v) => update('next_action', v)} rows={2} maxLength={2000} disabled={Boolean(busy)} />
            <JsonView label="View structured JSON" value={draft} />
            <div className="crm-actions">
              <Button type="submit" loading={busy === 'save'} loadingText="Saving…" disabled={Boolean(busy)}>Save customer</Button>
              <Button className="btn-secondary" onClick={() => setDraft(null)} disabled={Boolean(busy)}>Discard</Button>
            </div>
          </form>
        )}
      </section>

      <section className="crm-card crm-stack">
        <div className="crm-row">
          <h2 className="card-title crm-no-margin">Customers</h2>
          <span className="crm-badge">{customers.length} saved</span>
        </div>
        <InputField id="customer-filter" name="filter" label="Filter customers" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Name, company, status…" />
        {visible.length === 0 && (
          <p className="crm-text crm-muted">{customers.length ? 'No customers match your filter.' : 'No customers yet. Extract and save your first customer note.'}</p>
        )}
        {visible.map((customer) => (
          <article className="crm-item" key={customer.id}>
            <div className="crm-row">
              <h3 className="crm-subheading">{customer.name}</h3>
              <span className="crm-meta">#{customer.id}</span>
            </div>
            <div className="crm-tags">
              <span className="crm-badge">{customer.status}</span>
              <span className="crm-badge">{customer.priority} priority</span>
            </div>
            <p className="crm-text">{[customer.company, customer.email, customer.phone].filter(Boolean).join(' · ')}</p>
            {customer.summary && <p className="crm-text">{customer.summary}</p>}
            {customer.next_action && <p className="crm-text"><strong>Next action:</strong> {customer.next_action}</p>}
            <div className="crm-actions">
              <Button className="btn-secondary" loading={busy === `delete-${customer.id}`} loadingText="Deleting…" disabled={Boolean(busy)} onClick={() => remove(customer)}>Delete</Button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
