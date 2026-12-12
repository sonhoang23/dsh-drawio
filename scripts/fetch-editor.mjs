import { readFile, mkdir, writeFile, rename, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const lock = JSON.parse(await readFile(new URL('../editor-lock.json', import.meta.url), 'utf8'));
const dir = new URL('../.editor-cache/', import.meta.url);
const archive = new URL('draw.war', dir);
function verify(bytes) {
  if (bytes.length !== lock.size || createHash('sha256').update(bytes).digest('hex') !== lock.sha256) throw Error('Draw.io archive integrity mismatch');
}
if (process.argv.includes('--verify')) {
  verify(await readFile(archive));
} else {
  await mkdir(dir, { recursive: true });
  const response = await fetch(lock.url, { signal: AbortSignal.timeout(180000) });
  if (!response.ok || !response.body) throw Error('Download failed: ' + response.status);
  const chunks = []; let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > lock.size) throw Error('Archive exceeds pinned size');
    chunks.push(chunk);
  }
  const bytes = Buffer.concat(chunks);
  verify(bytes);
  const temp = new URL('draw.war.' + process.pid + '.tmp', dir);
  try { await writeFile(temp, bytes, { flag: 'wx' }); await rename(temp, archive); }
  finally { await rm(temp, { force: true }); }
}
console.log('Verified Draw.io ' + lock.version + ' archive; not activated.');
