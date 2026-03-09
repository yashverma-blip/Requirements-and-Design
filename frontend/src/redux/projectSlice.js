import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  // LocalStorage se user nikalenge taaki refresh par login na hate
  user: JSON.parse(localStorage.getItem('user')) || null, 
  token: localStorage.getItem('token') || null,
  
  projectId: null,
  projectName: null, // NAYA: Project ka naam save karne ke liye
  status: 'idle',
  analysisData: null,
  requirementsData: null
};

export const projectSlice = createSlice({
  name: 'project',
  initialState,
  reducers: {
    // --- AUTH REDUCERS ---
    loginSuccess: (state, action) => {
      state.user = { name: action.payload.user_name };
      state.token = action.payload.access_token;
      localStorage.setItem('token', action.payload.access_token);
      localStorage.setItem('user', JSON.stringify({ name: action.payload.user_name }));
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.projectId = null;
      state.projectName = null;
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    },
    
    // --- PROJECT REDUCERS ---
    setProject: (state, action) => {
      state.projectId = action.payload.id;
      state.projectName = action.payload.name; // Naam bhi set hoga
      state.status = action.payload.status;
    },
    setAnalysisData: (state, action) => {
      state.analysisData = action.payload;
    },
    setRequirementsData: (state, action) => {
      state.requirementsData = action.payload;
    },
    resetProject: (state) => {
      state.projectId = null;
      state.projectName = null;
      state.status = 'idle';
      state.analysisData = null;
      state.requirementsData = null;
    }
  },
});

export const { loginSuccess, logout, setProject, setAnalysisData, setRequirementsData, resetProject } = projectSlice.actions;
export default projectSlice.reducer;