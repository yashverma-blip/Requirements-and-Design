import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { setAnalysisData } from '../redux/projectSlice';
import { getAnalysisData } from '../services/api';
import { 
  AlertTriangle, DollarSign, FileText, ArrowRight, Download, Activity 
} from 'lucide-react';

const Analysis = () => {
  const dispatch = useDispatch();
  
  const { analysisData, projectId: reduxProjectId } = useSelector((state) => state.project);
  const [searchParams] = useSearchParams();
  const urlProjectId = searchParams.get('id');
  
  const projectId = urlProjectId || reduxProjectId;

  const [loading, setLoading] = useState(!analysisData);
  const [error, setError] = useState(null);

  const report = analysisData || {}; 

  useEffect(() => {
    if (!projectId) return;

    if (analysisData) {
        setLoading(false); 
        console.log("Using Cached Analysis Data");
        return; 
    }

    const fetchAnalysis = async () => {
      try {
        setLoading(true);
        console.log("Fetching Fresh Analysis...");
        const response = await getAnalysisData(projectId);

        if (response.status === 'completed' || response.status === 'indexed') {
            dispatch(setAnalysisData(response.data)); 
        } else {
            setError(response.error || "Analysis generation failed.");
        }
      } catch (err) {
        console.error("API Error:", err);
        setError("Could not connect to the AI Engine.");
      } finally {
        setLoading(false);
      }
    };

    fetchAnalysis();
  }, [projectId, analysisData, dispatch]);

  // --- UNIVERSAL SAFE RENDER FUNCTION (CRASH PROOF) ---
  const renderSafeValue = (value) => {
    if (!value) return "N/A";
    
    // Case 1: Simple String or Number
    if (typeof value === 'string' || typeof value === 'number') {
        return value;
    }
    
    // Case 2: Array (Join items)
    if (Array.isArray(value)) {
        return value.map(item => {
            if (typeof item === 'object') {
                // Agar array ke andar object hai {term: "...", percentage: "..."}
                return Object.values(item).join(' - ');
            }
            return item;
        }).join(', ');
    }
    
    // Case 3: Object (Extract values like {term, percentage})
    if (typeof value === 'object') {
        return Object.values(value).join(' - ');
    }

    return "Invalid Format";
  };

  

  // Safe Math for Score
  const score = typeof report.match_score === 'number' ? report.match_score : 0;
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  if (!projectId) {
    return <div className="p-10 text-center text-slate-500">Please upload a project first.</div>;
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh]">
        <div className="relative">
            <div className="w-16 h-16 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin"></div>
            <div className="absolute inset-0 flex items-center justify-center font-bold text-xs text-blue-600">AI</div>
        </div>
        <h2 className="text-xl font-bold text-slate-800 mt-6">Retrieving Analysis</h2>
        <p className="text-slate-500 mt-2">Analyzing risks and costs...</p>
      </div>
    );
  }

  // const score = typeof report.match_score === 'number' ? report.match_score : 0;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 animate-in fade-in duration-500">
      
      {/* Header */}
      <div className="flex justify-between items-end pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Project Analysis Report</h1>
          <p className="text-slate-500 mt-1 flex items-center text-sm">
             Project ID: <span className="font-mono ml-2 bg-slate-100 px-2 rounded">{projectId?.split('-')[0]}</span>
          </p>
        </div>
        <div className="flex gap-3">
             <button className="flex items-center px-4 py-2 bg-white border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-slate-50 shadow-sm transition-all">
                <Download className="w-4 h-4 mr-2" /> Export PDF
             </button>
             <Link to={`/requirements?id=${projectId}`} className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 shadow-sm shadow-blue-200">
                View Requirements <ArrowRight className="w-4 h-4 ml-2" />
             </Link>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg flex items-center">
            <AlertTriangle className="w-5 h-5 text-red-500 mr-3" />
            <div><h3 className="text-red-800 font-bold">Error</h3><p className="text-red-700 text-sm">{error}</p></div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Column 1: Pulse & Financials */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col items-center text-center">
            <div className="w-full flex justify-between items-center mb-2">
                 <h3 className="font-bold text-slate-800">Project Pulse</h3>
                 <Activity className="w-4 h-4 text-slate-400" />
            </div>
            <div className="relative w-40 h-40 my-4">
              <svg className="transform -rotate-90 w-full h-full">
                <circle cx="80" cy="80" r={radius} stroke="#e2e8f0" strokeWidth="8" fill="transparent" />
                <circle cx="80" cy="80" r={radius} stroke={score > 80 ? "#10b981" : "#f59e0b"} strokeWidth="8" fill="transparent" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} strokeLinecap="round" className="transition-all duration-1000 ease-out" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-bold text-slate-900">{score}%</span>
                <span className="text-xs text-slate-500 font-medium uppercase mt-1">Match</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center mb-4">
                <DollarSign className="w-5 h-5 text-slate-400 mr-2" />
                <h3 className="text-lg font-bold text-slate-800">Financials</h3>
            </div>
            <div className="space-y-3">
                <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Implementation</span>
                    <span className="font-bold text-slate-900">
                        {renderSafeValue(report.financials?.implementation_cost)}
                    </span>
                </div>
                <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Recurring (MRF)</span>
                    <span className="font-bold text-slate-900">
                        {renderSafeValue(report.financials?.recurring_cost)}
                    </span>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100">
                    <span className="bg-yellow-100 text-yellow-800 text-xs px-2 py-1 rounded font-medium block">
                        Payment: {renderSafeValue(report.financials?.payment_terms)}
                    </span>
                </div>
            </div>
          </div>
        </div>

        {/* Column 2 & 3: Summary & Risks */}
        <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col h-full min-h-[500px]">
                <div className="p-6 border-b border-slate-100 flex items-center space-x-3 bg-slate-50/50 rounded-t-xl">
                    <div className="p-2 bg-blue-100 text-blue-600 rounded-lg"><FileText className="w-5 h-5" /></div>
                    <div>
                        <h3 className="font-bold text-slate-800">Executive Summary</h3>
                        <p className="text-xs text-slate-500">AI Generated Insights</p>
                    </div>
                </div>
                
                <div className="p-8 prose prose-slate max-w-none text-slate-700 leading-relaxed">
                     <h3 className="text-lg font-bold text-slate-900 mb-2">Overview</h3>
                     <p className="mb-6">
                        {renderSafeValue(report.executive_summary)}
                     </p>

                     <h3 className="text-lg font-bold text-slate-900 mb-2 text-red-700">Critical Risks Identified</h3>
                     <ul className="list-disc pl-5 space-y-2">
                        {report.risks && report.risks.length > 0 ? (
                            report.risks.map((risk, index) => (
                                <li key={index} className="text-slate-700">
                                    {renderSafeValue(risk)}
                                </li>
                            ))
                        ) : (
                            <li className="text-slate-400 italic">No major risks detected.</li>
                        )}
                     </ul>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default Analysis;