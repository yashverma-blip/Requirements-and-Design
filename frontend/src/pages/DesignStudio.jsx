import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { getDesignStories, getDesignArchitecture } from '../services/api';
import { 
  Layers, BookOpen, Network, Wand2, 
  ArrowRight, Trello, Plus, CheckCircle2, RefreshCw
} from 'lucide-react';

const DesignStudio = () => {
  const [activeTab, setActiveTab] = useState('stories');

  // Project ID fetch karne ke liye
  const { projectId: reduxProjectId } = useSelector((state) => state.project);
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('id') || reduxProjectId;

 
  const [stories, setStories] = useState([]);
  const [architecture, setArchitecture] = useState(null);

  
  const [loadingStories, setLoadingStories] = useState(false);
  const [loadingArch, setLoadingArch] = useState(false);



  // API Call on Component Mount (SEQUENTIAL FETCH TO PREVENT DB LOCKS)
  useEffect(() => {
    if (!projectId) return;

    const loadDesignDataSequentially = async () => {
        
        // 1. Fetch Stories
        setLoadingStories(true);
        try {
            const storiesRes = await getDesignStories(projectId);
            if (storiesRes.status === 'success') {
                const safeStories = Array.isArray(storiesRes.data) ? storiesRes.data : (storiesRes.data?.stories || storiesRes.data?.user_stories || []);
                setStories(safeStories);
            }
        } catch (err) {
            console.error("Stories Error:", err);
        } finally {
            setLoadingStories(false);
        }

        // 2. Fetch Architecture
        setLoadingArch(true);
        try {
            const archRes = await getDesignArchitecture(projectId);
            if (archRes.status === 'success') {
                setArchitecture(archRes.data);
            }
        } catch (err) {
            console.error("Arch Error:", err);
        } finally {
            setLoadingArch(false);
        }
    };

    loadDesignDataSequentially();

  }, [projectId]);

  if (!projectId) return <div className="p-10 text-center text-slate-500">Please upload a project first.</div>;

  return (
    <div className="min-h-screen bg-slate-50/50 p-8 font-sans text-slate-900">
      
      <div className="max-w-6xl mx-auto mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
                <h1 className="text-3xl font-bold text-slate-900">Design Studio</h1>
                <p className="text-slate-500 text-sm mt-1">Transform requirements into Epics, Stories, and Architecture.</p>
            </div>
            {/* Action Buttons */}
            {activeTab === 'stories' && stories.length > 0 && (
                <button className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 transition-colors shadow-sm shadow-blue-200">
                    <Trello className="w-4 h-4 mr-2" /> Migrate to Jira
                </button>
            )}
        </div>

        {/* Tab Bar */}
        <div className="mt-8 bg-slate-200/50 p-1.5 rounded-2xl flex w-full max-w-3xl">
            <button onClick={() => setActiveTab('stories')} className={`flex-1 flex justify-center items-center py-2.5 text-sm font-bold rounded-xl transition-all ${activeTab === 'stories' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:text-slate-900'}`}>User Stories</button>
            <button onClick={() => setActiveTab('architectures')} className={`flex-1 flex justify-center items-center py-2.5 text-sm font-bold rounded-xl transition-all ${activeTab === 'architectures' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:text-slate-900'}`}>Architectures</button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto">
        
        

        {/* === USER STORIES TAB === */}
        {activeTab === 'stories' && (
            <div className="animate-in fade-in duration-300">
                <div className="bg-slate-100/50 p-6 rounded-2xl border border-slate-200">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="font-bold text-slate-800 text-lg flex items-center">Generated User Stories <span className="ml-3 bg-white px-2.5 py-0.5 rounded-full text-sm border shadow-sm text-blue-600">{stories.length}</span></h3>
                    </div>
                    
                    {loadingStories ? (
                        <div className="text-center py-10"><RefreshCw className="w-8 h-8 text-purple-500 animate-spin mx-auto mb-4" /><p className="text-slate-500">AI is drafting actionable User Stories...</p></div>
                    ) : !Array.isArray(stories) || stories.length === 0 ? (
                         <div className="col-span-3 text-center py-10 text-slate-500">No stories found.</div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {stories.map((story, idx) => (
                                <div key={idx} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                                    <div className="flex justify-between items-center mb-3">
                                        <span className="text-xs font-mono text-blue-600 bg-blue-50 px-2 py-1 rounded border border-blue-100">{story.id}</span>
                                        <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded">{story.points} pts</span>
                                    </div>
                                    <p className="text-sm font-bold text-slate-800 leading-snug">{story.title}</p>
                                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center text-xs text-slate-500"><Layers className="w-3.5 h-3.5 mr-1.5 text-blue-500" /> Belongs to {story.epic}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        )}

        {/* === ARCHITECTURES TAB === */}
        {activeTab === 'architectures' && (
            <div className="animate-in fade-in duration-300">
                {loadingArch ? (
                    <div className="text-center py-20"><RefreshCw className="w-8 h-8 text-teal-500 animate-spin mx-auto mb-4" /><p className="text-slate-500">AI is designing the System Architecture...</p></div>
                ) : architecture ? (
                    <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
                        <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center"><Network className="w-6 h-6 mr-3 text-teal-600"/> Recommended Architecture</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100"><h4 className="font-bold text-slate-700 mb-2">Frontend</h4><p className="text-slate-600 text-sm">{architecture.frontend}</p></div>
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100"><h4 className="font-bold text-slate-700 mb-2">Backend</h4><p className="text-slate-600 text-sm">{architecture.backend}</p></div>
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100"><h4 className="font-bold text-slate-700 mb-2">Database</h4><p className="text-slate-600 text-sm">{architecture.database}</p></div>
                        </div>
                        <div className="p-4 bg-teal-50/50 rounded-xl border border-teal-100">
                            <h4 className="font-bold text-teal-800 mb-2">Integrations</h4>
                            <div className="flex flex-wrap gap-2">
                                {architecture.integrations?.map((int, i) => <span key={i} className="px-3 py-1 bg-white text-teal-700 text-xs font-bold rounded-lg border border-teal-200">{int}</span>)}
                            </div>
                        </div>
                        <div className="mt-6 p-4 bg-slate-50 rounded-xl border border-slate-100"><h4 className="font-bold text-slate-700 mb-2">Data Flow Summary</h4><p className="text-slate-600 text-sm leading-relaxed">{architecture.flow_summary}</p></div>
                    </div>
                ) : (
                    <div className="text-center py-20 text-slate-500">No Architecture data found.</div>
                )}
            </div>
        )}

      </div>
    </div>
  );
};

export default DesignStudio;