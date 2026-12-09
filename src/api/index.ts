import { createMockApi } from './mock';
import { createSupabaseApi } from './supabase';
import type { Api } from './types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** Uses the real Supabase backend when configured, otherwise the in-memory demo backend. */
export const api: Api = url && key ? createSupabaseApi(url, key) : createMockApi();
export const isDemo = api.mode === 'mock';
