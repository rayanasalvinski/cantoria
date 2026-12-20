// Pasta de músicas: renomear, mover de gênero e baixar vídeos novos não pode perder favoritas nem mostrar vídeo sem nome.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const navegador = await chromium.launch(), pagina = await navegador.newPage();
await pagina.goto(process.argv[2] || 'http://127.0.0.1:8000/', { waitUntil: 'load' });
const r = await pagina.evaluate(async () => {
  const dir = (name, itens) => ({ kind: 'directory', name, async *values() { yield* itens; } });
  const arq = name => ({ kind: 'file', name, getFile: async () => new File([], name) });
  const resumo = ms => ms.map(({ codigo, titulo, artista, categoria, caminho, melodia, zoom, criada }) => ({ codigo, titulo, artista, categoria, caminho, melodia, zoom, nova: criada > 0 }));
  const antes = await lerPastaMusicas(dir('k', [dir('MPB', [arq('Céu - Lenda.mp4'), arq('Djavan - Oceano.mp4')])]));
  await salvarExtras(antes[0], { melodia: 'gravada', zoom: 120 });
  const pasta = dir('k', [
    dir('MPB', [arq('Djavan - Oceano.mp4')]),
    dir('Samba', [arq('Céu - Lenda.mp4'.normalize('NFD')), arq('._Céu - Lenda.mp4')]),
    dir('Baixadas', [arq('04521.mp4'), arq('Bread - If.mp4')]),
  ]);
  const depois = await lerPastaMusicas(pasta), denovo = await lerPastaMusicas(pasta);
  return { antes: resumo(antes), depois: resumo(depois), denovo: resumo(denovo) };
});
await navegador.close();
const de = (ms, t) => ms.find(m => m.titulo === t);
assert.equal(r.depois.length, 3, 'oculto e vídeo só com código ficam de fora');
assert.equal(de(r.depois, 'Lenda').codigo, de(r.antes, 'Lenda').codigo, 'mudar de subpasta manteve o código');
assert.equal(de(r.depois, 'Lenda').categoria, 'Samba');
assert.equal(de(r.depois, 'Lenda').melodia, 'gravada', 'a melodia gravada foi junto');
assert.equal(de(r.depois, 'Lenda').zoom, 120, 'o zoom do vídeo foi junto');
assert.equal(de(r.depois, 'Oceano').codigo, de(r.antes, 'Oceano').codigo);
assert.equal(de(r.depois, 'If').nova, true);
assert.equal(new Set(r.depois.map(m => m.codigo)).size, 3, 'códigos sem repetição');
assert.deepEqual(r.denovo, r.depois, 'reler não muda nada');
console.log('Pasta de músicas: tudo certo');
