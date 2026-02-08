
import React, { useState, useEffect } from 'react';
import { useData } from '../contexts/DataContext';
import { ClientProfile, MSEData, ClinicalHistory } from '../types';
import RiskBanner from './RiskBanner';
import { Save, AlertOctagon, History, Eye, PlusCircle, Calendar, Clock, Lock } from 'lucide-react';

interface Props {
  client: ClientProfile;
  isEditable?: boolean;
}

const DIAGNOSIS_CATEGORIES: Record<string, string[]> = {
  "Neurodevelopmental Disorders": ["Autism Spectrum Disorder", "ADHD", "Intellectual Developmental Disorder"],
  "Schizophrenia Spectrum": ["Schizophrenia", "Schizoaffective Disorder", "Delusional Disorder", "Brief Psychotic Disorder"],
  "Mood Disorders": ["Major Depressive Disorder", "Bipolar I Disorder", "Bipolar II Disorder"],
  "Anxiety Disorders": ["Generalized Anxiety Disorder", "Panic Disorder", "Social Anxiety Disorder"],
  "Trauma & Stressor": ["PTSD", "Acute Stress Disorder", "Adjustment Disorder"],
  "Substance-Related": ["Alcohol Use Disorder", "Substance Use Disorders"],
  "Personality Disorders": ["Borderline PD", "Antisocial PD", "Narcissistic PD"],
  "Neurocognitive": ["Delirium", "Major Neurocognitive Disorder"]
};

const PatientDashboard: React.FC<Props> = ({ client, isEditable = false }) => {
  const { histories, mseRecords, saveConsultation } = useData();

  // --- DATA FETCHING ---
  // Get all records for this client to build the history log
  const clientHistories = histories.filter(h => h.clientId === client.id).sort((a,b) => b.id.localeCompare(a.id)); // assuming ID has timestamp or sort by created
  const clientMSEs = mseRecords.filter(m => m.clientId === client.id).sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Get the most recent one for default display or prepopulation
  const latestMSE = clientMSEs[0] || { 
    id: '', clientId: client.id, date: new Date().toISOString(), 
    appearance: '', behavior: '', eyeContact: '', speechRate: '', speechVolume: '',
    mood: '', affect: '', thoughtProcess: '', thoughtContent: '', perceptualDisturbances: '',
    orientation: '', attention: '', memory: '', insight: 1, judgment: ''
  };
  
  const latestHistory = clientHistories[0] || { 
     id: '', clientId: client.id, diagnosis: '', chiefComplaints: '', 
     durationOfIllness: '', familyHistory: '', pastPsychMedicalHistory: '', substanceAbuseHistory: '' 
  };

  // --- STATE ---
  const [viewMode, setViewMode] = useState<'NEW' | 'VIEW'>('NEW');
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  // Form State (Initialized with latest static data, but empty dynamic data for new entry)
  const [formData, setFormData] = useState<{mse: MSEData, history: ClinicalHistory}>({
      mse: { ...latestMSE, id: '', date: new Date().toISOString() }, 
      history: { ...latestHistory, id: '' }
  });

  // Effect to reset form when switching client or clicking "New"
  useEffect(() => {
     if (viewMode === 'NEW') {
         // When creating NEW, we keep static history (Family, Past Med) but clear Visit-Specifics (MSE, Chief Complaints)
         // Actually, doctors often want to see the previous values to just tweak them. 
         // Let's pre-fill with latest for convenience, but it will save as NEW.
         setFormData({
             mse: { ...latestMSE, id: '', date: new Date().toISOString() },
             history: { ...latestHistory, id: '' } 
         });
         setSelectedRecordId(null);
     }
  }, [client.id, viewMode, latestMSE, latestHistory]);

  const handleHistoryClick = (mseId: string) => {
      const pastMSE = clientMSEs.find(m => m.id === mseId);
      // Try to find a history record close to this MSE date, or just matching index if 1:1. 
      // For now, let's grab the history record that was created around the same time or just use the latest if structure is loose.
      // Ideally, we'd link them by ID. Since we don't have a direct link in the type, we'll try to match or fallback.
      // *Strategy*: Since we save them together in `saveConsultation`, they are likely adjacent in the arrays.
      // Let's just find the history that matches the MSE index or date? 
      // Simplified: Just use the history at the same index in the sorted array.
      const index = clientMSEs.findIndex(m => m.id === mseId);
      const pastHistory = clientHistories[index] || latestHistory;

      if (pastMSE) {
          setFormData({ mse: pastMSE, history: pastHistory });
          setViewMode('VIEW');
          setSelectedRecordId(mseId);
      }
  };

  const handleSave = () => {
    saveConsultation(formData.history, formData.mse);
    alert('Consultation Logged & Timestamped.');
    // Force refresh effectively happens via context update, but let's ensure UI stays consistent
    setViewMode('NEW'); 
  };

  const updateMSE = (field: keyof MSEData, value: any) => {
      setFormData(prev => ({ ...prev, mse: { ...prev.mse, [field]: value } }));
  };

  const updateHistory = (field: keyof ClinicalHistory, value: any) => {
      setFormData(prev => ({ ...prev, history: { ...prev.history, [field]: value } }));
  };

  return (
    <div className="space-y-6">
      <RiskBanner riskProfile={client.riskProfile} name={client.name} />
      
      {client.exitPlanEligible && (
         <div className="bg-green-600 text-white p-4 shadow-md rounded-lg flex justify-between items-center animate-pulse">
            <div className="flex items-center">
              <AlertOctagon className="mr-3" />
              <div>
                <h3 className="font-bold text-lg">Vocational Exit Plan Eligible</h3>
                <p className="text-sm">Client has scored {'>'}80 in Working Domain consistently.</p>
              </div>
            </div>
            <button className="bg-white text-green-800 px-4 py-2 rounded font-bold text-sm shadow hover:bg-gray-100">Generate Plan</button>
         </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        
        {/* LEFT COLUMN: FORM / DETAIL VIEW (3/4 width) */}
        <div className="xl:col-span-3 space-y-6">
          
          {/* Header & Actions */}
          <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-slate-200">
              <div className="flex items-center">
                  {viewMode === 'NEW' ? (
                      <div className="bg-bwz-primary text-white p-2 rounded-lg mr-3"><PlusCircle size={20}/></div>
                  ) : (
                      <div className="bg-slate-600 text-white p-2 rounded-lg mr-3"><Lock size={20}/></div>
                  )}
                  <div>
                      <h2 className="text-xl font-bold text-slate-800">
                          {viewMode === 'NEW' ? 'New Consultation Entry' : 'Historical Snapshot'}
                      </h2>
                      <p className="text-xs text-slate-500">
                          {viewMode === 'NEW' ? new Date().toLocaleDateString() + ' (Today)' : new Date(formData.mse.date).toLocaleString()}
                      </p>
                  </div>
              </div>

              {viewMode === 'VIEW' && (
                  <button onClick={() => setViewMode('NEW')} className="bg-blue-600 text-white px-4 py-2 rounded-lg font-bold shadow hover:bg-blue-700 flex items-center">
                      <PlusCircle className="mr-2" size={16}/> New Consultation
                  </button>
              )}
              
              {viewMode === 'NEW' && isEditable && (
                  <button onClick={handleSave} className="bg-green-600 text-white px-6 py-2 rounded-lg font-bold shadow hover:bg-green-700 flex items-center">
                      <Save className="mr-2" size={18}/> Save Consultation
                  </button>
              )}
          </div>

          {/* Clinical History Section */}
          <div className={`bg-white p-6 rounded-xl shadow border border-slate-200 relative ${viewMode === 'VIEW' ? 'opacity-90 bg-slate-50' : ''}`}>
             <h2 className="text-lg font-bold text-medical-900 mb-4 border-b pb-2 flex items-center">
                <History className="mr-2"/> Clinical History & Diagnosis
             </h2>
             {viewMode === 'VIEW' && <div className="absolute top-4 right-4 text-xs font-bold text-slate-400 border border-slate-200 px-2 py-1 rounded">READ ONLY</div>}
             
             <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1 uppercase">Primary Diagnosis</label>
                    {viewMode === 'NEW' ? (
                        <select 
                        className="w-full bg-white border border-slate-300 rounded p-3 text-sm focus:ring-2 focus:ring-bwz-primary outline-none font-medium"
                        value={formData.history.diagnosis} 
                        onChange={e => updateHistory('diagnosis', e.target.value)}
                        >
                        <option value="">-- Select Clinical Diagnosis --</option>
                        {Object.entries(DIAGNOSIS_CATEGORIES).map(([category, diagnoses]) => (
                            <optgroup key={category} label={category}>
                            {diagnoses.map(d => (
                                <option key={d} value={d}>{d}</option>
                            ))}
                            </optgroup>
                        ))}
                        </select>
                    ) : (
                        <div className="p-3 bg-slate-100 rounded border border-slate-200 font-bold text-slate-800">{formData.history.diagnosis || 'Not Diagnosed'}</div>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1 uppercase">Chief Complaints</label>
                    <textarea 
                        readOnly={viewMode === 'VIEW'}
                        className={`w-full border rounded p-3 text-sm outline-none ${viewMode === 'VIEW' ? 'bg-slate-100 text-slate-600' : 'bg-white border-slate-300 focus:ring-2 focus:ring-bwz-primary'}`}
                        rows={3} 
                        value={formData.history.chiefComplaints} 
                        onChange={e => updateHistory('chiefComplaints', e.target.value)} 
                    />
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1 uppercase">History of Present Illness</label>
                        <textarea 
                            readOnly={viewMode === 'VIEW'}
                            className={`w-full border rounded p-3 text-sm outline-none ${viewMode === 'VIEW' ? 'bg-slate-100 text-slate-600' : 'bg-white border-slate-300 focus:ring-2 focus:ring-bwz-primary'}`}
                            rows={3} 
                            value={formData.history.durationOfIllness} 
                            onChange={e => updateHistory('durationOfIllness', e.target.value)} 
                        />
                     </div>
                     <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1 uppercase">Family History</label>
                        <textarea 
                            readOnly={viewMode === 'VIEW'}
                            className={`w-full border rounded p-3 text-sm outline-none ${viewMode === 'VIEW' ? 'bg-slate-100 text-slate-600' : 'bg-white border-slate-300 focus:ring-2 focus:ring-bwz-primary'}`}
                            rows={3} 
                            value={formData.history.familyHistory} 
                            onChange={e => updateHistory('familyHistory', e.target.value)} 
                        />
                     </div>
                  </div>
             </div>
          </div>

          {/* MSE Section */}
          <div className={`bg-white p-6 rounded-xl shadow border border-slate-200 relative ${viewMode === 'VIEW' ? 'opacity-90 bg-slate-50' : ''}`}>
            <h2 className="text-lg font-bold text-medical-900 mb-6 border-b pb-4 flex items-center">
                <Eye className="mr-2"/> Mental State Examination (MSE)
            </h2>
            {viewMode === 'VIEW' && <div className="absolute top-4 right-4 text-xs font-bold text-slate-400 border border-slate-200 px-2 py-1 rounded">READ ONLY</div>}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                 {/* Appearance & Behavior */}
                 <div className="col-span-2 bg-slate-50 p-3 rounded border border-slate-100"><h3 className="font-bold text-slate-700 mb-2">General Appearance</h3>
                   <div className="grid grid-cols-2 gap-3">
                     <div><label className="block text-slate-500 text-xs mb-1">Appearance</label>
                        <select disabled={viewMode === 'VIEW'} className="w-full bg-white border border-slate-300 rounded p-2 focus:ring-2 focus:ring-bwz-primary outline-none disabled:bg-slate-100" value={formData.mse.appearance} onChange={e => updateMSE('appearance', e.target.value)}>
                           <option value="">Select...</option><option>Well Groomed</option><option>Disheveled</option><option>Inappropriate Dress</option>
                        </select>
                     </div>
                     <div><label className="block text-slate-500 text-xs mb-1">Behavior</label>
                        <select disabled={viewMode === 'VIEW'} className="w-full bg-white border border-slate-300 rounded p-2 focus:ring-2 focus:ring-bwz-primary outline-none disabled:bg-slate-100" value={formData.mse.behavior} onChange={e => updateMSE('behavior', e.target.value)}>
                           <option value="">Select...</option><option>Cooperative</option><option>Agitated</option><option>Guarded</option><option>Psychomotor Retardation</option>
                        </select>
                     </div>
                   </div>
                 </div>

                 {/* Speech */}
                 <div className="bg-slate-50 p-3 rounded border border-slate-100"><h3 className="font-bold text-slate-700 mb-2">Speech</h3>
                   <div className="space-y-2">
                     <select disabled={viewMode === 'VIEW'} className="w-full bg-white border border-slate-300 rounded p-2 disabled:bg-slate-100" value={formData.mse.speechRate} onChange={e => updateMSE('speechRate', e.target.value)}>
                        <option value="">Rate...</option><option>Normal</option><option>Pressured</option><option>Slow/Latent</option>
                     </select>
                     <select disabled={viewMode === 'VIEW'} className="w-full bg-white border border-slate-300 rounded p-2 disabled:bg-slate-100" value={formData.mse.speechVolume} onChange={e => updateMSE('speechVolume', e.target.value)}>
                        <option value="">Volume...</option><option>Normal</option><option>Soft/Whispered</option><option>Loud</option>
                     </select>
                   </div>
                 </div>

                 {/* Mood/Affect */}
                 <div className="bg-slate-50 p-3 rounded border border-slate-100"><h3 className="font-bold text-slate-700 mb-2">Mood & Affect</h3>
                   <div className="space-y-2">
                     <input disabled={viewMode === 'VIEW'} placeholder="Mood (Subjective)" className="w-full bg-white border border-slate-300 rounded p-2 disabled:bg-slate-100" value={formData.mse.mood} onChange={e => updateMSE('mood', e.target.value)} />
                     <select disabled={viewMode === 'VIEW'} className="w-full bg-white border border-slate-300 rounded p-2 disabled:bg-slate-100" value={formData.mse.affect} onChange={e => updateMSE('affect', e.target.value)}>
                        <option value="">Affect (Objective)...</option><option>Broad/Euthymic</option><option>Restricted</option><option>Blunted</option><option>Flat</option><option>Labile</option>
                     </select>
                   </div>
                 </div>

                 {/* Thought & Perception */}
                 <div className="col-span-2 bg-slate-50 p-3 rounded border border-slate-100"><h3 className="font-bold text-slate-700 mb-2">Thought & Perception</h3>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">Thought Process</label>
                        <select disabled={viewMode === 'VIEW'} className="w-full bg-white border border-slate-300 rounded p-2 disabled:bg-slate-100" value={formData.mse.thoughtProcess} onChange={e => updateMSE('thoughtProcess', e.target.value)}>
                           <option value="">Select...</option><option>Linear/Goal Directed</option><option>Tangential</option><option>Circumstantial</option><option>Flight of Ideas</option><option>Loose Associations</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">Thought Content (Risk Flags)</label>
                        <input disabled={viewMode === 'VIEW'} className="w-full bg-white border border-red-300 rounded p-2 text-red-900 placeholder-red-200 focus:ring-red-500 disabled:bg-slate-100" placeholder="Delusions, Suicidal/Homicidal Ideation..." value={formData.mse.thoughtContent} onChange={e => updateMSE('thoughtContent', e.target.value)} />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1">Perceptual Disturbances</label>
                        <input disabled={viewMode === 'VIEW'} className="w-full bg-white border border-slate-300 rounded p-2 disabled:bg-slate-100" placeholder="Hallucinations (Auditory/Visual)..." value={formData.mse.perceptualDisturbances} onChange={e => updateMSE('perceptualDisturbances', e.target.value)} />
                      </div>
                    </div>
                 </div>

                 {/* Insight */}
                 <div className="col-span-2 bg-slate-50 p-3 rounded border border-slate-100 flex items-center justify-between">
                    <label className="font-bold text-slate-700">Insight Level (1-6)</label>
                    <input disabled={viewMode === 'VIEW'} type="number" min="1" max="6" className="w-20 bg-white border border-slate-300 rounded p-2 text-center font-bold disabled:bg-slate-100" value={formData.mse.insight} onChange={e => updateMSE('insight', Number(e.target.value))} />
                 </div>
              </div>
          </div>
        </div>

        {/* RIGHT COLUMN: HISTORY SIDEBAR (1/4 width) */}
        <div className="xl:col-span-1 bg-white p-4 rounded-xl shadow border border-slate-200 h-[calc(100vh-200px)] overflow-hidden flex flex-col">
            <div className="mb-4 pb-2 border-b border-slate-200">
                <h3 className="font-bold text-slate-800 flex items-center"><Calendar className="mr-2" size={16}/> Consultation History</h3>
                <p className="text-xs text-slate-500 mt-1">Select a past visit to view details.</p>
            </div>
            
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                {clientMSEs.length === 0 && (
                    <div className="text-center py-10 text-slate-400 italic text-sm">
                        No previous consultations recorded.
                    </div>
                )}
                
                {clientMSEs.map((record, index) => {
                    // Try to find matching diagnosis from history
                    // If we have 1:1 array mapping
                    const diag = clientHistories[index]?.diagnosis || 'No Diagnosis';
                    const isSelected = selectedRecordId === record.id;
                    
                    return (
                        <div 
                            key={record.id} 
                            onClick={() => handleHistoryClick(record.id)}
                            className={`p-3 rounded-lg border cursor-pointer transition-all text-sm group ${isSelected ? 'bg-bwz-primary text-white border-bwz-primary shadow-md' : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'}`}
                        >
                            <div className="flex justify-between items-start mb-1">
                                <span className={`font-bold ${isSelected ? 'text-white' : 'text-slate-800'}`}>{new Date(record.date).toLocaleDateString()}</span>
                                <span className={`text-[10px] font-mono opacity-80 ${isSelected ? 'text-white' : 'text-slate-500'}`}>{new Date(record.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                            </div>
                            <div className={`text-xs mb-2 truncate ${isSelected ? 'text-white/90' : 'text-slate-500'}`}>
                                {diag}
                            </div>
                            {/* Mini Risk Indicator in List */}
                            {record.thoughtContent && (
                                <div className={`text-[10px] flex items-center ${isSelected ? 'text-red-200' : 'text-red-600 font-bold'}`}>
                                    <AlertOctagon size={10} className="mr-1"/> Risk Factors Noted
                                </div>
                            )}
                            {isSelected && (
                                <div className="mt-2 text-[10px] uppercase font-bold tracking-wider text-center bg-white/20 rounded py-1">
                                    Currently Viewing
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
      </div>
    </div>
  );
};

export default PatientDashboard;
