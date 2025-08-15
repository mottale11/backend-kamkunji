import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
  throw new Error('Missing Supabase environment variables');
}

// Client for public operations (with RLS)
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Admin client for operations that bypass RLS
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

// Database schema
export const TABLES = {
  USERS: 'users',
  ADMIN_USERS: 'admin_users',
  CATEGORIES: 'categories',
  PRODUCTS: 'products',
  ORDERS: 'orders',
  ORDER_ITEMS: 'order_items',
  ITEM_SUBMISSIONS: 'item_submissions',
  CART_ITEMS: 'cart_items',
};

// RPC functions
export const RPC_FUNCTIONS = {
  GET_PRODUCT_STATS: 'get_product_stats',
  GET_ORDER_STATS: 'get_order_stats',
  GET_SUBMISSION_STATS: 'get_submission_stats',
}; 