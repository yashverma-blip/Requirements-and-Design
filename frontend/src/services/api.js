import axios from 'axios';

const API_URL = 'http://127.0.0.1:8000';

// === SMART INTERCEPTOR ===
// Yeh har API request me automatically JWT Token jod dega
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const getAvailableModels = async () => {
  const response = await axios.get(`${API_URL}/models`);
  return response.data;
};

// --- AUTH APIs ---
export const loginUser = async (credentials) => {
  const response = await axios.post(`${API_URL}/auth/login`, credentials);
  return response.data;
};

export const signupUser = async (userData) => {
  const response = await axios.post(`${API_URL}/auth/signup`, userData);
  return response.data;
};

// --- DASHBOARD API ---
export const getMyProjects = async () => {
  const response = await axios.get(`${API_URL}/my-projects`);
  return response.data;
};

// --- EXISTING APIs ---
export const uploadProjectFiles = async (formData) => {
  const response = await axios.post(`${API_URL}/upload`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const getProjectStatus = async (projectId) => {
  const response = await axios.get(`${API_URL}/project/${projectId}/status`);
  return response.data;
};

export const getAnalysisData = async (projectId) => {
  const response = await axios.get(`${API_URL}/project/${projectId}/analysis`);
  return response.data;
};

export const getRequirementsData = async (projectId) => {
  const response = await axios.get(`${API_URL}/project/${projectId}/requirements`);
  return response.data;
};

export const refineRequirementsCategory = async (projectId, formData) => {
  const response = await axios.post(`${API_URL}/project/${projectId}/requirements/refine`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const getDesignStories = async (projectId) => {
  const response = await axios.get(`${API_URL}/project/${projectId}/design/stories`);
  return response.data;
};

export const getDesignArchitecture = async (projectId) => {
  const response = await axios.get(`${API_URL}/project/${projectId}/design/architecture`);
  return response.data;
};