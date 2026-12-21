// Abre o app num navegador invisível, usa o principal e falha se aparecer algum erro (inclusive os console.assert do próprio app).
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:8000/', fotos = process.argv[3]; // fotos: pasta onde guardar imagens das telas (opcional)
const erros = [];
const navegador = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const navegadorMic = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }); // microfone de mentira, já liberado (separado: ele mexe no som dos outros testes)
const vigiar = p => {
  p.on('pageerror', e => erros.push(`Erro na página: ${e.message}`));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) erros.push(`Console: ${m.text()}`); });
};
const confere = (ok, texto) => { if (!ok) erros.push(texto); };
const foto = (p, nome) => fotos && p.screenshot({ path: `${fotos}/${nome}.png` });
async function abrirApp(nav = navegador) {
  const contexto = await nav.newContext({ viewport: { width: 1440, height: 860 } });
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

async function abrirComVideos(nav) {
const pagina = await abrirApp(nav);
// vídeo pequeno com a letra na imagem, gravado na hora
await pagina.evaluate(async () => {
  const t0 = performance.now(), gravarVideo = async (k, altura) => { // 1: formato antigo (4:3); 2: largo (16:9)
    const c = document.createElement('canvas'); c.width = 320; c.height = altura; const g = c.getContext('2d');
    const gr = new MediaRecorder(c.captureStream(25), { mimeType: 'video/webm' }), partes = [];
    gr.ondataavailable = e => partes.push(e.data); gr.start();
    while (performance.now() - t0 < 10000) { const t = performance.now() - t0; g.fillStyle = '#234'; g.fillRect(0, 0, 320, altura); g.fillStyle = '#fff'; g.font = '30px sans-serif'; g.fillText(`Letra ${(t / 1000).toFixed(1)}`, 80, 100); await new Promise(requestAnimationFrame); }
    await new Promise(ok => { gr.onstop = ok; gr.stop(); });
    return { codigo: `99000${k}`, titulo: `Vídeo ${k}`, artista: 'Teste', categoria: 'Outros', criada: 0, letra: [], audio: new File(partes, 'v.webm', { type: 'video/webm' }) };
  };
  catalogo.push(...await Promise.all([gravarVideo(1, 240), gravarVideo(2, 180)]));
  const p = ['990001', '10001', '10002']; p.forEach((c, i) => fila.push({ m: catalogo.find(m => m.codigo === c), cantor: 'ABC'[i] })); renderFila();
});
return pagina;
}

async function testarTv() {
const pagina = await abrirComVideos();
const abrindo = pagina.waitForEvent('popup');
await pagina.evaluate(() => abrirJanelaTv('width=1280,height=720'));
const tv = await abrindo; vigiar(tv); await tv.setViewportSize({ width: 1920, height: 1080 }); await tv.waitForTimeout(400);
confere(await tv.locator('#espFila .item').count() === 3, 'A TV não mostrou a fila antes da música.');
await pagina.evaluate(() => { gravar('tema', 'natal'); efeitos.ligar(); }); await tv.waitForTimeout(300);
const pintado = () => tv.evaluate(() => { const c = document.querySelector('#efeito'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(Boolean); });
confere(await pintado(), 'Os efeitos do tema não apareceram na espera da TV.');
await foto(tv, 'tv-espera');
confere(await tv.evaluate(() => document.compatMode === 'CSS1Compat' && !!document.querySelector('link[rel=stylesheet]')), 'A janela da TV abriu sem o estilo do app.');
confere(await pagina.evaluate(() => !tvEmOutraTela()), 'Com uma tela só, a TV não pode cobrir os controles.');
await pagina.evaluate(() => { tvEmOutraTela = () => true; tocarFila(); });
await tv.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 1000 }).catch(() => erros.push('A TV não entrou em tela cheia ao começar a fila.'));
await tv.waitForTimeout(1200);
confere(await tv.locator('#contagem .chamada').textContent() === 'AgoraAVídeo 1', 'A TV não chamou quem vai cantar.');
await foto(tv, 'tv-chamada'); await foto(pagina, 'mac-chamada');
await tv.waitForFunction(() => document.querySelector('#contagem').textContent === '3', null, { timeout: 4000 }).catch(() => erros.push('A contagem não apareceu na TV.'));
await pagina.waitForFunction(() => atual && $('#player').currentTime > 2.5, null, { timeout: 15000 });
const medir = () => pagina.evaluate(() => { const v = tv.document.querySelector('#player'), r = v.getBoundingClientRect();
  return { atraso: Math.abs(v.currentTime - $('#player').currentTime), larg: r.width, alt: r.height, mudo: v.muted, pausado: v.paused }; });
let m = await medir();
confere(m.larg === 1920 && m.alt === 1080, `O vídeo não ocupou a TV toda: ${m.larg}×${m.alt}.`);
const encaixe = () => Promise.all([pagina, tv].map(p => p.evaluate(() => getComputedStyle(document.querySelector('#player')).objectFit))).then(String);
confere((await encaixe()).endsWith('fill'), 'O vídeo 4:3 deixou faixas pretas na TV.');
confere(m.atraso < 0.15, `O vídeo da TV está ${m.atraso.toFixed(2)} s fora do som.`);
confere(m.mudo, 'O vídeo da TV não está mudo.');
confere(!await pintado(), 'Os efeitos continuaram na TV durante a música.');
confere(!await tv.locator('#aSeguir').isVisible(), 'O aviso de quem é o próximo apareceu cedo demais.');
await pagina.click('#maisPalco'); await pagina.getByText('Zoom do vídeo: 100%').click(); await pagina.getByText('133%').click();
await tv.waitForTimeout(200);
confere(await tv.evaluate(() => document.querySelector('#player').getBoundingClientRect().width) > 2500 && await pagina.getByText('133% (agora)').isVisible(), 'O zoom não chegou à TV.');
await foto(tv, 'tv-zoom'); await foto(pagina, 'mac-zoom');
confere(await pagina.evaluate(() => loja('readonly', s => s.get('990001'))).then(m => m?.zoom === 133), 'O zoom não ficou guardado.');
await pagina.getByText('100%, sem zoom').click(); await pagina.click('#dlgFolha [data-fechar]');
await foto(tv, 'tv-video'); await foto(pagina, 'mac-mesa');
await pagina.click('#maisPalco'); await pagina.getByText('Vídeos no formato original (').click(); await tv.waitForTimeout(200);
confere((await encaixe()).endsWith('contain') && await pagina.evaluate(() => ler('esticar') === false), 'O formato original não voltou na TV, ou não ficou guardado.');
await foto(tv, 'tv-original');
await pagina.click('#maisPalco'); await pagina.getByText('Esticar os vídeos para').click(); await tv.waitForTimeout(200);
confere((await encaixe()).endsWith('fill'), 'Esticar de novo não chegou à TV.');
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
await tv.waitForFunction(() => !document.querySelector('#aSeguir').hidden, null, { timeout: 15000 }).then(() => tv.waitForTimeout(600)).then(() => foto(tv, 'tv-a-seguir')).catch(() => erros.push('A TV não avisou quem é o próximo.'));
confere(/^A seguir: C, com /.test(await tv.locator('#aSeguir').textContent()), 'O aviso do próximo veio com o nome errado.');
await pagina.waitForFunction(() => !$('#nota').hidden, null, { timeout: 25000 });
await pagina.evaluate(() => efeitos.festejar()); await tv.waitForTimeout(700); confere(await pintado(), 'Os fogos não apareceram na TV.');
await tv.waitForTimeout(400);
confere(await tv.locator('#nota').isVisible() && !await tv.locator('#notaSeguir').isVisible(), 'A nota não apareceu certa na TV.');
await foto(tv, 'tv-nota'); await foto(pagina, 'mac-nota');
await pagina.click('#notaSeguir'); await pagina.waitForFunction(() => !!atual, null, { timeout: 10000 });
await tv.waitForFunction(() => !!document.querySelector('#letra .linha.atual')?.textContent, null, { timeout: 8000 });
await foto(tv, 'tv-letra'); await foto(pagina, 'mac-letra');
await tv.close(); await pagina.waitForTimeout(600);
confere(await pagina.evaluate(() => !!atual && !document.body.classList.contains('com-tv')), 'Fechar a janela da TV devia manter a música e devolver o palco.');
await pagina.click('#sair');
}

async function testarPalco() { // sem a TV
const pagina = await abrirComVideos();
// pular durante a chamada: só a segunda música começa, e a tela da primeira não volta
await pagina.evaluate(() => { fila.length = 0; for (const c of ['10001', '10002']) fila.push({ m: catalogo.find(m => m.codigo === c), cantor: c }); tocarFila(); });
await pagina.waitForTimeout(600); await pagina.click('#proxima'); await pagina.waitForTimeout(2800);
confere(await pagina.locator('#contagem').isVisible(), 'Pular durante a chamada apagou a chamada seguinte.');
await pagina.waitForFunction(() => !!atual, null, { timeout: 9000 });
confere(await pagina.evaluate(() => atual.item.cantor === '10002' && $('#contagem').hidden && $('#aSeguir').hidden), 'Pular durante a chamada começou a música errada.');
await pagina.click('#sair');

// sem a TV: vídeo na tela toda e botões que somem
await pagina.evaluate(() => { fila.length = 0; fila.push({ m: catalogo.find(m => m.codigo === '990002'), cantor: 'D' }); tocarFila(); });
await pagina.waitForFunction(() => !!atual, null, { timeout: 10000 });
await pagina.mouse.move(500, 300); await pagina.waitForTimeout(500); await foto(pagina, 'mac-video');
confere(await pagina.evaluate(() => $('#player').getBoundingClientRect().height === innerHeight), 'O vídeo não ocupou a tela do app.');
confere(await pagina.evaluate(() => !$('#palco').classList.contains('esticar')), 'O vídeo 16:9 foi esticado sem precisar.');
await pagina.waitForTimeout(3400);
confere(await pagina.evaluate(() => getComputedStyle($('.dock')).opacity === '0'), 'Os botões não sumiram de cima do vídeo.');
await pagina.mouse.move(520, 320);
await pagina.waitForFunction(() => getComputedStyle($('.dock')).opacity === '1', null, { timeout: 2500 }).catch(() => erros.push('Os botões não voltaram ao mexer o mouse.')); // antes dos 3 s em que somem de novo
await pagina.click('#sair');

}

// dupla pelo celular, letra no Google, ranking separado, microfone escolhido
async function testarDupla() {
  const { app, cel } = await ligarPar(undefined, navegadorMic);
  await cel.fill('#ctlNome', 'Ana'); await cel.click('[data-ctl-modo=dupla]');
  await cel.locator('#ctlLista [data-ctl-fila]').first().click(); await cel.waitForTimeout(300);
  confere(await app.evaluate(() => fila.length) === 0, 'O celular pediu em dupla sem o segundo nome.');
  await cel.fill('#ctlNome2', 'Beto'); await cel.locator('#ctlLista [data-ctl-fila]').first().click();
  await app.waitForFunction(() => fila.length === 1, null, { timeout: 3000 }).catch(() => erros.push('O pedido em dupla não chegou.'));
  confere(await app.evaluate(() => fila[0]?.dupla && quem(fila[0]) === 'Ana e Beto'), 'O pedido do celular não virou dupla.');
  await cel.waitForFunction(() => document.querySelector('#ctlFila b')?.textContent === 'Ana e Beto', null, { timeout: 3000 }).catch(() => erros.push('A fila do celular não mostrou a dupla.'));
  await foto(cel, 'celular-dupla');
  await cel.click('[data-ctl-modo=batalha]'); confere(await cel.locator('#ctlNome2Rotulo').textContent() === 'Contra quem', 'Escolher Batalha no celular não trocou o rótulo.');
  await cel.locator('#ctlLista [data-ctl-fila]').first().click();
  await app.waitForFunction(() => fila.length === 2, null, { timeout: 3000 }).catch(() => erros.push('O pedido de batalha não chegou.'));
  confere(await app.evaluate(() => fila.some(f => ehBatalha(f) && quem(f) === 'Ana × Beto')), 'O pedido do celular não virou batalha.');
  await foto(cel, 'celular-batalha');
  await app.evaluate(() => { fila.length = 0; renderFila(); }); await app.waitForTimeout(300); // a fila mudando pode mover a aba Ranking na hora do clique
  await cel.click('[data-ctl-modo=solo]'); confere(await cel.locator('#ctlDuplaNome').isHidden(), 'Voltar para Sozinho no celular não escondeu o segundo nome.');
  const link = await cel.locator('#ctlLista a.mini').first().getAttribute('href');
  confere(link?.startsWith('https://www.google.com/search?q=site%3Aletras.mus.br%20'), 'O celular não tem o link da letra.');
  confere(await app.evaluate(() => linkLetra({ titulo: 'Evidências', artista: 'Chitãozinho' })) === 'https://www.google.com/search?q=site%3Aletras.mus.br%20Evid%C3%AAncias%20Chit%C3%A3ozinho', 'O link da letra no Mac está errado.');
  await app.evaluate(() => { const q = Date.now(); historico = [{ cantor: 'Beto', dupla: 'Ana', nota: 90, titulo: 'X', quando: q }, { cantor: 'Ana', dupla: 'Beto', nota: 90, titulo: 'X', quando: q }, { cantor: 'Cris', nota: 70, titulo: 'Y', quando: q }]; salvarHist(); });
  await app.click('#barraBaixo [data-aba=historico]');
  confere(await app.locator('#ranking b, #ranking .nome-perfil').allTextContents().then(t => t.join().includes('Cris') && !t.join().includes('Ana')), 'A nota da dupla entrou no ranking solo.');
  confere(await app.locator('#rankingDuplas b').allTextContents().then(t => t.join() === 'Ana e Beto'), 'O ranking de duplas não apareceu.');
  await foto(app, 'mac-ranking');
  // Sozinho, Dupla e Batalha no Mac
  await app.evaluate(() => pedirCantor(catalogo[0], 'fila'));
  confere(await app.locator('#batalha').isHidden() && await app.locator('[data-modo=solo]').getAttribute('aria-pressed') === 'true', 'O Quem vai cantar não começou em Sozinho.');
  await app.click('[data-modo=dupla]'); confere(await app.locator('#nomeCantor2').isVisible() && await app.locator('[data-modo=dupla]').getAttribute('aria-pressed') === 'true', 'Escolher Dupla não pediu o segundo nome.');
  await app.waitForTimeout(400); await foto(app, 'mac-dupla'); await app.click('[data-modo=solo]'); confere(await app.locator('#batalha').isHidden(), 'Voltar para Sozinho não escondeu o segundo nome.');
  await app.evaluate(() => $('#dlgCantor').close());
  // microfone
  await app.evaluate(() => escolherMic()); await app.waitForSelector('#dlgFolha[open]');
  const opcoes = await app.locator('#folhaAcoes .acao').allTextContents();
  confere(opcoes.length >= 2 && opcoes[0].startsWith('Automático'), `A lista de microfones veio errada: ${opcoes.join(' | ')}`);
  await app.locator('#folhaAcoes .acao').nth(1).click(); await app.waitForTimeout(300);
  confere(await app.evaluate(() => !!ler('micId')), 'A escolha do microfone não ficou guardada.');
  await app.evaluate(() => ligarMic()); const antes = await app.evaluate(() => mic.stream.id);
  await app.evaluate(() => mic.stream.getAudioTracks()[0].dispatchEvent(new Event('ended')));
  await app.waitForFunction(id => mic && mic.stream.id !== id, antes, { timeout: 3000 }).catch(() => erros.push('Desconectar o microfone não ligou outro.'));
  await app.evaluate(() => { micId = 'nao-existe'; desligarMic(); return ligarMic(); });
  confere(await app.evaluate(() => !!mic), 'Com o microfone escolhido desligado, o app não usou o padrão.');
}

// duelo num vídeo sem letra marcada, e a tela de espera da TV cabendo inteira
async function testarDuelo() {
  const pagina = await abrirComVideos(navegadorMic);
  await pagina.evaluate(() => { const q = Date.now(); festa = { inicio: q - 1000, pessoas: [], reacoes: {} };
    historico = 'ABCDEF'.split('').map((c, i) => ({ cantor: `Pessoa ${c}`, nota: 60 + i, titulo: 'X', quando: q })); salvarHist();
    for (let i = 0; i < 9; i++) fila.push({ m: catalogo[i % catalogo.length], cantor: `Cantor com nome comprido ${i}` }); renderFila(); });
  const abrindo = pagina.waitForEvent('popup'); await pagina.evaluate(() => abrirJanelaTv('width=1280,height=720'));
  const tv = await abrindo; vigiar(tv);
  for (const [w, h] of [[1920, 1080], [1280, 720]]) {
    await tv.setViewportSize({ width: w, height: h }); await tv.waitForTimeout(400);
    confere(await tv.evaluate(() => { const e = document.querySelector('#espera'); return e.scrollHeight <= e.clientHeight + 1; }), `A tela de espera não coube na TV ${w}×${h}.`);
    confere(await tv.evaluate(() => { document.body.classList.add('mexeu'); const b = document.querySelector('#tvCheia').getBoundingClientRect();
      return b.width > 0 && ![...document.querySelectorAll('#espera .item, #espera h2')].some(e => { const r = e.getBoundingClientRect(); return r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom; }); }), `O botão Tela cheia cobre a fila ou o placar na TV ${w}×${h}.`);
    await foto(tv, `tv-espera-placar-${h}`);
  }
  await tv.setViewportSize({ width: 1920, height: 1080 });
  await pagina.evaluate(() => { VEZ_DUELO = 4; fila.length = 0; fila.push({ m: catalogo.find(m => m.codigo === '990001'), cantor: 'Ana', cantor2: 'Beto' }); ligarMic(); tocarFila(); });
  await pagina.waitForFunction(() => !!atual && $('#player').currentTime > 0.5, null, { timeout: 12000 });
  confere(await tv.evaluate(() => !document.querySelector('#tinta').hidden && !document.querySelector('#tinta').classList.contains('vez-b')), 'O duelo não pintou o vídeo com a cor de quem começa.');
  confere(await pagina.locator('#vezDuelo').textContent() === '🎤 Ana', 'O nome de quem está na vez não apareceu.');
  await tv.waitForFunction(() => document.querySelector('#vezDuelo').textContent === 'Já já: Beto', null, { timeout: 5000 }).catch(() => erros.push('O aviso Já já não apareceu antes da troca.'));
  await tv.waitForFunction(() => document.querySelector('#tinta').classList.contains('vez-b'), null, { timeout: 5000 }).catch(() => erros.push('A vez não passou para a segunda pessoa na TV.'));
  await tv.waitForTimeout(300); await foto(tv, 'tv-duelo'); await foto(pagina, 'mac-duelo');
  await pagina.waitForFunction(() => !$('#nota').hidden, null, { timeout: 20000 });
  confere(await pagina.evaluate(() => historico.slice(0, 2).map(h => h.cantor).sort().join() === 'Ana,Beto' && $('#tinta').hidden), 'O duelo não terminou com uma nota para cada pessoa.');
}

// app e celular conversando por um canal de mentira (BroadcastChannel no lugar do Supabase)
async function ligarPar(preparar = () => {}, nav = navegador) {
  const contexto = await nav.newContext({ viewport: { width: 1440, height: 860 } });
  const canalFalso = () => { supabaseCliente = async () => supa = { removeChannel() {}, channel(nome) {
    const bc = new BroadcastChannel(nome), ouvintes = [];
    bc.onmessage = e => ouvintes.filter(o => o[0] === e.data.event).forEach(o => o[1](e.data));
    return { on(_, { event }, fn) { ouvintes.push([event, fn]); return this; }, subscribe(fn) { setTimeout(() => fn('SUBSCRIBED'), 50); }, send(m) { bc.postMessage(JSON.parse(JSON.stringify(m))); } };
  } }; };
  const app = await contexto.newPage(); vigiar(app);
  await app.goto(url, { waitUntil: 'load' }); await app.evaluate(canalFalso);
  await app.evaluate(preparar); await app.evaluate(() => { $('#convite').hidden = true; return abrirControleTV(); });
  const codigo = await app.evaluate(() => codigoTV);
  await foto(app, 'qr-opcao'); await app.evaluate(() => $('#dlgControle').close());
  const novoCelular = async () => {
  const cel = await contexto.newPage(); vigiar(cel); await cel.setViewportSize({ width: 390, height: 800 });
  await cel.goto(url, { waitUntil: 'load' }); await cel.evaluate(canalFalso);
  await cel.evaluate(c => { abrirControleTV = async () => {}; entrarControle(c); }, codigo); // as duas abas dividem o armazenamento: sem isto, o celular também viraria TV
  await cel.waitForSelector('#ctlLista .item'); return cel;
  };
  return { app, codigo, canalFalso, novoCelular, cel: await novoCelular() };
}
async function testarCelular() {
  const { app, cel, codigo, canalFalso } = await ligarPar();
  await cel.fill('#ctlNome', 'Ana');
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

// catálogo grande no celular, e cada um cuidando do seu pedido
async function testarPedidos() {
  const { app, cel, novoCelular } = await ligarPar(() => {
    for (let i = 0; i < 2800; i++) catalogo.push({ codigo: String(900001 + i), titulo: `${String.fromCharCode(65 + i % 26)} música ${i}`, artista: `Artista ${i % 300}`, categoria: CATS[i % CATS.length], criada: 0, letra: [] });
    vezes['900030'] = 5; vezes['900031'] = 9;
  });
  const linhas = () => cel.locator('#ctlLista .item').count();
  await cel.waitForFunction(() => catalogoCel.length >= 2800, null, { timeout: 5000 }).catch(() => erros.push('O celular não recebeu o catálogo inteiro.'));
  confere(await linhas() < 300, 'O celular montou todas as músicas de uma vez.');
  const antes = await linhas();
  await cel.evaluate(() => $('#controle').scrollTo(0, 1e6)); await cel.waitForTimeout(500);
  confere(await linhas() > antes, 'A lista do celular não cresceu ao rolar.');
  await cel.selectOption('#ctlLetra select', 'T'); await cel.waitForTimeout(400);
  confere(await cel.evaluate(() => { const y = $('#ctlLista [data-letra=T]').getBoundingClientRect().top; return y >= -5 && y < 400; }), 'O celular não foi para a letra T.');
  await foto(cel, 'celular-letra');
  const onde = await cel.evaluate(() => $('#controle').scrollTop);
  await app.evaluate(() => { enviarCatalogo(); enviarEstado(); }); await cel.waitForTimeout(500);
  confere(Math.abs(await cel.evaluate(() => $('#controle').scrollTop) - onde) < 80, 'Outro celular entrar fez a lista pular.');
  await cel.click('#ctlChips [data-cat="Top 30"]');
  confere(await cel.locator('#ctlLista .item b').allTextContents().then(t => t.length === 2 && t[0].endsWith('música 30')), 'As mais cantadas não apareceram em ordem no celular.');
  const genero = await cel.evaluate(() => catalogoCel.at(-1).categoria); await cel.click(`#ctlChips [data-cat="${genero}"]`);
  confere(await cel.evaluate(g => $('#ctlLista').musicas.length > 100 && $('#ctlLista').musicas.every(m => m.categoria === g), genero), 'O filtro de gênero do celular falhou.');
  await cel.click('#ctlChips [data-cat="Todas"]'); await cel.fill('#ctlBusca', 'musica 2799'); await cel.waitForTimeout(300);
  confere(await cel.getByText('R música 2799').count() === 1, 'A busca do celular não achou a música.');

  // pedir, trocar (mesmo lugar) e tirar; o outro celular não vê os botões
  await app.evaluate(() => { gravar('filaJusta', false); fila.push({ m: catalogo[0], cantor: 'Beto' }); renderFila(); });
  await cel.fill('#ctlNome', 'Ana'); await cel.click('#ctlLista [data-ctl-fila="902800"]');
  await app.waitForFunction(() => fila.length === 2);
  await app.evaluate(() => { fila.push({ m: catalogo[1], cantor: 'Caio' }); renderFila(); });
  await cel.waitForFunction(() => document.querySelectorAll('#ctlFila .item').length === 3);
  confere(await cel.locator('#ctlFila [data-trocar]').count() === 1 && await cel.locator('#ctlFila [data-tirar]').count() === 1, 'O celular devia poder mexer só no próprio pedido.');
  await cel.evaluate(() => $('#ctlFila').scrollIntoView()); await foto(cel, 'celular-meu-pedido');
  await cel.click('#ctlFila [data-trocar]'); await cel.fill('#ctlBusca', 'musica 2798'); await cel.waitForTimeout(300); await cel.evaluate(() => $('#controle').scrollBy(0, 400)); await cel.waitForTimeout(200); await foto(cel, 'celular-trocar');
  confere(await cel.evaluate(() => { const t = $('#ctlTroca').getBoundingClientRect(); return t.top >= $('#controle .topo').getBoundingClientRect().bottom - 1; }), 'O aviso de troca ficou atrás do topo.');
  await cel.click('#ctlLista [data-ctl-fila="902799"]');
  await app.waitForFunction(() => fila[1].m.codigo === '902799', null, { timeout: 3000 }).catch(() => erros.push('Trocar a música não manteve o lugar na fila.'));
  confere(await app.evaluate(() => fila.map(f => f.cantor).join()) === 'Beto,Ana,Caio', 'Trocar mexeu na ordem da fila.');
  confere(!await cel.locator('#ctlTroca').isVisible(), 'O aviso de troca não sumiu.');
  await cel.evaluate(() => cmd({ tipo: 'tirar' })); await app.waitForTimeout(200); // sem id não mexe em ninguém
  confere(await app.evaluate(() => fila.length) === 3, 'Um pedido sem id tirou alguém da fila.');
  cel.once('dialog', d => d.accept()); await cel.click('#ctlFila [data-tirar]');
  await app.waitForFunction(() => fila.map(f => f.cantor).join() === 'Beto,Caio', null, { timeout: 3000 }).catch(() => erros.push('Tirar não removeu só o próprio pedido.'));
  await cel.fill('#ctlBusca', ''); await cel.waitForTimeout(300); await cel.locator('#ctlLista [data-ctl-fila]').first().click(); await app.waitForFunction(() => fila.length === 3);
  await cel.evaluate(() => localStorage.removeItem('meusPedidos')); // as abas dividem o armazenamento; um aparelho de verdade começa vazio
  const outro = await novoCelular(); await outro.waitForFunction(() => document.querySelectorAll('#ctlFila .item').length === 3);
  confere(await outro.locator('#ctlFila .meu').count() === 0, 'Outro celular viu os botões de um pedido que não é dele.');
  confere(await cel.evaluate(() => $('#controle').scrollWidth <= innerWidth), 'A tela do celular ficou mais larga que o aparelho.');
}

// o que a revisão do código achou: ninguém perde a vez, a letra não se apaga, o QR religa, o modo criança chega ao celular
async function testarProtecoes() {
  const pagina = await abrirApp();
  // HD desconectado: a fila fica inteira; só um arquivo faltando: pula só ele
  const r = await pagina.evaluate(async () => {
    const pasta = (n, abre) => ({ m: { codigo: n, titulo: n, artista: '', categoria: 'Outros', letra: [], pasta: true, caminho: n, arquivo: { getFile: async () => { if (!abre) throw new Error('sumiu'); return new File([], 'x.webm', { type: 'video/webm' }); } } }, cantor: n });
    const nomes = () => fila.map(f => f.cantor).join(), de = cfg;
    fila.push(pasta('P1'), pasta('P2'), pasta('P3')); renderFila();
    cfg = async () => ({ async *values() { throw new Error('HD fora'); } }); await tocarFila();
    const semHd = [nomes(), $('#palco').hidden, ler('filaSalva').itens.length];
    fila.push({ m: catalogo[0], cantor: 'Ana' }, { m: catalogo[1], cantor: 'Beto' });
    cfg = async () => ({ async *values() { yield 1; } }); tocarFila(); await new Promise(ok => setTimeout(ok, 300)); cfg = de;
    const umFaltando = [nomes(), subindo?.cantor];
    $('#proxima').onclick(); const duplo = [nomes(), subindo?.cantor]; // logo em seguida: é toque duplo
    gravar('controleLivre', true); comandoRemoto({ tipo: 'comecar' }); await new Promise(ok => setTimeout(ok, 100));
    const comecar = [nomes(), subindo?.cantor]; fecharPalco(); fila.length = 0;
    // dois toques enquanto o arquivo ainda abre
    const lenta = pasta('L1', true), abrir = lenta.m.arquivo.getFile; lenta.m.arquivo.getFile = async () => { await new Promise(ok => setTimeout(ok, 200)); return abrir(); };
    fila.push(lenta, { m: catalogo[0], cantor: 'Ana' }); tocarFila(); tocarFila(); await new Promise(ok => setTimeout(ok, 500));
    const abrindo = [nomes(), subindo?.cantor]; fecharPalco(); fila.length = 0; renderFila();
    return { semHd, umFaltando, duplo, comecar, abrindo };
  });
  confere(JSON.stringify(r.semHd) === '["P1,P2,P3",true,3]', `HD desconectado mexeu na fila: ${JSON.stringify(r.semHd)}`);
  for (const [k, v] of Object.entries(r)) if (k !== 'semHd') confere(v[0] === (k === 'abrindo' ? 'Ana' : 'Beto') && v[1] === (k === 'abrindo' ? 'L1' : 'Ana'), `Alguém perdeu a vez (${k}): ${JSON.stringify(v)}`);

  // música na fila com cópia antiga: a letra nova aparece, e o zoom não a apaga
  const z = await pagina.evaluate(async () => {
    await loja('readwrite', s => s.put({ codigo: '20001', titulo: 'Minha', artista: 'Eu', categoria: 'Outros', criada: 0, letra: [], audio: new File([], 'v.webm', { type: 'video/webm' }) })); await carregar();
    const velha = catalogo.find(m => m.codigo === '20001'); fila.push({ m: velha, cantor: 'Ana' });
    await salvarExtras(velha, { letra: [{ t: 1, texto: 'Oi' }] }); await carregar();
    await salvarExtras(velha, { zoom: 110 }); tocarFila(); await new Promise(ok => setTimeout(ok, 200));
    const guardada = await loja('readonly', s => s.get('20001')), naVez = subindo.m.letra.length; fecharPalco();
    return [guardada.letra.length, guardada.zoom, naVez];
  });
  confere(z.join() === '1,110,1', `O zoom apagou a letra, ou a letra nova não chegou à fila: ${z}`);

  // o backup do dia espera a pergunta da pasta ser respondida
  confere(await pagina.evaluate(async () => {
    let n = 0; backupAutomatico = () => n++; folha('Liberar a pasta?', []); tentarBackup(); const antes = n;
    $('#dlgFolha').close(); await new Promise(ok => setTimeout(ok, 1800)); return antes === 0 && n === 1;
  }), 'O backup automático foi pulado por causa da pergunta da pasta.');

  // internet falhou: como na biblioteca, o canal quebrado é devolvido de novo até alguém o remover
  const q = await (await abrirProtegida()).evaluate(async () => {
    let canal = null, rede = false;
    supabaseCliente = async () => supa = { async removeChannel() { canal = null; }, channel: () => canal ??= { on() { return this; }, send() {},
      subscribe(fn) { if (this.usado) return this; this.usado = true; setTimeout(() => fn(rede ? 'SUBSCRIBED' : 'CHANNEL_ERROR'), 20); return this; } } };
    await ligarControle(); const antes = !!canalTV; rede = true;
    await Promise.race([ligarControle(), new Promise(ok => setTimeout(ok, 1500))]); const depois = !!canalTV;
    canal = null; rede = false; await entrarControle('BCDFGH'); rede = true; await Promise.race([entrarControle('BCDFGH'), new Promise(ok => setTimeout(ok, 1500))]);
    return [antes, depois, !!canalCel];
  });
  confere(q.join() === 'false,true,true', `O QR não religou depois de uma falha: ${q}`);

  // modo criança ligado com o celular já dentro
  const { app, cel } = await ligarPar(() => catalogo.push({ codigo: '900001', titulo: 'Adulta', artista: 'X', categoria: 'Sertanejo', criada: 0, letra: [] }));
  await cel.waitForFunction(() => catalogoCel.length === 3);
  await app.evaluate(() => $('#criancaBtn').click());
  await cel.waitForFunction(() => catalogoCel.length === 2, null, { timeout: 3000 }).catch(() => erros.push('O modo criança não mudou a lista do celular.'));
  await cel.evaluate(() => { cmd({ tipo: 'fila', codigo: '900001', cantor: 'Ana' }); cmd({ tipo: 'fila', codigo: '10001', cantor: 'Bia', id: 'b' }); cmd({ tipo: 'trocar', id: 'b', codigo: '900001' }); });
  await app.waitForTimeout(400);
  confere(await app.evaluate(() => fila.map(f => f.m.codigo).join()) === '10001', 'No modo criança, o celular pôs na fila uma música que não é infantil.');
}
const abrirProtegida = async () => { const p = await (await navegador.newContext()).newPage(); vigiar(p); await p.goto(url, { waitUntil: 'load' }); return p; };

// palco: vídeo com defeito, gravação, som depois da pausa e ensaio da última linha
async function testarImprevistos() {
  const pagina = await abrirApp();
  const r = await pagina.evaluate(async () => {
    const espera = ms => new Promise(ok => setTimeout(ok, ms)), r = {};
    contagem = async () => { esconderContagem(); return true; }; // sem a chamada e o 3-2-1, para o teste ser rápido
    const n = 8000 * 1.5, b = new DataView(new ArrayBuffer(44 + n)), txt = (i, t) => [...t].forEach((c, k) => b.setUint8(i + k, c.charCodeAt(0))); // áudio de 1,5 s em silêncio
    txt(0, 'RIFF'); b.setUint32(4, 36 + n, true); txt(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); txt(36, 'data'); b.setUint32(40, n, true);
    for (let i = 44; i < 44 + n; i++) b.setUint8(i, 128);
    const som = new File([b], 's.wav', { type: 'audio/wav' }), item = (cantor, audio, letra = []) => ({ m: { codigo: 'x' + cantor, titulo: cantor, artista: '', categoria: 'Outros', letra, audio }, cantor });
    const ruim = () => item('Ruim', new File(['nada'], 'r.mp4', { type: 'video/mp4' })), demo = cantor => ({ m: catalogo[0], cantor });

    fila.push(ruim(), demo('Ana')); tocarFila(); await espera(1000); r.defeito = atual?.item.cantor; fecharPalco(); fila.length = 0;
    fila.push(ruim()); tocarFila(); await espera(1000); r.defeitoNoFim = $('#palco').hidden; fecharPalco(); fila.length = 0;

    fila.push(demo('Ana')); await tocarFila(); $('#pausa').onclick(); await espera(200); const parado = ctx.state;
    fila.push(item('Som', som)); tocarFila(); await espera(500); r.som = [parado, ctx.state].join(); fecharPalco(); fila.length = 0;

    fila.push(demo('Ana')); await tocarFila();
    gravador = Object.assign(new MediaRecorder(saidaGravacao.stream), { partes: [], nome: 'Ana.webm' }); { const g = gravador; g.ondataavailable = e => g.partes.push(e.data); g.start(); }
    ouvirGravacao(som); await espera(300); fila.push(demo('Beto')); tocarFila(); await espera(500);
    r.gravacao = [!gravador, !ouvinte, ultimaGravacao?.name, atual?.item.cantor].join(); gravador = null; if (ouvinte) ouvirGravacao(); fecharPalco(); fila.length = 0;

    fila.push(item('Ensaio', som, [{ t: 0, texto: 'um' }, { t: 0.4, texto: 'dois' }])); await tocarFila();
    await espera(700); alternarEnsaio(); await espera(3200); // 1,5 s de música: tem de recomeçar mais de uma vez
    r.ensaio = !!atual?.ensaio && atual.ensaio.vezes >= 3 && atual.ensaio.vezes < 8 && !$('#player').paused; fecharPalco(); fila.length = 0; renderFila();

    fotos.ana = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=" onerror="1'; const img = new DOMParser().parseFromString(avatar('Ana'), 'text/html').body.firstChild; delete fotos.ana;
    r.foto = !img.hasAttribute('onerror') && JSON.stringify(juntarDados({}, { fotos: { a: 'http://x/y.png', b: 'data:image/jpeg;base64,AA' } }, {}).fotos) === '{"b":"data:image/jpeg;base64,AA"}';
    return r;
  });
  const esperado = { defeito: 'Ana', defeitoNoFim: true, som: 'suspended,running', gravacao: 'true,true,Ana.webm,Beto', ensaio: true, foto: true };
  for (const k in esperado) confere(r[k] === esperado[k], `Imprevisto no palco (${k}): ${r[k]}`);

  // sem espaço no aparelho: avisa, em vez de ficar parado para sempre
  await (await pagina.context().newCDPSession(pagina)).send('Storage.overrideQuotaForOrigin', { origin: new URL(url).origin, quotaSize: 1e6 });
  const grande = { name: 'Alguém - Grande.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(8e6, 7) };
  await pagina.setInputFiles('#arquivosLote', [grande]); await pagina.evaluate(() => { $('#importarLote').onclick(); });
  await pagina.waitForFunction(() => /1 ficou de fora.*Falta espaço/.test($('#aviso').textContent), null, { timeout: 5000 }).catch(() => erros.push('Importar sem espaço não avisou.'));
  await pagina.setInputFiles('#form [name=audio]', [grande]);
  await pagina.evaluate(() => { $('#aviso').textContent = ''; $('#form [name=titulo]').value = 'Grande'; $('#form').onsubmit({ preventDefault() {}, target: $('#form') }); });
  await pagina.waitForFunction(() => /Não consegui salvar a música.*Falta espaço/.test($('#aviso').textContent), null, { timeout: 5000 }).catch(() => erros.push('Salvar uma música sem espaço não avisou.'));
}

// app aberto em duas janelas, e celular que volta do bloqueio
async function testarJanelas() {
  const { app, cel, canalFalso } = await ligarPar();
  await cel.evaluate(() => { estadoCel = { fila: [{ titulo: 'Antiga', cantor: 'Z' }] }; renderControle(); document.dispatchEvent(new Event('visibilitychange')); });
  await cel.waitForFunction(() => estadoCel.fila.length === 0, null, { timeout: 3000 }).catch(() => erros.push('O celular desbloqueado ficou com a fila antiga.'));
  confere(await app.evaluate(() => celulares) === 1, 'O mesmo celular foi contado duas vezes.');

  const outra = await app.context().newPage(); vigiar(outra); await outra.goto(url, { waitUntil: 'load' }); await outra.evaluate(canalFalso);
  await outra.waitForFunction(() => $('#aviso').textContent.includes('outra janela'), null, { timeout: 4000 }).catch(() => erros.push('A segunda janela não avisou que o app já está aberto.'));
  await outra.evaluate(() => ligarControle());
  await cel.evaluate(() => cmd({ tipo: 'fila', codigo: '10001', cantor: 'Beto', id: 'b1' }));
  await app.waitForFunction(() => fila.length === 1);
  await outra.evaluate(() => { fila.push({ m: catalogo[1], cantor: 'Intruso' }); renderFila(); }); await outra.waitForTimeout(300);
  confere(await outra.evaluate(() => !canalTV && fila.map(f => f.cantor).join() === 'Intruso' && ler('filaSalva').itens.map(f => f.cantor).join() === 'Beto'), 'Duas janelas: o pedido entrou nas duas, ou a fila salva foi trocada.');
  await app.close(); // o navegador pode demorar um pouco para soltar a trava da janela fechada
  confere(await outra.evaluate(async () => {
    for (let i = 0; i < 100; i++) { if (!(await navigator.locks.query()).held.some(t => t.name === 'cantoria')) return true; await new Promise(ok => setTimeout(ok, 100)); }
  }), 'A janela fechada não soltou a fila.');
  await outra.evaluate(() => ligarControle());
  await outra.waitForSelector('#filaAntes:not([hidden])', { timeout: 3000 }).catch(() => erros.push('Fechada a primeira janela, a segunda não ofereceu a fila.'));
  confere(await outra.evaluate(() => { $('#filaAntesSim').onclick(); return !!canalTV && fila.map(f => f.cantor).join(); }) === 'Beto,Intruso', 'A segunda janela não assumiu a fila.');
}

await Promise.all([testarLista(), testarTv(), testarPalco(), testarCelular(), testarPedidos(), testarProtecoes()]);
await Promise.all([testarImprevistos(), testarJanelas(), testarDupla(), testarDuelo()]); // em duas levas: com as oito juntas, o computador do GitHub fica lento e as esperas falham
await navegador.close(); await navegadorMic.close();
if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
console.log('App abriu e funcionou sem erros.');
