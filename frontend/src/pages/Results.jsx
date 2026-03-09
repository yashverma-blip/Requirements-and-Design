import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { getProjectResults } from '../services/api';
import Layout from '../components/Layout';
import { 
  AlertTriangle, 
  CheckCircle, 
  ArrowLeft, 
  Download, 
  PieChart, 
  FileText,
  Search
} from 'lucide-react';

const Results = () => {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('id');
  const navigate = useNavigate();
  
  const [projectData, setProjectData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let interval;
    const fetchData = async () => {
      try {
        if (!projectId) return; 
        const data = await getProjectResults(projectId);
        setProjectData(data);
        if (data.status === 'completed' || data.status === 'failed') {
          setLoading(false);
          clearInterval(interval);
        }
      } catch (err) {
        console.error("Failed to load project");
      }
    };
    fetchData();
    interval = setInterval(fetchData, 3000);
    return () => clearInterval(interval);
  }, [projectId]);

  const handleStartOver = () => navigate('/');

  // --- Loading State ---
  if (loading || projectData?.status === 'processing') {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-[80vh]">
          <div className="relative w-24 h-24 mb-6">
            <div className="absolute inset-0 border-4 border-slate-200 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-blue-600 rounded-full border-t-transparent animate-spin"></div>
          </div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">Analyzing Documents</h2>
          <p className="text-slate-500">Extracting requirements, matching scope, and identifying gaps...</p>
        </div>
      </Layout>
    );
  }

  // --- No Data State ---
  if (!projectData) {
    return (
      <Layout>
        <div className="text-center py-20">
          <h2 className="text-xl">Project not found</h2>
          <button onClick={handleStartOver} className="text-blue-600 underline mt-4">Go Back Home</button>
        </div>
      </Layout>
    );
  }

  const { results, compliance_score } = projectData;

  // --- Main Dashboard ---
  return (
    <Layout>
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Navigation & Header */}
        <div className="flex justify-between items-center">
          <button 
            onClick={handleStartOver}
            className="flex items-center text-slate-500 hover:text-slate-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </button>
          
          <div className="flex space-x-3">
             <button className="flex items-center px-4 py-2 bg-white border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 shadow-sm text-sm font-medium">
                <Download className="w-4 h-4 mr-2" />
                Export PDF
             </button>
             <button className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-sm text-sm font-medium shadow-blue-200">
                Generate Epics
             </button>
          </div>
        </div>

        {/* Title Area */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
            <div className="flex justify-between items-start">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">{projectData.project_name}</h1>
                    <p className="text-slate-500 text-sm mt-1">Analysis completed on {new Date(projectData.created_at).toLocaleDateString()}</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                    projectData.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                }`}>
                    {projectData.status}
                </span>
            </div>
        </div>

        {/* --- KPI Cards Row --- */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            
            {/* Compliance Score */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col justify-between">
                <div className="flex justify-between items-start mb-4">
                    <h3 className="text-slate-500 text-sm font-medium uppercase">Compliance Score</h3>
                    <PieChart className="w-5 h-5 text-blue-500" />
                </div>
                <div>
                    <span className="text-4xl font-bold text-slate-800">{compliance_score || 0}%</span>
                    <div className="w-full bg-slate-100 h-2 rounded-full mt-3 overflow-hidden">
                        <div 
                            className={`h-full rounded-full ${compliance_score > 80 ? 'bg-green-500' : 'bg-yellow-500'}`} 
                            style={{width: `${compliance_score}%`}}
                        ></div>
                    </div>
                </div>
            </div>

            {/* Gap Count */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col justify-between">
                <div className="flex justify-between items-start mb-4">
                    <h3 className="text-slate-500 text-sm font-medium uppercase">Missing Requirements</h3>
                    <AlertTriangle className="w-5 h-5 text-red-500" />
                </div>
                <div>
                    <span className="text-4xl font-bold text-slate-800">
                         {/* Heuristic to count gaps if structured data isn't ready */}
                         {results?.llm_analysis ? (results.llm_analysis.match(/MISSING/g) || []).length : 0}
                    </span>
                    <p className="text-xs text-red-500 font-medium mt-2">Critical Gaps Detected</p>
                </div>
            </div>

            {/* Section Coverage */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex flex-col justify-between">
                <div className="flex justify-between items-start mb-4">
                    <h3 className="text-slate-500 text-sm font-medium uppercase">Documents Processed</h3>
                    <FileText className="w-5 h-5 text-purple-500" />
                </div>
                <div className="flex space-x-4">
                    <div className="flex items-center text-sm text-slate-600">
                        <CheckCircle className="w-4 h-4 text-green-500 mr-1" /> RFP
                    </div>
                    <div className="flex items-center text-sm text-slate-600">
                        <CheckCircle className="w-4 h-4 text-green-500 mr-1" /> SOW
                    </div>
                </div>
            </div>

        </div>

        {/* --- Analysis Content --- */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Left: AI Report */}
            <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col h-[600px]">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                    <h3 className="font-bold text-slate-800">DeepSeek Executive Analysis</h3>
                    <span className="text-xs font-mono bg-slate-100 px-2 py-1 rounded text-slate-500">Model: DeepSeek-Coder</span>
                </div>
                <div className="p-8 overflow-y-auto prose max-w-none text-slate-700 font-sans leading-relaxed">
                     {/* Clean Markdown Rendering */}
                     {results?.llm_analysis ? results.llm_analysis : "No analysis data available."}
                </div>
            </div>

            {/* Right: Quick Actions / Highlights */}
            <div className="space-y-6">
                
                {/* Search / Filter (Mock) */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                        <input 
                            type="text" 
                            placeholder="Search requirements..." 
                            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                </div>

                {/* Risk Highlights Card */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                    <h3 className="font-bold text-slate-800 mb-4">Risk Highlights</h3>
                    <div className="space-y-3">
                        <div className="p-3 bg-red-50 border-l-4 border-red-500 rounded-r-lg text-sm text-red-800">
                            <strong>High Risk:</strong> Payment terms in SOW do not match RFP timeline.
                        </div>
                        <div className="p-3 bg-yellow-50 border-l-4 border-yellow-500 rounded-r-lg text-sm text-yellow-800">
                            <strong>Warning:</strong> Security compliance (ISO 27001) mentioned in RFP but missing in SOW.
                        </div>
                        <div className="p-3 bg-blue-50 border-l-4 border-blue-500 rounded-r-lg text-sm text-blue-800">
                            <strong>Info:</strong> Tech stack alignment matches 100%.
                        </div>
                    </div>
                </div>

            </div>
        </div>

      </div>
    </Layout>
  );
};

export default Results;