import { createClient } from '@supabase/supabase-js';

// Replace these with your actual Supabase project URL and Anon Key
const supabaseUrl = 'https://acumddrspbeuepedvnup.supabase.co';
const supabaseKey = 'sb_publishable_niqY6BT1R8mlBr3dIPNANQ_HAGGpIxU';

export const supabase = createClient(supabaseUrl, supabaseKey);
// This is the "dbHelpers" your error is complaining about!
export const dbHelpers = {
  // Helper to check if any admin exists in your user_profiles table
  async checkIfAdminExists() {
    const { data, error } = await supabase
      .from('user_profiles')
      .select('id')
      .eq('role', 'admin')
      .limit(1);
    
    if (error) return false;
    return data.length > 0;
  },

  // Helper to create the user profile after signup
  async createUserProfile(profile: { user_id: string; name: string; email: string; role: string; organization_id?: string }) {
    const { data, error } = await supabase
      .from('user_profiles')
      .insert([profile])
      .select()
      .single();
    
    return { data, error };
  }
};