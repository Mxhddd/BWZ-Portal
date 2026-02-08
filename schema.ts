
/**
 * OBJECTIVE: COMPLETE SYSTEM RESET & PERMISSION FIX
 * 
 * INSTRUCTIONS:
 * 1. Copy the SQL content below (everything between the backticks).
 * 2. Paste it into the Supabase SQL Editor (https://supabase.com/dashboard/project/_/sql).
 * 3. Click RUN.
 * 4. Login with:
 *    Username: admin
 *    Password: masterkey123
 */

export const DATABASE_SCHEMA_SQL = `
-- ==============================================================================
-- 1. CRITICAL PERMISSIONS FIX (Solves "Permission denied for schema public")
-- ==============================================================================
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, anon, authenticated, service_role;

-- ==============================================================================
-- 2. EXTENSIONS
-- ==============================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- 3. TABLE DEFINITIONS (Idempotent)
-- ==============================================================================

-- 3.1 Profiles (Links to Auth Users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid REFERENCES auth.users ON DELETE CASCADE NOT NULL PRIMARY KEY,
  username text,
  email text,
  role text,
  organization text,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3.2 Clients / Patients
CREATE TABLE IF NOT EXISTS clients (
    id VARCHAR(50) PRIMARY KEY,
    organization VARCHAR(20),
    cnic VARCHAR(20),
    name VARCHAR(100) NOT NULL,
    age INT,
    gender VARCHAR(20),
    religion VARCHAR(50),
    sect VARCHAR(50),
    maritalStatus VARCHAR(20),
    contact VARCHAR(20),
    address TEXT,
    area VARCHAR(100),
    sectorBlock VARCHAR(50),
    street VARCHAR(100),
    referenceSource VARCHAR(50),
    referenceDetail TEXT,
    familyType VARCHAR(20),
    education VARCHAR(50),
    employmentStatus VARCHAR(50),
    emergencyContact VARCHAR(100),
    registrationDate TIMESTAMP,
    isLegacy BOOLEAN DEFAULT FALSE,
    lastVisitDate TIMESTAMP,
    status VARCHAR(20),
    riskProfile JSONB DEFAULT '{"suicidalIdeation": false, "homicidalIntent": false}'::jsonb,
    exitPlanEligible BOOLEAN DEFAULT FALSE,
    totalSpend DECIMAL(10, 2) DEFAULT 0,
    progressNotes JSONB DEFAULT '[]'::jsonb,
    vitals JSONB,
    registeredBy VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3.3 Clinical History
CREATE TABLE IF NOT EXISTS clinical_histories (
    id VARCHAR(50) PRIMARY KEY,
    clientId VARCHAR(50) REFERENCES clients(id),
    diagnosis TEXT,
    chiefComplaints TEXT,
    durationOfIllness TEXT,
    familyHistory TEXT,
    pastPsychMedicalHistory TEXT,
    substanceAbuseHistory TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3.4 MSE Records
CREATE TABLE IF NOT EXISTS mse_records (
    id VARCHAR(50) PRIMARY KEY,
    clientId VARCHAR(50) REFERENCES clients(id),
    date TIMESTAMP NOT NULL,
    appearance TEXT,
    behavior TEXT,
    eyeContact TEXT,
    speechRate TEXT,
    speechVolume TEXT,
    mood TEXT,
    affect TEXT,
    thoughtProcess TEXT,
    thoughtContent TEXT,
    perceptualDisturbances TEXT,
    orientation TEXT,
    attention TEXT,
    memory TEXT,
    insight INT,
    judgment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3.5 MHQoL Records
CREATE TABLE IF NOT EXISTS mhqol_records (
    id VARCHAR(50) PRIMARY KEY,
    clientId VARCHAR(50) REFERENCES clients(id),
    date TIMESTAMP,
    recordedBy VARCHAR(100),
    scores JSONB,
    totalScore INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3.6 Drug Inventory
CREATE TABLE IF NOT EXISTS drug_inventory (
    id VARCHAR(50) PRIMARY KEY,
    organization VARCHAR(20),
    name VARCHAR(100) NOT NULL,
    category VARCHAR(100),
    molecule VARCHAR(100),
    strength VARCHAR(50),
    brand VARCHAR(100),
    manufacturer VARCHAR(100),
    rackLocation VARCHAR(50),
    formulation VARCHAR(50),
    reorderLevel INT DEFAULT 50,
    currentStock DECIMAL(10,2) DEFAULT 0,
    unit VARCHAR(20),
    batches JSONB DEFAULT '[]'::jsonb,
    packetCost DECIMAL(10,2),
    unitsPerPacket INT,
    costPerUnit DECIMAL(10,2),
    tags TEXT[],
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3.7 Prescriptions
CREATE TABLE IF NOT EXISTS prescriptions (
    id VARCHAR(50) PRIMARY KEY,
    organization VARCHAR(20),
    clientId VARCHAR(50) REFERENCES clients(id),
    clientName VARCHAR(100),
    doctorId VARCHAR(100),
    date TIMESTAMP,
    items JSONB, 
    status VARCHAR(20) DEFAULT 'Pending',
    totalCost DECIMAL(10,2),
    specialRisks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3.8 Dispense Logs
CREATE TABLE IF NOT EXISTS dispense_logs (
    id VARCHAR(50) PRIMARY KEY,
    date TIMESTAMP,
    prescriptionId VARCHAR(50) REFERENCES prescriptions(id),
    drugName VARCHAR(100),
    quantity DECIMAL(10,2),
    cost DECIMAL(10,2),
    patientName VARCHAR(100)
);

-- 3.9 Pharmacy Feedback
CREATE TABLE IF NOT EXISTS pharmacy_feedbacks (
    id VARCHAR(50) PRIMARY KEY,
    organization VARCHAR(20),
    date TIMESTAMP,
    clientId VARCHAR(50),
    rxId VARCHAR(50),
    questions JSONB,
    rating INT
);

-- 3.10 Patient Queue
CREATE TABLE IF NOT EXISTS patient_queue (
    id VARCHAR(50) PRIMARY KEY,
    patientId VARCHAR(50) REFERENCES clients(id),
    patientName VARCHAR(100),
    organization VARCHAR(20),
    type VARCHAR(20),
    arrivalTime VARCHAR(20),
    status VARCHAR(20)
);

-- 3.11 Outreach Sessions
CREATE TABLE IF NOT EXISTS outreach_sessions (
    id VARCHAR(50) PRIMARY KEY,
    organization VARCHAR(20),
    location VARCHAR(100),
    date TIMESTAMP,
    nextScheduledDate TIMESTAMP,
    conductedBy VARCHAR(100),
    type VARCHAR(100),
    newPatientCount INT,
    followUpPatientCount INT,
    copDivision VARCHAR(50),
    fieldActivityType VARCHAR(100),
    fieldSessionFormat VARCHAR(50),
    genderBreakdown JSONB,
    pamphletsDistributed INT,
    domainFocus VARCHAR(50),
    participantCount INT,
    resourcesUtilized TEXT,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- 4. SECURITY & RLS POLICIES
-- ==============================================================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical_histories ENABLE ROW LEVEL SECURITY;
ALTER TABLE mse_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE mhqol_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE drug_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE dispense_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE pharmacy_feedbacks ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE outreach_sessions ENABLE ROW LEVEL SECURITY;

-- CLEANUP OLD POLICIES
DO $$ 
DECLARE 
    t text; 
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'profiles', 'clients', 'clinical_histories', 'mse_records', 'mhqol_records', 
        'drug_inventory', 'prescriptions', 'dispense_logs', 'pharmacy_feedbacks', 
        'patient_queue', 'outreach_sessions'
    ] LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Enable all access for authenticated users" ON %I', t);
        EXECUTE format('DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON %I', t);
        EXECUTE format('DROP POLICY IF EXISTS "Users can update own profile" ON %I', t);
        EXECUTE format('DROP POLICY IF EXISTS "Users can insert own profile" ON %I', t);
        EXECUTE format('DROP POLICY IF EXISTS "Admins can manage all profiles" ON %I', t);
        EXECUTE format('DROP POLICY IF EXISTS "Admins can insert profiles" ON %I', t);
        EXECUTE format('DROP POLICY IF EXISTS "Admins can update profiles" ON %I', t);
        EXECUTE format('DROP POLICY IF EXISTS "Admins can delete profiles" ON %I', t);
    END LOOP;
END $$;

-- 4.1 Profile Specific Policies
-- Allow everyone to read profiles (needed for login checks and admin checks)
CREATE POLICY "Profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);

-- Allow users to modify their own profile
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Allow Admins to insert/update/delete ANY profile
-- FIX: Split into specific actions to avoid infinite recursion during SELECT checks
CREATE POLICY "Admins can insert profiles" ON public.profiles FOR INSERT WITH CHECK (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'ADMIN'
);
CREATE POLICY "Admins can update profiles" ON public.profiles FOR UPDATE USING (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'ADMIN'
);
CREATE POLICY "Admins can delete profiles" ON public.profiles FOR DELETE USING (
    (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'ADMIN'
);

-- 4.2 Generic Data Policies (Allow all Authenticated Users to Read/Write Data)
-- This assumes application-level logic handles organization separation.
CREATE POLICY "Enable all access for authenticated users" ON clients FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Enable all access for authenticated users" ON clinical_histories FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Enable all access for authenticated users" ON mse_records FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Enable all access for authenticated users" ON mhqol_records FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Enable all access for authenticated users" ON drug_inventory FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Enable all access for authenticated users" ON prescriptions FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Enable all access for authenticated users" ON dispense_logs FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Enable all access for authenticated users" ON pharmacy_feedbacks FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Enable all access for authenticated users" ON patient_queue FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Enable all access for authenticated users" ON outreach_sessions FOR ALL USING (auth.role() = 'authenticated');


-- ==============================================================================
-- 5. ADMIN USER RECOVERY (HARD RESET)
-- ==============================================================================

-- 5.1 Delete existing admin to prevent conflicts
DELETE FROM public.profiles WHERE email = 'admin@bwz-cop-system.com';
DELETE FROM auth.identities WHERE email = 'admin@bwz-cop-system.com';
DELETE FROM auth.users WHERE email = 'admin@bwz-cop-system.com';

-- 5.2 Insert into auth.users (Secure)
INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    recovery_sent_at,
    last_sign_in_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at,
    confirmation_token,
    email_change,
    email_change_token_new,
    recovery_token
) VALUES (
    '00000000-0000-0000-0000-000000000000',
    'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', -- Static UUID
    'authenticated',
    'authenticated',
    'admin@bwz-cop-system.com',
    crypt('masterkey123', gen_salt('bf')),
    NOW(),
    NOW(),
    NOW(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    NOW(),
    NOW(),
    '',
    '',
    '',
    ''
);

-- 5.3 Insert into auth.identities (Required for Login)
INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at,
    email
) VALUES (
    uuid_generate_v4(),
    'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    '{"sub": "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11", "email": "admin@bwz-cop-system.com"}',
    'email',
    'admin@bwz-cop-system.com',
    NOW(),
    NOW(),
    NOW(),
    'admin@bwz-cop-system.com'
);

-- 5.4 Insert into public.profiles (Linked to Auth ID)
INSERT INTO public.profiles (
    id,
    username,
    email,
    role,
    organization
) VALUES (
    'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    'Master Admin',
    'admin@bwz-cop-system.com',
    'ADMIN',
    'BWZ'
);
`;
