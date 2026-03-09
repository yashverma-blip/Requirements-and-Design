import React from 'react';

export const Requirements = () => (
  <div className="text-center py-20 bg-white rounded-xl border border-dashed border-slate-300">
    <div className="bg-blue-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
        <span className="text-2xl">📋</span>
    </div>
    <h2 className="text-2xl font-bold text-slate-800">Requirements Matrix</h2>
    <p className="text-slate-500 mt-2">This module will list individual functional requirements extracted from the RFP.</p>
  </div>
);

export const DesignStudio = () => (
  <div className="text-center py-20 bg-white rounded-xl border border-dashed border-slate-300">
    <div className="bg-purple-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
        <span className="text-2xl">🎨</span>
    </div>
    <h2 className="text-2xl font-bold text-slate-800">Design Studio</h2>
    <p className="text-slate-500 mt-2">Here you will be able to generate Epics, User Stories, and Architecture diagrams.</p>
  </div>
);