// Abre o app num navegador invisível e falha se aparecer algum erro (inclusive os console.assert do próprio app).
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:8000/';
const erros = [];
const navegador = await chromium.launch();
const pagina = await navegador.newPage();
pagina.on('pageerror', e => erros.push(`Erro na página: ${e.message}`));
pagina.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) erros.push(`Console: ${m.text()}`); });
await pagina.goto(url, { waitUntil: 'load' });
await pagina.waitForTimeout(3000);
const abriu = await pagina.evaluate(() => typeof catalogo !== 'undefined' && catalogo.length > 0 && !!document.querySelector('#lista .item'));
if (!abriu) erros.push('O catálogo não apareceu na tela inicial.');
await navegador.close();
if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
console.log('App abriu sem erros.');
