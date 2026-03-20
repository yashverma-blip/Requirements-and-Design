import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { setRequirementsData } from '../redux/projectSlice';

import { getRequirementsData, refineRequirementsCategory } from '../services/api';
import { 
  Search, CheckCircle2, Clock, Shield, Zap, 
  Server, FileCode, Cpu, FolderOpen, RefreshCw, Wand2,
  Paperclip, Send, X, Layers, ListChecks, ShieldAlert, AlertTriangle, Plus,
  ChevronRight, Lock, FileText, CheckCircle, Trash2, ArrowRight, ArrowLeft, CheckSquare
} from 'lucide-react';

const Requirements = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  
  const { requirementsData, projectId: reduxProjectId } = useSelector((state) => state.project);
  const [searchParams] = useSearchParams();
  const urlProjectId = searchParams.get('id');
  const projectId = urlProjectId || reduxProjectId;

  const [activeTab, setActiveTab] = useState('functional'); 
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(!requirementsData);

  // --- STAGE VIEW FILTER ---
  const [currentStageView, setCurrentStageView] = useState('Draft'); 
  const [selectedIds, setSelectedIds] = useState([]);

  // Refine Overlay States 
  const [activeRefineCategory, setActiveRefineCategory] = useState(null); 
  const [refinePrompt, setRefinePrompt] = useState(""); 
  const [refineFile, setRefineFile] = useState(null); 
  const [isRefining, setIsRefining] = useState(false); 

  // Add Manual Item States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addFormData, setAddFormData] = useState({});
  const [targetScrollId, setTargetScrollId] = useState(null);

  // --- DATA EXTRACTION & NORMALIZATION ---
  const reqData = requirementsData || {};
  const isAgile = Array.isArray(reqData.epics); 
  const rawFunctional = reqData.functional || {};
  const nonFunctionalReqs = reqData.non_functional || [];
  
  const assumptions = (reqData.assumptions || []).map((item, idx) => 
      typeof item === 'string' ? { id: `assumption-${idx}`, text: item, status: 'Draft' } : item
  );
  const outOfScope = (reqData.out_of_scope || []).map((item, idx) => 
      typeof item === 'string' ? { id: `outofscope-${idx}`, text: item, status: 'Draft' } : item
  );

  const isVModel = !isAgile && Object.values(rawFunctional).some(arr => arr.some(req => req.validation_test));

  // --- VIEW FILTERING (The Magic) ---
  const filteredFunctionalGroups = {};
  if (!isAgile && Object.keys(rawFunctional).length > 0) {
      Object.keys(rawFunctional).forEach(category => {
          const items = rawFunctional[category].filter(item => (item.status || 'Draft') === currentStageView);
          if (items.length > 0) {
              const matches = items.filter(item => {
                  const safeTitle = (item.title || item.name || "").toLowerCase();
                  const safeDesc = (item.description || item.desc || "").toLowerCase();
                  const safeQuery = (searchQuery || "").toLowerCase();
                  return safeTitle.includes(safeQuery) || safeDesc.includes(safeQuery);
              });
              if (matches.length > 0) filteredFunctionalGroups[category] = matches;
          }
      });
  }

  const filteredEpics = isAgile ? (reqData.epics || [])
      .filter(epic => (epic.status || 'Draft') === currentStageView)
      .map(epic => {
          const safeQuery = (searchQuery || "").toLowerCase();
          const epicMatches = (epic.title || "").toLowerCase().includes(safeQuery) || 
                              (epic.description || "").toLowerCase().includes(safeQuery);
          
          const matchedStories = (epic.stories || []).filter(story => 
              (story.title || "").toLowerCase().includes(safeQuery) || 
              (story.acceptance_criteria || []).join(' ').toLowerCase().includes(safeQuery)
          );

          if (epicMatches || matchedStories.length > 0) {
              return { ...epic, stories: epicMatches && matchedStories.length === 0 ? epic.stories : matchedStories };
          }
          return null;
      }).filter(Boolean) : [];

  const visibleNfrs = nonFunctionalReqs.filter(nfr => (nfr.status || 'Draft') === currentStageView);
  const visibleAssumptions = assumptions.filter(a => (a.status || 'Draft') === currentStageView);
  const visibleOutOfScope = outOfScope.filter(o => (o.status || 'Draft') === currentStageView);


  // --- SELECT ALL LOGIC ---
  let allVisibleIds = [];
  if (activeTab === 'functional') {
      if (isAgile) allVisibleIds = filteredEpics.map(e => e.id);
      else allVisibleIds = Object.values(filteredFunctionalGroups).flat().map(r => r.id);
  } else if (activeTab === 'non-functional') {
      allVisibleIds = visibleNfrs.map(n => n.id);
  } else if (activeTab === 'assumptions') {
      allVisibleIds = visibleAssumptions.map(a => a.id);
  } else if (activeTab === 'out-of-scope') {
      allVisibleIds = visibleOutOfScope.map(o => o.id);
  }

  const isAllSelected = allVisibleIds.length > 0 && allVisibleIds.every(id => selectedIds.includes(id));

  const handleSelectAll = () => {
      if (!isAllSelected) {
          const newSelections = new Set([...selectedIds, ...allVisibleIds]);
          setSelectedIds(Array.from(newSelections));
      }
  };

  // --- SELECTION & PIPELINE LOGIC ---
  const toggleSelection = (id) => {
      setSelectedIds(prev => 
          prev.includes(id) ? prev.filter(itemId => itemId !== id) : [...prev, id]
      );
  };

  const changeStatusOfSelected = (newStatus) => {
      const updatedData = JSON.parse(JSON.stringify(reqData));

      if (updatedData.epics) {
          updatedData.epics.forEach(epic => { if (selectedIds.includes(epic.id)) epic.status = newStatus; });
      }
      if (updatedData.functional) {
          Object.keys(updatedData.functional).forEach(cat => {
              updatedData.functional[cat].forEach(req => { if (selectedIds.includes(req.id)) req.status = newStatus; });
          });
      }
      if (updatedData.non_functional) {
          updatedData.non_functional.forEach(nfr => { if (selectedIds.includes(nfr.id)) nfr.status = newStatus; });
      }
      if (updatedData.assumptions) {
          updatedData.assumptions = updatedData.assumptions.map((item, idx) => {
              const obj = typeof item === 'string' ? { id: `assumption-${idx}`, text: item, status: 'Draft' } : item;
              if (selectedIds.includes(obj.id)) obj.status = newStatus;
              return obj;
          });
      }
      if (updatedData.out_of_scope) {
          updatedData.out_of_scope = updatedData.out_of_scope.map((item, idx) => {
              const obj = typeof item === 'string' ? { id: `outofscope-${idx}`, text: item, status: 'Draft' } : item;
              if (selectedIds.includes(obj.id)) obj.status = newStatus;
              return obj;
          });
      }

      dispatch(setRequirementsData(updatedData));
      setSelectedIds([]); 
      setCurrentStageView(newStatus); 
  };

  const handleDeleteSelected = () => {
      if (!window.confirm(`Are you sure you want to delete ${selectedIds.length} items?`)) return;

      const updatedData = JSON.parse(JSON.stringify(reqData));

      if (updatedData.epics) updatedData.epics = updatedData.epics.filter(e => !selectedIds.includes(e.id));
      if (updatedData.functional) {
          Object.keys(updatedData.functional).forEach(cat => {
              updatedData.functional[cat] = updatedData.functional[cat].filter(r => !selectedIds.includes(r.id));
              if (updatedData.functional[cat].length === 0) delete updatedData.functional[cat];
          });
      }
      if (updatedData.non_functional) updatedData.non_functional = updatedData.non_functional.filter(n => !selectedIds.includes(n.id));
      if (updatedData.assumptions) {
          updatedData.assumptions = updatedData.assumptions.filter((item, idx) => {
              const obj = typeof item === 'string' ? { id: `assumption-${idx}` } : item;
              return !selectedIds.includes(obj.id);
          });
      }
      if (updatedData.out_of_scope) {
          updatedData.out_of_scope = updatedData.out_of_scope.filter((item, idx) => {
              const obj = typeof item === 'string' ? { id: `outofscope-${idx}` } : item;
              return !selectedIds.includes(obj.id);
          });
      }

      dispatch(setRequirementsData(updatedData));
      setSelectedIds([]);
  };

  // --- ADD MANUAL ITEM LOGIC ---
  const handleOpenAddModal = () => {
      const newId = `MANUAL-${Math.floor(Math.random() * 1000)}`;
      setAddFormData({
          id: newId,
          category: !isAgile && Object.keys(rawFunctional).length > 0 ? Object.keys(rawFunctional)[0] : 'General',
          title: '',
          description: '',
          priority: 'Medium',
          validation_test: '',
          text: '' 
      });
      setIsAddModalOpen(true);
  };

  const handleSaveNewItem = () => {
      const updatedData = JSON.parse(JSON.stringify(reqData));
      let scrollId = null;

      if (activeTab === 'functional') {
          if (isAgile) {
              if (!updatedData.epics) updatedData.epics = [];
              updatedData.epics.push({
                  id: addFormData.id, title: addFormData.title, description: addFormData.description,
                  stories: [], source_quote: "Manually added by user", status: currentStageView
              });
              scrollId = addFormData.id;
          } else {
              if (!updatedData.functional) updatedData.functional = {};
              const cat = addFormData.category || 'General';
              if (!updatedData.functional[cat]) updatedData.functional[cat] = [];
              
              const newItem = {
                  id: addFormData.id, title: addFormData.title, description: addFormData.description,
                  priority: addFormData.priority, source_quote: "Manually added by user", status: currentStageView
              };
              if (isVModel && addFormData.validation_test) newItem.validation_test = addFormData.validation_test;
              updatedData.functional[cat].push(newItem);
              scrollId = addFormData.id;
          }
      } else if (activeTab === 'non-functional') {
          if (!updatedData.non_functional) updatedData.non_functional = [];
          updatedData.non_functional.push({
              id: addFormData.id, category: addFormData.category, title: addFormData.title,
              description: addFormData.description, source_quote: "Manually added by user", status: currentStageView
          });
          scrollId = addFormData.id;
      } else if (activeTab === 'assumptions') {
          if (!updatedData.assumptions) updatedData.assumptions = [];
          if (addFormData.text && addFormData.text.trim()) {
              updatedData.assumptions.push({ id: addFormData.id, text: addFormData.text.trim(), status: currentStageView });
              scrollId = addFormData.id;
          }
      } else if (activeTab === 'out-of-scope') {
          if (!updatedData.out_of_scope) updatedData.out_of_scope = [];
          if (addFormData.text && addFormData.text.trim()) {
              updatedData.out_of_scope.push({ id: addFormData.id, text: addFormData.text.trim(), status: currentStageView });
              scrollId = addFormData.id;
          }
      }

      dispatch(setRequirementsData(updatedData));
      setIsAddModalOpen(false);
      setTargetScrollId(scrollId);
  };

  // --- API LOGIC ---
  const executeRefine = async (category) => {
    setIsRefining(true);
    try {
        const formData = new FormData();
        formData.append('category', category);
        formData.append('prompt', refinePrompt);
        if (refineFile) formData.append('file', refineFile);
        
        const response = await refineRequirementsCategory(projectId, formData);
        
        if (response.status === 'success') {
            const refinedArray = response.data.map(req => ({...req, status: 'Draft'}));
            const updatedRequirements = JSON.parse(JSON.stringify(requirementsData));
            if (!updatedRequirements.functional) updatedRequirements.functional = {};
            updatedRequirements.functional[category] = refinedArray;
            dispatch(setRequirementsData(updatedRequirements));
            setActiveRefineCategory(null);
            setRefinePrompt("");
            setRefineFile(null);
        } else {
             alert(response.message || "Failed to refine.");
        }
    } catch (error) {
        console.error("Failed to refine:", error);
    } finally {
        setIsRefining(false);
    }
  };

  useEffect(() => {
    if (!projectId) return;
    if (requirementsData) { setLoading(false); return; }
    const fetchReqs = async () => {
        setLoading(true);
        try {
            const res = await getRequirementsData(projectId);
            if(res.status === 'completed') dispatch(setRequirementsData(res.data));
        } catch(e) { console.error("Req API Failed:", e); }
        finally { setLoading(false); }
    };
    fetchReqs();
  }, [projectId, requirementsData, dispatch]);

  // --- AUTO-SCROLL EFFECT ---
  useEffect(() => {
      if (targetScrollId) {
          const timer = setTimeout(() => {
              const element = document.getElementById(targetScrollId);
              if (element) {
                  element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  element.classList.add('ring-2', 'ring-blue-500', 'ring-offset-2', 'transition-all', 'duration-500', 'rounded-lg');
                  setTimeout(() => element.classList.remove('ring-2', 'ring-blue-500', 'ring-offset-2'), 2000);
              }
              setTargetScrollId(null);
          }, 150); 
          return () => clearTimeout(timer);
      }
  }, [requirementsData, targetScrollId]);

  const getNfrIcon = (category) => {
      const cat = (category || "").toLowerCase();
      if (cat.includes('security')) return Shield;
      if (cat.includes('performance') || cat.includes('latency')) return Zap;
      if (cat.includes('availability') || cat.includes('uptime')) return Clock;
      if (cat.includes('hosting') || cat.includes('cloud')) return Server;
      return Cpu;
  };

  if (!projectId) return <div className="p-10 text-center text-slate-500">Please upload a project first.</div>;

  return (
    <div className="min-h-screen bg-slate-50/50 p-8 font-sans text-slate-900 relative">
      
      {/* === MANUAL ADD MODAL === */}
      {isAddModalOpen && (
         <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                  <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                      <h3 className="font-bold text-slate-800 flex items-center">
                          <Plus className="w-5 h-5 mr-2 text-blue-600" />
                          Add to {currentStageView} {activeTab === 'functional' ? (isAgile ? 'Epic' : 'Requirement') : activeTab === 'non-functional' ? 'NFR' : activeTab === 'assumptions' ? 'Assumption' : 'Out of Scope'}
                      </h3>
                      <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                          <X className="w-5 h-5" />
                      </button>
                  </div>
                  
                  <div className="p-6 space-y-4">
                      {(activeTab === 'assumptions' || activeTab === 'out-of-scope') ? (
                          <div>
                              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Description</label>
                              <textarea 
                                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" 
                                  rows={4} 
                                  placeholder={`Enter the new ${activeTab.replace('-', ' ')} item...`}
                                  value={addFormData.text || ''}
                                  onChange={(e) => setAddFormData({...addFormData, text: e.target.value})}
                              />
                          </div>
                      ) : (
                          <>
                              <div className="grid grid-cols-2 gap-4">
                                  <div>
                                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">ID</label>
                                      <input type="text" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={addFormData.id || ''} onChange={(e) => setAddFormData({...addFormData, id: e.target.value})} />
                                  </div>
                                  {(!isAgile || activeTab === 'non-functional') && (
                                      <div>
                                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Category Group</label>
                                          <input type="text" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={addFormData.category || ''} onChange={(e) => setAddFormData({...addFormData, category: e.target.value})} placeholder="e.g. Security, UI" />
                                      </div>
                                  )}
                              </div>
                              <div>
                                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Title</label>
                                  <input type="text" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm" value={addFormData.title || ''} onChange={(e) => setAddFormData({...addFormData, title: e.target.value})} placeholder="Enter title..." />
                              </div>
                              <div>
                                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Description</label>
                                  <textarea className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" rows={3} value={addFormData.description || ''} onChange={(e) => setAddFormData({...addFormData, description: e.target.value})} placeholder="Enter detailed description..."></textarea>
                              </div>
                              {isVModel && activeTab === 'functional' && (
                                  <div>
                                      <label className="block text-xs font-bold text-purple-600 uppercase tracking-wider mb-2">Validation Test Plan (V-Model)</label>
                                      <textarea className="w-full bg-purple-50 border border-purple-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-purple-500 focus:outline-none" rows={2} value={addFormData.validation_test || ''} onChange={(e) => setAddFormData({...addFormData, validation_test: e.target.value})} placeholder="How will this be verified?"></textarea>
                                  </div>
                              )}
                          </>
                      )}
                  </div>

                  <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
                      <button onClick={() => setIsAddModalOpen(false)} className="px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50">Cancel</button>
                      <button onClick={handleSaveNewItem} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-sm flex items-center">
                          Save Item
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* === STAGE FILTER BANNER === */}
      {!loading && (
        <div className="max-w-6xl mx-auto mb-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-2 flex flex-col md:flex-row items-center justify-between gap-4">
            
            <div className="flex items-center w-full md:w-auto p-1 bg-slate-100/50 rounded-xl">
                <button onClick={() => {setCurrentStageView('Draft'); setSelectedIds([]);}} className={`flex items-center px-6 py-2.5 rounded-lg text-sm font-bold transition-all ${currentStageView === 'Draft' ? 'bg-white text-blue-700 shadow-sm border border-slate-200' : 'text-slate-500 hover:text-slate-700'}`}>
                    <FileCode className="w-4 h-4 mr-2" /> Draft Stage
                </button>
                <button onClick={() => {setCurrentStageView('Approved'); setSelectedIds([]);}} className={`flex items-center px-6 py-2.5 rounded-lg text-sm font-bold transition-all ${currentStageView === 'Approved' ? 'bg-white text-amber-700 shadow-sm border border-slate-200' : 'text-slate-500 hover:text-slate-700'}`}>
                    <CheckCircle className="w-4 h-4 mr-2" /> Approved Stage
                </button>
                <button onClick={() => {setCurrentStageView('Finalized'); setSelectedIds([]);}} className={`flex items-center px-6 py-2.5 rounded-lg text-sm font-bold transition-all ${currentStageView === 'Finalized' ? 'bg-white text-green-700 shadow-sm border border-slate-200' : 'text-slate-500 hover:text-slate-700'}`}>
                    <Lock className="w-4 h-4 mr-2" /> Finalized Stage
                </button>
            </div>

            {/* Stage-Specific Global Actions */}
            <div className="flex items-center pr-2">
                {currentStageView === 'Finalized' && (
                    <div className="flex items-center gap-3">
                        <button onClick={() => alert("Document Generation Triggered!")} className="px-4 py-2 bg-white border border-slate-200 text-slate-700 hover:text-blue-600 hover:border-blue-200 text-sm font-medium rounded-lg transition-colors flex items-center">
                            <FileText className="w-4 h-4 mr-2 text-blue-500" /> Generate BRD
                        </button>
                        <button onClick={() => navigate(`/design?id=${projectId}`)} className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-lg shadow-sm transition-colors flex items-center">
                            Design Studio <ChevronRight className="w-4 h-4 ml-1" />
                        </button>
                    </div>
                )}
            </div>
        </div>
      )}

      {/* === HEADER AREA & BULK ACTIONS === */}
      <div className="max-w-6xl mx-auto mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
                <h1 className="text-2xl font-bold text-slate-800">
                    {isAgile ? "Agile Epic Backlog" : "Requirements Matrix"}
                </h1>
                <p className="text-slate-500 text-sm flex items-center mt-1">
                    Project ID: <span className="font-mono ml-1">{projectId?.split('-')[0]}...</span>
                    <span className="mx-2">•</span>
                    Showing: <span className="font-bold ml-1 text-slate-700">{currentStageView} Items</span>
                </p>
            </div>
            
            <div className="flex items-center space-x-3">
                <div className="flex items-center space-x-2 bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
                    <Search className="w-4 h-4 text-slate-400 ml-2" />
                    <input type="text" placeholder="Search view..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-2 pr-4 py-1.5 text-sm bg-transparent border-none focus:outline-none w-48"/>
                </div>
                
                {/* --- BULK ACTIONS TOOLBAR --- */}
                {!loading && (
                    <div className="flex items-center gap-2">

                        {/* --- SELECT ALL --- */}
                        {allVisibleIds.length > 0 && !isAllSelected && (
                            <button 
                                onClick={handleSelectAll} 
                                className="flex items-center text-sm font-medium text-slate-500 hover:text-slate-800 px-2 py-2 transition-colors mr-1"
                            >
                                <CheckSquare className="w-4 h-4 mr-1.5" />
                                Select All
                            </button>
                        )}
                        
                        {/* --- SELECTED COUNT BADGE --- */}
                        {selectedIds.length > 0 && (
                            <div className="bg-slate-800 text-white text-xs font-bold pl-3 pr-1 py-1.5 rounded-lg flex items-center shadow-sm">
                                <span>{selectedIds.length} Selected</span>
                                <button 
                                    onClick={() => setSelectedIds([])} 
                                    className="ml-2 p-1 hover:bg-slate-600 rounded-md transition-colors"
                                    title="Clear Selection (Undo)"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            </div>
                        )}

                        {/* Bulk Approvals (From Draft to Approved) */}
                        {selectedIds.length > 0 && currentStageView === 'Draft' && (
                            <button onClick={() => changeStatusOfSelected('Approved')} className="flex items-center bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 rounded-xl shadow-sm transition-colors font-medium text-sm animate-in fade-in">
                                Approve <ArrowRight className="w-4 h-4 ml-1.5" />
                            </button>
                        )}

                        {/* Bulk Reversions & Finalization (From Approved) */}
                        {selectedIds.length > 0 && currentStageView === 'Approved' && (
                            <>
                                <button onClick={() => changeStatusOfSelected('Draft')} className="flex items-center bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 px-4 py-2 rounded-xl transition-colors font-medium text-sm animate-in fade-in">
                                    <ArrowLeft className="w-4 h-4 mr-1.5" /> Revert 
                                </button>
                                <button onClick={() => changeStatusOfSelected('Finalized')} className="flex items-center bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl shadow-sm transition-colors font-medium text-sm animate-in fade-in">
                                    Finalize <Lock className="w-4 h-4 ml-1.5" />
                                </button>
                            </>
                        )}

                        {/* Bulk Reversions (From Finalized) */}
                        {selectedIds.length > 0 && currentStageView === 'Finalized' && (
                            <button onClick={() => changeStatusOfSelected('Approved')} className="flex items-center bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 px-4 py-2 rounded-xl transition-colors font-medium text-sm animate-in fade-in">
                                <ArrowLeft className="w-4 h-4 mr-1.5" /> Unfinalize
                            </button>
                        )}

                        {/* Delete (Only allowed in Draft) */}
                        {selectedIds.length > 0 && currentStageView === 'Draft' && (
                            <button onClick={handleDeleteSelected} className="flex items-center bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 px-3 py-2 rounded-xl transition-colors font-medium text-sm animate-in fade-in">
                                <Trash2 className="w-4 h-4" />
                            </button>
                        )}

                        <div className="w-px h-8 bg-slate-200 mx-1"></div>

                        <button onClick={handleOpenAddModal} className="flex items-center bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 px-4 py-2 rounded-xl transition-colors font-medium text-sm">
                            <Plus className="w-4 h-4 mr-1.5" /> Add
                        </button>
                    </div>
                )}
            </div>
        </div>

        {/* === TABS NAVIGATION === */}
        <div className="mt-6 flex flex-wrap gap-2 bg-slate-200/50 p-1.5 rounded-xl w-fit">
            <button onClick={() => {setActiveTab('functional'); setSelectedIds([]);}} className={`flex items-center px-5 py-2.5 text-sm font-semibold rounded-lg transition-all ${activeTab === 'functional' ? 'bg-white text-blue-600 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-700'}`}>
                {isAgile ? <Layers className="w-4 h-4 mr-2" /> : <FileCode className="w-4 h-4 mr-2" />} 
                {isAgile ? 'Epics' : 'Functional'}
            </button>
            <button onClick={() => {setActiveTab('non-functional'); setSelectedIds([]);}} className={`flex items-center px-5 py-2.5 text-sm font-semibold rounded-lg transition-all ${activeTab === 'non-functional' ? 'bg-white text-purple-600 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-700'}`}>
                <Cpu className="w-4 h-4 mr-2" /> Non-Functional
            </button>
            <button onClick={() => {setActiveTab('assumptions'); setSelectedIds([]);}} className={`flex items-center px-5 py-2.5 text-sm font-semibold rounded-lg transition-all ${activeTab === 'assumptions' ? 'bg-white text-amber-600 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-700'}`}>
                <AlertTriangle className="w-4 h-4 mr-2" /> Assumptions
            </button>
            <button onClick={() => {setActiveTab('out-of-scope'); setSelectedIds([]);}} className={`flex items-center px-5 py-2.5 text-sm font-semibold rounded-lg transition-all ${activeTab === 'out-of-scope' ? 'bg-white text-red-600 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-700'}`}>
                <ShieldAlert className="w-4 h-4 mr-2" /> Out of Scope
            </button>
        </div>
      </div>

      {/* === CONTENT AREA === */}
      <div className="max-w-6xl mx-auto">
        {loading ? (
             <div className="text-center py-20">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-4 text-slate-500">Extracting requirements from SOW...</p>
             </div>
        ) : (
            <>
                {/* === FUNCTIONAL / EPICS TAB === */}
                {activeTab === 'functional' && (
                  <div className="space-y-6 animate-in fade-in">
                    {isAgile ? (
                        <>
                            {filteredEpics.length === 0 && <div className="p-8 text-center text-slate-500 bg-white rounded-xl border border-slate-200">No items found in {currentStageView} stage.</div>}
                            {filteredEpics.map((epic, eIdx) => (
                                <div key={eIdx} id={epic.id} className={`bg-white rounded-2xl shadow-sm border ${selectedIds.includes(epic.id) ? 'border-blue-500 ring-1 ring-blue-500' : 'border-slate-200'} overflow-hidden mb-6 transition-all`}>
                                    <div className="p-5 bg-slate-800 text-white flex items-center justify-between">
                                        <div className="flex items-start">
                                            <input 
                                                type="checkbox" 
                                                className="w-5 h-5 mt-1 mr-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer accent-blue-500"
                                                checked={selectedIds.includes(epic.id)}
                                                onChange={() => toggleSelection(epic.id)}
                                            />
                                            <div>
                                                <div className="flex items-center gap-3 mb-1">
                                                    <div className="p-1.5 bg-blue-500/20 text-blue-300 rounded"><Layers className="w-4 h-4" /></div>
                                                    <h2 className="text-lg font-bold">{epic.title}</h2>
                                                    <span className="text-xs font-mono text-slate-400 bg-slate-700 px-2 py-0.5 rounded">{epic.id}</span>
                                                </div>
                                                <p className="text-sm text-slate-300 ml-12">{epic.description}</p>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    {epic.source_quote && epic.source_quote.includes("Manually") && (
                                        <div className="px-5 py-3 bg-blue-50/50 border-b border-blue-100 ml-12">
                                            <span className="text-xs font-mono text-blue-600 bg-white p-1 border border-blue-200 rounded inline-block shadow-sm">
                                                ✨ {epic.source_quote}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </>
                    ) : (
                        <>
                            {Object.keys(filteredFunctionalGroups).length === 0 && <div className="p-8 text-center text-slate-500 bg-white rounded-xl border border-slate-200">No items found in {currentStageView} stage.</div>}
                            {Object.keys(filteredFunctionalGroups).map((category, idx) => (
                                <div key={idx} className="relative bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                                    <div className="p-4 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
                                        <div className="flex items-center space-x-3">
                                            <div className="p-2 bg-blue-100 text-blue-600 rounded-lg"><FolderOpen className="w-4 h-4" /></div>
                                            <h2 className="text-md font-bold text-slate-800">{category}</h2>
                                        </div>
                                        {currentStageView === 'Draft' && (
                                            <button onClick={() => { setActiveRefineCategory(category); setRefinePrompt(""); setRefineFile(null); }} className="flex items-center text-sm px-3 py-1.5 bg-white border border-blue-200 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors">
                                                <Wand2 className="w-4 h-4 mr-2" /> Refine
                                            </button>
                                        )}
                                    </div>
                                    
                                    <div className="divide-y divide-slate-100">
                                        {filteredFunctionalGroups[category].map((req, rIdx) => (
                                            <div key={rIdx} id={req.id} className={`p-5 hover:bg-blue-50/30 flex items-start space-x-4 ${selectedIds.includes(req.id) ? 'bg-blue-50/50' : ''}`}>
                                                
                                                <input 
                                                    type="checkbox" 
                                                    className="w-5 h-5 mt-1 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer accent-blue-500 flex-shrink-0"
                                                    checked={selectedIds.includes(req.id)}
                                                    onChange={() => toggleSelection(req.id)}
                                                />

                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <h3 className="text-sm font-bold text-slate-900">{req.title}</h3>
                                                        <span className="text-xs font-mono text-slate-400 bg-slate-50 px-2 rounded border">{req.id}</span>
                                                    </div>
                                                    <p className="text-sm text-slate-600 mb-2">{req.description}</p>
                                                    
                                                    {(req.source_quote || req.quote) && (
                                                        <p className="text-xs font-mono text-slate-500 bg-slate-50 p-2 border border-slate-100 rounded inline-block">
                                                            {req.source_quote === "Manually added by user" ? (
                                                                <span className="text-blue-600 font-medium">✨ {req.source_quote}</span>
                                                            ) : (
                                                                `"${req.source_quote || req.quote}"`
                                                            )}
                                                        </p>
                                                    )}

                                                    {req.validation_test && (
                                                        <div className="bg-purple-50 p-3 rounded-lg border border-purple-100 mt-3">
                                                            <span className="text-xs font-bold text-purple-700 uppercase tracking-wider mb-1 block">Validation Plan</span>
                                                            <p className="text-sm text-purple-900">{req.validation_test}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </>
                    )}
                  </div>
                )}

                {/* === NON-FUNCTIONAL TAB === */}
                {activeTab === 'non-functional' && (
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in">
                       {visibleNfrs.length === 0 && (
                           <div className="col-span-2 p-10 text-center bg-white rounded-xl border border-dashed border-slate-300 text-slate-500">
                               No items found in {currentStageView} stage.
                           </div>
                       )}
                       
                       {visibleNfrs.map((nfr, idx) => {
                          const Icon = getNfrIcon(nfr.category || nfr.title || "General");
                          return (
                            <div key={idx} id={nfr.id} className={`bg-white p-6 rounded-2xl shadow-sm border hover:shadow-md transition-all ${selectedIds.includes(nfr.id) ? 'border-purple-500 ring-1 ring-purple-500 bg-purple-50/10' : 'border-slate-200'}`}>
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center">
                                        <input 
                                            type="checkbox" 
                                            className="w-4 h-4 mr-3 text-purple-600 rounded border-slate-300 focus:ring-purple-500 cursor-pointer accent-purple-500"
                                            checked={selectedIds.includes(nfr.id)}
                                            onChange={() => toggleSelection(nfr.id)}
                                        />
                                        <div className="p-2 bg-purple-50 text-purple-600 rounded-lg mr-3">
                                            <Icon className="w-5 h-5"/>
                                        </div>
                                        <h3 className="font-bold text-slate-800">{nfr.category || "Standard NFR"}</h3>
                                    </div>
                                    <span className="text-xs font-mono text-slate-400 bg-slate-50 px-2 py-0.5 border border-slate-100 rounded">{nfr.id}</span>
                                </div>
                                <h4 className="text-slate-900 font-medium mb-2">{nfr.title}</h4>
                                <p className="text-sm text-slate-600 leading-relaxed">{nfr.description}</p>
                            </div>
                          );
                       })}
                   </div>
                )}

                {/* === ASSUMPTIONS TAB === */}
                {activeTab === 'assumptions' && (
                    <div className="animate-in fade-in">
                        {visibleAssumptions.length === 0 ? (
                            <div className="p-10 text-center bg-white rounded-xl border border-dashed border-slate-300 text-slate-500">
                                No items found in {currentStageView} stage.
                            </div>
                        ) : (
                            <div className="bg-amber-50/50 border border-amber-200 p-8 rounded-2xl shadow-sm">
                                <h3 className="text-xl font-bold text-amber-900 mb-6 flex items-center">
                                    <AlertTriangle className="w-6 h-6 mr-3 text-amber-600"/> 
                                    Project Assumptions
                                </h3>
                                <ul className="space-y-4">
                                    {visibleAssumptions.map((item, idx) => (
                                        <li key={idx} id={item.id} className={`flex items-start text-base text-amber-800 bg-white p-5 rounded-xl border shadow-sm transition-all ${selectedIds.includes(item.id) ? 'border-amber-400 ring-1 ring-amber-400 bg-amber-50' : 'border-amber-100'}`}>
                                            <input 
                                                type="checkbox" 
                                                className="w-5 h-5 mr-4 mt-0.5 text-amber-600 rounded border-slate-300 focus:ring-amber-500 cursor-pointer accent-amber-500 flex-shrink-0"
                                                checked={selectedIds.includes(item.id)}
                                                onChange={() => toggleSelection(item.id)}
                                            />
                                            <span className="leading-relaxed">{item.text}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                )}

                {/* === OUT OF SCOPE TAB === */}
                {activeTab === 'out-of-scope' && (
                    <div className="animate-in fade-in">
                        {visibleOutOfScope.length === 0 ? (
                            <div className="p-10 text-center bg-white rounded-xl border border-dashed border-slate-300 text-slate-500">
                                No items found in {currentStageView} stage.
                            </div>
                        ) : (
                            <div className="bg-red-50/50 border border-red-200 p-8 rounded-2xl shadow-sm">
                                <h3 className="text-xl font-bold text-red-900 mb-6 flex items-center">
                                    <ShieldAlert className="w-6 h-6 mr-3 text-red-600"/> 
                                    Strictly Out of Scope
                                </h3>
                                <ul className="space-y-4">
                                    {visibleOutOfScope.map((item, idx) => (
                                        <li key={idx} id={item.id} className={`flex items-start text-base text-red-800 bg-white p-5 rounded-xl border shadow-sm transition-all ${selectedIds.includes(item.id) ? 'border-red-400 ring-1 ring-red-400 bg-red-50' : 'border-red-100'}`}>
                                            <input 
                                                type="checkbox" 
                                                className="w-5 h-5 mr-4 mt-0.5 text-red-600 rounded border-slate-300 focus:ring-red-500 cursor-pointer accent-red-500 flex-shrink-0"
                                                checked={selectedIds.includes(item.id)}
                                                onChange={() => toggleSelection(item.id)}
                                            />
                                            <span className="leading-relaxed">{item.text}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                )}
            </>
        )}
      </div>
    </div>
  );
};

export default Requirements;