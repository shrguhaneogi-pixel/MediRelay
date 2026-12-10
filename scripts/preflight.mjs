import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const errors = [];
const warnings = [];

// 1. Node version check (>= 20)
const nodeMajor = Number(process.versions.node.split('.')[0]);
if (!Number.isFinite(nodeMajor) || nodeMajor < 20) {
  errors.push(`Node.js >= 20 required; detected ${process.versions.node}`);
} else {
  console.log(`[ok] Node.js ${process.versions.node}`);
}

// 2. Required files check
const requiredFiles = [
  'package.json',
  'next.config.ts',
  'src/lib/auth.ts',
  'src/lib/ingestion.ts',
  'src/lib/handoff-export.ts',
  'src/lib/alerts.ts',
  'src/app/api/health/route.ts',
  'src/app/api/audit/route.ts',
  'src/components/dashboard/audit-trail-drawer.tsx',
];

for (const relPath of requiredFiles) {
  const fullPath = path.join(rootDir, relPath);
  if (!fs.existsSync(fullPath)) {
    errors.push(`Missing required file: ${relPath}`);
  }
}
if (errors.length === 0) {
  console.log(`[ok] All ${requiredFiles.length} required files present`);
}

// 3. Env var readiness matrix
const envMatrix = [
  {
    name: 'DATABASE_URL',
    fallback: 'In-memory repository store',
  },
  {
    name: 'UPSTASH_REDIS_REST_URL',
    fallback: 'Local in-memory sliding-window rate limiter',
  },
  {
    name: 'UPSTASH_REDIS_REST_TOKEN',
    fallback: 'Local in-memory sliding-window rate limiter',
  },
  {
    name: 'GOOGLE_GENERATIVE_AI_API_KEY',
    fallback: 'Deterministic clinical fallback brief',
  },
  {
    name: 'ALERT_WEBHOOK_URL',
    fallback: 'Dry-run structured alert logging',
  },
  {
    name: 'AUTH_SECRET',
    fallback: 'Fail-closed in production (401 for unauthenticated mutating/audit API calls)',
  },
];

console.log('\nEnvironment Readiness Matrix:');
for (const entry of envMatrix) {
  const isSet = Boolean(process.env[entry.name]?.trim());
  if (isSet) {
    console.log(`  [set]      ${entry.name}`);
  } else {
    console.log(`  [fallback] ${entry.name} -> ${entry.fallback}`);
    if (process.env.NODE_ENV === 'production' && entry.name === 'AUTH_SECRET') {
      warnings.push('AUTH_SECRET is unset in production; authenticated API routes will return 401.');
    }
  }
}

// 4. Production build artifacts check
const buildIdPath = path.join(rootDir, '.next', 'BUILD_ID');
if (!fs.existsSync(buildIdPath)) {
  errors.push('Missing production build artifact (.next/BUILD_ID). Run "npm run build" first.');
} else {
  const buildId = fs.readFileSync(buildIdPath, 'utf8').trim();
  console.log(`\n[ok] Production build artifact verified (.next/BUILD_ID: ${buildId})`);
}

if (warnings.length > 0) {
  console.log('\nWarnings:');
  for (const w of warnings) {
    console.warn(`  [warn] ${w}`);
  }
}

if (errors.length > 0) {
  console.error('\nPreflight Failed:');
  for (const e of errors) {
    console.error(`  [fail] ${e}`);
  }
  process.exit(1);
}

console.log('\n[ok] MediRelay AI preflight checks passed.');
