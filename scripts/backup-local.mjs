import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const source = path.join(root, '.data', 'kiosco-empty.db');
const destinationDir = path.join(root, '.data', 'backups');
if (!fs.existsSync(source)) { console.error(`No existe la base local: ${source}`); process.exit(1); }
fs.mkdirSync(destinationDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const destination = path.join(destinationDir, `kiosco-${stamp}.db`);
fs.copyFileSync(source, destination);
console.log(JSON.stringify({ source, destination, bytes: fs.statSync(destination).size }));
