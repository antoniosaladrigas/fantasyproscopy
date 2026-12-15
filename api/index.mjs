import { handleRequest } from '../server.mjs';

// Vercel passes the original API route as a rewrite parameter.
export default function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const route = url.searchParams.get('__route');
  if (route !== null) {
    url.searchParams.delete('__route');
    req.url = '/api/' + route + url.search;
  }
  return handleRequest(req, res);
}
