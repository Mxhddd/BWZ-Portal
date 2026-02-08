
import React, { useState } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { Gender, PatientStatus, ReferenceSource, ClientProfile } from '../types';
import { Plus, Users, MapPin, Search, CheckCircle, Navigation, Edit, Save, ArrowRight, History, Activity } from 'lucide-react';

const ReceptionistView: React.FC = () => {
  const { addClient, updateClientProfile, locations, clients, addToQueue, patientQueue } = useData();
  const { organization } = useAuth();
  
  const [activeTab, setActiveTab] = useState<'register' | 'lookup'>('register');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Edit Mode State
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Legacy Logic
  const [isLegacy, setIsLegacy] = useState(false);
  const [legacyDate, setLegacyDate] = useState('');
  
  // Address Search State
  const [addressSearch, setAddressSearch] = useState('');
  const [showAddressResults, setShowAddressResults] = useState(false);

  const initialFormState = {
    name: '', cnic: '', age: '', gender: Gender.MALE, religion: '', sect: '', maritalStatus: 'Single',
    contact: '', 
    // New Address Fields
    area: '', sectorBlock: '', street: '', 
    // Reference Fields
    referenceSource: 'Marketing' as ReferenceSource, referenceDetail: '',
    familyType: 'Nuclear', education: '', employmentStatus: 'Unemployed', emergency: '',
    // Vitals
    temperature: '', pulse: '', respRate: '', bp: ''
  };

  const [formData, setFormData] = useState(initialFormState);

  // Dynamic Validation Logic
  const isRequired = (field: string) => {
    // COP: All info fields non mandatory
    if (organization === 'COP') return false;
    
    // BWZ: Phone & CNIC non mandatory
    if (organization === 'BWZ') {
       if (field === 'cnic' || field === 'contact') return false;
       return true; // Name, Age, Emergency etc are required
    }
    
    return true;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // VALIDATION: Check Legacy Date
    if (isLegacy && !legacyDate) {
        alert("Please select a Registration Date for the Legacy Patient.");
        return;
    }

    // Construct full address
    const fullAddress = `${formData.street}, ${formData.sectorBlock}, ${formData.area}, Karachi`;

    const commonData = {
        cnic: formData.cnic,
        name: formData.name,
        age: Number(formData.age),
        gender: formData.gender,
        religion: formData.religion,
        sect: formData.sect,
        maritalStatus: formData.maritalStatus as any,
        contact: formData.contact,
        
        area: formData.area,
        street: formData.street, // Save raw street for better editing
        address: fullAddress,
        sectorBlock: formData.sectorBlock,
        
        referenceSource: formData.referenceSource,
        referenceDetail: formData.referenceDetail,

        familyType: formData.familyType as any,
        education: formData.education,
        employmentStatus: formData.employmentStatus,
        emergencyContact: formData.emergency,
        lastVisitDate: new Date().toISOString(),
        
        // Vitals
        vitals: {
            temperature: formData.temperature,
            pulse: formData.pulse,
            respRate: formData.respRate,
            bp: formData.bp
        }
    };

    if (isEditing && editingId) {
          // UPDATE EXISTING
          const original = clients.find(c => c.id === editingId);
          if (!original) return;

          const res = await updateClientProfile({
             ...original,
             ...commonData,
             // Ensure organization doesn't change implicitly
             organization: organization! 
          });
          
          if (res.success) {
             resetForm();
             setActiveTab('lookup'); // Switch to view updated list
          }
    } else {
          // CREATE NEW
          const res = await addClient({
            ...commonData,
            status: isLegacy ? PatientStatus.FOLLOW_UP : PatientStatus.NEW,
            riskProfile: { suicidalIdeation: false, homicidalIntent: false, lastAssessmentDate: '', safetyPlanGenerated: false },
            exitPlanEligible: false,
            totalSpend: 0,
            progressNotes: []
          }, isLegacy, legacyDate);
          
          if (res.success) {
            // Automatically add to queue? Or ask user. Let's reset form.
            resetForm();
            setActiveTab('lookup'); // Switch to view new entry
          } else {
            alert(res.msg);
          }
    }
  };

  const resetForm = () => {
      setFormData(initialFormState);
      setAddressSearch('');
      setIsEditing(false);
      setEditingId(null);
      setIsLegacy(false);
      setLegacyDate('');
  };

  const handleEditClick = (client: ClientProfile) => {
     // Smart Address Parsing: Use stored fields if available, otherwise try to parse string
     const parts = client.address.split(', ');
     const street = client.street || parts[0] || '';
     const sec = client.sectorBlock || parts[1] || '';
     
     setFormData({
        name: client.name,
        cnic: client.cnic,
        age: client.age.toString(),
        gender: client.gender,
        religion: client.religion,
        sect: client.sect,
        maritalStatus: client.maritalStatus,
        contact: client.contact,
        area: client.area,
        sectorBlock: sec,
        street: street,
        referenceSource: client.referenceSource,
        referenceDetail: client.referenceDetail || '',
        familyType: client.familyType,
        education: client.education,
        employmentStatus: client.employmentStatus || 'Unemployed',
        emergency: client.emergencyContact,
        // Load Vitals
        temperature: client.vitals?.temperature || '',
        pulse: client.vitals?.pulse || '',
        respRate: client.vitals?.respRate || '',
        bp: client.vitals?.bp || ''
     });
     setAddressSearch(client.area);
     setIsEditing(true);
     setEditingId(client.id);
     setActiveTab('register');
     window.scrollTo(0, 0);
  };

  const selectAddress = (addr: string) => {
      setAddressSearch(addr);
      setFormData({ ...formData, area: addr, sectorBlock: '', street: '' }); 
      setShowAddressResults(false);
  };

  const filteredClients = clients.filter(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()) || c.cnic.includes(searchTerm) || c.id.includes(searchTerm));

  // Determine if patient is in queue
  const isInQueue = (id: string) => patientQueue.some(q => q.patientId === id);

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6 h-auto min-h-[calc(100vh-80px)] md:h-[calc(100vh-80px)] md:overflow-y-auto">
      {/* Action Buttons */}
      <div className="flex flex-col md:flex-row space-y-2 md:space-y-0 md:space-x-4 no-print bg-white p-2 rounded-xl shadow-sm border border-slate-200 w-full md:w-fit">
        <button onClick={() => { setActiveTab('register'); resetForm(); }} className={`flex items-center justify-center space-x-2 px-6 py-3 rounded-lg font-bold transition-all ${activeTab === 'register' ? 'bg-bwz-primary text-white shadow-md' : 'text-slate-600 hover:bg-slate-50'}`}>
          <Plus size={20} /> <span>{isEditing ? 'Edit Details' : 'New Registration'}</span>
        </button>
        <button onClick={() => setActiveTab('lookup')} className={`flex items-center justify-center space-x-2 px-6 py-3 rounded-lg font-bold transition-all ${activeTab === 'lookup' ? 'bg-bwz-primary text-white shadow-md' : 'text-slate-600 hover:bg-slate-50'}`}>
          <Search size={20} /> <span>Lookup & Queue</span>
        </button>
      </div>

      {activeTab === 'register' && (
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-4 md:p-8">
          <div className="flex justify-between items-center border-b pb-4 mb-6">
             <h2 className="text-xl md:text-2xl font-bold text-bwz-primary">{isEditing ? `Editing: ${editingId}` : 'Patient Intake'}</h2>
             {isEditing && <button onClick={resetForm} className="text-sm text-red-500 hover:underline">Cancel</button>}
          </div>
          
          <form onSubmit={handleRegister} className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Legacy Checkbox */}
            {!isEditing && (
                <div className="md:col-span-3 bg-yellow-50 border border-yellow-200 p-4 rounded-lg flex flex-col md:flex-row items-start md:items-center justify-between space-y-2 md:space-y-0">
                    <div className="flex items-center">
                        <History className="text-yellow-700 mr-3"/>
                        <div>
                            <h4 className="font-bold text-yellow-800">Legacy Patient / Offline Record?</h4>
                            <p className="text-xs text-yellow-700">Check if registered BEFORE system existed.</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4 w-full md:w-auto">
                        <label className="flex items-center cursor-pointer">
                            <input type="checkbox" className="w-5 h-5 rounded" checked={isLegacy} onChange={e => setIsLegacy(e.target.checked)} />
                            <span className="ml-2 font-bold text-slate-700 text-sm">Legacy</span>
                        </label>
                        {isLegacy && (
                            <input 
                                type="date" 
                                required={isLegacy}
                                className="border border-yellow-400 rounded p-2 text-sm bg-white flex-1 md:flex-none" 
                                value={legacyDate} 
                                onChange={e => setLegacyDate(e.target.value)}
                            />
                        )}
                    </div>
                </div>
            )}

            {/* Personal Info */}
            <div className="md:col-span-3 bg-slate-50 p-4 rounded-lg border border-slate-200 mb-2">
               <h3 className="font-bold text-slate-700 mb-4 uppercase text-xs tracking-wider">Demographics</h3>
               <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-500">CNIC {isRequired('cnic') && '*'}</label>
                    <input required={isRequired('cnic')} placeholder="42201-xxxxxxx-x" className="w-full bg-white border border-slate-300 rounded p-2" value={formData.cnic} onChange={e => setFormData({...formData, cnic: e.target.value})} />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500">Full Name {isRequired('name') && '*'}</label>
                    <input required={isRequired('name')} className="w-full bg-white border border-slate-300 rounded p-2" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                        <label className="text-xs font-bold text-slate-500">Age {isRequired('age') && '*'}</label>
                        <input required={isRequired('age')} type="number" className="w-full bg-white border border-slate-300 rounded p-2" value={formData.age} onChange={e => setFormData({...formData, age: e.target.value})} />
                    </div>
                    <div>
                        <label className="text-xs font-bold text-slate-500">Gender</label>
                        <select className="w-full bg-white border border-slate-300 rounded p-2" value={formData.gender} onChange={e => setFormData({...formData, gender: e.target.value as Gender})}>
                          <option value={Gender.MALE}>Male</option>
                          <option value={Gender.FEMALE}>Female</option>
                          <option value={Gender.OTHER}>Other</option>
                        </select>
                    </div>
                  </div>
               </div>
            </div>

            {/* Vitals Section */}
            <div className="md:col-span-3 bg-teal-50 p-4 rounded-lg border border-teal-200 mb-2">
               <h3 className="font-bold text-teal-800 mb-4 uppercase text-xs tracking-wider flex items-center">
                  <Activity size={16} className="mr-2"/> Vitals / Triage
               </h3>
               <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                     <label className="text-xs font-bold text-slate-500">Temperature (°F)</label>
                     <input placeholder="98.6" className="w-full bg-white border border-teal-200 rounded p-2" value={formData.temperature} onChange={e => setFormData({...formData, temperature: e.target.value})} />
                  </div>
                  <div>
                     <label className="text-xs font-bold text-slate-500">Pulse (bpm)</label>
                     <input placeholder="72" className="w-full bg-white border border-teal-200 rounded p-2" value={formData.pulse} onChange={e => setFormData({...formData, pulse: e.target.value})} />
                  </div>
                  <div>
                     <label className="text-xs font-bold text-slate-500">BP (mmHg)</label>
                     <input placeholder="120/80" className="w-full bg-white border border-teal-200 rounded p-2" value={formData.bp} onChange={e => setFormData({...formData, bp: e.target.value})} />
                  </div>
                  <div>
                     <label className="text-xs font-bold text-slate-500">Resp Rate</label>
                     <input placeholder="16" className="w-full bg-white border border-teal-200 rounded p-2" value={formData.respRate} onChange={e => setFormData({...formData, respRate: e.target.value})} />
                  </div>
               </div>
            </div>

            {/* Reference Source */}
             <div className="md:col-span-3 bg-slate-50 p-4 rounded-lg border border-slate-200 mb-2">
                <h3 className="font-bold text-slate-700 mb-4 uppercase text-xs tracking-wider">Referral Source</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="text-xs font-bold text-slate-500">How did you find us?</label>
                        <select className="w-full bg-white border border-slate-300 rounded p-2" value={formData.referenceSource} onChange={e => setFormData({...formData, referenceSource: e.target.value as ReferenceSource})}>
                            <option value="Marketing">Marketing</option>
                            <option value="Patient to Patient">Patient to Patient</option>
                            <option value="Community">Community</option>
                            <option value="MOU Partner">MOU Partner</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>
                    {formData.referenceSource === 'MOU Partner' && (
                        <div>
                             <label className="text-xs font-bold text-slate-500">Partner Organization Name</label>
                             <input placeholder="Enter Partner Name..." className="w-full bg-white border border-slate-300 rounded p-2" value={formData.referenceDetail} onChange={e => setFormData({...formData, referenceDetail: e.target.value})} />
                        </div>
                    )}
                </div>
             </div>


            {/* Socio-Cultural */}
            <div className="md:col-span-3 bg-slate-50 p-4 rounded-lg border border-slate-200 mb-2">
               <h3 className="font-bold text-slate-700 mb-4 uppercase text-xs tracking-wider">Socio-Cultural</h3>
               <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                     <label className="text-xs font-bold text-slate-500">Religion</label>
                     <input className="w-full bg-white border border-slate-300 rounded p-2" value={formData.religion} onChange={e => setFormData({...formData, religion: e.target.value})} />
                  </div>
                  <div>
                     <label className="text-xs font-bold text-slate-500">Sect</label>
                     <input className="w-full bg-white border border-slate-300 rounded p-2" value={formData.sect} onChange={e => setFormData({...formData, sect: e.target.value})} />
                  </div>
                  <div>
                     <label className="text-xs font-bold text-slate-500">Marital Status</label>
                     <select className="w-full bg-white border border-slate-300 rounded p-2" value={formData.maritalStatus} onChange={e => setFormData({...formData, maritalStatus: e.target.value})}>
                       <option>Single</option><option>Married</option><option>Divorced</option><option>Widowed</option>
                     </select>
                  </div>
                  <div>
                     <label className="text-xs font-bold text-slate-500">Education</label>
                     <input className="w-full bg-white border border-slate-300 rounded p-2" value={formData.education} onChange={e => setFormData({...formData, education: e.target.value})} />
                  </div>
                  <div>
                     <label className="text-xs font-bold text-slate-500">Employment Status</label>
                     <select className="w-full bg-white border border-slate-300 rounded p-2" value={formData.employmentStatus} onChange={e => setFormData({...formData, employmentStatus: e.target.value})}>
                       <option>Unemployed</option>
                       <option>Employed</option>
                       <option>Self-Employed</option>
                       <option>Student</option>
                       <option>Retired</option>
                     </select>
                  </div>
               </div>
            </div>

            {/* Detailed Location & Contact */}
            <div className="md:col-span-3 bg-slate-50 p-4 rounded-lg border border-slate-200">
               <h3 className="font-bold text-slate-700 mb-4 uppercase text-xs tracking-wider">Location & Contact</h3>
               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                     <label className="text-xs font-bold text-slate-500">Contact Number {isRequired('contact') && '*'}</label>
                     <input required={isRequired('contact')} className="w-full bg-white border border-slate-300 rounded p-2" value={formData.contact} onChange={e => setFormData({...formData, contact: e.target.value})} />
                  </div>
                  
                  {/* Smart Address Search */}
                  <div className="relative">
                      <label className="text-xs font-bold text-slate-500 flex items-center"><Navigation size={12} className="mr-1"/> Location Search</label>
                      <input 
                         placeholder="Search Area..." 
                         className="w-full bg-white border border-slate-300 rounded p-2 pl-8" 
                         value={addressSearch}
                         onChange={(e) => {
                             setAddressSearch(e.target.value);
                             setShowAddressResults(true);
                         }}
                      />
                      <Search size={14} className="absolute left-2 top-8 text-slate-400" />
                      
                      {showAddressResults && addressSearch.length > 2 && (
                          <div className="absolute z-10 bg-white border border-slate-300 shadow-xl rounded-b w-full mt-1 max-h-40 overflow-y-auto">
                              {locations.filter(l => l.toLowerCase().includes(addressSearch.toLowerCase())).map(l => (
                                  <div key={l} onClick={() => selectAddress(l)} className="p-2 hover:bg-slate-100 cursor-pointer text-sm">
                                      {l}, Karachi
                                  </div>
                              ))}
                              <div onClick={() => selectAddress(addressSearch)} className="p-2 hover:bg-slate-100 cursor-pointer text-sm font-bold text-bwz-primary">
                                  Use "{addressSearch}"
                              </div>
                          </div>
                      )}
                  </div>

                  <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4 border-t pt-4 mt-2">
                       <div>
                           <label className="text-xs font-bold text-slate-500">Town / Area</label>
                           <input placeholder="e.g. Gulshan-e-Iqbal" className="w-full bg-white border border-slate-300 rounded p-2" value={formData.area} onChange={e => setFormData({...formData, area: e.target.value})} />
                       </div>
                       <div>
                           <label className="text-xs font-bold text-slate-500">Block / Sector</label>
                           <input placeholder="e.g. Block 13-D" className="w-full bg-white border border-slate-300 rounded p-2" value={formData.sectorBlock} onChange={e => setFormData({...formData, sectorBlock: e.target.value})} />
                       </div>
                       <div>
                           <label className="text-xs font-bold text-slate-500">Street / House No</label>
                           <input placeholder="e.g. House 123, St 5" className="w-full bg-white border border-slate-300 rounded p-2" value={formData.street} onChange={e => setFormData({...formData, street: e.target.value})} />
                       </div>
                  </div>

                  <div className="md:col-span-2">
                     <label className="text-xs font-bold text-slate-500">Emergency Contact {isRequired('emergency') && '*'}</label>
                     <input required={isRequired('emergency')} className="w-full bg-white border border-slate-300 rounded p-2" value={formData.emergency} onChange={e => setFormData({...formData, emergency: e.target.value})} />
                  </div>
               </div>
            </div>
            
            <button type="submit" className={`md:col-span-3 ${isEditing ? 'bg-orange-600 hover:bg-orange-700' : 'bg-bwz-primary hover:bg-teal-700'} text-white py-4 rounded-xl font-bold shadow-lg transition-all text-lg flex justify-center items-center`}>
               {isEditing ? <Save className="mr-2"/> : <CheckCircle className="mr-2"/>} 
               {isEditing ? 'Save Changes' : 'Register Patient'}
            </button>
          </form>
        </div>
      )}

      {activeTab === 'lookup' && (
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-4 md:p-8">
           <div className="flex flex-col md:flex-row justify-between items-center mb-6 space-y-4 md:space-y-0">
             <h2 className="font-bold text-xl">Patient Database & Queue</h2>
             <input className="border p-2 rounded w-full md:w-64" placeholder="Search ID, Name or CNIC..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
           </div>
           
           {filteredClients.length === 0 ? (
               <div className="text-center py-10 text-slate-400">
                   <Users size={48} className="mx-auto mb-2 opacity-20"/>
                   <p>No patients found. Add a new patient to get started.</p>
               </div>
           ) : (
               <div className="overflow-x-auto">
                 <table className="w-full text-left text-sm min-w-[600px]">
                   <thead className="bg-slate-50 border-b">
                     <tr>
                       <th className="p-3">ID</th>
                       <th className="p-3">Name</th>
                       <th className="p-3 hidden md:table-cell">Reference</th>
                       <th className="p-3">Status</th>
                       <th className="p-3 text-center">Live Queue</th>
                       <th className="p-3 text-right">Actions</th>
                     </tr>
                   </thead>
                   <tbody>
                     {filteredClients.map(c => {
                         const queued = isInQueue(c.id);
                         return (
                           <tr key={c.id} className="border-b hover:bg-slate-50">
                             <td className="p-3 font-mono">{c.id}</td>
                             <td className="p-3 font-bold">{c.name}</td>
                             <td className="p-3 hidden md:table-cell">{c.referenceSource}</td>
                             <td className="p-3"><span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">{c.status}</span></td>
                             <td className="p-3 text-center">
                                {queued ? (
                                    <span className="text-green-600 font-bold text-xs bg-green-100 px-2 py-1 rounded">In Queue</span>
                                ) : (
                                    <div className="flex justify-center space-x-1">
                                        <button onClick={() => addToQueue(c.id, 'New')} className="text-[10px] bg-slate-800 text-white px-2 py-1 rounded hover:bg-slate-700">New</button>
                                        <button onClick={() => addToQueue(c.id, 'Follow-up')} className="text-[10px] bg-blue-600 text-white px-2 py-1 rounded hover:bg-blue-500">Follow</button>
                                    </div>
                                )}
                             </td>
                             <td className="p-3 text-right">
                                <button onClick={() => handleEditClick(c)} className="text-blue-600 hover:text-blue-800 flex items-center justify-end w-full">
                                   <Edit size={14} className="mr-1"/> Edit
                                </button>
                             </td>
                           </tr>
                         );
                     })}
                   </tbody>
                 </table>
               </div>
           )}
        </div>
      )}
    </div>
  );
};

export default ReceptionistView;
