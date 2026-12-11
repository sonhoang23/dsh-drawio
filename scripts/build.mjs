import { readFileSync, writeFileSync } from 'node:fs';
const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8');
const result = "console.info(\'[dsh-drawio] client bundle arrived\');\nwindow.__ModuleLoader__.load({\n  id: 'dsh-drawio',\n  factory: (require) => {\n    const module = { exports: {} };\n    const exports = module.exports;\n" + source + "\n    return module.exports;\n  }\n});\n";
writeFileSync(new URL('../lib/client.js', import.meta.url), result);
console.log('Built lib/client.js');
