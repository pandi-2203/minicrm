import { useState } from 'react';
import { crm } from '../../services/crmService';
import { Button, JsonView, Notice, TextArea, useAction } from './Common';

const SUGGESTIONS = [
  'How many customers do I have?',
  'Show all customers',
  'Show high priority customers',
  'Search documents for the refund policy',
];

export default function AssistantPanel() {
  const [message, setMessage] = useState('');
  const [turns, setTurns] = useState([]);
  const { busy, notice, setNotice, run } = useAction();

  function send(value) {
    const content = value.trim();
    if (!content) {
      setNotice({ type: 'error', text: 'Enter a question for the assistant.' });
      return;
    }
    run('send', async () => {
      const history = turns.slice(-10).map(({ role, content: previous }) => ({
        role,
        content: previous.slice(0, 4000),
      }));
      const result = await crm.assistant(content, history);
      setTurns((prev) => [
        ...prev,
        { role: 'user', content },
        { role: 'assistant', content: result.answer, calls: result.tool_calls },
      ]);
      setMessage('');
    });
  }

  return (
    <section className="crm-card crm-stack">
      <div className="crm-row">
        <div>
          <h2 className="card-title">CRM assistant</h2>
          <p className="card-subtitle">Ask about your customers or documents. The assistant looks up your saved data using CRM functions.</p>
        </div>
        {turns.length > 0 && (
          <Button className="btn-secondary" disabled={Boolean(busy)} onClick={() => { setTurns([]); setNotice(null); }}>Clear conversation</Button>
        )}
      </div>

      <div className="crm-actions">
        {SUGGESTIONS.map((suggestion) => (
          <Button key={suggestion} className="btn-secondary" disabled={Boolean(busy)} onClick={() => send(suggestion)}>{suggestion}</Button>
        ))}
      </div>

      <div className="crm-stack" aria-live="polite">
        {turns.length === 0 && <p className="crm-text crm-muted">Start with a suggested question or write your own.</p>}
        {turns.map((turn, index) => (
          <article key={index} className={`crm-message ${turn.role === 'user' ? 'crm-message-user' : ''}`}>
            <h3 className="crm-subheading">{turn.role === 'user' ? 'You' : 'MiniCRM assistant'}</h3>
            <p className="crm-text">{turn.content}</p>
            {turn.calls?.length > 0 && (
              <div className="crm-stack">
                <div className="crm-tags">
                  {turn.calls.map((call, i) => <span className="crm-badge" key={i}>Function: {call.name}</span>)}
                </div>
                <JsonView label="View function calls and results" value={turn.calls} />
              </div>
            )}
          </article>
        ))}
      </div>

      <Notice notice={notice} />
      <form className="crm-stack" onSubmit={(event) => { event.preventDefault(); send(message); }}>
        <TextArea id="assistant-message" label="Your question" value={message} onChange={setMessage} rows={3} maxLength={2000} disabled={Boolean(busy)} />
        <div className="crm-actions">
          <Button type="submit" loading={busy === 'send'} loadingText="Thinking…" disabled={Boolean(busy)}>Send</Button>
        </div>
      </form>
    </section>
  );
}
