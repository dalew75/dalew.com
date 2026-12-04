#!/usr/bin/env node
// Entry point for `ssh dalew.com` (pm2 and `npm run ssh` start this file; settings are env vars, see server.mjs).
import { start } from './server.mjs';

// One visitor's bad moment must never take the server down for everyone.
process.on('unhandledRejection', (e) => console.error('[dalew-ssh] unhandled:', e?.message || e));
process.on('uncaughtException', (e) => console.error('[dalew-ssh] uncaught:', e?.message || e));

start();
