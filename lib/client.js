console.info('[dsh-drawio] client bundle arrived');
window.__ModuleLoader__.load({
  id: 'dsh-drawio',
  factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;
/* Independent DSH Drawio web POC: intentionally no previous plugin code. */
console.info('[dsh-drawio] client factory materializing');
const React = require('react');
const h = React.createElement;
const PANEL_ID = 'drawio';
const ORIGIN = 'https://embed.diagrams.net';
const URL_EDITOR = ORIGIN + '/?embed=1&proto=json&spin=1&libraries=1&saveAndExit=0&noExitBtn=1&suppressNewWindows=1';
const LIMIT = 8 * 1024 * 1024;
function blank() {
  const id = 'p-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36));
  return '<mxfile><diagram id="' + id + '" name="Page-1"><mxGraphModel dx="900" dy="650" grid="1" gridSize="10" page="1" pageWidth="827" pageHeight="1169"><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel></diagram></mxfile>';
}
function validXml(xml) {
  if (typeof xml !== 'string' || !xml.length || xml.length > LIMIT || /<\s*!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)) return false;
  return /^<(mxfile|mxGraphModel)(?:\s|\/?>)/.test(xml.replace(/^\uFEFF/, '').trimStart().replace(/^<\?xml\s[^?]*\?>\s*/i, ''));
}
function safeName(name) {
  const base = String(name || '').split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '_').trim().slice(0, 120).replace(/\.(?:drawio|xml)$/i, '');
  return (base || 'diagram') + '.drawio';
}
function parseEvent(event, win) {
  if (!win || !event || event.source !== win || event.origin !== ORIGIN) return null;
  let data = event.data;
  if (typeof data === 'string') {
    if (data.length > LIMIT + 8192) return null;
    try { data = JSON.parse(data); } catch { return null; }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data) || !['init', 'load', 'autosave', 'save', 'export', 'exit'].includes(data.event)) return null;
  if (data.xml != null && (typeof data.xml !== 'string' || data.xml.length > LIMIT)) return null;
  return data;
}
function downloadXml(xml, name) {
  const url = URL.createObjectURL(new Blob([xml], { type: 'application/xml;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = safeName(name);
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function btn(label, click, style) {
  return h('button', { type: 'button', onClick: click,
    style: Object.assign({ padding: '8px 11px', minHeight: 36, borderRadius: 8,
      border: '1px solid #aeb8c5', background: '#fff', color: '#132438',
      font: '500 13px system-ui', cursor: 'pointer' }, style || {}) }, label);
}
function Icon({ size = 18 }) {
  return h('svg', { width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': true },
    h('rect', { x: 1, y: 2, width: 6, height: 5, rx: 1, stroke: 'currentColor' }),
    h('rect', { x: 13, y: 2, width: 6, height: 5, rx: 1, stroke: 'currentColor' }),
    h('rect', { x: 7, y: 13, width: 6, height: 5, rx: 1, stroke: 'currentColor' }),
    h('path', { d: 'M7 4.5h6M10 4.5V13', stroke: 'currentColor' }));
}
function Page() {
  const frame = React.useRef(null), picker = React.useRef(null);
  const xml = React.useRef(blank()), name = React.useRef('diagram.drawio');
  const modified = React.useRef(false), ready = React.useRef(false);
  const [online, setOnline] = React.useState(false), [label, setLabel] = React.useState(name.current);
  const [dirty, setDirty] = React.useState(false), [status, setStatus] = React.useState('Chưa kết nối');
  const [error, setError] = React.useState('');
  function updateXml(next, changed) {
    if (!validXml(next)) { setError('XML không hợp lệ hoặc quá 8 MiB'); return false; }
    xml.current = next; modified.current = changed; setDirty(changed); setError(''); return true;
  }
  function send(action) {
    const target = frame.current && frame.current.contentWindow;
    if (!target || !online) return false;
    target.postMessage(JSON.stringify(action), ORIGIN); return true;
  }
  function loadEditor(next, fileName) {
    if (ready.current) send({ action: 'load', xml: next, title: fileName, autosave: 1, fit: 1 });
  }
  function canDiscard() {
    return !modified.current || window.confirm('Có thay đổi chưa tải về. Bạn muốn bỏ thay đổi?');
  }
  function newFile() {
    if (!canDiscard()) return;
    name.current = 'diagram.drawio'; setLabel(name.current);
    const next = blank(); updateXml(next, false); loadEditor(next, name.current); setStatus('Sơ đồ mới');
  }
  async function openFile(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file || !canDiscard()) return;
    if (file.size > LIMIT) { setError('Tệp quá 8 MiB'); return; }
    try {
      const next = await file.text();
      if (!validXml(next)) { setError('Chỉ chấp nhận XML Draw.io hợp lệ, không có DOCTYPE/ENTITY'); return; }
      name.current = safeName(file.name); setLabel(name.current);
      updateXml(next, false); loadEditor(next, name.current); setStatus('Đã mở ' + name.current);
    } catch (e) { setError('Không mở được tệp: ' + String(e && e.message || e)); }
  }
  function saveDownload() {
    if (online && ready.current && send({ action: 'export', format: 'xml' })) {
      setStatus('Đang lấy XML mới nhất...'); return;
    }
    if (validXml(xml.current)) {
      downloadXml(xml.current, name.current);
      modified.current = false; setDirty(false);
      setStatus('Đã yêu cầu tải xuống (không lưu workspace)');
    }
  }
  React.useEffect(() => {
    if (!online) return;
    const onMessage = event => {
      const data = parseEvent(event, frame.current && frame.current.contentWindow);
      if (!data) return;
      if (data.event === 'init') {
        ready.current = true; loadEditor(xml.current, name.current);
        setStatus('Đã kết nối'); return;
      }
      if (data.event === 'load') {
        if (data.error) setError('Editor không tải được XML: ' + String(data.error)); return;
      }
      if (data.event === 'autosave') {
        if (typeof data.xml === 'string' && updateXml(data.xml, true)) setStatus('Chưa tải thay đổi về'); return;
      }
      if (data.event === 'save' || (data.event === 'export' && data.format === 'xml')) {
        if (typeof data.xml === 'string' && updateXml(data.xml, false)) {
          downloadXml(data.xml, name.current);
          setStatus('Đã yêu cầu tải xuống (không lưu workspace)');
        } else setError('Không nhận được XML hợp lệ từ editor.');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [online]);
  React.useEffect(() => {
    const onLeave = event => {
      if (!modified.current) return;
      event.preventDefault(); event.returnValue = '';
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, []);
  function disable() {
    if (!canDiscard()) return;
    ready.current = false; setOnline(false); setStatus('Đã tắt chế độ trực tuyến');
  }
  return h('section', { style: { display: 'flex', flexDirection: 'column', width: '100%',
    height: '100%', minWidth: 0, minHeight: 0, background: '#fff', color: '#17212c',
    fontFamily: 'system-ui, sans-serif' } },
    h('header', { style: { display: 'flex', flexWrap: 'wrap', gap: 7, alignItems: 'center',
      padding: 9, borderBottom: '1px solid #dbe1e9', flexShrink: 0 } },
      h('strong', { style: { marginRight: 7 } }, 'DSH Drawio'),
      btn('Mới', newFile), btn('Mở .drawio', () => picker.current && picker.current.click()),
      btn('Tải .drawio', saveDownload, { fontWeight: 700 }),
      online ? btn('Tắt trực tuyến', disable) : null,
      h('input', { ref: picker, type: 'file', onChange: openFile,
        accept: '.drawio,.xml,application/xml,text/xml', style: { display: 'none' } }),
      h('span', { title: label, style: { fontSize: 12, maxWidth: 240, overflow: 'hidden',
        textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginLeft: 'auto' } },
        label + (dirty ? ' • chưa tải về' : ''))),
    error ? h('div', { role: 'alert', style: { padding: 9, background: '#fff0f0', color: '#a31313' } }, error) : null,
    online
      ? h('iframe', { ref: frame, src: URL_EDITOR, title: 'Online Draw.io editor',
          sandbox: 'allow-scripts allow-same-origin allow-forms allow-modals allow-downloads',
          referrerPolicy: 'no-referrer', allow: 'clipboard-read; clipboard-write',
          style: { display: 'block', flex: '1 1 auto', width: '100%', minHeight: 0, minWidth: 0, border: 0 } })
      : h('main', { style: { flex: 1, display: 'flex', flexDirection: 'column',
          justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12, textAlign: 'center' } },
          h('h2', { style: { margin: 0, fontSize: 19 } }, 'Draw.io — bản tích hợp thử nghiệm'),
          h('p', { style: { maxWidth: 640, lineHeight: 1.6, fontSize: 13, margin: 0 } },
            'Bản thử nghiệm sử dụng editor bên ngoài DSH tại embed.diagrams.net. ' +
            'Không sử dụng với dữ liệu nhạy cảm. Lưu hiện tại là tải tệp về thiết bị, không ghi vào workspace.'),
          btn('Tôi đồng ý mở editor trực tuyến', () => {
            ready.current = false; setError(''); setOnline(true); setStatus('Đang kết nối...');
          }, { background: '#175cd3', color: '#fff', borderColor: '#175cd3', padding: '12px 16px' })),
    h('footer', { role: 'status', style: { borderTop: '1px solid #dbe1e9', flexShrink: 0,
      fontSize: 11, padding: '7px 10px', color: '#5b6574' } },
      status + ' · POC trực tuyến · Chưa lưu vào workspace')
  );
}
function registerWorkbench(service) {
  return service.registerTab({ id: 'dsh-drawio:studio', title: 'Drawio Studio', description: 'Create and edit Draw.io diagrams', icon: Icon, order: 73, component: Page });
}
function apply(ctx) {
  ctx.effect(() => {
    const seat = ctx.inject(['betterSidebar'], child => {
      const dispose = registerWorkbench(child.betterSidebar);
      console.info('[dsh-drawio] Better Sidebar studio registered');
      return dispose;
    });
    return () => { void seat.dispose(); };
  }, 'dsh-drawio: workbench integration');
  console.info('[dsh-drawio] client apply');
  ctx.slots.inject('main', function* () {
    console.info('[dsh-drawio] registering main panel');
    yield ctx.slots.register({ name: 'main', key: PANEL_ID }, Page);
  });
  ctx.slots.inject('sidebar.panellist', function* () {
    console.info('[dsh-drawio] registering sidebar panel');
    yield ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 12, label: 'Drawio' }, Icon);
  });
}
exports.name = 'dsh-drawio';
exports.inject = ['slots'];
exports.apply = apply;
exports.PANEL_ID = PANEL_ID;
exports.__test = { ORIGIN, URL_EDITOR, LIMIT, blank, validXml, safeName, parseEvent, registerWorkbench };

    return module.exports;
  }
});
