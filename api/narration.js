import { handleApi, landmarkNarration } from '../server/handlers.js';
export default function handler(req, res) {
  if (req.method === 'GET') return landmarkNarration(req, res);
  return handleApi('narration', req, res);
}
