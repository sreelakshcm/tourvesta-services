// Vercel discovers Node.js serverless functions from the `api` directory.
// Keeping this thin entry point ensures every rewritten request runs through
// server.js, where MongoDB is connected before Express handles the route.
export { default } from '../server.js';
