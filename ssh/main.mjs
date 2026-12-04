#!/usr/bin/env node
// Entry point for `ssh dalew.com` (pm2 and `npm run ssh` start this file; settings are env vars, see server.mjs).
import { start } from './server.mjs';

start();
