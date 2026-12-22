// Import this first in every test file. The API client's mock applies the rules the backend must enforce, so the
// tests exercise them through the same calls the apps make. Run with: npm test
import './env.mjs';
import { apply } from '../packages/api/src/live.js';

// Back to the sample data: seeded passes, an empty credit ledger, a fresh order board.
export function resetDemo() { localStorage.clear(); apply(); }
