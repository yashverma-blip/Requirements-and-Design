import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import Navbar from './components/Navbar';
import Auth from './pages/Auth';
import MyProjects from './pages/MyProjects'; // <-- NAYA IMPORT
import Upload from './pages/Upload';
import Analysis from './pages/Analysis';
import Requirements from './pages/Requirements';
import DesignStudio from './pages/DesignStudio';

const PrivateRoute = ({ children }) => {
  const { token } = useSelector((state) => state.project);
  return token ? children : <Navigate to="/" replace />;
};

function App() {
  const { token } = useSelector((state) => state.project);

  return (
    <Router>
      <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
        <Navbar />
        <main className={token ? "container mx-auto px-4 py-8" : ""}> 
          <Routes>
            {/* Login hone par /my-projects par bhejein */}
            <Route path="/" element={token ? <Navigate to="/my-projects" replace /> : <Auth />} />
            
            {/* Naya route */}
            <Route path="/my-projects" element={<PrivateRoute><MyProjects /></PrivateRoute>} />
            
            <Route path="/upload" element={<PrivateRoute><Upload /></PrivateRoute>} />
            <Route path="/analysis" element={<PrivateRoute><Analysis /></PrivateRoute>} />
            <Route path="/requirements" element={<PrivateRoute><Requirements /></PrivateRoute>} />
            <Route path="/design" element={<PrivateRoute><DesignStudio /></PrivateRoute>} />
            
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;