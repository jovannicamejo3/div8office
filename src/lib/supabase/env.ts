// Public values: safe to ship to the browser. Row level security protects the data.
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export const supabaseConfigured = Boolean(supabaseUrl && supabaseKey);
