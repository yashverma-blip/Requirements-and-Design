import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { setRequirementsData } from '../redux/projectSlice';

import { getRequirementsData, refineRequirementsCategory } from '../services/api';
import { 
  Search, Filter, CheckCircle2, Clock, Shield, Zap, 
  Server, FileCode, Cpu, FolderOpen, RefreshCw, Wand2,
  Paperclip, Send, X 
} from 'lucide-react';

const Requirements = () => {
  const dispatch = useDispatch();
  
  const { requirementsData, projectId: reduxProjectId } = useSelector((state) => state.project);
  const [searchParams] = useSearchParams();
  const urlProjectId = searchParams.get('id');
  const projectId = urlProjectId || reduxProjectId;

  const [activeTab, setActiveTab] = useState('functional');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(!requirementsData);

  // Overlay States
  const [activeRefineCategory, setActiveRefineCategory] = useState(null); 
  const [refinePrompt, setRefinePrompt] = useState(""); 
  const [refineFile, setRefineFile] = useState(null); 
  const [isRefining, setIsRefining] = useState(false); 

  const executeRefine = async (category) => {
    setIsRefining(true);
    try {
        const formData = new FormData();
        formData.append('category', category);
        formData.append('prompt', refinePrompt);
        if (refineFile) {
            formData.append('file', refineFile);
        }
        
        const response = await refineRequirementsCategory(projectId, formData);
        
        if (response.status === 'success') {
            // response.data ab SIRF ek array hai (e.g. Operations ki naye requirements)
            const refinedArray = response.data;
            
            // 1. Redux state ki Deep Copy banao taaki direct mutation na ho
            const updatedRequirements = JSON.parse(JSON.stringify(requirementsData));
            
            // 2. Specific category ko naye array se replace karo
            if (!updatedRequirements.functional) updatedRequirements.functional = {};
            updatedRequirements.functional[category] = refinedArray;
            
            // 3. Poore updated object ko wapas Redux mein daal do
            dispatch(setRequirementsData(updatedRequirements));
            
            // Overlay band karo
            setActiveRefineCategory(null);
            setRefinePrompt("");
            setRefineFile(null);
        } else {
             alert(response.message || "Failed to refine.");
        }
    } catch (error) {
        console.error("Failed to refine:", error);
        alert("Failed to refine category. Please try again.");
    } finally {
        setIsRefining(false);
    }
  };

  useEffect(() => {
    if (!projectId) return;

    if (requirementsData) {
        setLoading(false);
        return;
    }

    const fetchReqs = async () => {
        setLoading(true);
        try {
            const res = await getRequirementsData(projectId);
            if(res.status === 'completed') {
                dispatch(setRequirementsData(res.data));
            }
        } catch(e) { console.error("Req API Failed:", e); }
        finally { setLoading(false); }
    };
    
    fetchReqs();
  }, [projectId, requirementsData, dispatch]);

  // --- DATA MAPPING LOGIC ---
  const rawFunctional = requirementsData?.functional || requirementsData || {};
  const functionalGroups = {};
  Object.keys(rawFunctional).forEach(key => {
      if (key !== 'non_functional' && Array.isArray(rawFunctional[key])) {
          functionalGroups[key] = rawFunctional[key];
      }
  });

  const nonFunctionalReqs = requirementsData?.non_functional || [];

  // --- Filter Logic for Functional ---
  const filteredFunctionalGroups = {};
  if (Object.keys(functionalGroups).length > 0) {
      Object.keys(functionalGroups).forEach(category => {
          const items = functionalGroups[category];
          if (Array.isArray(items)) {
              // --- THE FIX: Safe string checking ---
              const matches = items.filter(item => {
                  const safeTitle = (item.title || item.name || "").toLowerCase();
                  const safeDesc = (item.description || item.desc || "").toLowerCase();
                  const safeQuery = (searchQuery || "").toLowerCase();
                  
                  return safeTitle.includes(safeQuery) || safeDesc.includes(safeQuery);
              });
              
              if (matches.length > 0) {
                  filteredFunctionalGroups[category] = matches;
              }
          }
      });
  }

  const getNfrIcon = (category) => {
      const cat = category.toLowerCase();
      if (cat.includes('security')) return Shield;
      if (cat.includes('performance') || cat.includes('latency')) return Zap;
      if (cat.includes('availability') || cat.includes('uptime')) return Clock;
      if (cat.includes('hosting') || cat.includes('cloud')) return Server;
      return Cpu;
  };

  if (!projectId) return <div className="p-10 text-center text-slate-500">Please upload a project first.</div>;

return (
    <div className="min-h-screen bg-slate-50/50 p-8 font-sans text-slate-900">
      
      {/* Header & Tabs */}
      <div className="max-w-6xl mx-auto mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
                <h1 className="text-2xl font-bold text-slate-800">Requirements Matrix</h1>
                <p className="text-slate-500 text-sm">Project ID: <span className="font-mono">{projectId.split('-')[0]}...</span></p>
            </div>
            
            <div className="flex items-center space-x-3 bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
                <Search className="w-4 h-4 text-slate-400 ml-2" />
                <input 
                    type="text" 
                    placeholder="Search requirements..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-2 pr-4 py-2 text-sm bg-transparent border-none focus:outline-none w-48"
                />
            </div>
        </div>

        <div className="mt-6 flex space-x-1 bg-slate-200/50 p-1 rounded-xl w-fit">
            <button onClick={() => setActiveTab('functional')} className={`flex items-center px-6 py-2.5 text-sm font-semibold rounded-lg transition-all ${activeTab === 'functional' ? 'bg-white text-blue-600 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-700'}`}>
                <FileCode className="w-4 h-4 mr-2" /> Functional
            </button>
            <button onClick={() => setActiveTab('non-functional')} className={`flex items-center px-6 py-2.5 text-sm font-semibold rounded-lg transition-all ${activeTab === 'non-functional' ? 'bg-white text-purple-600 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-700'}`}>
                <Cpu className="w-4 h-4 mr-2" /> Non-Functional
            </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto">
        {loading ? (
             <div className="text-center py-20">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-4 text-slate-500">Extracting requirements from SOW...</p>
             </div>
        ) : (
            <>
                {/* === FUNCTIONAL TAB === */}
                {activeTab === 'functional' && (
                  <div className="space-y-6 animate-in fade-in">
                    {Object.keys(filteredFunctionalGroups).length === 0 && (
                        <div className="p-8 text-center text-slate-500 bg-white rounded-xl border border-slate-200">No functional requirements found matching your search.</div>
                    )}
                    {Object.keys(filteredFunctionalGroups).map((category, idx) => (
                        <div key={idx} className="relative bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                                                        
                            {/* --- THE NEW GLASSMORPHISM OVERLAY --- */}
                            {activeRefineCategory === category && (
                                <div className="absolute inset-0 bg-slate-100/80 backdrop-blur-[2px] z-10 flex flex-col items-center justify-center p-6 animate-in fade-in zoom-in-95 duration-200">
                                    <div className="bg-white shadow-2xl border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden flex flex-col">
                                        
                                        {/* Overlay Header */}
                                        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
                                            <h3 className="text-sm font-bold text-slate-800 flex items-center">
                                                <Wand2 className="w-4 h-4 mr-2 text-blue-600" />
                                                Refining: {category}
                                            </h3>
                                            <button
                                                onClick={() => { setActiveRefineCategory(null); setRefineFile(null); setRefinePrompt(""); }}
                                                className="text-slate-400 hover:text-slate-600"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                        {/* Input Area */}
                                        <div className="p-4 bg-white relative">
                                            <textarea
                                                placeholder="Add specific instructions... (e.g., 'Make sure to include SOC2 compliance details')"
                                                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none"
                                                rows={3}
                                                value={refinePrompt}
                                                onChange={(e) => setRefinePrompt(e.target.value)}
                                                disabled={isRefining}
                                            ></textarea>
                                            {/* Bottom Tools (Attachment & Submit) */}
                                            <div className="flex items-center justify-between mt-3">
                                                <div className="flex items-center gap-3">
                                                    {/* File Attachment Label */}
                                                    <label className={`cursor-pointer flex items-center gap-1.5 text-sm transition-colors ${refineFile ? 'text-blue-600 font-medium' : 'text-slate-500 hover:text-blue-600'}`}>
                                                        <Paperclip className="w-4 h-4" />
                                                        <span>{refineFile ? 'Attached' : 'Attach context'}</span>
                                                        <input
                                                            type="file"
                                                            className="hidden"
                                                            onChange={(e) => setRefineFile(e.target.files[0])}
                                                            disabled={isRefining}
                                                        />
                                                    </label>
                                                    
                                                    {/* Show attached file name */}
                                                    {refineFile && (
                                                        <span className="text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded-md flex items-center max-w-[150px] truncate">
                                                            {refineFile.name}
                                                            <X className="w-3 h-3 ml-2 cursor-pointer hover:text-red-500" onClick={(e) => { e.preventDefault(); setRefineFile(null); }} />
                                                        </span>
                                                    )}
                                                </div>
                                                <button
                                                    onClick={() => executeRefine(category)}
                                                    disabled={isRefining}
                                                    className="flex items-center bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white px-4 py-1.5 rounded-lg text-sm font-medium transition-colors"
                                                >
                                                    {isRefining ? (
                                                        <><RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Generating...</>
                                                    ) : (
                                                        <><Send className="w-4 h-4 mr-2" /> Generate</>
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                            {/* --- END OVERLAY --- */}

                            {/* --- UPDATED HEADER WITH REFINE BUTTON --- */}
                            <div className="p-4 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
                                <div className="flex items-center space-x-3">
                                    <div className="p-2 bg-blue-100 text-blue-600 rounded-lg"><FolderOpen className="w-4 h-4" /></div>
                                    <h2 className="text-md font-bold text-slate-800">{category}</h2>
                                    <span className="bg-slate-200 text-slate-600 text-xs font-bold px-2 py-0.5 rounded-full">
                                        {filteredFunctionalGroups[category].length}
                                    </span>
                                </div>
                                
                                {/* YAHAN THI GALTI: Ab ye 'handleRefine' ki jagah overlay open karega */}
                                <button 
                                    onClick={() => {
                                        setActiveRefineCategory(category);
                                        setRefinePrompt("");
                                        setRefineFile(null);
                                    }}
                                    className="flex items-center text-sm px-3 py-1.5 bg-white border border-blue-200 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors"
                                >
                                    <Wand2 className="w-4 h-4 mr-2" /> Refine
                                </button>
                            </div>
                            
                            <div className="divide-y divide-slate-100">
                                {filteredFunctionalGroups[category].map((req, rIdx) => (
                                    <div key={rIdx} className="p-5 hover:bg-blue-50/30 flex items-start space-x-4">
                                        <CheckCircle2 className="w-5 h-5 text-green-500 mt-1" />
                                        <div>
                                            <div className="flex items-center gap-2 mb-1">
                                                <h3 className="text-sm font-bold text-slate-900">{req.title}</h3>
                                                <span className="text-xs font-mono text-slate-400 bg-slate-50 px-2 rounded border">{req.id}</span>
                                            </div>
                                            <p className="text-sm text-slate-600">{req.description}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                  </div>
                )}

                {/* === NON-FUNCTIONAL TAB === */}
                {activeTab === 'non-functional' && (
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in">
                       {nonFunctionalReqs.length === 0 && (
                           <div className="col-span-2 p-10 text-center bg-white rounded-xl border border-dashed border-slate-300 text-slate-500">
                               No Non-Functional requirements found in SOW.
                           </div>
                       )}
                       
                       {nonFunctionalReqs.map((nfr, idx) => {
                          const Icon = getNfrIcon(nfr.category || "General");
                          return (
                            <div key={idx} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow">
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center">
                                        <div className="p-2 bg-purple-50 text-purple-600 rounded-lg mr-3">
                                            <Icon className="w-5 h-5"/>
                                        </div>
                                        <h3 className="font-bold text-slate-800">{nfr.category}</h3>
                                    </div>
                                    <span className="text-xs font-mono text-slate-400">{nfr.id}</span>
                                </div>
                                <h4 className="text-slate-900 font-medium mb-2">{nfr.title}</h4>
                                <p className="text-sm text-slate-600 leading-relaxed">{nfr.description}</p>
                            </div>
                          );
                       })}
                   </div>
                )}
            </>
        )}
      </div>
    </div>
  );
};

export default Requirements;