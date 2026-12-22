// Modo TV box: o Cantoria dentro do app da TV (window.CantoriaBox), com a lista do HD, setas, Voltar e números.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const url = process.argv[2] || 'http://127.0.0.1:8000/', fotos = process.argv[3];
const navegador = await chromium.launch();
const erros = [];
async function abrir(naBox = false) {
  const p = await (await navegador.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  p.on('pageerror', e => erros.push(`Erro na página: ${e.message}`));
  if (naBox) await p.addInitScript(() => { window.CantoriaBox = { listar() { window.__pediu = (window.__pediu || 0) + 1; } }; });
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(1500);
  return p;
}

async function testarPastaBox() {
  const p = await abrir();
  const r = await p.evaluate(async () => {
    const ms = await lerPastaMusicas(pastaDaBox(['MPB/Céu - Lenda.mp4', 'MPB/._Céu - Lenda.mp4', 'Samba/Zeca # Pagodinho - Deixa?.mp4', 'Outros/04521.mp4']));
    return { n: ms.length, cats: [...new Set(ms.map(m => m.categoria))].sort(), samba: ms.find(m => m.categoria === 'Samba')?.titulo,
      url: urlDaBox('Samba/Zeca # Pagodinho - Deixa?.mp4'), audio: await garantirAudio(ms.find(m => m.categoria === 'MPB')) };
  });
  assert.equal(r.n, 2, 'A pasta da box deveria dar 2 músicas');
  assert.deepEqual(r.cats, ['MPB', 'Samba']);
  assert.equal(r.samba, 'Deixa?');
  assert.equal(r.url, '/__box/Samba/Zeca%20%23%20Pagodinho%20-%20Deixa%3F.mp4');
  assert.equal(r.audio.url, '/__box/MPB/C%C3%A9u%20-%20Lenda.mp4', 'O vídeo da box deveria ir pelo endereço, sem baixar o arquivo');
  assert.ok(r.audio.type.startsWith('video'));
}

async function testarMuitas() {
  const p = await abrir();
  const r = await p.evaluate(async () => {
    const cs = Array.from({ length: 10000 }, (_, i) => `Gênero ${i % 12}/Artista ${i} - Música ${i}.mp4`);
    const t = performance.now(), ms = await lerPastaMusicas(pastaDaBox(cs));
    return { n: ms.length, ms: performance.now() - t };
  });
  assert.equal(r.n, 10000);
  assert.ok(r.ms < 5000, `10 mil músicas levaram ${Math.round(r.ms)} ms`);
}

const testes = { testarPastaBox, testarMuitas };
for (const [nome, t] of Object.entries(testes)) { await t(); console.log('ok', nome); }
await navegador.close();
assert.deepEqual(erros, []);
console.log('TV box: tudo certo');
