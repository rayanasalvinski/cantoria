// Abre o app num navegador invisível, usa o principal e falha se aparecer algum erro (inclusive os console.assert do próprio app).
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:8000/', fotos = process.argv[3]; // fotos: pasta onde guardar imagens das telas (opcional)
const erros = [];
const navegador = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const vigiar = p => {
  p.on('pageerror', e => erros.push(`Erro na página: ${e.message}`));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) erros.push(`Console: ${m.text()}`); });
};
const confere = (ok, texto) => { if (!ok) erros.push(texto); };
const foto = (p, nome) => fotos && p.screenshot({ path: `${fotos}/${nome}.png` });
async function abrirApp() {
  const contexto = await navegador.newContext({ viewport: { width: 1440, height: 860 } });
  const pagina = await contexto.newPage(); vigiar(pagina);
  await pagina.goto(url, { waitUntil: 'load' });
  await pagina.waitForTimeout(2500);
  confere(await pagina.evaluate(() => catalogo.length > 0 && !!document.querySelector('#lista .item')), 'O catálogo não apareceu na tela inicial.');
  await pagina.evaluate(() => { abrirControleTV = async () => {}; // o teste não deve criar canais no controle pelo celular
    $('#convite').hidden = true; document.querySelectorAll('dialog[open]').forEach(d => d.close()); });
  return pagina;
}

async function testarLista() {
const pagina = await abrirApp();
await foto(pagina, 'inicio');

// lista com milhares de músicas
await pagina.evaluate(() => {
  for (let i = 0; i < 2800; i++) catalogo.push({ codigo: String(900001 + i), titulo: `${String.fromCharCode(65 + i % 26)} música ${i}`, artista: `Artista ${i % 300}`, categoria: CATS[i % CATS.length], criada: 0, letra: [] });
  abrirAba('musicas');
});
const linhas = () => pagina.locator('#corpoMus .item').count();
confere(await linhas() < 300, 'A lista montou todas as músicas de uma vez.');
const antes = await linhas();
await pagina.mouse.move(600, 600); await pagina.mouse.wheel(0, 6000); await pagina.waitForTimeout(500);
confere(await linhas() > antes, 'A lista não cresceu ao rolar.');
await pagina.click('[data-ir-letra="T"]'); await pagina.waitForTimeout(300);
confere(await pagina.locator('#letrasMus [aria-current=true]').textContent() === 'T', 'O índice A–Z não foi para a letra T.');
await foto(pagina, 'musicas');
await pagina.locator('#corpoMus [data-fav="900020"]').scrollIntoViewIfNeeded(); await pagina.waitForTimeout(200);
const rolagem = await pagina.evaluate(() => scrollY);
await pagina.locator('#corpoMus [data-fav="900020"]').click();
confere(await pagina.evaluate(() => favs.has('900020') && $('#corpoMus [data-fav="900020"]').getAttribute('aria-pressed') === 'true'), 'Favoritar não acendeu o coração.');
confere(Math.abs(await pagina.evaluate(() => scrollY) - rolagem) < 5, 'Favoritar fez a lista pular.');
await pagina.fill('#qMus', 'musica 2799'); await pagina.waitForTimeout(400);
confere(await linhas() <= 2 && await pagina.getByText('R música 2799').count() === 1, 'A busca não achou a música procurada.'); // 2: o número de outra também tem 2799
await pagina.fill('#qMus', ''); await pagina.waitForTimeout(300);

// celular: nada passa da largura da tela
await pagina.setViewportSize({ width: 375, height: 740 });
for (const aba of ['catalogo', 'musicas', 'fila']) {
  await pagina.evaluate(a => abrirAba(a), aba); await pagina.waitForTimeout(400);
  confere(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `A tela ${aba} ficou mais larga que o celular.`);
  await foto(pagina, 'celular-' + aba);
}
}

async function testarTv() {
const pagina = await abrirApp();
// vídeo pequeno com a letra na imagem, gravado na hora
await pagina.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 320; c.height = 180; const g = c.getContext('2d');
  const gr = new MediaRecorder(c.captureStream(25), { mimeType: 'video/webm' }), partes = [];
  gr.ondataavailable = e => partes.push(e.data); gr.start();
  const t0 = performance.now();
  while (performance.now() - t0 < 10000) { const t = performance.now() - t0; g.fillStyle = '#234'; g.fillRect(0, 0, 320, 180); g.fillStyle = '#fff'; g.font = '30px sans-serif'; g.fillText(`Letra ${(t / 1000).toFixed(1)}`, 80, 100); await new Promise(requestAnimationFrame); }
  await new Promise(ok => { gr.onstop = ok; gr.stop(); });
  const audio = new File(partes, 'v.webm', { type: 'video/webm' });
  for (const k of [1, 2]) catalogo.push({ codigo: `99000${k}`, titulo: `Vídeo ${k}`, artista: 'Teste', categoria: 'Outros', criada: 0, letra: [], audio });
  const p = ['990001', '10001', '10002']; p.forEach((c, i) => fila.push({ m: catalogo.find(m => m.codigo === c), cantor: 'ABC'[i] })); renderFila();
});
const abrindo = pagina.waitForEvent('popup');
await pagina.evaluate(() => abrirJanelaTv('width=1280,height=720'));
const tv = await abrindo; vigiar(tv); await tv.setViewportSize({ width: 1920, height: 1080 }); await tv.waitForTimeout(400);
confere(await tv.locator('#espFila .item').count() === 3, 'A TV não mostrou a fila antes da música.');
await foto(tv, 'tv-espera');
confere(await tv.evaluate(() => document.compatMode === 'CSS1Compat' && !!document.querySelector('link[rel=stylesheet]')), 'A janela da TV abriu sem o estilo do app.');
await pagina.evaluate(() => { tocarFila(); });
await tv.waitForTimeout(1200);
confere(await tv.locator('#contagem').isVisible(), 'A contagem não apareceu na TV.');
await pagina.waitForFunction(() => atual && $('#player').currentTime > 2.5, null, { timeout: 15000 });
const medir = () => pagina.evaluate(() => { const v = tv.document.querySelector('#player'), r = v.getBoundingClientRect();
  return { atraso: Math.abs(v.currentTime - $('#player').currentTime), larg: r.width, alt: r.height, mudo: v.muted, pausado: v.paused }; });
let m = await medir();
confere(m.larg === 1920 && m.alt === 1080, `O vídeo não ocupou a TV toda: ${m.larg}×${m.alt}.`);
confere(m.atraso < 0.15, `O vídeo da TV está ${m.atraso.toFixed(2)} s fora do som.`);
confere(m.mudo, 'O vídeo da TV não está mudo.');
await foto(tv, 'tv-video'); await foto(pagina, 'mac-mesa');
await pagina.click('#barraBaixo [data-aba=fila]');
await pagina.click('#listaFila [data-mover="1"][data-para="0"]');
confere(await pagina.evaluate(() => fila[0].cantor === 'C' && !!atual), 'Não deu para mudar a fila durante a música.');
await foto(pagina, 'mac-fila');
await pagina.evaluate(() => mostrarReacao('🔥'));
confere(await tv.locator('.reacao').count() === 1, 'A reação não apareceu na TV.');
await pagina.evaluate(() => { codigoTV = 'KBTM'; qrSvg = '<svg viewBox="0 0 9 9"><path d="M0 0h4v4H0zM5 5h4v4H5z"/></svg>'; $('#ctlQR').innerHTML = qrSvg; $('#ctlCodigo').textContent = codigoTV; $('#dlgControle').showModal(); });
await tv.waitForTimeout(400);
confere(await tv.locator('#tvQr').isVisible(), 'O QR não apareceu na TV.');
await foto(tv, 'tv-qr'); await foto(pagina, 'mac-qr');
await pagina.evaluate(() => $('#dlgControle').close());
await pagina.click('#pausa'); await pagina.waitForTimeout(400);
m = await medir(); confere(m.pausado && m.atraso < 0.1, 'A pausa não chegou à TV.');
await pagina.click('#pausa');
await pagina.waitForFunction(() => !$('#nota').hidden, null, { timeout: 25000 });
await tv.waitForTimeout(400);
confere(await tv.locator('#nota').isVisible() && !await tv.locator('#notaSeguir').isVisible(), 'A nota não apareceu certa na TV.');
await foto(tv, 'tv-nota'); await foto(pagina, 'mac-nota');
await pagina.click('#notaSeguir'); await pagina.waitForFunction(() => !!atual, null, { timeout: 10000 });
await tv.waitForFunction(() => !!document.querySelector('#letra .linha.atual')?.textContent, null, { timeout: 8000 });
await foto(tv, 'tv-letra'); await foto(pagina, 'mac-letra');
await tv.close(); await pagina.waitForTimeout(600);
confere(await pagina.evaluate(() => !!atual && !document.body.classList.contains('com-tv')), 'Fechar a janela da TV devia manter a música e devolver o palco.');
await pagina.click('#sair');

// sem a TV: vídeo na tela toda e botões que somem
await pagina.evaluate(() => { fila.length = 0; fila.push({ m: catalogo.find(m => m.codigo === '990002'), cantor: 'D' }); tocarFila(); });
await pagina.waitForFunction(() => !!atual, null, { timeout: 10000 });
await pagina.mouse.move(500, 300); await pagina.waitForTimeout(500); await foto(pagina, 'mac-video');
confere(await pagina.evaluate(() => $('#player').getBoundingClientRect().height === innerHeight), 'O vídeo não ocupou a tela do app.');
await pagina.waitForTimeout(3400);
confere(await pagina.evaluate(() => getComputedStyle($('.dock')).opacity === '0'), 'Os botões não sumiram de cima do vídeo.');
await pagina.mouse.move(520, 320); await pagina.waitForTimeout(500);
confere(await pagina.evaluate(() => getComputedStyle($('.dock')).opacity === '1'), 'Os botões não voltaram ao mexer o mouse.');
await pagina.click('#sair');

}

// app e celular conversando por um canal de mentira (BroadcastChannel no lugar do Supabase)
async function testarCelular() {
  const contexto = await navegador.newContext({ viewport: { width: 1440, height: 860 } });
  const canalFalso = () => { supabaseCliente = async () => supa = { removeChannel() {}, channel(nome) {
    const bc = new BroadcastChannel(nome), ouvintes = [];
    bc.onmessage = e => ouvintes.filter(o => o[0] === e.data.event).forEach(o => o[1](e.data));
    return { on(_, { event }, fn) { ouvintes.push([event, fn]); return this; }, subscribe(fn) { setTimeout(() => fn('SUBSCRIBED'), 50); }, send(m) { bc.postMessage(JSON.parse(JSON.stringify(m))); } };
  } }; };
  const app = await contexto.newPage(); vigiar(app);
  await app.goto(url, { waitUntil: 'load' }); await app.evaluate(canalFalso);
  await app.evaluate(() => { $('#convite').hidden = true; return abrirControleTV(); });
  const codigo = await app.evaluate(() => codigoTV);
  await foto(app, 'qr-opcao'); await app.evaluate(() => $('#dlgControle').close());
  const cel = await contexto.newPage(); vigiar(cel); await cel.setViewportSize({ width: 390, height: 800 });
  await cel.goto(url, { waitUntil: 'load' }); await cel.evaluate(canalFalso);
  await cel.evaluate(c => { abrirControleTV = async () => {}; entrarControle(c); }, codigo); // as duas abas dividem o armazenamento: sem isto, o celular também viraria TV
  await cel.waitForSelector('#ctlLista .item'); await cel.fill('#ctlNome', 'Ana');
  confere(!await cel.locator('#ctlBotoes').isVisible() && await cel.locator('[data-ctl-agora]').count() === 0, 'O celular do convidado mostrou os botões de controlar a música.');
  await foto(cel, 'celular-convidado');

  // ninguém corta quem canta, nem um celular com a tela antiga
  await app.evaluate(() => { fila.push({ m: catalogo[0], cantor: 'Beto' }); tocarFila(); });
  await app.waitForSelector('#contagem:not([hidden])');
  confere(await app.evaluate(() => !atual && ler('filaSalva').itens[0]?.cantor === 'Beto'), 'Fechar o app na contagem 3-2-1 perderia quem ia cantar.');
  await app.waitForFunction(() => !!atual);
  await cel.evaluate(() => { cmd({ tipo: 'fila', codigo: '10002', cantor: 'Ana', agora: true }); cmd({ tipo: 'pausa' }); cmd({ tipo: 'proxima' }); });
  await app.waitForTimeout(400);
  confere(await app.evaluate(() => atual?.item.cantor === 'Beto' && !pausado && fila.length === 1 && fila[0].cantor === 'Ana'), 'Um celular de convidado mexeu na música de quem cantava.');
  await app.evaluate(() => $('#ctlLivre').click());
  await cel.waitForSelector('#ctlBotoes:not([hidden])'); await cel.click('#ctlPausa');
  await app.waitForFunction(() => pausado, null, { timeout: 3000 }).catch(() => erros.push('Com a opção ligada, o celular não pausou.'));

  // a página recarrega no meio da festa: mesma fila, mesmo código, celular continua ligado
  await app.reload({ waitUntil: 'load' }); await app.evaluate(canalFalso);
  await app.waitForSelector('#filaAntes:not([hidden])'); await app.waitForTimeout(700); await foto(app, 'continuar-fila');
  await app.evaluate(() => renderFila()); // a fila ainda sem resposta não pode se perder
  await app.reload({ waitUntil: 'load' }); await app.evaluate(canalFalso);
  await app.click('#filaAntesSim');
  confere(await app.evaluate(() => fila.map(f => f.cantor).join()) === 'Beto,Ana', 'A fila não voltou depois de recarregar.');
  await app.waitForFunction(() => celulares === 1, null, { timeout: 8000 }).catch(() => erros.push('O celular não se religou sozinho depois de recarregar.'));
  confere(await app.evaluate(() => codigoTV) === codigo, 'O código do QR mudou ao reabrir o app.');
  await cel.waitForFunction(() => document.querySelectorAll('#ctlFila .item').length === 2, null, { timeout: 4000 }).catch(() => erros.push('O celular não recebeu a fila de volta.'));
  await app.evaluate(() => { fila.length = 0; renderFila(); }); await app.reload({ waitUntil: 'load' }); await app.evaluate(canalFalso); await app.waitForTimeout(500);
  confere(!await app.locator('#filaAntes').isVisible(), 'O app ofereceu uma fila que já tinha acabado.');
  await app.evaluate(() => localStorage.setItem('filaSalva', JSON.stringify({ quando: Date.now() - 13 * 36e5, itens: [{ codigo: '10001', cantor: 'Z' }] })));
  await app.reload({ waitUntil: 'load' }); await app.evaluate(canalFalso); await app.waitForTimeout(500);
  confere(!await app.locator('#filaAntes').isVisible(), 'O app ofereceu a fila de outro dia.');
}

await Promise.all([testarLista(), testarTv(), testarCelular()]);
await navegador.close();
if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
console.log('App abriu e funcionou sem erros.');
