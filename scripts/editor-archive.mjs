import { inflateRawSync, crc32 } from 'node:zlib';
import { createHash } from 'node:crypto';
const decoder = new TextDecoder('utf-8', { fatal: true });
const MAX_FILE = 64 * 1024 * 1024, MAX_TOTAL = 512 * 1024 * 1024;
export function safeArchivePath(raw) {
  const directory = raw.endsWith('/');
  const path = directory ? raw.slice(0,-1) : raw;
  if (!path || path.length > 512 || /[\\:\x00-\x1f\x7f<>|?*"]/u.test(path) ||
      path.split('/').some(p => !p || p === '.' || p === '..' || /[. ]$/.test(p) ||
        /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p)))
    throw Error('Unsafe archive path: ' + JSON.stringify(raw));
  return { path, directory };
}
export function verifyArchive(bytes, lock) {
  if (bytes.length !== lock.size || createHash('sha256').update(bytes).digest('hex') !== lock.sha256)
    throw Error('Draw.io archive integrity mismatch');
}
export function readArchive(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 22) throw Error('Invalid ZIP');
  let end = -1;
  for (let i = bytes.length-22; i >= Math.max(0,bytes.length-65557); i--)
    if (bytes.readUInt32LE(i) === 0x06054b50 && i+22+bytes.readUInt16LE(i+20) === bytes.length) { end=i; break; }
  if (end < 0) throw Error('Missing ZIP end record');
  const count=bytes.readUInt16LE(end+10), start=bytes.readUInt32LE(end+16);
  if (!count || count>50000 || bytes.readUInt16LE(end+4) || bytes.readUInt16LE(end+6) ||
      bytes.readUInt16LE(end+8)!==count || start+bytes.readUInt32LE(end+12)!==end)
    throw Error('Unsupported split, ZIP64 or malformed archive');
  let c=start,total=0;
  const entries=[],names=new Map(),ranges=[];
  for (let i=0;i<count;i++) {
    if (c+46>end || bytes.readUInt32LE(c)!==0x02014b50) throw Error('Invalid central entry');
    const flags=bytes.readUInt16LE(c+8),method=bytes.readUInt16LE(c+10),checksum=bytes.readUInt32LE(c+16);
    const compressed=bytes.readUInt32LE(c+20),size=bytes.readUInt32LE(c+24),n=bytes.readUInt16LE(c+28);
    const next=c+46+n+bytes.readUInt16LE(c+30)+bytes.readUInt16LE(c+32);
    const mode=bytes.readUInt32LE(c+38)>>>16,local=bytes.readUInt32LE(c+42);
    if (next>end || bytes.readUInt16LE(c+34) || (flags & ~0x080e) || ![0,8].includes(method) ||
        size>MAX_FILE || (total+=size)>MAX_TOTAL || (method===0 && compressed!==size))
      throw Error('Unsupported or oversized ZIP entry');
    const raw=bytes.subarray(c+46,c+46+n),entry=safeArchivePath(decoder.decode(raw)),kind=mode&0xf000;
    if (kind && kind!==(entry.directory?0x4000:0x8000)) throw Error('Non-regular archive entry');
    const key=entry.path.normalize('NFC').toLowerCase();
    if (names.has(key)) throw Error('Duplicate archive path: '+entry.path);
    names.set(key,entry.directory);
    if (entry.directory && size) throw Error('Directory with data');
    if (local+30>start || bytes.readUInt32LE(local)!==0x04034b50 ||
        bytes.readUInt16LE(local+6)!==flags || bytes.readUInt16LE(local+8)!==method) throw Error('Invalid local header');
    const ln=bytes.readUInt16LE(local+26),pos=local+30+ln+bytes.readUInt16LE(local+28);
    if (pos+compressed>start || !raw.equals(bytes.subarray(local+30,local+30+ln))) throw Error('Invalid local filename or size');
    ranges.push([local,pos+compressed]);
    entries.push({...entry,method,start:pos,compressed,size,checksum});
    c=next;
  }
  if (c!==end) throw Error('Invalid central directory size');
  for (const key of names.keys()) {
    const p=key.split('/');
    for (let i=1;i<p.length;i++) if (names.get(p.slice(0,i).join('/'))===false) throw Error('File used as directory');
  }
  ranges.sort((a,b)=>a[0]-b[0]);
  for (let i=1;i<ranges.length;i++) if (ranges[i][0]<ranges[i-1][1]) throw Error('Overlapping ZIP entries');
  return entries;
}
export function extractEntry(bytes,entry) {
  const input=bytes.subarray(entry.start,entry.start+entry.compressed);
  const data=entry.method===0?input:inflateRawSync(input,{maxOutputLength:Math.max(1,entry.size)});
  if (data.length!==entry.size || crc32(data)!==entry.checksum) throw Error('Entry integrity mismatch: '+entry.path);
  return data;
}
