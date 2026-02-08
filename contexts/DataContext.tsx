
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { ClientProfile, ClinicalHistory, MSEData, RehabMetrics, Drug, Prescription, OutreachSession, Gender, PatientStatus, ProgressNote, Organization, User, UserRole, EmployeePerformance, QueueItem, DispenseLogEntry, MHQoLRecord, PharmacyFeedback, PerformanceBadge } from '../types';
import { useAuth } from './AuthContext';
import { supabase } from '../lib/supabase';

interface DataContextType {
  clients: ClientProfile[];
  histories: ClinicalHistory[];
  mseRecords: MSEData[];
  metrics: RehabMetrics[];
  mhqolRecords: MHQoLRecord[];
  inventory: Drug[];
  prescriptions: Prescription[];
  sessions: OutreachSession[];
  locations: string[];
  patientQueue: QueueItem[];
  dispenseLogs: DispenseLogEntry[];
  pharmacyFeedbacks: PharmacyFeedback[];
  
  // Intelligence & Actions
  addClient: (client: Omit<ClientProfile, 'organization' | 'id' | 'isLegacy' | 'registrationDate'>, isLegacy?: boolean, legacyDate?: string) => Promise<{ success: boolean, msg: string }>;
  updateClientProfile: (client: ClientProfile) => Promise<{ success: boolean, msg: string }>;
  saveConsultation: (history: ClinicalHistory, mse: MSEData) => Promise<void>;
  addProgressNote: (clientId: string, note: string) => Promise<void>;
  updateClientStatus: (id: string, status: PatientStatus) => Promise<void>;
  calculateClientStatus: (client: ClientProfile) => PatientStatus;
  
  // MHQoL
  addMHQoLRecord: (record: MHQoLRecord) => Promise<void>;

  // Queue Actions
  addToQueue: (clientId: string, type: 'New' | 'Follow-up') => Promise<void>;
  removeFromQueue: (queueId: string) => Promise<void>;
  updateQueueStatus: (queueId: string, status: 'Waiting' | 'In-Consultation' | 'Completed') => Promise<void>;

  // Pharmacy Actions
  addPrescription: (rx: Omit<Prescription, 'organization'>) => Promise<{ success: boolean, msg: string }>;
  dispensePrescription: (rxId: string) => Promise<{ success: boolean; alerts: string[] }>;
  manageInventory: (action: 'ADD' | 'UPDATE' | 'DELETE', drug: Drug) => Promise<void>;
  restockInventory: (drugId: string, qty: number, batchInfo: {expiry: string, cost: number}) => Promise<void>;
  addPharmacyFeedback: (feedback: Omit<PharmacyFeedback, 'organization' | 'id'>) => Promise<void>;
  
  // PRP
  addSession: (session: Omit<OutreachSession, 'organization'>) => Promise<void>;
  
  // Metrics & Analytics
  getAlerts: () => string[];
  getInventoryValuation: () => number;
  getDrugSuggestions: (molecule: string, targetStrength: string) => { drug: Drug, ratio: number } | null;
  calculateEmployeePerformance: (user: User) => EmployeePerformance;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

// Specific Shah Faisal Areas + General Karachi Areas
const KARACHI_AREAS = [
  "UC-01 Natha Khan", "UC-02 Al-Falah", "UC-03 Green Town", "UC-04 Reta Plot",
  "Al-Falah Society", "Rafa-e-Aam Society", "Shamsi Society", "Muhammad Ali Shaheed Society",
  "Al Ghaffar Nagori City", "Delhi Saudagaran Society", "Rafi Garden", "Maaz Garden",
  "Natha Khan Goth", "Moria Khan Goth", "Pak Sadat Colony", "Raita Plot",
  "Shah Faisal Town Block 1", "Shah Faisal Town Block 2", "Shah Faisal Town Block 3", 
  "Shah Faisal Town Block 3A", "Shah Faisal Town Block 4", "Shah Faisal Town Block 5",
  "Rafi Bungalows", "Bagh-e-Malir", "Milliat Town", "New Horizon Care Center (NHCC)",
  "Shah Faisal Colony (General)", "Malir", "Korangi", "Landhi", "Gulshan-e-Iqbal", 
  "Gulistan-e-Jauhar", "North Nazimabad", "Orangi Town", "Lyari", "Saddar", "DHA", 
  "Clifton", "Baldia Town", "Bin Qasim", "Gadap", "Keamari", "Jamshed Road", "PECHS", "Defence View"
];

export const DataProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { organization, currentUser } = useAuth();
  
  const [allClients, setAllClients] = useState<ClientProfile[]>([]);
  const [histories, setHistories] = useState<ClinicalHistory[]>([]);
  const [mseRecords, setMseRecords] = useState<MSEData[]>([]);
  const [mhqolRecords, setMhqolRecords] = useState<MHQoLRecord[]>([]);
  const [metrics, setMetrics] = useState<RehabMetrics[]>([]);
  const [allInventory, setAllInventory] = useState<Drug[]>([]);
  const [allPrescriptions, setAllPrescriptions] = useState<Prescription[]>([]);
  const [allSessions, setAllSessions] = useState<OutreachSession[]>([]);
  const [allQueue, setAllQueue] = useState<QueueItem[]>([]);
  const [dispenseLogs, setDispenseLogs] = useState<DispenseLogEntry[]>([]);
  const [allFeedbacks, setAllFeedbacks] = useState<PharmacyFeedback[]>([]);
  const [locations] = useState<string[]>(KARACHI_AREAS);

  // --- DATA LOADING ---
  const fetchData = async () => {
    if (!organization) return;

    // Fetch Clients
    const { data: clientData } = await supabase.from('clients').select('*').eq('organization', organization);
    if (clientData) setAllClients(clientData as any);

    // Fetch Inventory
    const { data: invData } = await supabase.from('drug_inventory').select('*').eq('organization', organization);
    if (invData) setAllInventory(invData as any);

    // Fetch Prescriptions
    const { data: rxData } = await supabase.from('prescriptions').select('*').eq('organization', organization);
    if (rxData) setAllPrescriptions(rxData as any);

    // Fetch Queue
    const { data: qData } = await supabase.from('patient_queue').select('*').eq('organization', organization);
    if (qData) setAllQueue(qData as any);
    
    // Fetch Histories
    const { data: histData } = await supabase.from('clinical_histories').select('*');
    if (histData) setHistories(histData as any);

    // Fetch MSE
    const { data: mseData } = await supabase.from('mse_records').select('*');
    if (mseData) setMseRecords(mseData as any);
    
    // Fetch Sessions
    const { data: sessData } = await supabase.from('outreach_sessions').select('*').eq('organization', organization);
    if (sessData) setAllSessions(sessData as any);

    // Fetch Logs
    const { data: logsData } = await supabase.from('dispense_logs').select('*');
    if (logsData) setDispenseLogs(logsData as any);
  };

  useEffect(() => {
    fetchData();
  }, [organization]);

  // --- FILTERED DATA (Local derived state for speed) ---
  const clients = allClients.filter(c => c.organization === organization);
  const inventory = allInventory.filter(d => d.organization === organization);
  const prescriptions = allPrescriptions.filter(p => p.organization === organization);
  const sessions = allSessions.filter(s => s.organization === organization);
  const patientQueue = allQueue.filter(q => q.organization === organization);
  const pharmacyFeedbacks = allFeedbacks.filter(f => f.organization === organization);

  // --- ACTIONS ---

  const calculateClientStatus = (client: ClientProfile): PatientStatus => {
    if (client.status === PatientStatus.TERMINATED) return PatientStatus.TERMINATED;
    const lastVisit = new Date(client.lastVisitDate);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - lastVisit.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays > 365) return PatientStatus.RELAPSE;
    if (diffDays > 180) return PatientStatus.DROPPED_OUT;
    return PatientStatus.FOLLOW_UP;
  };

  const addClient = async (clientData: Omit<ClientProfile, 'organization' | 'id' | 'isLegacy' | 'registrationDate'>, isLegacy = false, legacyDate?: string) => {
    if (!organization) return { success: false, msg: 'No Organization Selected' };
    
    let idYear = new Date().getFullYear().toString().slice(-2);
    if (isLegacy && legacyDate) {
        const d = new Date(legacyDate);
        idYear = d.getFullYear().toString().slice(-2);
    }
    
    // Calculate sequence from DB or local state
    // For safety, we use a random ID component or timestamp in a real app, 
    // but sticking to the requested format:
    const sequence = (clients.length + 1).toString().padStart(3, '0');
    const newId = `${organization}-${idYear}-${sequence}`;

    const clientWithOrg: ClientProfile = { 
        ...clientData, 
        id: newId,
        organization,
        isLegacy,
        registrationDate: isLegacy && legacyDate ? legacyDate : new Date().toISOString(),
        registeredBy: currentUser?.username || 'Unknown' 
    };

    const { error } = await supabase.from('clients').insert([clientWithOrg]);
    
    if (error) {
        console.error(error);
        return { success: false, msg: 'Database Error: ' + error.message };
    }
    
    setAllClients(prev => [...prev, clientWithOrg]);
    return { success: true, msg: `Patient Profile Created. Assigned ID: ${newId}` };
  };

  const updateClientProfile = async (client: ClientProfile) => {
    const { error } = await supabase.from('clients').update(client).eq('id', client.id);
    if (!error) {
        setAllClients(prev => prev.map(c => c.id === client.id ? client : c));
        return { success: true, msg: 'Patient Profile Updated' };
    }
    return { success: false, msg: 'Update Failed' };
  };

  const saveConsultation = async (history: ClinicalHistory, mse: MSEData) => {
    const timestamp = Date.now();
    const newHistoryId = `H-${timestamp}`;
    const newMseId = `MSE-${timestamp}`;

    const logHistory = { ...history, id: newHistoryId };
    const logMse = { ...mse, id: newMseId, date: new Date().toISOString() };

    await supabase.from('clinical_histories').insert([logHistory]);
    await supabase.from('mse_records').insert([logMse]);

    // Update Local State for immediate UI reflection
    setHistories(prev => [...prev, logHistory]);
    setMseRecords(prev => [...prev, logMse]);
    
    // Update last visit date
    const client = clients.find(c => c.id === history.clientId);
    if (client) {
        const updated = { ...client, lastVisitDate: new Date().toISOString() };
        await updateClientProfile(updated);
    }
  };

  const addProgressNote = async (clientId: string, note: string) => {
    const newNote: ProgressNote = {
      id: `PN-${Date.now()}`,
      date: new Date().toISOString(),
      note,
      author: currentUser?.username || 'Unknown'
    };
    
    const client = clients.find(c => c.id === clientId);
    if (client) {
        const updatedNotes = [...client.progressNotes, newNote];
        const { error } = await supabase.from('clients').update({ progressNotes: updatedNotes }).eq('id', clientId);
        if(!error) {
             setAllClients(prev => prev.map(c => c.id === clientId ? { ...c, progressNotes: updatedNotes } : c));
        }
    }
  };

  const updateClientStatus = async (id: string, status: PatientStatus) => {
    await supabase.from('clients').update({ status }).eq('id', id);
    setAllClients(prev => prev.map(c => c.id === id ? { ...c, status } : c));
  };

  const addMHQoLRecord = async (record: MHQoLRecord) => {
      await supabase.from('mhqol_records').insert([record]);
      setMhqolRecords(prev => [...prev, record]);
  };

  // --- QUEUE ---
  const addToQueue = async (clientId: string, type: 'New' | 'Follow-up') => {
      if (!organization) return;
      const client = clients.find(c => c.id === clientId);
      if (!client) return;

      const newItem: QueueItem = {
          id: `Q-${Date.now()}`,
          patientId: clientId,
          patientName: client.name,
          organization,
          type,
          arrivalTime: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
          status: 'Waiting'
      };
      await supabase.from('patient_queue').insert([newItem]);
      setAllQueue(prev => [...prev, newItem]);
  };

  const removeFromQueue = async (queueId: string) => {
      await supabase.from('patient_queue').delete().eq('id', queueId);
      setAllQueue(prev => prev.filter(q => q.id !== queueId));
  };

  const updateQueueStatus = async (queueId: string, status: 'Waiting' | 'In-Consultation' | 'Completed') => {
      await supabase.from('patient_queue').update({ status }).eq('id', queueId);
      setAllQueue(prev => prev.map(q => q.id === queueId ? { ...q, status } : q));
  };

  // --- PHARMACY ---
  const addPrescription = async (rx: Omit<Prescription, 'organization'>) => {
    if (!organization) return { success: false, msg: 'No Org' };
    const rxWithOrg: Prescription = { ...rx, organization };
    
    const { error } = await supabase.from('prescriptions').insert([rxWithOrg]);
    if (error) return { success: false, msg: error.message };

    setAllPrescriptions(prev => [...prev, rxWithOrg]);
    return { success: true, msg: 'Rx Sent to Pharmacy' };
  };

  const dispensePrescription = async (rxId: string) => {
    const rx = allPrescriptions.find(p => p.id === rxId);
    if (!rx) return { success: false, alerts: ['Rx Not Found'] };

    // Ideally, this should be a Supabase RPC function for atomicity
    let alerts: string[] = [];
    const inventoryClone = JSON.parse(JSON.stringify(allInventory)) as Drug[];
    const newLogs: DispenseLogEntry[] = [];
    let transactionSuccess = true;

    for (const item of rx.items) {
      const drugIdx = inventoryClone.findIndex(d => d.id === item.drugId);
      if (drugIdx === -1) {
          alerts.push(`Drug ${item.drugName} not found.`);
          transactionSuccess = false;
          continue;
      }
      const drug = inventoryClone[drugIdx];
      if (drug.currentStock < item.quantityToDispense) {
          alerts.push(`Insufficient Stock for ${drug.name}`);
          transactionSuccess = false;
          continue;
      }

      drug.currentStock -= item.quantityToDispense;
      // Note: Batch logic simplified for DB update to just 'batches' json column
      if (drug.currentStock < (drug.reorderLevel || 10)) alerts.push(`Low Stock: ${drug.name}`);

      newLogs.push({
          id: `DL-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          date: new Date().toISOString(),
          prescriptionId: rx.id,
          drugName: drug.name,
          quantity: item.quantityToDispense,
          cost: item.cost,
          patientName: rx.clientName
      });
    }

    if (!transactionSuccess) return { success: false, alerts };

    // Commit to DB
    // 1. Update Inventory items
    for (const drug of inventoryClone) {
        await supabase.from('drug_inventory').update({ currentStock: drug.currentStock, batches: drug.batches }).eq('id', drug.id);
    }
    // 2. Update Prescription Status
    await supabase.from('prescriptions').update({ status: 'Dispensed' }).eq('id', rxId);
    // 3. Add Logs
    await supabase.from('dispense_logs').insert(newLogs);

    // Update Local State
    setAllInventory(inventoryClone);
    setAllPrescriptions(prev => prev.map(p => p.id === rxId ? { ...p, status: 'Dispensed' } : p));
    setDispenseLogs(prev => [...prev, ...newLogs]);

    return { success: true, alerts };
  };

  const manageInventory = async (action: 'ADD' | 'UPDATE' | 'DELETE', drug: Drug) => {
    if (!organization) return;
    const drugWithOrg = { ...drug, organization };
    
    if (action === 'ADD') {
        await supabase.from('drug_inventory').insert([drugWithOrg]);
        setAllInventory(prev => [...prev, drugWithOrg]);
    }
    if (action === 'UPDATE') {
        await supabase.from('drug_inventory').update(drugWithOrg).eq('id', drug.id);
        setAllInventory(prev => prev.map(d => d.id === drug.id ? drugWithOrg : d));
    }
    if (action === 'DELETE') {
        await supabase.from('drug_inventory').delete().eq('id', drug.id);
        setAllInventory(prev => prev.filter(d => d.id !== drug.id));
    }
  };

  const restockInventory = async (drugId: string, qty: number, batchInfo: {expiry: string, cost: number}) => {
    const drug = allInventory.find(d => d.id === drugId);
    if (!drug) return;

    const updatedDrug = {
      ...drug,
      currentStock: drug.currentStock + qty,
      costPerUnit: batchInfo.cost,
      batches: [...drug.batches, { batchId: `B${Date.now()}`, expiryDate: batchInfo.expiry, quantity: qty, costPrice: batchInfo.cost }]
    };

    await supabase.from('drug_inventory').update(updatedDrug).eq('id', drugId);
    setAllInventory(prev => prev.map(d => d.id === drugId ? updatedDrug : d));
  };

  const addPharmacyFeedback = async (feedback: Omit<PharmacyFeedback, 'organization' | 'id'>) => {
      if (!organization) return;
      const newFeedback: PharmacyFeedback = { ...feedback, id: `PF-${Date.now()}`, organization };
      await supabase.from('pharmacy_feedbacks').insert([newFeedback]);
      setAllFeedbacks(prev => [...prev, newFeedback]);
  };

  const addSession = async (session: Omit<OutreachSession, 'organization'>) => {
    if (!organization) return;
    const sessionWithOrg: OutreachSession = { 
        ...session, 
        organization,
        conductedBy: currentUser?.username || 'Unknown'
    };
    await supabase.from('outreach_sessions').insert([sessionWithOrg]);
    setAllSessions(prev => [...prev, sessionWithOrg]);
  };

  // --- ANALYTICS HELPERS ---
  const getAlerts = () => {
    const alerts: string[] = [];
    inventory.forEach(d => {
      if (d.currentStock < d.reorderLevel) alerts.push(`Low Stock: ${d.name}`);
      const nearExpiry = d.batches.some(b => {
         const diff = new Date(b.expiryDate).getTime() - new Date().getTime();
         return diff < 7884000000 && diff > 0; // 3 months
      });
      if (nearExpiry) alerts.push(`Near Expiry: ${d.name}`);
    });
    return alerts;
  };

  const getInventoryValuation = () => {
    return inventory.reduce((total, drug) => total + (drug.currentStock * drug.costPerUnit), 0);
  };
  
  const getDrugSuggestions = (molecule: string, targetStrength: string) => {
    const alternatives = inventory.filter(d => d.molecule === molecule && d.currentStock > 0);
    const targetNum = parseInt(targetStrength.replace(/\D/g,''));
    for (const alt of alternatives) {
       const altNum = parseInt(alt.strength.replace(/\D/g,''));
       if (!isNaN(targetNum) && !isNaN(altNum)) {
          if (altNum === targetNum * 2) return { drug: alt, ratio: 0.5 };
       }
    }
    return null;
  };

  const calculateEmployeePerformance = (user: User): EmployeePerformance => {
      let productivity = 0;
      let quality = 0;
      let impact = 0;
      let badges: PerformanceBadge[] = [];
      let feedback: string[] = [];
      let history: { date: string; score: number }[] = [];

      const now = new Date();
      // Generate last 7 days array
      const last7Days = Array.from({length: 7}, (_, i) => {
          const d = new Date();
          d.setDate(now.getDate() - (6-i));
          return d.toLocaleDateString();
      });

      // Helper to map daily counts to history score
      const mapToHistory = (dates: string[]) => {
          return last7Days.map(dayStr => {
             // Basic date string matching (using Locale Date String for simplicity in client-side filtering)
             const count = dates.filter(d => new Date(d).toLocaleDateString() === dayStr).length;
             // Scoring Logic: 1 unit of work = 20 points, cap at 100 for visualization
             return {
                 date: new Date(dayStr).toLocaleDateString('en-US', { weekday: 'short' }),
                 score: Math.min(100, count * 20)
             };
          });
      };

      if (user.role === UserRole.DOCTOR) {
          // Rx Count (Productivity)
          const myRx = allPrescriptions.filter(p => p.doctorId === user.username || p.doctorId === user.id);
          const rxCount = myRx.length;
          productivity = Math.min(100, (rxCount / 10) * 100); 

          // Notes Quality (Notes vs Unique Patients)
          const patientsSeenIds = new Set(myRx.map(r => r.clientId));
          const myNotes = allClients.flatMap(c => c.progressNotes).filter(n => n.author === user.username);
          const notesCount = myNotes.length;
          quality = patientsSeenIds.size > 0 ? Math.min(100, (notesCount / patientsSeenIds.size) * 100) : 0;
          
          // MHQoL Assessments (Impact)
          const myAssessments = mhqolRecords.filter(r => r.recordedBy === user.username).length;
          impact = Math.min(100, (myAssessments / 5) * 100);

          history = mapToHistory(myRx.map(p => p.date));

          if (productivity > 90) badges.push({ id: 'b1', icon: 'Zap', label: 'High Velocity', color: 'text-yellow-500' });
          if (quality > 90) badges.push({ id: 'b2', icon: 'FileText', label: 'Documentation Pro', color: 'text-blue-500' });
      
      } else if (user.role === UserRole.RECEPTIONIST) {
          // Registrations (Productivity)
          const myRegs = allClients.filter(c => c.registeredBy === user.username);
          productivity = Math.min(100, (myRegs.length / 5) * 100);
          
          quality = 100; // Placeholder until data entry quality metrics are defined
          impact = Math.min(100, (myRegs.length / 5) * 100);
          
          history = mapToHistory(myRegs.map(c => c.registrationDate));

      } else if (user.role === UserRole.PRP_SPECIALIST || user.role === UserRole.OUTREACH_SPECIALIST) {
          // Sessions Conducted
          const mySessions = allSessions.filter(s => s.conductedBy === user.username);
          productivity = Math.min(100, (mySessions.length / 2) * 100);
          
          // Note Verbosity (Quality proxy)
          const notesLength = mySessions.reduce((acc, s) => acc + (s.notes?.length || 0), 0);
          quality = Math.min(100, (notesLength / 500) * 100);
          
          // Participants Reached (Impact)
          const totalParticipants = mySessions.reduce((acc, s) => acc + s.participantCount, 0);
          impact = Math.min(100, (totalParticipants / 20) * 100);
          
          history = mapToHistory(mySessions.map(s => s.date));

      } else {
          // Default empty state for roles without specific individual metrics yet (Pharmacist, Exec, Admin)
          productivity = 0; quality = 0; impact = 0;
          history = last7Days.map(dayStr => ({
             date: new Date(dayStr).toLocaleDateString('en-US', { weekday: 'short' }),
             score: 0
          }));
      }

      const overallScore = Math.round((productivity * 0.4) + (quality * 0.3) + (impact * 0.3));
      
      let ratingLabel = "No Data";
      if (overallScore > 0) {
        ratingLabel = overallScore >= 90 ? "Top Performer" : overallScore >= 75 ? "Exceeding Expectations" : "Needs Improvement";
      }

      // Real Trend Calculation (Last 3 days vs Prev 3 days)
      const recentSum = history.slice(4).reduce((a,b) => a + b.score, 0);
      const prevSum = history.slice(0, 3).reduce((a,b) => a + b.score, 0);
      const trend = recentSum > prevSum ? 'UP' : recentSum < prevSum ? 'DOWN' : 'STABLE';
      const trendValue = Math.abs(recentSum - prevSum); // Raw score difference

      return {
          overallScore, ratingLabel, trend, trendValue,
          productivityScore: Math.round(productivity), qualityScore: Math.round(quality), impactScore: Math.round(impact),
          history, badges, actionableFeedback: feedback
      };
  };

  return (
    <DataContext.Provider value={{
      clients, histories, mseRecords, metrics, mhqolRecords, inventory, prescriptions, sessions, locations,
      patientQueue, dispenseLogs, pharmacyFeedbacks,
      addClient, updateClientProfile, saveConsultation, addProgressNote, updateClientStatus, calculateClientStatus,
      addToQueue, removeFromQueue, updateQueueStatus, addMHQoLRecord,
      addPrescription, dispensePrescription, manageInventory, restockInventory, addPharmacyFeedback,
      addSession, getAlerts, getInventoryValuation, getDrugSuggestions,
      calculateEmployeePerformance
    }}>
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) throw new Error('useData must be used within DataProvider');
  return context;
};
