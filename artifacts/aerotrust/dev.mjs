#!/usr/bin/env node
import { execSync } from 'child_process';

// Set environment variables for Vite dev server
process.env.PORT = process.env.PORT || '3000';
process.env.BASE_PATH = process.env.BASE_PATH || '/';

console.log(`🚀 Starting Aerotrust dev server on http://localhost:${process.env.PORT}`);

try {
  execSync('vite --config vite.config.ts --host 0.0.0.0', { stdio: 'inherit' });
} catch (error) {
  process.exit(1);
}
