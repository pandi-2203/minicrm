import api from './api';

const base = '/api/crm';
const longRequest = { timeout: 180000 };

export function errorMessage(error) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length) {
    return detail.map((item) => {
      const field = (item.loc || []).filter((part) => part !== 'body').join('.');
      const message = (item.msg || 'Invalid value').replace(/^Value error, /, '');
      return field ? `${field}: ${message}` : message;
    }).join(' ');
  }
  if (error?.code === 'ECONNABORTED') return 'The request took too long. Please try again.';
  if (error?.request && !error?.response) return 'Unable to reach the server. Check that the backend is running.';
  return 'Something went wrong. Please try again.';
}

const get = async (path) => (await api.get(base + path)).data;
const post = async (path, data) => (await api.post(base + path, data, longRequest)).data;
const remove = async (path) => (await api.delete(base + path)).data;

export const crm = {
  status: () => get('/status'),
  customers: () => get('/customers'),
  documents: () => get('/documents'),
  extract: (text) => post('/extract', { text }),
  saveCustomer: (customer) => post('/customers', customer),
  deleteCustomer: (id) => remove(`/customers/${id}`),
  assistant: (message, history) => post('/assistant', { message, history }),
  addText: (title, content) => post('/documents/text', { title, content }),
  upload: (file) => {
    const data = new FormData();
    data.append('file', file);
    return api.post(`${base}/documents/upload`, data, {
      ...longRequest,
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((response) => response.data);
  },
  reindex: (id) => post(`/documents/${id}/reindex`),
  deleteDocument: (id) => remove(`/documents/${id}`),
  search: (data) => post('/search', data),
  ask: (data) => post('/ask', data),
};
