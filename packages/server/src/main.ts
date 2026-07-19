import { createServer } from './index';

const PORT = Number(process.env.PORT ?? 8787);

await createServer(PORT);
console.log(`threshold server (authority) listening on ws://localhost:${PORT}`);
