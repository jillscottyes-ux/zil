#!/usr/bin/env node
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, readFileSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('=== Environment Check ===');
console.log('Node version:', process.version);
console.log('Current directory:', process.cwd());
console.log('Script directory:', __dirname);

console.log('\n=== Checking node_modules ===');
const nodeModulesPath = join(__dirname, 'node_modules');
console.log('node_modules exists:', existsSync(nodeModulesPath));

const nextPath = join(nodeModulesPath, 'next');
console.log('next package exists:', existsSync(nextPath));

const nextPackageJson = join(nextPath, 'package.json');
console.log('next/package.json exists:', existsSync(nextPackageJson));

if (existsSync(nextPackageJson)) {
  try {
    const pkgContent = readFileSync(nextPackageJson, 'utf8');
    const pkg = JSON.parse(pkgContent);
    console.log('Next.js version:', pkg.version || 'unknown');
  } catch (e) {
    console.log('Could not read next package.json:', e.message);
  }
}

console.log('\n=== Checking build output ===');
const nextBuildPath = join(__dirname, '.next');
console.log('.next directory exists:', existsSync(nextBuildPath));

console.log('\n=== Trying to import Next.js ===');
try {
  const next = await import('next');
  console.log('✅ Next.js imported successfully!');
  console.log('Next.js exports:', Object.keys(next));
} catch (error) {
  console.log('❌ Failed to import Next.js:');
  console.error(error);
}

