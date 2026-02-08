
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { UserRole, Organization, User } from '../types';
import { supabase } from '../lib/supabase';
import { createClient } from '@supabase/supabase-js';

// Retrieve credentials from the main instance's config to reuse for the temp client
const SUPABASE_URL = 'https://koafroefxddayhgzewcj.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtvYWZyb2VmeGRkYXloZ3pld2NqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI0NDc0ODYsImV4cCI6MjA3ODAyMzQ4Nn0.qHemVTtPgkMnVWRXzBR3h85v8d1pbOrRczGaUQNoJXc';

export type CopMode = 'FIELD' | 'CAMPSITE';

interface AuthContextType {
  currentUser: User | null;
  userRole: UserRole | null;
  organization: Organization | null;
  copMode: CopMode | null;
  
  // Auth Actions
  login: (username: string, password: string) => Promise<{ success: boolean, msg: string }>;
  logout: () => void;
  selectOrganization: (org: Organization, mode?: CopMode) => void;
  initializeAdmin: () => Promise<{ success: boolean, msg: string }>;
  
  // Admin User Management
  users: User[];
  registerUser: (name: string, role: UserRole, org: Organization) => Promise<{ success: boolean, user?: User, msg?: string }>;
  deleteUser: (id: string) => Promise<void>;
  resetUserPassword: (id: string) => Promise<string>; // Returns new password
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  
  // Organization state
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [copMode, setCopMode] = useState<CopMode | null>(null);

  const userRole = currentUser ? currentUser.role : null;

  // Initial Check for Session
  useEffect(() => {
    const checkSession = async () => {
        const { data: { session } } = await supabase.auth.getSession();
        if (session && session.user) {
            // Fetch Profile
            const { data: profile } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', session.user.id)
                .single();
            
            if (profile) {
                setCurrentUser({
                    id: session.user.id,
                    name: profile.username || session.user.email, // Using username from profile as name
                    username: session.user.email || '',
                    password: '', // Should not be stored/retrieved
                    role: profile.role as UserRole,
                    organization: profile.organization as Organization,
                    createdAt: session.user.created_at
                });
                setOrganization(profile.organization as Organization);
            }
        }
    };
    checkSession();
  }, []);

  // Fetch all users for Admin View
  useEffect(() => {
    const fetchUsers = async () => {
        const { data, error } = await supabase.from('profiles').select('*');
        if (data) {
            const mappedUsers: User[] = data.map((p: any) => ({
                id: p.id,
                name: p.username || 'Unknown',
                username: p.email || 'No Email',
                password: '(Hidden)', // Passwords are hashed in auth.users
                role: p.role as UserRole,
                organization: p.organization as Organization,
                createdAt: p.created_at
            }));
            setUsers(mappedUsers);
        }
    };
    fetchUsers();
  }, []);

  const login = async (username: string, password: string) => {
    if (!organization) return { success: false, msg: 'Select Organization first.' };

    // Note: Supabase Auth uses Email by default. We are assuming 'username' input is email here, 
    // or we construct a fake email if you strictly want usernames (e.g. username@system.com)
    // For this implementation, we assume the input is an EMAIL.
    let email = username;
    if (!username.includes('@')) {
        // Fallback for simple usernames if needed (requires consistent convention)
        email = `${username.toLowerCase()}@bwz-cop-system.com`;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
        email: email,
        password: password,
    });

    if (error) {
      return { success: false, msg: error.message };
    }

    if (data.user) {
        // Fetch Role from Profiles table
        let { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', data.user.id)
            .single();

        // SELF-HEALING: If Admin login succeeds (Auth) but Profile missing (DB), create it.
        // This handles cases where SQL seed created Auth but not Profile, or Profile was deleted.
        if ((!profile || profileError) && email === 'admin@bwz-cop-system.com') {
             console.log("Admin Profile missing, repairing...");
             const { error: insertError } = await supabase.from('profiles').insert([{
                 id: data.user.id,
                 username: 'Master Admin',
                 email: 'admin@bwz-cop-system.com',
                 role: UserRole.ADMIN,
                 organization: 'BWZ'
             }]);
             
             if (insertError) {
                 console.error("Self-healing failed:", insertError);
                 return { success: false, msg: 'Profile missing & repair failed: ' + insertError.message };
             } else {
                 // Fetch again after repair
                 const { data: newProfile } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
                 profile = newProfile;
                 profileError = null;
             }
        }

        if (profileError || !profile) {
            await supabase.auth.signOut();
            return { success: false, msg: 'Profile not found. The User exists in Auth but has no Profile data. Run the SQL Reset Script.' };
        }

        // Role/Org Verification
        // Note: If profile.organization is NULL (due to manual creation without org), we default to selected or show error
        const userOrg = profile.organization || 'BWZ'; // Default to BWZ if null to prevent lockout if user fixes data manually
        
        if (profile.role !== UserRole.ADMIN) {
            if (userOrg !== organization) {
                await supabase.auth.signOut();
                return { success: false, msg: `Access Denied: Account belongs to ${userOrg}.` };
            }
        }

        setCurrentUser({
            id: data.user.id,
            name: profile.username, // Using stored name
            username: email,
            password: '', 
            role: profile.role as UserRole,
            organization: userOrg as Organization,
            createdAt: data.user.created_at
        });

        return { success: true, msg: 'Login Successful' };
    }
    return { success: false, msg: 'Unknown Error' };
  };
  
  const logout = async () => {
      await supabase.auth.signOut();
      setCurrentUser(null);
  };
  
  const selectOrganization = (org: Organization, mode?: CopMode) => {
    setOrganization(org);
    setCopMode(mode || null);
    // Optional: Logout on org switch if strict security needed
    // setCurrentUser(null); 
  };

  // --- ADMIN UTILS (SUPABASE) ---

  const initializeAdmin = async () => {
      // 1. Attempt to create the user in Auth
      const { data, error } = await supabase.auth.signUp({
          email: 'admin@bwz-cop-system.com',
          password: 'masterkey123',
      });

      if (error) {
          // If user exists, that's fine, we just need to ensure profile exists
          if (error.message.includes('already registered')) {
               return { success: false, msg: 'User already exists. Try logging in. If password lost, use Supabase Dashboard.' };
          }
          return { success: false, msg: error.message };
      }

      if (data.user) {
          // 2. Insert Profile (if session exists, i.e., email confirm off)
          if (data.session) {
              const { error: profileError } = await supabase.from('profiles').upsert([{
                 id: data.user.id,
                 username: 'Master Admin',
                 email: 'admin@bwz-cop-system.com',
                 role: UserRole.ADMIN,
                 organization: 'BWZ'
              }]);
              if (profileError) return { success: false, msg: 'User created but Profile failed: ' + profileError.message };
              
              return { success: true, msg: 'Admin Initialized. You can now login.' };
          } else {
              return { success: true, msg: 'Admin account created! Please CONFIRM EMAIL in Supabase Dashboard, then login.' };
          }
      }
      return { success: false, msg: 'Initialization failed.' };
  };

  const registerUser = async (name: string, role: UserRole, org: Organization) => {
     // 1. Generate Credentials
     // Ensure clean name is alphanumeric. Default to 'user' if empty.
     const cleanName = name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'user';
     
     // Generate random serial for uniqueness (4 digits)
     const randomSerial = Math.floor(Math.random() * 9000 + 1000).toString();
     
     // Construct email with serial to avoid uniqueness errors and invalid formats (e.g. ending in .exe)
     const email = `${cleanName}.${role.substring(0,3).toLowerCase()}${randomSerial}@bwz-cop-system.com`;
     
     const password = Math.random().toString(36).slice(-8);

     // 2. Create a TEMPORARY client to sign up the user WITHOUT logging out the Admin
     const tempClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: {
            persistSession: false, 
            autoRefreshToken: false,
            detectSessionInUrl: false
        }
     });

     // 3. Create Auth User
     const { data: authData, error: authError } = await tempClient.auth.signUp({
        email,
        password,
     });

     if (authError) {
         console.error('Registration Error:', authError);
         // SPECIFIC ERROR HANDLING FOR RATE LIMITS
         if (authError.message.includes('rate limit') || authError.status === 429) {
             return { 
                 success: false, 
                 msg: 'Supabase Email Rate Limit Hit. To fix: Go to Supabase Dashboard -> Authentication -> Providers -> Email -> Disable "Confirm Email".' 
             };
         }
         return { success: false, msg: authError.message };
     }

     if (!authData.user) {
         return { success: false, msg: 'User creation failed. No user data returned.' };
     }

     // 4. Create Profile Record
     // IMPORTANT: We use the MAIN `supabase` client (where Admin is logged in) to insert the profile.
     // This ensures that even if `tempClient` did not get a session (e.g. email confirmation required),
     // the Admin can still insert the profile record thanks to the "Admins can manage all profiles" RLS policy.
     const newProfile = {
         id: authData.user.id,
         username: name,
         email: email, // Store email so admin can see it
         role: role,
         organization: org
     };

     const { error: profileError } = await supabase
        .from('profiles')
        .insert([newProfile]);

     if (profileError) {
         console.error('Profile Creation Error:', profileError);
         return { success: false, msg: 'Auth created but Profile insert failed (Check RLS): ' + profileError.message };
     }

     // 5. Update local state for UI feedback
     const newUser: User = {
         id: authData.user.id,
         name,
         username: email,
         password, // Display once
         role,
         organization: org,
         createdAt: new Date().toISOString()
     };

     setUsers(prev => [...prev, newUser]);
     return { success: true, user: newUser };
  };

  const deleteUser = async (id: string) => {
      await supabase.from('profiles').delete().eq('id', id);
      setUsers(prev => prev.filter(u => u.id !== id));
  };

  const resetUserPassword = async (id: string) => {
      const newPass = Math.random().toString(36).slice(-8);
      alert("Note: In a client-only app, password reset requires the user to use 'Forgot Password' email flow. Backend integration required for Admin overrides.");
      return newPass;
  };

  return (
    <AuthContext.Provider value={{ 
        currentUser, userRole, organization, copMode, login, logout, selectOrganization, initializeAdmin,
        users, registerUser, deleteUser, resetUserPassword 
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
