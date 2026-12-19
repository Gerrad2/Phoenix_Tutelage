// Checks the workspace foundation: Node version, pnpm version, and workspace globs.
import { readFileSync, existsSync } from 'node:fs';

const errors = [];
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));

const [major] = process.versions.node.split('.').map(Number);
if (major < 20 || major >= 23) errors.push(`Node ${process.versions.node} is outside 20-22`);

if (pkg.packageManager !== 'pnpm@12.30.1') errors.push('packageManager must pin pnpm@12.30.1');

if (!existsSync('pnpm-workspace.yaml')) errors.push('pnpm-workspace.yaml is missing');
if (!existsSync('tsconfig.base.json')) errors.push('tsconfig.base.json is missing');

if (errors.length) {
    console.error('Workspace check failed:\n- ' + errors.join('\n- '));
    process.exit(1);
}
console.log(`Workspace OK: Node ${process.versions.node}, pnpm pinned to ${pkg.packageManager}`);
