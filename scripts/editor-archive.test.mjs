import test from 'node:test';
import assert from 'node:assert/strict';
import { crc32, deflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { safeArchivePath, readArchive, extractEntry, verifyArchive } from './editor-archive.mjs';
function zip(items) {
  const locals=[],centrals=[];let offset=0;
  for (const {name,data='data',method=0,mode=0x81a4,badCrc=false} of items) {
    const n=Buffer.from(name),plain=Buffer.from(data),packed=method===8?deflateRawSync(plain):plain;
    const l=Buffer.alloc(30),c=Buffer.alloc(46),crc=badCrc?0:crc32(plain);
    l.writeUInt32LE(0x04034b50);l.writeUInt16LE(20,4);l.writeUInt16LE(method,8);
    l.writeUInt32LE(crc,14);l.writeUInt32LE(packed.length,18);l.writeUInt32LE(plain.length,22);l.writeUInt16LE(n.length,26);
    c.writeUInt32LE(0x02014b50);c.writeUInt16LE(0x0314,4);c.writeUInt16LE(20,6);
    c.writeUInt16LE(method,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(packed.length,20);c.writeUInt32LE(plain.length,24);
    c.writeUInt16LE(n.length,28);c.writeUInt32LE((mode<<16)>>>0,38);c.writeUInt32LE(offset,42);
    locals.push(l,n,packed);centrals.push(c,n);offset+=l.length+n.length+packed.length;
  }
  const cd=Buffer.concat(centrals),end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(items.length,8);end.writeUInt16LE(items.length,10);
  end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...locals,cd,end]);
}
test('stored and deflated assets retain bytes',()=>{
  const bytes=zip([{name:'index.html',data:'<html/>'},{name:'js/main.js',data:'abc'.repeat(100),method:8}]),entries=readArchive(bytes);
  assert.equal(extractEntry(bytes,entries[0]).toString(),'<html/>');
  assert.equal(extractEntry(bytes,entries[1]).toString(),'abc'.repeat(100));
});
test('rejects path traversal and Windows aliases',()=>{
  for(const path of ['../evil','/root','C:/file','a\\b','a//b','a/../b','a/NUL.txt','a/file.','a/file ']){
    assert.throws(()=>safeArchivePath(path));assert.throws(()=>readArchive(zip([{name:path}])));
  }
});
test('rejects duplicate, case-colliding, symlink and file-directory aliases',()=>{
  for(const items of [[{name:'a'},{name:'a'}],[{name:'A'},{name:'a'}],[{name:'a',mode:0xa1ff}],[{name:'a'},{name:'a/b'}]])assert.throws(()=>readArchive(zip(items)));
});
test('rejects corrupt content and malformed archives',()=>{
  const bytes=zip([{name:'a',badCrc:true}]);
  assert.throws(()=>extractEntry(bytes,readArchive(bytes)[0]),/integrity/);
  assert.throws(()=>readArchive(bytes.subarray(0,bytes.length-1)));
});
test('archive pin requires exact digest and length',()=>{
  const bytes=Buffer.from('data'),lock={size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
  assert.doesNotThrow(()=>verifyArchive(bytes,lock));
  assert.throws(()=>verifyArchive(Buffer.from('date'),lock));assert.throws(()=>verifyArchive(Buffer.from('data!'),lock));
});
