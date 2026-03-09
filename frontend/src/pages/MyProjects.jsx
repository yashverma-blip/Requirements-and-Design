import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { getMyProjects } from '../services/api';
import { setProject } from '../redux/projectSlice';
import { Folder, ArrowRight, Plus, Loader2, X } from 'lucide-react';

const MyProjects = () => {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // --- MODAL STATES ---
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProjectData, setNewProjectData] = useState({ name: '', description: '' });

  const dispatch = useDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    getMyProjects().then(res => {
      if(res.status === 'success') setProjects(res.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const handleOpenProject = (project) => {
    dispatch(setProject({ id: project.id, name: project.project_name, status: project.status }));
    navigate(`/analysis?id=${project.id}`);
  };

  // --- MODAL CREATE BUTTON LOGIC ---
  const handleCreateProject = (e) => {
    e.preventDefault();
    if (!newProjectData.name) return;
    
    // Modal band karo
    setIsModalOpen(false);
    
    // User ko Upload page pe bhejo, aur sath me Name/Description hidden state me pass kar do
    navigate('/upload', { 
        state: { 
            projectName: newProjectData.name, 
            description: newProjectData.description 
        } 
    });
  };

  if (loading) return <div className="p-20 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600"/></div>;

  return (
    <div className="max-w-6xl mx-auto animate-in fade-in">
      <div className="flex justify-between items-end mb-8 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">My Projects</h1>
          <p className="text-slate-500 mt-1">Manage your analysis and design projects.</p>
        </div>
        
        {/* MODAL OPEN BUTTON */}
        <button onClick={() => setIsModalOpen(true)} className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg font-bold shadow-md hover:bg-blue-700 transition-colors">
          <Plus className="w-4 h-4 mr-2" /> New Project
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-300">
          <Folder className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-700">No projects yet</h3>
          <p className="text-slate-500 mb-6">Create your first project to start analyzing documents.</p>
          <button onClick={() => setIsModalOpen(true)} className="px-4 py-2 bg-slate-900 text-white rounded-lg font-bold hover:bg-slate-800 transition-colors">
            Create Project
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map(p => (
            <div key={p.id} onClick={() => handleOpenProject(p)} className="bg-white p-6 rounded-2xl border border-slate-200 hover:border-blue-400 hover:shadow-lg cursor-pointer transition-all group">
              <div className="flex justify-between items-start mb-4">
                <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                  <Folder className="w-5 h-5" />
                </div>
                <span className={`text-xs font-bold px-2 py-1 rounded-full ${p.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                  {p.status}
                </span>
              </div>
              <h3 className="font-bold text-slate-800 text-lg mb-1 truncate" title={p.project_name}>{p.project_name}</h3>
              <p className="text-xs text-slate-400 font-mono mb-4">{new Date(p.created_at).toLocaleDateString()}</p>
              
              <div className="flex items-center text-sm font-bold text-blue-600 mt-4 group-hover:translate-x-1 transition-transform">
                Open Project <ArrowRight className="w-4 h-4 ml-1" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* --- POPUP MODAL --- */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-slate-100">
              <h2 className="text-xl font-bold text-slate-800">Create New Project</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-1 rounded-md transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateProject} className="p-6">
              <div className="mb-4">
                <label className="block text-sm font-bold text-slate-700 mb-1">Project Name</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. Acme Corp CRM Migration"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none"
                  value={newProjectData.name}
                  onChange={(e) => setNewProjectData({...newProjectData, name: e.target.value})}
                />
              </div>
              
              <div className="mb-6">
                <label className="block text-sm font-bold text-slate-700 mb-1">Description <span className="text-slate-400 font-normal">(Optional)</span></label>
                <textarea 
                  rows="3"
                  placeholder="Briefly describe the project goals..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 outline-none resize-none"
                  value={newProjectData.description}
                  onChange={(e) => setNewProjectData({...newProjectData, description: e.target.value})}
                ></textarea>
              </div>

              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600 font-bold hover:bg-slate-100 rounded-lg transition-colors">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 shadow-md shadow-blue-200 transition-colors">
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyProjects;