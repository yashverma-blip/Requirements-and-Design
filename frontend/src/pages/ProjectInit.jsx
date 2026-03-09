import React, { useState } from 'react';
import { UploadCloud, FileType, CheckCircle2, ArrowRight } from 'lucide-react';
import { uploadProjectFiles } from '../services/api';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';

const ProjectInit = () => {
  const [rfpFile, setRfpFile] = useState(null);
  const [sowFile, setSowFile] = useState(null);
  const [serviceLine, setServiceLine] = useState('Digital Modernization');
  const [sdlcModel, setSdlcModel] = useState('Agile (Scrum)');
  const [status, setStatus] = useState('idle'); // idle, uploading, error
  const navigate = useNavigate();

  const handleFileChange = (e, setFile) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!sowFile || !rfpFile) {
      alert("Please upload both documents.");
      return;
    }

    setStatus('uploading');
    const formData = new FormData();
    formData.append('rfp_file', rfpFile);
    formData.append('sow_file', sowFile);
    const generatedName = `Project ${serviceLine} - ${new Date().toLocaleDateString()}`;
    formData.append('project_name', generatedName);

    try {
      const response = await uploadProjectFiles(formData);
      navigate(`/results?id=${response.project_id}`);
    } catch (error) {
      console.error(error);
      setStatus('error');
    }
  };

  return (
    <Layout>
      <div className="max-w-5xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Column: Context */}
          <div className="lg:col-span-1 space-y-6">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 mb-2">Start Analysis</h1>
              <p className="text-slate-500">Upload your RFP and SOW documents to generate a gap analysis and compliance report.</p>
            </div>
            
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-6">
              <h3 className="font-semibold text-blue-900 mb-2">How it works</h3>
              <ul className="space-y-3 text-sm text-blue-800">
                <li className="flex items-start">
                  <span className="bg-blue-200 text-blue-800 rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2 mt-0.5">1</span>
                  Upload Documents
                </li>
                <li className="flex items-start">
                  <span className="bg-blue-200 text-blue-800 rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2 mt-0.5">2</span>
                  AI Extracts Requirements
                </li>
                <li className="flex items-start">
                  <span className="bg-blue-200 text-blue-800 rounded-full w-5 h-5 flex items-center justify-center text-xs mr-2 mt-0.5">3</span>
                  Review Gap Analysis
                </li>
              </ul>
            </div>
          </div>

          {/* Right Column: The Form Card */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
              <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center">
                <FileType className="w-5 h-5 mr-2 text-blue-600" />
                Project Details & Documents
              </h2>

              <form onSubmit={handleSubmit} className="space-y-6">
                
                {/* Context Selection Row */}
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Service Line</label>
                    <select 
                      value={serviceLine}
                      onChange={(e) => setServiceLine(e.target.value)}
                      className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all bg-slate-50"
                    >
                      <option>Digital Modernization</option>
                      <option>Cloud Migration</option>
                      <option>ERP Implementation</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">SDLC Model</label>
                    <select 
                      value={sdlcModel}
                      onChange={(e) => setSdlcModel(e.target.value)}
                      className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all bg-slate-50"
                    >
                      <option>Agile (Scrum)</option>
                      <option>Waterfall</option>
                      <option>Hybrid</option>
                    </select>
                  </div>
                </div>

                <div className="border-t border-slate-100 my-6"></div>

                {/* Upload Areas */}
                <div className="space-y-4">
                  
                  {/* RFP Upload */}
                  <div className={`border-2 border-dashed rounded-xl p-6 transition-all ${rfpFile ? 'border-green-500 bg-green-50' : 'border-slate-300 hover:border-blue-400 bg-slate-50'}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className={`p-3 rounded-lg ${rfpFile ? 'bg-green-100 text-green-600' : 'bg-white text-slate-400 shadow-sm'}`}>
                          {rfpFile ? <CheckCircle2 className="w-6 h-6" /> : <UploadCloud className="w-6 h-6" />}
                        </div>
                        <div>
                          <h4 className="font-medium text-slate-900">Request for Proposal (RFP)</h4>
                          <p className="text-sm text-slate-500">{rfpFile ? rfpFile.name : "PDF or Docx (Max 10MB)"}</p>
                        </div>
                      </div>
                      <input 
                        type="file" 
                        accept=".pdf,.docx" 
                        onChange={(e) => handleFileChange(e, setRfpFile)}
                        className="hidden" 
                        id="rfp-upload"
                      />
                      <label 
                        htmlFor="rfp-upload"
                        className="px-4 py-2 text-sm font-medium text-blue-600 bg-white border border-blue-200 rounded-lg cursor-pointer hover:bg-blue-50 transition-colors shadow-sm"
                      >
                        {rfpFile ? "Change File" : "Select File"}
                      </label>
                    </div>
                  </div>

                  {/* SOW Upload */}
                  <div className={`border-2 border-dashed rounded-xl p-6 transition-all ${sowFile ? 'border-green-500 bg-green-50' : 'border-slate-300 hover:border-blue-400 bg-slate-50'}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className={`p-3 rounded-lg ${sowFile ? 'bg-green-100 text-green-600' : 'bg-white text-slate-400 shadow-sm'}`}>
                          {sowFile ? <CheckCircle2 className="w-6 h-6" /> : <UploadCloud className="w-6 h-6" />}
                        </div>
                        <div>
                          <h4 className="font-medium text-slate-900">Statement of Work (SOW)</h4>
                          <p className="text-sm text-slate-500">{sowFile ? sowFile.name : "PDF or Docx (Max 10MB)"}</p>
                        </div>
                      </div>
                      <input 
                        type="file" 
                        accept=".pdf,.docx" 
                        onChange={(e) => handleFileChange(e, setSowFile)}
                        className="hidden" 
                        id="sow-upload"
                      />
                      <label 
                        htmlFor="sow-upload"
                        className="px-4 py-2 text-sm font-medium text-blue-600 bg-white border border-blue-200 rounded-lg cursor-pointer hover:bg-blue-50 transition-colors shadow-sm"
                      >
                        {sowFile ? "Change File" : "Select File"}
                      </label>
                    </div>
                  </div>

                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={status === 'uploading'}
                  className="w-full mt-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-4 rounded-xl shadow-lg shadow-blue-900/20 flex items-center justify-center transition-all transform active:scale-95"
                >
                  {status === 'uploading' ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-3"></div>
                      Processing Documents...
                    </>
                  ) : (
                    <>
                      Generate Analysis
                      <ArrowRight className="w-5 h-5 ml-2" />
                    </>
                  )}
                </button>

              </form>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default ProjectInit;