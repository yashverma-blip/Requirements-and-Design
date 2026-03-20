import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { getDesignStories, getDesignArchitecture } from '../services/api';
import { 
  Network, ArrowRight, Trello, CheckCircle2, RefreshCw, Briefcase, 
  ListChecks, Calendar, Link, CheckSquare, Lightbulb, Tag, ChevronDown, Database 
} from 'lucide-react';

const renderSafeText = (item) => {
    if (!item) return "";
    if (typeof item === 'string') return item;
    if (typeof item === 'object') {
        return item.title || item.description || item.name || "System task generated.";
    }
    return String(item);
};

const DesignStudio = () => {
  const [activeTab, setActiveTab] = useState('execution');

  const { projectId: reduxProjectId } = useSelector((state) => state.project);
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('id') || reduxProjectId;

  const [executionData, setExecutionData] = useState(null);
  const [architecture, setArchitecture] = useState(null);

  const [loadingExec, setLoadingExec] = useState(false);
  const [loadingArch, setLoadingArch] = useState(false);

  const [expandedPanels, setExpandedPanels] = useState({
      'agile-0': true,
      'waterfall-0': true,
      'v_model-0': true
  });

  const togglePanel = (panelId) => {
      setExpandedPanels(prev => ({
          ...prev,
          [panelId]: !prev[panelId]
      }));
  };

  useEffect(() => {
    if (!projectId) return;

    const loadDesignDataSequentially = async () => {
        setLoadingExec(true);
        try {
            const execRes = await getDesignStories(projectId);
            if (execRes.status === 'success') {
                setExecutionData(execRes.data);
            }
        } catch (err) {
            console.error("Execution Plan Error:", err);
        } finally {
            setLoadingExec(false);
        }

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
      
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
                <h1 className="text-3xl font-bold text-slate-900">Design Studio</h1>
                <p className="text-slate-500 text-sm mt-1">Transform requirements into a structured execution plan and technical architecture.</p>
            </div>
            {activeTab === 'execution' && executionData?.type === 'agile' && (
                <button className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 transition-colors shadow-sm shadow-blue-200">
                    <Trello className="w-4 h-4 mr-2" /> Sync with Jira
                </button>
            )}
        </div>

        <div className="mt-8 bg-slate-200/50 p-1.5 rounded-2xl flex w-full max-w-3xl">
            <button onClick={() => setActiveTab('execution')} className={`flex-1 flex justify-center items-center py-2.5 text-sm font-bold rounded-xl transition-all ${activeTab === 'execution' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:text-slate-900'}`}>
                <Briefcase className="w-4 h-4 mr-2" /> Execution Plan
            </button>
            <button onClick={() => setActiveTab('architectures')} className={`flex-1 flex justify-center items-center py-2.5 text-sm font-bold rounded-xl transition-all ${activeTab === 'architectures' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:text-slate-900'}`}>
                <Network className="w-4 h-4 mr-2" /> Architectures
            </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto">
        
        {/* === EXECUTION PLAN TAB === */}
        {activeTab === 'execution' && (
            <div className="animate-in fade-in duration-300">
                {loadingExec ? (
                    <div className="text-center py-20 bg-white rounded-2xl border border-slate-200">
                        <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mx-auto mb-4" />
                        <p className="text-slate-500 font-medium">Generating SDLC Execution Plan...</p>
                    </div>
                ) : executionData?.type === 'agile' ? (
                    
                    // --- AGILE RENDERER ---
                    <div className="space-y-6">
                        {executionData.sprints?.map((sprint, i) => {
                            const isExpanded = expandedPanels[`agile-${i}`];
                            return (
                            <div key={i} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden transition-all duration-300">
                                <button 
                                    onClick={() => togglePanel(`agile-${i}`)}
                                    className="w-full text-left p-6 flex flex-col md:flex-row md:items-center justify-between hover:bg-slate-50 transition-colors"
                                >
                                    <div>
                                        <h3 className="font-bold text-slate-900 text-xl flex items-center">
                                            <Trello className="w-6 h-6 mr-3 text-blue-600" />
                                            {sprint.name}
                                        </h3>
                                        <p className="text-sm text-slate-600 mt-2 bg-blue-50/50 px-3 py-1.5 rounded-lg border border-blue-100 inline-block font-medium">
                                            <span className="text-blue-600 font-bold mr-2">Goal:</span> {sprint.goal}
                                        </p>
                                    </div>
                                    <div className="mt-4 md:mt-0 flex items-center">
                                        <span className="text-xs font-bold text-slate-400 bg-slate-100 px-3 py-1 rounded-full mr-4">
                                            {sprint.tasks?.length || 0} Stories
                                        </span>
                                        <div className={`p-2 rounded-full bg-slate-100 text-slate-500 transition-transform duration-300 ${isExpanded ? 'rotate-180 bg-blue-100 text-blue-600' : ''}`}>
                                            <ChevronDown className="w-5 h-5" />
                                        </div>
                                    </div>
                                </button>

                                {isExpanded && (
                                <div className="p-6 pt-0 border-t border-slate-100 bg-slate-50/50 animate-in slide-in-from-top-2 duration-300">
                                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mt-6">
                                        {sprint.tasks?.map((t, idx) => (
                                            <div key={idx} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md hover:border-blue-300 transition-all flex flex-col group">
                                                
                                                <div className="flex justify-between items-start mb-3">
                                                    <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded border border-blue-100 shadow-sm">{t.story_id}</span>
                                                    {t.traceability && (
                                                        <span className="text-[10px] font-bold text-slate-500 flex items-center bg-slate-50 px-2 py-1 rounded border border-slate-100">
                                                            <Link className="w-3 h-3 mr-1" /> {t.traceability}
                                                        </span>
                                                    )}
                                                </div>
                                                
                                                <h5 className="font-bold text-slate-900 text-base mb-2 group-hover:text-blue-700 transition-colors">{t.title}</h5>
                                                <p className="text-sm text-slate-600 italic mb-4 bg-slate-50 p-3 rounded-lg border border-slate-100">"{t.user_story}"</p>

                                                {t.salesforce_context && (
                                                    <div className="flex flex-wrap gap-2 mb-4">
                                                        {t.salesforce_context.object && (
                                                            <span className="text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 px-2 py-1 rounded-md border border-indigo-100 flex items-center">
                                                                <Network className="w-3 h-3 mr-1" /> {t.salesforce_context.object}
                                                            </span>
                                                        )}
                                                        {t.salesforce_context.feature && (
                                                            <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 px-2 py-1 rounded-md border border-emerald-100 flex items-center">
                                                                <Tag className="w-3 h-3 mr-1" /> {t.salesforce_context.feature}
                                                            </span>
                                                        )}
                                                    </div>
                                                )}

                                                {t.acceptance_criteria && t.acceptance_criteria.length > 0 && (
                                                    <div className="mb-4 flex-1">
                                                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">Acceptance Criteria</span>
                                                        <ul className="space-y-1.5">
                                                            {t.acceptance_criteria.map((ac, acIdx) => (
                                                                <li key={acIdx} className="text-xs text-slate-700 flex items-start leading-relaxed">
                                                                    <CheckSquare className="w-3.5 h-3.5 text-green-500 mr-2 flex-shrink-0 mt-0.5" />
                                                                    <span>{ac}</span>
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </div>
                                                )}

                                                {t.implementation_hint && (
                                                    <div className="mt-auto bg-amber-50 p-3 rounded-lg text-xs text-amber-900 border border-amber-100 flex items-start">
                                                        <Lightbulb className="w-4 h-4 mr-2 flex-shrink-0 text-amber-500" />
                                                        <span className="font-medium leading-relaxed">{t.implementation_hint}</span>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                )}
                            </div>
                        )})}
                    </div>

                ) : executionData?.type === 'v_model' ? (
                    // --- V-MODEL RENDERER (UPDATED) ---
                    <div className="space-y-6 relative">
                        {executionData.stages?.map((stage, i) => {
                            const isExpanded = expandedPanels[`v_model-${i}`];
                            return (
                            <div key={i} className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start gap-5 relative transition-all">
                                
                                {/* Numbered Bubble */}
                                <div className="bg-purple-800 text-white w-10 h-10 ml-6 mt-6 flex flex-shrink-0 items-center justify-center rounded-full font-bold shadow-md z-10">{i + 1}</div>
                                
                                {i !== executionData.stages.length - 1 && (
                                    <div className="hidden md:block absolute left-[43px] top-[60px] bottom-[-24px] w-0.5 bg-slate-200 z-0"></div>
                                )}

                                <div className="flex-1 w-full z-10 pr-6 pb-6 pt-6">
                                    <button 
                                        onClick={() => togglePanel(`v_model-${i}`)}
                                        className="w-full text-left flex flex-col md:flex-row md:items-center justify-between mb-2 group"
                                    >
                                        <div className="flex-1">
                                            <span className="text-xs font-bold bg-purple-100 text-purple-700 px-2 py-1 rounded mb-2 inline-block">Stage {i + 1}</span>
                                            <h3 className="font-bold text-slate-900 text-xl group-hover:text-purple-600 transition-colors">Build: {stage.development_phase}</h3>
                                            <p className="text-sm text-slate-600 mt-2 max-w-2xl">{stage.details}</p>
                                        </div>
                                        <div className="mt-4 md:mt-0 flex items-center">
                                            <div className="bg-purple-50 px-4 py-2 rounded-lg border border-purple-100 mr-4 hidden md:block">
                                                <span className="text-xs font-bold text-purple-700 uppercase tracking-wider block mb-0.5">Validates Against</span>
                                                <p className="text-sm font-bold text-purple-900 flex items-center">
                                                    <CheckCircle2 className="w-4 h-4 mr-1 text-purple-600" />{stage.testing_phase}
                                                </p>
                                            </div>
                                            <div className={`p-2 rounded-full bg-slate-100 text-slate-500 transition-transform duration-300 ${isExpanded ? 'rotate-180 bg-slate-800 text-white' : ''}`}>
                                                <ChevronDown className="w-5 h-5" />
                                            </div>
                                        </div>
                                    </button>
                                    
                                    {isExpanded && stage.technical_stories && (
                                    <div className="animate-in slide-in-from-top-2 duration-300 mt-6 pt-4 border-t border-slate-100 bg-slate-50/50 -mx-6 px-6 pb-2 rounded-b-xl">
                                        
                                        <div className="mb-6">
                                            <h4 className="text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider flex items-center">
                                                <ListChecks className="w-4 h-4 mr-2"/> Detailed Work Items ({stage.technical_stories.length})
                                            </h4>
                                            
                                            {/* THE AGILE-STYLE GRID FOR V-MODEL */}
                                            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                                {stage.technical_stories.map((ts, tsIdx) => (
                                                    <div key={tsIdx} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md hover:border-purple-300 transition-all flex flex-col group">
                                                        
                                                        {/* Top Badges */}
                                                        <div className="flex justify-between items-start mb-3">
                                                            <span className="text-xs font-bold text-purple-700 bg-purple-50 px-2.5 py-1 rounded border border-purple-100 shadow-sm">
                                                                {ts.story_id || ts.id}
                                                            </span>
                                                            {ts.traceability && (
                                                                <span className="text-[10px] font-bold text-slate-500 flex items-center bg-slate-50 px-2 py-1 rounded border border-slate-100">
                                                                    <Link className="w-3 h-3 mr-1" /> {ts.traceability}
                                                                </span>
                                                            )}
                                                        </div>
                                                        
                                                        {/* Title & User Story */}
                                                        <h5 className="font-bold text-slate-900 text-base mb-2 group-hover:text-purple-700 transition-colors">{ts.title}</h5>
                                                        <p className="text-sm text-slate-600 italic mb-4 bg-slate-50 p-3 rounded-lg border border-slate-100">"{ts.user_story || ts.description}"</p>

                                                        {/* Salesforce Context Pills */}
                                                        {ts.salesforce_context && (
                                                            <div className="flex flex-wrap gap-2 mb-4">
                                                                {ts.salesforce_context.object && (
                                                                    <span className="text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 px-2 py-1 rounded-md border border-indigo-100 flex items-center">
                                                                        <Network className="w-3 h-3 mr-1" /> {ts.salesforce_context.object}
                                                                    </span>
                                                                )}
                                                                {ts.salesforce_context.feature && (
                                                                    <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 px-2 py-1 rounded-md border border-emerald-100 flex items-center">
                                                                        <Tag className="w-3 h-3 mr-1" /> {ts.salesforce_context.feature}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}

                                                        {/* Acceptance Criteria */}
                                                        {ts.acceptance_criteria && ts.acceptance_criteria.length > 0 && (
                                                            <div className="mb-4 flex-1">
                                                                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">Acceptance Criteria</span>
                                                                <ul className="space-y-1.5">
                                                                    {ts.acceptance_criteria.map((ac, acIdx) => (
                                                                        <li key={acIdx} className="text-xs text-slate-700 flex items-start leading-relaxed">
                                                                            <CheckSquare className="w-3.5 h-3.5 text-green-500 mr-2 flex-shrink-0 mt-0.5" />
                                                                            <span>{ac}</span>
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            </div>
                                                        )}

                                                        {/* Test Cases */}
                                                        {ts.test_cases && ts.test_cases.length > 0 && (
                                                            <div className="mb-4 pt-4 border-t border-slate-100">
                                                                <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider mb-2 block">Test Cases</span>
                                                                <div className="space-y-2">
                                                                    {ts.test_cases.map((tc, tcIdx) => (
                                                                        <div key={tcIdx} className="bg-purple-50/50 p-2 rounded border border-purple-100 text-xs">
                                                                            <span className="font-bold text-purple-900 block">{tc.tc_id}: {tc.description}</span>
                                                                            <span className="text-purple-700 mt-1 block">Expected: {tc.expected_result}</span>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}

                                                        {/* Implementation */}
                                                        {ts.implementation && (
                                                            <div className="mt-auto bg-amber-50 p-3 rounded-lg text-xs text-amber-900 border border-amber-100 flex items-start">
                                                                <Lightbulb className="w-4 h-4 mr-2 flex-shrink-0 text-amber-500" />
                                                                <div className="flex-1">
                                                                    <span className="font-bold uppercase tracking-wider mb-1 block text-[10px]">Implementation Logic</span>
                                                                    <span className="leading-relaxed">{renderSafeText(ts.implementation)}</span>
                                                                </div>
                                                            </div>
                                                        )}

                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                    </div>
                                    )}
                                </div>
                            </div>
                        )})}
                    </div>
                ) : executionData?.type === 'waterfall' ? (
                    // --- WATERFALL RENDERER ---
                    <div className="space-y-6 relative">
                        {executionData.phases?.map((phase, i) => {
                            const isExpanded = expandedPanels[`waterfall-${i}`];
                            return (
                            <div key={i} className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start gap-5 relative transition-all">
                                
                                <div className="bg-slate-800 text-white w-10 h-10 ml-6 mt-6 flex flex-shrink-0 items-center justify-center rounded-full font-bold shadow-md z-10">{i + 1}</div>
                                
                                {i !== executionData.phases.length - 1 && (
                                    <div className="hidden md:block absolute left-[43px] top-[60px] bottom-[-24px] w-0.5 bg-slate-200 z-0"></div>
                                )}

                                <div className="flex-1 w-full z-10 pr-6 pb-6 pt-6">
                                    <button 
                                        onClick={() => togglePanel(`waterfall-${i}`)}
                                        className="w-full text-left flex flex-col md:flex-row md:items-center justify-between mb-2 group"
                                    >
                                        <div className="flex-1">
                                            <h3 className="font-bold text-slate-900 text-xl group-hover:text-blue-600 transition-colors">{phase.phase}</h3>
                                            <div className="flex flex-wrap items-center gap-2 mt-2">
                                                {phase.estimated_duration && (
                                                    <span className="flex items-center text-xs font-bold text-blue-700 bg-blue-50 px-2 py-1 rounded-md border border-blue-100">
                                                        <Calendar className="w-3 h-3 mr-1" /> {phase.estimated_duration}
                                                    </span>
                                                )}
                                                {phase.dependencies && phase.dependencies.length > 0 && (
                                                    <span className="flex items-center text-xs font-bold text-amber-700 bg-amber-50 px-2 py-1 rounded-md border border-amber-100">
                                                        <Link className="w-3 h-3 mr-1" /> Prereqs: {phase.dependencies.length}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <div className={`mt-4 md:mt-0 p-2 rounded-full bg-slate-100 text-slate-500 transition-transform duration-300 ${isExpanded ? 'rotate-180 bg-slate-800 text-white' : ''}`}>
                                            <ChevronDown className="w-5 h-5" />
                                        </div>
                                    </button>
                                    
                                    {isExpanded && (
                                    <div className="animate-in slide-in-from-top-2 duration-300 mt-6 pt-4 border-t border-slate-100 bg-slate-50/50 -mx-6 px-6 pb-2 rounded-b-xl">
                                        {phase.execution_strategy && (
                                            <p className="text-sm text-slate-600 mb-6 bg-white p-4 rounded-xl border border-slate-200 shadow-sm leading-relaxed">
                                                <span className="font-bold text-slate-800 block mb-2 text-xs uppercase tracking-wider">Execution Strategy</span>
                                                {phase.execution_strategy}
                                            </p>
                                        )}

                                        {phase.technical_stories && phase.technical_stories.length > 0 && (
                                            <div className="mb-6">
                                                <h4 className="text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider flex items-center">
                                                    <ListChecks className="w-4 h-4 mr-2"/> Detailed Work Items ({phase.technical_stories.length})
                                                </h4>
                                                
                                                {/* THE AGILE-STYLE GRID FOR WATERFALL */}
                                                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                                    {phase.technical_stories.map((ts, tsIdx) => (
                                                        <div key={tsIdx} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md hover:border-blue-300 transition-all flex flex-col group">
                                                            
                                                            {/* Top Badges */}
                                                            <div className="flex justify-between items-start mb-3">
                                                                <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded border border-blue-100 shadow-sm">
                                                                    {ts.story_id || ts.id}
                                                                </span>
                                                                {ts.traceability && (
                                                                    <span className="text-[10px] font-bold text-slate-500 flex items-center bg-slate-50 px-2 py-1 rounded border border-slate-100">
                                                                        <Link className="w-3 h-3 mr-1" /> {ts.traceability}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            
                                                            {/* Title & User Story */}
                                                            <h5 className="font-bold text-slate-900 text-base mb-2 group-hover:text-blue-700 transition-colors">{ts.title}</h5>
                                                            <p className="text-sm text-slate-600 italic mb-4 bg-slate-50 p-3 rounded-lg border border-slate-100">"{ts.user_story || ts.description}"</p>

                                                            {/* Salesforce Context Pills */}
                                                            {ts.salesforce_context && (
                                                                <div className="flex flex-wrap gap-2 mb-4">
                                                                    {ts.salesforce_context.object && (
                                                                        <span className="text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 px-2 py-1 rounded-md border border-indigo-100 flex items-center">
                                                                            <Network className="w-3 h-3 mr-1" /> {ts.salesforce_context.object}
                                                                        </span>
                                                                    )}
                                                                    {ts.salesforce_context.feature && (
                                                                        <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 px-2 py-1 rounded-md border border-emerald-100 flex items-center">
                                                                            <Tag className="w-3 h-3 mr-1" /> {ts.salesforce_context.feature}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}

                                                            {/* Acceptance Criteria */}
                                                            {ts.acceptance_criteria && ts.acceptance_criteria.length > 0 && (
                                                                <div className="mb-4 flex-1">
                                                                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">Acceptance Criteria</span>
                                                                    <ul className="space-y-1.5">
                                                                        {ts.acceptance_criteria.map((ac, acIdx) => (
                                                                            <li key={acIdx} className="text-xs text-slate-700 flex items-start leading-relaxed">
                                                                                <CheckSquare className="w-3.5 h-3.5 text-green-500 mr-2 flex-shrink-0 mt-0.5" />
                                                                                <span>{ac}</span>
                                                                            </li>
                                                                        ))}
                                                                    </ul>
                                                                </div>
                                                            )}

                                                            {/* Waterfall Specifics: Implementation & Data Security */}
                                                            <div className="mt-auto space-y-2">
                                                                {ts.implementation && (
                                                                    <div className="bg-amber-50 p-3 rounded-lg text-xs text-amber-900 border border-amber-100 flex items-start">
                                                                        <Lightbulb className="w-4 h-4 mr-2 flex-shrink-0 text-amber-500" />
                                                                        <div className="flex-1">
                                                                            <span className="font-bold uppercase tracking-wider mb-1 block text-[10px]">Implementation Logic</span>
                                                                            <span className="leading-relaxed">{renderSafeText(ts.implementation)}</span>
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {ts.data_definition && (
                                                                    <div className="bg-slate-50 p-3 rounded-lg text-xs text-slate-700 border border-slate-200 flex items-start">
                                                                        <Database className="w-4 h-4 mr-2 flex-shrink-0 text-slate-400" />
                                                                        <div className="flex-1">
                                                                            <span className="font-bold uppercase tracking-wider mb-1 block text-[10px]">Data & Security</span>
                                                                            <span className="leading-relaxed">{renderSafeText(ts.data_definition)}</span>
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>

                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        <div className="grid md:grid-cols-2 gap-4 mt-6">
                                            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                                                <h4 className="text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider flex items-center"><Briefcase className="w-4 h-4 mr-2"/> Activities</h4>
                                                <ul className="text-sm text-slate-700 space-y-1.5">
                                                    {phase.activities?.map((a, idx) => <li key={idx} className="flex items-start"><span className="text-slate-400 mr-2">•</span>{renderSafeText(a)}</li>)}
                                                </ul>
                                            </div>
                                            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                                                <h4 className="text-xs font-bold text-green-700 mb-2 uppercase tracking-wider flex items-center"><CheckCircle2 className="w-4 h-4 mr-2 text-green-500"/> Deliverables</h4>
                                                <ul className="text-sm text-green-800 space-y-1.5">
                                                    {phase.deliverables?.map((d, idx) => <li key={idx} className="flex items-start"><span className="text-green-500 mr-2">•</span>{renderSafeText(d)}</li>)}
                                                </ul>
                                            </div>
                                        </div>
                                    </div>
                                    )}
                                </div>
                            </div>
                        )})}
                    </div>
                ) : (
                    <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-300 text-slate-500">
                        No execution plan generated yet.
                    </div>
                )}
            </div>
        )}

        {/* === ARCHITECTURES TAB === */}
        {activeTab === 'architectures' && (
            <div className="animate-in fade-in duration-300">
                {loadingArch ? (
                    <div className="text-center py-20 bg-white rounded-2xl border border-slate-200">
                        <RefreshCw className="w-8 h-8 text-teal-500 animate-spin mx-auto mb-4" />
                        <p className="text-slate-500 font-medium">Designing the System Architecture...</p>
                    </div>
                ) : architecture ? (
                    <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
                        <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center"><Network className="w-6 h-6 mr-3 text-teal-600"/> Recommended Architecture</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100"><h4 className="font-bold text-slate-700 mb-2">Frontend</h4><p className="text-slate-600 text-sm">{renderSafeText(architecture.frontend)}</p></div>
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100"><h4 className="font-bold text-slate-700 mb-2">Backend</h4><p className="text-slate-600 text-sm">{renderSafeText(architecture.backend)}</p></div>
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100"><h4 className="font-bold text-slate-700 mb-2">Database</h4><p className="text-slate-600 text-sm">{renderSafeText(architecture.database)}</p></div>
                        </div>
                        <div className="p-4 bg-teal-50/50 rounded-xl border border-teal-100">
                            <h4 className="font-bold text-teal-800 mb-2">Integrations</h4>
                            <div className="flex flex-wrap gap-2">
                                {architecture.integrations?.map((int, i) => <span key={i} className="px-3 py-1 bg-white text-teal-700 text-xs font-bold rounded-lg border border-teal-200">{renderSafeText(int)}</span>)}
                            </div>
                        </div>
                        <div className="mt-6 p-4 bg-slate-50 rounded-xl border border-slate-100"><h4 className="font-bold text-slate-700 mb-2">Data Flow Summary</h4><p className="text-slate-600 text-sm leading-relaxed">{renderSafeText(architecture.flow_summary)}</p></div>
                    </div>
                ) : (
                    <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-300 text-slate-500">
                        No Architecture data found.
                    </div>
                )}
            </div>
        )}

      </div>
    </div>
  );
};

export default DesignStudio;