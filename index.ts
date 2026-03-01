
import { https } from 'firebase-functions';
import { app } from './src/server';

export const server = https.onRequest(app);
