import { readFile, mkdir, mkdtemp, writeFile, rename, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readArchive, extractEntry, verifyArchive } from './editor-archive.mjs';
const lock=JSON.parse(await readFile(new URL('../editor-lock.json',import.meta.url),'utf8'));
const cache=fileURLToPath(new URL('../.editor-cache/',import.meta.url));
const bytes=await readFile(join(cache,'draw.war'));
verifyArchive(bytes,lock);
const entries=readArchive(bytes);
for (const name of ['index.html','js/bootstrap.js','js/main.js','styles/grapheditor.css'])
  if (!entries.some(e=>!e.directory && e.path===name)) throw Error('Missing editor asset: '+name);
const staging=await mkdtemp(join(cache,'stage-'));
try {
  const assets=join(staging,'archive'),files=[];
  await mkdir(assets);
  for (const entry of entries) {
    if (entry.directory) continue;
    const data=extractEntry(bytes,entry),target=join(assets,...entry.path.split('/'));
    await mkdir(dirname(target),{recursive:true});
    await writeFile(target,data,{flag:'wx'});
    files.push({path:entry.path,size:data.length,sha256:createHash('sha256').update(data).digest('hex')});
  }
  files.sort((a,b)=>a.path.localeCompare(b.path,'en'));
  const licenses=files.filter(e=>/(?:^|\/)(?:license|licence|notice|copying|third[-_ ]?party|copyright)[^/]*$/i.test(e.path));
  await writeFile(join(staging,'inventory.json'),JSON.stringify({version:lock.version,archiveSha256:lock.sha256,activated:false,files,licenses},null,2)+'\n',{flag:'wx'});
  const dest=join(cache,'review-'+lock.sha256);
  await rename(staging,dest);
  console.log('Prepared review-only archive: '+dest+' ('+files.length+' files; '+licenses.length+' license candidates). Not served.');
} finally {
  await rm(staging,{recursive:true,force:true});
}
