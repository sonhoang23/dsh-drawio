const LIMIT=8*1024*1024;
// Deterministic PDF writer shared by contract with browser; parity tested.
export function pdfFromPages(pages){
  if(!Array.isArray(pages)||!pages.length||pages.length>30)throw Error('PDF hỗ trợ tối đa 30 trang mỗi lần');
  let total=0;
  for(const {jpeg,width,height} of pages){
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>16000000||jpeg.length<4||jpeg.length>LIMIT||jpeg[0]!==255||jpeg[1]!==216||jpeg[jpeg.length-2]!==255||jpeg[jpeg.length-1]!==217)throw Error('Ảnh PDF không hợp lệ');
    total+=jpeg.length;if(total>32*1024*1024)throw Error('PDF vượt giới hạn 32 MiB ảnh');
  }
  const chunks=[],offsets=[0];let length=0;
  function add(v){const bytes=typeof v==='string'?Uint8Array.from(v,ch=>ch.charCodeAt(0)):v;chunks.push(bytes);length+=bytes.length;}
  function object(id,...data){offsets[id]=length;add(id+' 0 obj\n');for(const part of data)add(part);add('\nendobj\n');}
  add('%PDF-1.4\n');
  object(1,'<< /Type /Catalog /Pages 2 0 R >>');
  object(2,'<< /Type /Pages /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] /Count '+pages.length+' >>');
  pages.forEach(({jpeg,width,height},i)=>{
    const id=3+i*3,pageWidth=width>height?842:595,pageHeight=width>height?595:842;
    const scale=Math.min((pageWidth-48)/width,(pageHeight-48)/height),w=width*scale,h=height*scale;
    const commands='q\n'+w.toFixed(3)+' 0 0 '+h.toFixed(3)+' '+((pageWidth-w)/2).toFixed(3)+' '+((pageHeight-h)/2).toFixed(3)+' cm\n/Im0 Do\nQ\n';
    object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pageWidth+' '+pageHeight+'] /Resources << /XObject << /Im0 '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');
    object(id+1,'<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n',jpeg,'\nendstream');
    object(id+2,'<< /Length '+commands.length+' >>\nstream\n',commands,'endstream');
  });
  const xref=length,size=offsets.length;
  add('xref\n0 '+size+'\n0000000000 65535 f \n'+offsets.slice(1).map(v=>String(v).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+size+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
  const result=new Uint8Array(length);let cursor=0;for(const chunk of chunks){result.set(chunk,cursor);cursor+=chunk.length;}return result;
}

export function jpegDimensions(bytes){
  if(bytes.length<12||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)return null;
  let i=2;
  while(i+3<bytes.length){
    if(bytes[i++]!==255)return null;
    while(bytes[i]===255)i++;
    const marker=bytes[i++];
    if(marker===0xda||marker===0xd9||marker===0||i+2>bytes.length)return null;
    const size=bytes[i]*256+bytes[i+1];
    if(size<2||i+size>bytes.length)return null;
    if([0xc0,0xc1,0xc2].includes(marker)){
      if(size<8||bytes[i+2]!==8||bytes[i+7]!==3)return null;
      return {height:bytes[i+3]*256+bytes[i+4],width:bytes[i+5]*256+bytes[i+6]};
    }
    i+=size;
  }
  return null;
}
export function pdfFromWorkspacePayload(raw){
  if(typeof raw!=='string'||raw.length>Math.ceil(LIMIT/3)*4+8192)throw Error('PDF payload too large');
  const pages=JSON.parse(raw);
  if(!Array.isArray(pages)||!pages.length||pages.length>30)throw Error('Invalid PDF page count');
  let total=0;
  const frames=pages.map(p=>{
    if(!p||typeof p.jpeg!=='string'||! /^[A-Za-z0-9+/]+={0,2}$/.test(p.jpeg)||p.jpeg.length%4!==0)throw Error('Invalid JPEG data');
    const jpeg=Buffer.from(p.jpeg,'base64');total+=jpeg.length;
    if(total>LIMIT||jpeg.toString('base64')!==p.jpeg)throw Error('Invalid or oversized JPEG data');
    const dims=jpegDimensions(jpeg);
    if(!dims||dims.width!==p.width||dims.height!==p.height||dims.width<1||dims.height<1||dims.width>8192||dims.height>8192||dims.width*dims.height>16000000)throw Error('Invalid JPEG dimensions');
    return {jpeg,...dims};
  });
  const bytes=pdfFromPages(frames);
  if(bytes.length>LIMIT)throw Error('PDF exceeds 8 MiB workspace limit');
  return bytes;
}
