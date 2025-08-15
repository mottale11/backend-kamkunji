#!/usr/bin/env node

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Set environment variables
process.env.NODE_ENV = process.env.NODE_ENV || 'development';
process.env.PORT = process.env.PORT || '5000';

// Check if .env file exists, if not create a basic one
import { existsSync, writeFileSync } from 'fs';
const envPath = join(__dirname, '.env');

if (!existsSync(envPath)) {
  console.log('Creating basic .env file...');
  const envContent = `# Server Configuration
PORT=5000
NODE_ENV=development

# Supabase Configuration (Update these with your actual values)
SUPABASE_URL=your_supabase_project_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# JWT Secrets (Generate secure random strings)
JWT_SECRET=your_jwt_secret_key_here
CUSTOMER_JWT_SECRET=your_customer_jwt_secret_key_here

# CORS Origins
FRONTEND_URL=http://localhost:3000
ADMIN_FRONTEND_URL=http://localhost:3001

# WhatsApp Integration
WHATSAPP_NUMBER=254700123456
`;
  
  writeFileSync(envPath, envContent);
  console.log('Created .env file. Please update it with your actual Supabase credentials.');
}

// Start the server
console.log('🚀 Starting Kamkunji Backend Server...');
console.log(`📊 Environment: ${process.env.NODE_ENV}`);
console.log(`🔗 Port: ${process.env.PORT}`);

const server = spawn('node', ['src/index.js'], {
  stdio: 'inherit',
  cwd: __dirname,
  env: process.env
});

server.on('error', (error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});

server.on('exit', (code) => {
  if (code !== 0) {
    console.error(`Server exited with code ${code}`);
    process.exit(code);
  }
});

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down server...');
  server.kill('SIGINT');
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Shutting down server...');
  server.kill('SIGTERM');
});
