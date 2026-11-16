// Public browser configuration only. Never put service-role, AI provider, or Stripe secret keys here.
window.NOVA_CONFIG = {
  supabaseUrl: "https://YOUR_PROJECT.supabase.co",
  supabaseAnonKey: "YOUR_SUPABASE_ANON_KEY",
  // Set true in your private config.js only after deploying the protected Edge Function.
  enableAiProvider: false
};

