import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { setProject, resetProject } from '../redux/projectSlice';
import { uploadProjectFiles, getProjectStatus } from '../services/api';
import { 
  UploadCloud, FileText, CheckCircle, AlertCircle, 
  Settings, Server, Cpu, Layers, Folder
} from 'lucide-react';

const Upload = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  
  // --- NAYA: Modal se bheja gaya data pakadna ---
  const location = useLocation();
  // Agar kisi ne direct link khola, toh default naam generate ho jayega
  const projectName = location.state?.projectName || `Project_${Date.now()}`;
  const projectDescription = location.state?.description || '';

  // File States
  const [rfpFile, setRfpFile] = useState(null);
  const [sowFile, setSowFile] = useState(null);
  
  // Dropdown States
  const [serviceLine, setServiceLine] = useState('');
  const [sdlcModel, setSdlcModel] = useState('');
  const [llmModel, setLlmModel] = useState('deepseek-coder:6.7b');

  // Progress & Status States
  const [status, setStatus] = useState('idle'); // idle, uploading, processing, error
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  const handleFileChange = (e, type) => {
    const file = e.target.files[0];
    if (file && file.type === 'application/pdf') {
      if (type === 'rfp') setRfpFile(file);
      if (type === 'sow') setSowFile(file);
    } else {
      alert("Please upload a valid PDF file.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!rfpFile || !sowFile) {
      setErrorMessage("Please upload both RFP and SOW documents.");
      return;
    }
    if (!serviceLine || !sdlcModel) {
      setErrorMessage("Please select a Service Line and SDLC Model.");
      return;
    }

    // Reset old data
    dispatch(resetProject());
    setErrorMessage('');
    setStatus('uploading');
    setProgress(0);

    try {
      const formData = new FormData();
      // --- NAYA: Modal wala naam backend ko bhej rahe hain ---
      formData.append('project_name', projectName);
      formData.append('rfp_file', rfpFile);
      formData.append('sow_file', sowFile);
      formData.append('service_line', serviceLine);
      formData.append('sdlc_model', sdlcModel);
      formData.append('llm_model', llmModel);

      // Step 1: Upload Files
      const response = await uploadProjectFiles(formData);
      const projectId = response.project_id;
      
      setStatus('processing');

      // Step 2: Start Dummy Progress Bar (up to 90%)
      const progressInterval = setInterval(() => {
        setProgress((oldProgress) => {
          if (oldProgress >= 90) return 90;
          return oldProgress + Math.floor(Math.random() * 8) + 2; 
        });
      }, 500);

      // Step 3: Poll the Backend Status
      const pollStatus = async () => {
        try {
          const statusRes = await getProjectStatus(projectId);
          
          if (statusRes.status === 'indexed' || statusRes.status === 'completed') {
            clearInterval(progressInterval);
            setProgress(100);
            
            // Save to Redux (Naam bhi save kar rahe hain)
            dispatch(setProject({ id: projectId, name: projectName, status: 'indexed' }));
            
            setTimeout(() => {
              navigate(`/analysis?id=${projectId}`);
            }, 500);
          } else if (statusRes.status === 'error' || statusRes.status === 'failed') {
            clearInterval(progressInterval);
            setStatus('error');
            setErrorMessage("Backend failed to process the documents.");
          } else {
            setTimeout(pollStatus, 2000);
          }
        } catch (pollErr) {
          console.error("Polling error:", pollErr);
          clearInterval(progressInterval);
          setStatus('error');
          setErrorMessage("Lost connection to server during processing.");
        }
      };

      // Start Polling
      pollStatus();
      
    } catch (error) {
      console.error("Upload failed:", error);
      setStatus('error');
      setErrorMessage("Failed to upload documents. Please ensure the server is running.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-4xl w-full space-y-8">
        
        {/* Header */}
        <div className="text-center">
          <div className="mx-auto h-12 w-12 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center mb-4">
            <UploadCloud className="h-8 w-8" />
          </div>
          <h2 className="text-3xl font-extrabold text-slate-900">Initialize Workspace</h2>
          
          {/* --- NAYA: Dikhana ki kis project me kaam ho raha hai --- */}
          <div className="mt-4 inline-flex items-center px-4 py-2 bg-white rounded-full shadow-sm border border-slate-200">
            <Folder className="w-4 h-4 text-blue-500 mr-2" />
            <span className="text-sm font-bold text-slate-700">Project: <span className="text-blue-600">{projectName}</span></span>
          </div>
          {projectDescription && <p className="mt-2 text-xs text-slate-500 max-w-xl mx-auto">{projectDescription}</p>}
        </div>

        <form onSubmit={handleSubmit} className="bg-white shadow-xl shadow-slate-200/50 rounded-2xl p-8 border border-slate-100 space-y-8">
          
          {/* --- SECTION 1: PROJECT CONFIGURATION --- */}
          <div>
             <h3 className="text-lg font-bold text-slate-800 flex items-center mb-4 border-b border-slate-100 pb-2">
                <Settings className="w-5 h-5 mr-2 text-blue-600" /> Project Configuration
             </h3>
             <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                <div className="space-y-2">
                   <label className="text-sm font-semibold text-slate-700 flex items-center">
                      <Layers className="w-4 h-4 mr-1 text-slate-400" /> Service Line
                   </label>
                   <select 
                      value={serviceLine} 
                      onChange={(e) => setServiceLine(e.target.value)}
                      disabled={status !== 'idle' && status !== 'error'}
                      className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-slate-50 disabled:opacity-50"
                   >
                      <option value="">Select Service...</option>
                      <option value="Salesforce">Salesforce</option>
                      <option value="ServiceNow">ServiceNow</option>
                      <option value="Oracle">Oracle ERP</option>
                      <option value="Workday">Workday</option>
                      <option value="SAP">SAP</option>
                      <option value="Custom">Custom Web/App Dev</option>
                   </select>
                </div>

                <div className="space-y-2">
                   <label className="text-sm font-semibold text-slate-700 flex items-center">
                      <Server className="w-4 h-4 mr-1 text-slate-400" /> SDLC Model
                   </label>
                   <select 
                      value={sdlcModel} 
                      onChange={(e) => setSdlcModel(e.target.value)}
                      disabled={status !== 'idle' && status !== 'error'}
                      className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-slate-50 disabled:opacity-50"
                   >
                      <option value="">Select Methodology...</option>
                      <option value="Agile">Agile (Scrum/Sprint)</option>
                      <option value="Waterfall">Waterfall</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="Kanban">Kanban</option>
                   </select>
                </div>

                <div className="space-y-2">
                   <label className="text-sm font-semibold text-slate-700 flex items-center">
                      <Cpu className="w-4 h-4 mr-1 text-slate-400" /> AI Engine
                   </label>
                   <select 
                      value={llmModel} 
                      onChange={(e) => setLlmModel(e.target.value)}
                      disabled={status !== 'idle' && status !== 'error'}
                      className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-slate-50 disabled:opacity-50"
                   >
                      <optgroup label="Local / Open Source (Ollama)">
                        <option value="deepseek-coder:6.7b">DeepSeek Coder 6.7B</option>
                        <option value="llama3">Llama 3 (8B)</option>
                        <option value="mistral">Mistral 7B</option>
                      </optgroup>
                      <optgroup label="Cloud / Paid">
                        <option value="gpt-3.5-turbo">OpenAI GPT-3.5</option>
                        <option value="gpt-4o">OpenAI GPT-4o</option>
                      </optgroup>
                   </select>
                </div>

             </div>
          </div>

          {/* --- SECTION 2: DOCUMENT UPLOAD --- */}
          <div>
              <h3 className="text-lg font-bold text-slate-800 flex items-center mb-4 border-b border-slate-100 pb-2">
                  <FileText className="w-5 h-5 mr-2 text-blue-600" /> Project Documents
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* RFP Upload Box */}
                <div className={`relative border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center transition-all ${rfpFile ? 'border-green-400 bg-green-50' : 'border-slate-300 hover:border-blue-400 hover:bg-slate-50'} ${(status === 'uploading' || status === 'processing') && 'opacity-50 pointer-events-none'}`}>
                  <input type="file" accept=".pdf" onChange={(e) => handleFileChange(e, 'rfp')} disabled={status === 'uploading' || status === 'processing'} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed" />
                  {rfpFile ? (
                    <>
                      <CheckCircle className="w-10 h-10 text-green-500 mb-2" />
                      <p className="text-sm font-bold text-slate-700 truncate w-full px-4">{rfpFile.name}</p>
                      <p className="text-xs text-green-600 font-medium mt-1">Ready for analysis</p>
                    </>
                  ) : (
                    <>
                      <FileText className="w-10 h-10 text-slate-400 mb-2" />
                      <p className="text-sm font-bold text-slate-700">Upload RFP</p>
                      <p className="text-xs text-slate-500 mt-1">PDF documents only</p>
                    </>
                  )}
                </div>

                {/* SOW Upload Box */}
                <div className={`relative border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center transition-all ${sowFile ? 'border-green-400 bg-green-50' : 'border-slate-300 hover:border-blue-400 hover:bg-slate-50'} ${(status === 'uploading' || status === 'processing') && 'opacity-50 pointer-events-none'}`}>
                  <input type="file" accept=".pdf" onChange={(e) => handleFileChange(e, 'sow')} disabled={status === 'uploading' || status === 'processing'} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed" />
                  {sowFile ? (
                    <>
                      <CheckCircle className="w-10 h-10 text-green-500 mb-2" />
                      <p className="text-sm font-bold text-slate-700 truncate w-full px-4">{sowFile.name}</p>
                      <p className="text-xs text-green-600 font-medium mt-1">Ready for analysis</p>
                    </>
                  ) : (
                    <>
                      <FileText className="w-10 h-10 text-slate-400 mb-2" />
                      <p className="text-sm font-bold text-slate-700">Upload SOW</p>
                      <p className="text-xs text-slate-500 mt-1">PDF documents only</p>
                    </>
                  )}
                </div>

              </div>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="bg-red-50 text-red-600 p-4 rounded-lg flex items-center text-sm font-medium">
              <AlertCircle className="w-5 h-5 mr-2" /> {errorMessage}
            </div>
          )}

          {/* --- PROGRESS BAR OR SUBMIT BUTTON --- */}
          {status === 'processing' || status === 'uploading' ? (
            <div className="bg-slate-50 rounded-xl p-6 border border-slate-200">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-bold text-blue-700">
                   {status === 'uploading' ? 'Uploading Documents...' : 'Embedding & Chunking Files...'}
                </span>
                <span className="text-sm font-bold text-slate-600">{progress}%</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-3 mb-2 overflow-hidden">
                <div 
                  className="bg-blue-600 h-3 rounded-full transition-all duration-300 ease-out" 
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
              <p className="text-xs text-slate-500 text-center">Please do not close this window. We are preparing the vector database.</p>
            </div>
          ) : (
            <button 
              type="submit" 
              className="w-full py-4 rounded-xl font-bold text-white shadow-lg transition-all flex items-center justify-center text-lg bg-blue-600 hover:bg-blue-700 hover:shadow-blue-200"
            >
              Initialize AI Analysis
            </button>
          )}

        </form>
      </div>
    </div>
  );
};

export default Upload;