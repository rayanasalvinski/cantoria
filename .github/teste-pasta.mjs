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
// backup num aparelho e restauração em outro: favoritas, letras e ajustes das músicas da pasta vão junto
const b64 = await pagina.evaluate(async () => {
  const c = Object.entries(codigosPasta).find(([k]) => k.includes('Samba'))[1][0];
  favs.add(c); salvarFavs(); vezes[c] = 7; gravar('vezes', vezes); gravar('playlists', [{ nome: 'Minhas', codigos: [c] }]);
  const { blob } = await montarBackup(); return btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())));
});
const restaurar = async antesDeLer => { // a pasta pode ser escolhida antes ou depois de restaurar
  const p = await (await navegador.newContext()).newPage(); await p.goto(process.argv[2] || 'http://127.0.0.1:8000/', { waitUntil: 'load' });
  const v = await p.evaluate(async ([b64, antes]) => {
    const arq = name => ({ kind: 'file', name, getFile: async () => new File([], name) }), dir = (name, itens) => ({ kind: 'directory', name, async *values() { yield* itens; } });
    const pasta = dir('k', [dir('Novas', [arq('Outra - Primeira.mp4')]), dir('Samba', [arq('Céu - Lenda.mp4')])]);
    if (antes) daPasta = await lerPastaMusicas(pasta);
    await restaurarBackup(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'b.cantoria'));
    const naHora = daPasta.find(m => m.titulo === 'Lenda')?.zoom;
    const ms = await lerPastaMusicas(pasta), m = ms.find(m => m.titulo === 'Lenda');
    return { fav: favs.has(m.codigo), vezes: vezes[m.codigo], pl: playlists.find(p => p.nome === 'Minhas')?.codigos[0] === m.codigo, zoom: m.zoom, melodia: m.melodia, naHora, unicos: new Set(ms.map(m => m.codigo)).size };
  }, [b64, antesDeLer]);
  return v;
};
const [comPasta, semPasta] = [await restaurar(true), await restaurar(false)];
await navegador.close();
for (const v of [comPasta, semPasta]) assert.deepEqual({ ...v, naHora: 0 }, { fav: true, vezes: 7, pl: true, zoom: 120, melodia: 'gravada', naHora: 0, unicos: 2 }, 'restaurar perdeu dados das músicas da pasta');
assert.equal(comPasta.naHora, 120, 'o ajuste restaurado vale sem reler a pasta');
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
