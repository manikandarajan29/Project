#!/usr/bin/env node
import { execSync } from 'child_process';

// Set environment variables
process.env.NODE_ENV = 'development';
process.env.PORT = '5000';

try {
  console.log('🔨 Building API server...');
  execSync('pnpm run build', { stdio: 'inherit' });

  console.log('🚀 Starting API server...');
  execSync('pnpm run start', { stdio: 'inherit' });
} catch (error) {
  process.exit(1);
}
