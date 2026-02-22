import dotenv from 'dotenv';
dotenv.config();

import { startServer } from './server';

void startServer().catch((error) => {
  console.error('❌ GUARDIAN PULSE failed to start:', error);
  process.exit(1);
});
