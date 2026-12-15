import api from './api';

export async function registerUser({
  name,
  email,
  mobile_number,
  password,
  confirm_password,
}) {
  const response = await api.post('/api/auth/register', {
    name,
    email,
    mobile_number,
    password,
    confirm_password,
  });
  return response.data;
}

export async function loginUser({ email, password, remember_me }) {
  const response = await api.post('/api/auth/login', {
    email,
    password,
    remember_me,
  });
  return response.data;
}

export async function getCurrentUser() {
  const response = await api.get('/api/auth/me');
  return response.data;
}

export async function logoutUser() {
  const response = await api.post('/api/auth/logout');
  return response.data;
}
