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

async function testarModoBox() {
  const p = await abrir(true);
  const r = await p.evaluate(async () => {
    const esperar = () => new Promise(r => setTimeout(r, 400));
    const visivel = s => !!document.querySelector(s)?.getClientRects().length;
    const o = { pediu: window.__pediu, box: document.body.classList.contains('box'), atalho: visivel('#atalhoTv'), topo: visivel('#tvTopo') };
    boxListou('{"ok":true,"volume":"ESD-USB","arquivos":["MPB/Céu - Lenda.mp4"]}'); await esperar();
    const m = catalogo.find(m => m.titulo === 'Lenda'); o.lenda = !!m; o.codigo = m?.codigo;
    boxListou('{"ok":false}'); await esperar();
    o.semHd = catalogo.filter(m => m.pasta).length; o.aviso = $('#aviso').textContent;
    await new Promise(r => setTimeout(r, 3200)); o.avisoFica = $('#aviso').classList.contains('ver');
    boxListou('{"ok":true,"volume":"ESD-USB","arquivos":["MPB/Céu - Lenda.mp4"]}'); await esperar();
    o.voltou = catalogo.filter(m => m.titulo === 'Lenda').map(m => m.codigo);
    return o;
  });
  assert.ok(r.pediu >= 1, 'O Cantoria não pediu a lista do HD ao app');
  assert.ok(r.box, 'Faltou a marca do modo TV box');
  assert.equal(r.atalho, false, '"Levar para a TV" não deveria aparecer na TV box');
  assert.equal(r.topo, false, 'O botão da TV do topo não deveria aparecer na TV box');
  assert.ok(r.lenda, 'A música do HD não entrou no catálogo');
  assert.equal(r.semHd, 0, 'Sem HD, as músicas dele deveriam sumir');
  assert.equal(r.aviso, 'Ligue o HD das músicas.');
  assert.ok(r.avisoFica, 'O aviso do HD sumiu sozinho');
  assert.deepEqual(r.voltou, [r.codigo], 'Ao religar o HD, a música deveria voltar uma vez só e com o mesmo número');
  const pc = await abrir(false);
  assert.ok(await pc.evaluate(() => !!$('#atalhoTv').getClientRects().length && !document.body.classList.contains('box')), 'No computador, "Levar para a TV" tem que continuar');
}

async function testarSetas() {
  const p = await abrir(true);
  const tecla = async (k, n = 1) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(40); } };
  const viz = await p.evaluate(() => {
    const A = { el: 'A', x: 0, y: 50, w: 10, h: 10 }, B = { el: 'B', x: 40, y: 20, w: 10, h: 10 }, o = { x: 0, y: 0, w: 10, h: 10 };
    return ['ArrowDown', 'ArrowRight', 'ArrowUp'].map(d => vizinho(o, [A, B], d));
  });
  assert.deepEqual(viz, ['A', 'B', null], 'vizinho escolheu errado');
  await p.evaluate(() => { document.activeElement?.blur(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); });
  await tecla('ArrowDown');
  assert.ok(await p.evaluate(() => document.activeElement !== document.body), 'A seta não escolheu nenhum botão');
  assert.ok(await p.evaluate(() => getComputedStyle(document.activeElement).outlineWidth === '4px'), 'Faltou o contorno amarelo');
  if (fotos) await p.screenshot({ path: `${fotos}/box-setas.png` });
  // na busca com o teclado aberto (OK), ←/→ andam no texto
  await p.evaluate(() => { const q = $('#q'); q.focus(); q.value = 'ab'; });
  await tecla('Enter');
  await p.evaluate(() => $('#q').setSelectionRange(1, 1));
  await tecla('ArrowRight');
  assert.deepEqual(await p.evaluate(() => [document.activeElement.id, $('#q').selectionStart]), ['q', 2], 'A seta saiu da busca em vez de andar no texto');
  // janela aberta: as setas ficam dentro dela
  await p.evaluate(() => folha('Teste', [{ rotulo: 'Um', icone: 'note', fn() {} }, { rotulo: 'Dois', icone: 'note', fn() {} }]));
  await p.waitForTimeout(300);
  await tecla('ArrowDown', 4);
  assert.ok(await p.evaluate(() => !!document.activeElement.closest('dialog[open]')), 'A seta saiu da janela aberta');
  await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  // lista longa cresce ao descer
  await p.evaluate(() => {
    for (let i = 0; i < 2800; i++) catalogo.push({ codigo: String(900001 + i), titulo: `Música ${i}`, artista: `Artista ${i}`, categoria: CATS[i % CATS.length], criada: 0, letra: [] });
    abrirAba('musicas'); $('#corpoMus .item button').focus();
  });
  await p.waitForTimeout(300);
  const antes = await p.locator('#corpoMus .item').count();
  await tecla('ArrowDown', 40); await p.waitForTimeout(500);
  assert.ok(await p.locator('#corpoMus .item').count() > antes, 'A lista não cresceu ao descer com a seta');
  // botão escolhido sumiu: a seta recomeça do primeiro
  await p.evaluate(() => document.activeElement.remove());
  await tecla('ArrowDown');
  assert.ok(await p.evaluate(() => document.activeElement === focaveis(camadaAtiva())[0]), 'Sem botão escolhido, a seta deveria ir para o primeiro');
}

async function testarVoltar() {
  const p = await abrir(true);
  const r = await p.evaluate(async () => {
    const esperar = () => new Promise(r => setTimeout(r, 300)), o = {};
    $('#convite').hidden = true; document.querySelectorAll('dialog[open]').forEach(d => d.close());
    folha('Teste', [{ rotulo: 'Um', icone: 'note', fn() {} }]); await esperar();
    o.janela = boxVoltar(); o.janelaFechou = !document.querySelector('dialog[open]');
    abrirAba('musicas'); await esperar();
    o.aba = boxVoltar(); await esperar(); o.inicio = !$('#catalogo').hidden && $('[data-ir="inicio"]').classList.contains('ativo');
    o.sair = boxVoltar();
    $('#palco').hidden = false; window.confirm = () => false;
    o.palcoNao = boxVoltar(); o.palcoAberto = !$('#palco').hidden;
    window.confirm = () => true;
    o.palcoSim = boxVoltar(); o.palcoFechou = $('#palco').hidden;
    return o;
  });
  assert.deepEqual(r, { janela: true, janelaFechou: true, aba: true, inicio: true, sair: false, palcoNao: true, palcoAberto: true, palcoSim: true, palcoFechou: true });
}

async function testarNumeros() {
  const p = await abrir(true);
  await p.evaluate(() => { $('#convite').hidden = true; document.querySelectorAll('dialog[open]').forEach(d => d.close()); $('[data-ir="inicio"]').focus(); });
  for (const k of '10001') await p.keyboard.press(k);
  assert.equal(await p.evaluate(() => $('#q').value), '10001', 'Os números do controle deveriam ir para a busca');
  await p.evaluate(() => { $('#q').value = ''; $('#q').focus(); });
  await p.keyboard.press('7');
  assert.equal(await p.evaluate(() => $('#q').value), '7', 'Número digitado na busca saiu duplicado');
  await p.evaluate(() => { $('#q').value = ''; abrirAba('musicas'); document.querySelector('#musicas button').focus(); });
  await p.keyboard.press('5');
  assert.deepEqual(await p.evaluate(() => [$('#q').value, !$('#catalogo').hidden]), ['5', true], 'Número em outra aba deveria abrir a busca do Início');
}

async function testarTeclado() { // na TV o teclado da tela prende as setas: campo de texto só abre o teclado com OK
  const p = await abrir(true);
  await p.evaluate(() => { $('#convite').hidden = true; document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelector('[data-cat="Todas"], .chip').focus(); });
  await p.keyboard.press('ArrowUp'); await p.waitForTimeout(100);
  assert.deepEqual(await p.evaluate(() => [document.activeElement.id, $('#q').readOnly]), ['q', true], 'A seta chegou na busca já abrindo o teclado');
  await p.keyboard.press('ArrowDown'); await p.waitForTimeout(100);
  assert.notEqual(await p.evaluate(() => document.activeElement.id), 'q', 'A seta para baixo não saiu da busca');
  await p.keyboard.press('ArrowUp'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
  assert.deepEqual(await p.evaluate(() => [document.activeElement.id, $('#q').readOnly]), ['q', false], 'OK na busca deveria abrir o teclado');
  await p.keyboard.type('lenda');
  assert.equal(await p.evaluate(() => $('#q').value), 'lenda');
  await p.evaluate(() => { $('#q').value = ''; $('[data-ir="inicio"]').focus(); });
  for (const k of '10001') await p.keyboard.press(k);
  assert.deepEqual(await p.evaluate(() => [$('#q').value, $('#q').readOnly]), ['10001', true], 'Número do controle deveria ir para a busca sem abrir o teclado');
  await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  assert.ok(await p.evaluate(() => $('#q').readOnly), 'OK depois do número deveria cantar, não abrir o teclado');
}

async function testarHdSaiNoMeio() { // HD ligado e logo tirado: a leitura grande não pode trazer a lista de volta depois do aviso
  const p = await abrir(true);
  const r = await p.evaluate(async () => {
    const cs = Array.from({ length: 10000 }, (_, i) => `Gênero ${i % 12}/Artista ${i} - Música ${i}.mp4`);
    const a = boxListou(JSON.stringify({ ok: true, volume: 'HD', arquivos: cs }));
    const b = boxListou(JSON.stringify({ ok: false }));
    await Promise.all([a, b]);
    return catalogo.filter(m => m.pasta).length;
  });
  assert.equal(r, 0, `Com o HD tirado ficaram ${r} músicas do HD na lista`);
}

async function testarTomSoQuandoMuda() { // na TV box o mudador de tom, sozinho, deixava o vídeo travando: no tom normal o som não passa por ele
  const p = await abrir(true);
  const r = await p.evaluate(async () => {
    const saidas = new Map(), c0 = AudioNode.prototype.connect, d0 = AudioNode.prototype.disconnect;
    AudioNode.prototype.connect = function (n, ...x) { if (!saidas.has(this)) saidas.set(this, new Set()); saidas.get(this).add(n); return c0.call(this, n, ...x); };
    AudioNode.prototype.disconnect = function (...x) { if (!x.length) saidas.delete(this); else saidas.get(this)?.delete(x[0]); return d0.apply(this, x); };
    const entrada = await cadeia(), vai = no => [...(saidas.get(no) || [])].map(n => n.constructor.name).sort().join(',');
    atual = { item: { m: { codigo: 'teste-tom' } } };
    aplicarTom(0); const normal = vai(entrada); aplicarTom(2); const mudado = [vai(entrada), vai(tomNode)]; aplicarTom(0); const volta = vai(entrada);
    atual = null; delete tons['teste-tom'];
    return { temMudador: !!tomNode, normal, mudado, volta };
  });
  const direto = 'AudioDestinationNode,MediaStreamAudioDestinationNode';
  assert.ok(r.temMudador, 'O navegador de teste não criou o mudador de tom');
  assert.equal(r.normal, direto, `No tom normal o som vai para: ${r.normal}`);
  assert.deepEqual(r.mudado, ['AudioWorkletNode', direto], `Com o tom mudado o som vai para: ${r.mudado}`);
  assert.equal(r.volta, direto, `De volta ao tom normal o som vai para: ${r.volta}`);
}

async function testarVideoNativo() { // na TV box o app toca o vídeo do HD (a página por cima travava o vídeo); o Cantoria só manda os comandos
  const p = await (await navegador.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  p.on('pageerror', e => erros.push(`Erro na página: ${e.message}`));
  await p.addInitScript(() => {
    const c = window.__chamadas = []; window.__t = 0;
    window.CantoriaBox = { listar() {}, videoTocar: u => c.push('tocar ' + u), videoPausar: () => c.push('pausar'), videoContinuar: () => c.push('continuar'),
      videoIr: s => c.push('ir ' + s), videoParar: () => c.push('parar'), videoTempo: () => window.__t, videoDuracao: () => 100, videoVolume: v => c.push('volume ' + v) };
  });
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(1500);
  const r = await p.evaluate(async () => {
    const esperar = (ms = 400) => new Promise(r => setTimeout(r, ms));
    boxListou('{"ok":true,"volume":"ESD-USB","arquivos":["MPB/Céu - Lenda.mp4"]}'); await esperar();
    cantarJa({ m: catalogo.find(m => m.titulo === 'Lenda'), cantor: 'Ana' });
    for (let i = 0; i < 40 && !__chamadas.some(c => c.startsWith('tocar')); i++) await esperar(200); // passa a contagem antes da música
    await esperar(300);
    const o = { inicio: [...__chamadas], player: $('#player').getAttribute('src'), transparente: document.body.classList.contains('video-box'),
      tom: !!document.querySelector('#palco .tom')?.getClientRects().length,
      cobre: [[640, 360], [300, 200], [1000, 500], [640, 30], [100, 690]].flatMap(([x, y]) => document.elementsFromPoint(x, y)) // nada opaco na frente do vídeo do app, fora os botões do palco
        .filter(e => !e.closest('#palco') || e.id === 'palco' || e.classList.contains('palco-centro'))
        .filter(e => !/^rgba\(.*, 0\)$|^transparent$/.test(getComputedStyle(e).backgroundColor)).map(e => e.id || e.className || e.tagName) };
    __t = 12.5; await esperar(200); o.tempo = atual?.tocador.tempo(); o.duracao = atual?.tocador.duracao;
    $('#pausa').click(); $('#pausa').click(); o.pausa = __chamadas.slice(-2);
    __t = 100; boxVideo('fim'); await esperar(1500);
    o.fim = { atual: !!atual, parou: __chamadas.includes('parar'), transparente: document.body.classList.contains('video-box') };
    return o;
  });
  assert.deepEqual(r.inicio.filter(c => c.startsWith('tocar')), ['tocar /__box/MPB/C%C3%A9u%20-%20Lenda.mp4'], `O app deveria receber o vídeo para tocar: ${r.inicio}`);
  assert.ok(!r.player, 'Na TV box o vídeo não deveria tocar também na página');
  assert.ok(r.transparente, 'Durante a música a página deveria ficar transparente para o vídeo do app aparecer');
  assert.deepEqual([...new Set(r.cobre)], [], 'Nada da página deveria tapar o vídeo do app (a letra vem no vídeo)');
  assert.equal(r.tom, false, 'Na TV box o tom não muda: os botões de tom não deveriam aparecer');
  assert.equal(r.tempo, 12.5, 'O tempo da música deveria vir do app');
  assert.equal(r.duracao, 100);
  assert.deepEqual(r.pausa, ['pausar', 'continuar']);
  assert.ok(!r.fim.atual && r.fim.parou && !r.fim.transparente, `No fim do vídeo a música deveria acabar: ${JSON.stringify(r.fim)}`);
}

const testes = { testarVideoNativo, testarTomSoQuandoMuda, testarPastaBox, testarMuitas, testarModoBox, testarSetas, testarVoltar, testarNumeros, testarTeclado, testarHdSaiNoMeio };
for (const [nome, t] of Object.entries(testes)) { await t(); console.log('ok', nome); }
await navegador.close();
assert.deepEqual(erros, []);
console.log('TV box: tudo certo');
