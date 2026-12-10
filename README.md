# Phoenix

Monorepo for the Phoenix learning platform. Built step by step.

## Requirements
- Node 20 (see `.nvmrc`)
- pnpm 9.12.0 (pinned in `package.json`)

## Setup
```bash
corepack enable          # optional: lets Node pick the pinned pnpm
pnpm install
pnpm check:workspace
```

## Status
Step 1 of the build: workspace foundation. Apps and packages follow in later steps.