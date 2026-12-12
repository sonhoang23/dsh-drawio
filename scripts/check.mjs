import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8');
const react = { createElement() { return null; } }, exports = {};
vm.runInNewContext(source, { console, require(id) { assert.equal(id, 'react'); return react; }, exports }, { filename: 'src/client.js' });
const api = exports.__test;
test('recognizes XML and rejects non-XML, entities, and oversized inputs', () => {
  assert.ok(api.validXml(api.blank()));
  assert.ok(api.validXml('<?xml version="1.0"?><mxfile/>'));
  assert.ok(api.validXml('<mxGraphModel/>'));
  assert.equal(api.validXml('<!DOCTYPE mxfile><mxfile/>'), false);
  assert.equal(api.validXml('<mxfile><!ENTITY x "y"></mxfile>'), false);
  assert.equal(api.validXml('<script/>'), false);
  assert.equal(api.validXml('x'.repeat(api.LIMIT + 1)), false);
});
test('normalizes unsafe names', () => {
  assert.equal(api.safeName('../hello.xml'), 'hello.drawio');
  assert.equal(api.safeName('test.drawio'), 'test.drawio');
  assert.equal(api.safeName(''), 'diagram.drawio');
  assert.equal(api.safeName('a:b.xml'), 'a_b.drawio');
});
test('rejects wrong iframe origin, window, events and formats', () => {
  const frame = {}, msg = { origin: api.ORIGIN, source: frame, data: '{"event":"init"}' };
  assert.equal(api.parseEvent(msg, frame).event, 'init');
  assert.equal(api.parseEvent({ ...msg, origin: 'https://evil.example' }, frame), null);
  assert.equal(api.parseEvent({ ...msg, source: {} }, frame), null);
  assert.equal(api.parseEvent({ ...msg, data: '{"event":"unknown"}' }, frame), null);
  assert.equal(api.parseEvent({ ...msg, data: '{broken' }, frame), null);
  assert.equal(api.parseEvent({ ...msg, data: '{"event":"save","xml":123}' }, frame), null);
});
test('built bundle exports a DSH plugin and registers two slots', () => {
  let registration;
  vm.runInNewContext(readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8'),
    { console, window: { __ModuleLoader__: { load(value) { registration = value; } } } });
  assert.equal(registration.id, 'dsh-drawio');
  const plugin = registration.factory(id => { assert.equal(id, 'react'); return react; });
  const names = [], registrations = [];
  plugin.apply({ effect() {}, slots: { inject(name, factory) { names.push(name); [...factory()]; }, register(options, component) { registrations.push({ options, component }); return () => {}; } } });
  assert.deepEqual(names, ['main', 'sidebar.panellist']);
  assert.equal(registrations[0].options.key, 'drawio');
  assert.equal(registrations[1].options.id, 'drawio');
  assert.equal(typeof registrations[0].component, 'function');
  assert.equal(typeof registrations[1].component, 'function');
});
test('manifest and bundle layer are consistent', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const patch = readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8');
  assert.equal(pkg.dsh.client.platform, 'web');
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.match(patch, /name: dsh-drawio/);
});

test('registers a visible Better Sidebar studio tab and disposes it', () => {
  let descriptor, disposed = false;
  const off = api.registerWorkbench({ registerTab(value) { descriptor = value; return () => { disposed = true; }; } });
  assert.equal(descriptor.id, 'dsh-drawio:studio');
  assert.equal(descriptor.title, 'Drawio Studio');
  assert.notEqual(descriptor.hidden, true);
  assert.equal(typeof descriptor.component, 'function');
  off(); assert.ok(disposed);
});

test('local client accepts only release-ticket path and exact opaque handshake',()=>{
  const nonce='a'.repeat(48),prefix='/dsh-drawio/runtime/v32.8.3-'+'b'.repeat(64)+'/'+'c'.repeat(48);
  assert.match(api.localUrl(prefix,nonce),/offline=1/);
  assert.throws(()=>api.localUrl('https://embed.diagrams.net',nonce));
  const win={},port={postMessage(){}},msg={origin:'null',source:win,data:{kind:'dsh-drawio:local-bridge-v1',nonce},ports:[port]};
  assert.equal(api.acceptLocalHandshake(msg,win,nonce),port);
  assert.equal(api.acceptLocalHandshake({...msg,origin:'https://evil.example'},win,nonce),null);
  assert.equal(api.acceptLocalHandshake({...msg,data:{...msg.data,nonce:'bad'}},win,nonce),null);
  assert.equal(api.safeName('diagram.drawio.xml'),'diagram.drawio');
  assert.equal(api.validXml('<mxfile>'+ 'é'.repeat(api.LIMIT/2)+'</mxfile>'),false);
  assert.doesNotMatch(source,/embed\.diagrams\.net/);
});
