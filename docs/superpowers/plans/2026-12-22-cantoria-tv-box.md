# Cantoria na TV box — plano de construção

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a mãe de Rayana abre o Cantoria completo na TV box, só com o controle de setas, com as músicas do HD externo e nota pelo microfone USB.

**Architecture:** um app Android pequeno (moldura) abre o Cantoria publicado num componente web em tela cheia, lista o HD e serve os vídeos no caminho `/__box/` da própria página, libera o microfone e repassa o Voltar. O Cantoria ganha um "modo TV box", ligado só quando `window.CantoriaBox` existe: monta o catálogo com a lista do HD (pelo mesmo `lerPastaMusicas` de hoje, com uma pasta de mentira), navega pelas setas e trata Voltar e números.

**Tech Stack:** Cantoria: um `index.html` em JS puro, testes com Playwright (`.github/teste-*.mjs`), servidor `python3 -m http.server`. App: Java sem Gradle (aapt2, javac, d8, zipalign, apksigner do build-tools 34.0.0, platform android-34), minSdk 25, targetSdk 28, como `Pessoal/TV/cantoria-tv-teste`.

**Spec:** `docs/superpowers/specs/2026-12-22-cantoria-tv-box-design.md`

## Global Constraints

- Nada muda no Cantoria do computador: todo código novo só roda com `window.CantoriaBox` presente (`naBox`).
- O app só lê o HD; nunca escreve, renomeia ou apaga.
- Box: XPLUS V3, rk322x, SDK 25, armeabi-v7a, 1280×720, ~2 GB; componente web 119.0.6045.193 (atualizado pela Play Store).
- HD: 10.213 vídeos `.mp4`, 10.228 arquivos ocultos `._*` (ignorar), nenhum `.lrc`. FAT32.
- Regra da pasta (igual ao teste): se houver na raiz do volume uma pasta cujo nome contém "karaok" (sem diferenciar maiúsculas), só ela é lida; a primeira subpasta dentro dela vira o gênero.
- Endereço padrão do app: `https://rayanasalvinski.github.io/cantoria/`; extra `url` no Intent troca o endereço (testes com o Mac).
- Textos para a mãe, exatos: "Ligue o HD das músicas." e "Sair da música?".
- Contorno do botão escolhido: amarelo grosso (`outline: 4px solid var(--mostarda)`, `outline-offset: 3px`).
- Commits pequenos em português; sem push sem Rayana pedir; segredos (senha da chave do app) em `.env`, no `.gitignore`.
- Trabalho no Cantoria na branch `tvbox` (worktree `Pessoal/cantoria-tvbox`); app no repositório novo `Pessoal/cantoria-tv`.

## Review Focus

1. **HD grande:** 10 mil caminhos chegam de uma vez → catálogo montado sem travar (teste com 10.000 caminhos falsos em menos de 5 s no computador; Task 1).
2. **Nomes com acento, espaço, `#`, `?`, `%`:** o vídeo abre mesmo assim (cada parte do caminho vai com `encodeURIComponent` e o app decodifica; Task 1 e Task 5).
3. **HD tirado com o app aberto:** a lista do HD some e aparece "Ligue o HD das músicas."; ao religar, volta sem duplicar músicas e com os mesmos números (Task 2).
4. **Foco perdido** (o botão escolhido sumiu depois de a lista se redesenhar): a próxima seta escolhe o primeiro botão visível da camada ativa, em vez de não fazer nada (Task 3).
5. **Digitando na busca:** setas ←/→ andam no texto, e números digitados na busca não saem duplicados (Task 3 e Task 4).

---

### Task 1: Pasta de mentira da box e vídeos pelo `/__box/`

**Files:**
- Modify: `index.html` (perto de `lerPastaMusicas`, linha ~1960, e de `a.src = URL.createObjectURL(m.audio)`, linha ~2238)
- Modify: `sw.js`
- Create: `.github/teste-box.mjs`
- Modify: `.github/workflows/teste-app.yml` (rodar `node .github/teste-box.mjs http://127.0.0.1:8000/`)

**Interfaces:**
- Produces: `pastaDaBox(caminhos: string[]) → handle de pasta` com `{ kind: 'directory', name, async *values() }`, igual aos de `teste-pasta.mjs`. Arquivo `{ kind: 'file', name, getFile }`: para `.lrc`, `getFile()` devolve o `File` buscado em `urlDaBox(c)`; para vídeo/áudio devolve `{ name, type, url: urlDaBox(c), size: 0 }` sem baixar nada.
- Produces: `urlDaBox(caminho: string) → string` = `'/__box/' + caminho.split('/').map(encodeURIComponent).join('/')` (relativo à raiz do site, não ao caminho da página).
- Produces: o palco aceita `m.audio.url`: `a.src = m.audio.url ?? URL.createObjectURL(m.audio)`.

- [ ] **Step 1: Write the failing test** em `.github/teste-box.mjs` (mesmo estilo de `teste-pasta.mjs`, com `assert`):
  - `testarPastaBox`: `lerPastaMusicas(pastaDaBox(['MPB/Céu - Lenda.mp4', 'MPB/._Céu - Lenda.mp4', 'Samba/Zeca # Pagodinho - Deixa?.mp4', 'Outros/04521.mp4']))` → 2 músicas; categorias `['MPB', 'Samba']`; a do Samba tem `titulo === 'Deixa?'`.
  - `urlDaBox('Samba/Zeca # Pagodinho - Deixa?.mp4') === '/__box/Samba/Zeca%20%23%20Pagodinho%20-%20Deixa%3F.mp4'`.
  - `testarMuitas`: 10.000 caminhos `Gênero ${i % 12}/Artista ${i} - Música ${i}.mp4` → 10.000 músicas em menos de 5000 ms.
- [ ] **Step 2: Run** `python3 -m http.server 8000 &` e `node .github/teste-box.mjs http://127.0.0.1:8000/` → FAIL: `pastaDaBox is not defined`.
- [ ] **Step 3: Implement** `pastaDaBox` e `urlDaBox` em `index.html` (monta a árvore de pastas a partir dos caminhos) e a troca do `a.src` no palco.
- [ ] **Step 4: Implement** em `sw.js`: pedido cujo caminho contém `/__box/` sai do `fetch` sem `respondWith` (não guarda vídeo no cache).
- [ ] **Step 5: Run** `teste-box.mjs`, `teste-app.mjs` e `teste-pasta.mjs` → os três PASS.
- [ ] **Step 6: Commit** `git commit -m "TV box: pasta de mentira com a lista do HD e vídeos pelo /__box/" -- index.html sw.js .github/teste-box.mjs .github/workflows/teste-app.yml`

### Task 2: Modo TV box liga sozinho e recebe a lista do HD

**Files:**
- Modify: `index.html`
- Test: `.github/teste-box.mjs`

**Interfaces:**
- Consumes: `pastaDaBox`, `usarPasta(pasta, contar)`, `avisar(texto, erro)`.
- Produces: `const naBox = !!window.CantoriaBox`. Na abertura, com `naBox`: `document.body.classList.add('box')` e `CantoriaBox.listar()` (o app responde depois).
- Produces: `window.boxListou(json: string)`, chamado pelo app. `{"ok":true,"volume":"ESD-USB","arquivos":["MPB/x.mp4",...]}` → `usarPasta(pastaDaBox(arquivos))`. `{"ok":false}` → `daPasta = []`, `await carregar()` e `avisar('Ligue o HD das músicas.', true)`.
- Produces: CSS `.box #tvTopo, .box #atalhoTv { display:none }`, e `renderPastaMusicas` mostra no modo box só "N músicas do HD" (sem "Escolher a pasta", "Atualizar lista", "Desligar").

- [ ] **Step 1: Write the failing test** `testarModoBox`: a página abre com `addInitScript` definindo `window.CantoriaBox = { listar() { window.__pediu = true } }`. Depois:
  - `__pediu === true` e `body.classList.contains('box')`;
  - `#atalhoTv` está invisível;
  - `boxListou('{"ok":true,"arquivos":["MPB/Céu - Lenda.mp4"]}')` → `catalogo.some(m => m.titulo === 'Lenda')`;
  - `boxListou('{"ok":false}')` → nenhuma música `pasta`, aviso com o texto "Ligue o HD das músicas.";
  - `boxListou` com a primeira lista de novo → a mesma música volta com o mesmo `codigo` de antes.
  - Sem `CantoriaBox` (o `abrirApp` comum de `teste-app.mjs`), `#atalhoTv` continua visível.
- [ ] **Step 2: Run** `node .github/teste-box.mjs` → FAIL.
- [ ] **Step 3: Implement** `naBox`, a chamada na abertura, `boxListou`, o CSS e o texto de `renderPastaMusicas`.
- [ ] **Step 4: Run** os três testes → PASS.
- [ ] **Step 5: Commit** `"TV box: modo box liga sozinho, recebe a lista do HD e avisa quando o HD sai"`

### Task 3: Navegação pelas setas

**Files:**
- Modify: `index.html`
- Test: `.github/teste-box.mjs`

**Interfaces:**
- Produces: `vizinho(origem: {x, y, w, h}, candidatos: {el, x, y, w, h}[], dir: 'ArrowUp'|'ArrowDown'|'ArrowLeft'|'ArrowRight') → el | null`, função pura. Fica só quem está do lado pedido (o centro do candidato passa da borda da origem naquela direção). Vence a menor `distância na direção + 2 × desvio no outro eixo`, medidas de centro a centro.
- Produces: `camadaAtiva() → Element`: o último `dialog[open]`; senão `#palco` se `!hidden`; senão `document.body`.
- Produces: `focaveis(camada) → Element[]`: `button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])` visíveis (`getClientRects().length`, `!disabled`, fora de `[hidden]`).
- Produces: com `naBox`, um `keydown` no `document` para as quatro setas chama `preventDefault`, foca `vizinho(...)` e `scrollIntoView({ block: 'nearest' })`. Sem foco válido (`document.activeElement` fora da camada ou no `body`), foca `focaveis(camada)[0]`. Num `input`/`textarea` de texto, ←/→ ficam com o campo.
- Produces: CSS `.box :focus { outline: 4px solid var(--mostarda); outline-offset: 3px; }`.

- [ ] **Step 1: Write the failing test.** Primeiro `console.assert` em `index.html`, no estilo dos que já existem:
  - origem `{x:0,y:0,w:10,h:10}` e candidatos A `{x:0,y:50}` e B `{x:40,y:20}` → `ArrowDown` dá A, `ArrowRight` dá B, `ArrowUp` dá `null`.
  Depois `testarSetas` no `teste-box.mjs`, com o modo box ligado:
  - com foco no `body`, `ArrowDown` foca um elemento dentro de `body`;
  - `ArrowRight` a partir de `#q` com texto "ab" e cursor no 1 deixa o foco em `#q`, com cursor no 2;
  - com um `dialog` aberto (`$('#dlgFolha').showModal()`), as setas só focam dentro dele;
  - `abrirAba('musicas')` e 40 `ArrowDown` → o número de `#corpoMus .item` aumenta (a lista cresce ao rolar);
  - tirar do DOM o elemento focado e apertar `ArrowDown` → foca o primeiro de `focaveis(camadaAtiva())`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `vizinho`, `camadaAtiva`, `focaveis`, o `keydown` e o CSS.
- [ ] **Step 4: Run** os três testes → PASS. Rode também com `fotos` (`node .github/teste-box.mjs URL /tmp/fotos`) e olhe se o contorno aparece.
- [ ] **Step 5: Commit** `"TV box: setas do controle andam pelos botões de qualquer tela"`

### Task 4: Voltar e números do controle

**Files:**
- Modify: `index.html`
- Test: `.github/teste-box.mjs`

**Interfaces:**
- Consumes: `camadaAtiva`, `fecharPalco()`, `abrirAba(aba)`.
- Produces: `window.boxVoltar() → boolean`, chamada pelo app a cada Voltar. Nesta ordem:
  - `dialog[open]` → fecha o último e devolve `true`;
  - palco aberto → `confirm('Sair da música?')`; se sim, `fecharPalco()`; devolve `true` nos dois casos;
  - aba ativa diferente de `inicio` → `abrirAba('catalogo', 'inicio')` (como o botão Início) e devolve `true`;
  - fora disso, devolve `false` (o app fecha).
- Produces: com `naBox`, as teclas `0`–`9` fora de um campo de texto focam `#q`, põem o número no fim do texto e disparam a busca (`input`). Num campo de texto, o número segue normal.

- [ ] **Step 1: Write the failing test** `testarVoltar`:
  - com `#dlgFolha` aberto, `boxVoltar() === true` e o diálogo fecha;
  - com a aba `musicas`, `boxVoltar() === true` e a aba Início fica ativa;
  - no Início, sem nada aberto, `boxVoltar() === false`;
  - com o palco aberto e `confirm` trocado por `() => true`, o palco fecha; com `() => false`, continua aberto.
  `testarNumeros`:
  - foco num botão, teclas `1`, `0`, `0`, `0`, `1` → `#q.value === '10001'`;
  - com foco em `#q`, tecla `7` → aparece um só `7`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** `boxVoltar` e o tratamento dos números.
- [ ] **Step 4: Run** os três testes → PASS.
- [ ] **Step 5: Commit** `"TV box: Voltar fecha janelas e a música, números vão para a busca"`

### Task 5: App moldura (repositório novo `Pessoal/cantoria-tv`)

**Files:**
- Create: `Pessoal/cantoria-tv/` com `git init`, `.gitignore` (`saida/`, `*.apk`, `chave/`, `.env`), `README.md` curto (montar, instalar, remover)
- Create: `AndroidManifest.xml` (pacote `br.cantoria.tv`, rótulo "Cantoria", LAUNCHER + LEANBACK_LAUNCHER, `READ_EXTERNAL_STORAGE`, `INTERNET`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`; tela cheia, horizontal)
- Create: `src/br/cantoria/tv/Hd.java`, `src/br/cantoria/tv/Arquivos.java`, `src/br/cantoria/tv/Principal.java`
- Create: `compilar.sh`, `instalar.sh` (copiados do teste e ajustados: nome do pacote, chave, extra `url`)
- Copy: `res/drawable/icone.png`, `banner.xml` do teste

**Interfaces:**
- Consumes: `boxListou(json)` e `boxVoltar()` do Cantoria (Tasks 2 e 4).
- Produces: `Hd.acharRaiz(Context) → File | null`: volumes de `StorageManager.getStorageVolumes()` montados e removíveis, caminho por reflexão (`getPath`), com a regra "karaok" das Global Constraints.
- Produces: `Hd.listar(File raiz) → List<String>`: caminhos relativos com `/` dos vídeos e áudios (`Nomes.ehVideo` do teste, mais `.lrc`), sem os que começam com `.`, em ordem alfabética.
- Produces: `Hd.json(String volume, List<String> arquivos) → String` (formato da Task 2).
- Produces: `Arquivos.faixa(String range, long tamanho) → long[] {inicio, fim} | null`: aceita `bytes=a-b`, `bytes=a-` e `bytes=-n`; devolve `null` sem `range`.
- Produces: `Arquivos.responder(File raiz, String caminhoUrl, String range) → WebResourceResponse`. Decodifica o caminho depois de `/__box/` com `URLDecoder` (troca `+` por `%2B` antes). Recusa caminhos com `..` (resposta 403). Responde 206 com `Content-Range`, `Accept-Ranges: bytes` e `Content-Length`, ou 200 sem range, ou 404. Tipo pela extensão (`video/mp4`, `text/plain` para `.lrc`).
- Produces: `Principal`:
  - `WebView` em tela cheia, com JavaScript e DOM storage ligados e `setMediaPlaybackRequiresUserGesture(false)`;
  - `addJavascriptInterface(..., "CantoriaBox")` com `@JavascriptInterface void listar()`: lê o HD numa thread e chama `boxListou(<json em string JS>)` com `evaluateJavascript` na thread da tela;
  - `shouldInterceptRequest` no `WebViewClient` e no `ServiceWorkerController.getInstance().setServiceWorkerClient(...)`: os dois chamam `Arquivos.responder` quando o caminho contém `/__box/`;
  - `onBackPressed`: `evaluateJavascript("boxVoltar()")` e, se o resultado for `"false"`, `finish()`;
  - endereço: `getIntent().getStringExtra("url")`, senão o padrão.

- [ ] **Step 1: Write the failing self-test:** um `main` em `Arquivos.java` e outro em `Hd.java` (como `Nomes.main` do teste), rodados por `compilar.sh` com `java` antes de montar o app.
  - `faixa("bytes=0-99", 1000)` dá `{0,99}`, `faixa("bytes=900-", 1000)` dá `{900,999}`, `faixa("bytes=-100", 1000)` dá `{900,999}`, e `faixa(null, 1000)` dá `null`.
  - O caminho decodificado de `/__box/Samba/Zeca%20%23%20Pagodinho%20-%20Deixa%3F.mp4` é `Samba/Zeca # Pagodinho - Deixa?.mp4`, e `/__box/../x` é recusado.
  - Com uma pasta temporária `karaoke/MPB/Céu - Lenda.mp4`, `karaoke/MPB/._Céu - Lenda.mp4` e `fotos/x.mp4`, `listar` devolve só `MPB/Céu - Lenda.mp4`.
  - Para isso, a lógica de `acharRaiz` que escolhe a pasta fica num método estático que recebe só o `File` da raiz do volume.
- [ ] **Step 2: Run** `./compilar.sh` → FAIL no autoteste.
- [ ] **Step 3: Implement** `Hd`, `Arquivos` e `Principal`.
- [ ] **Step 4: Run** `./compilar.sh` → autoteste ok e `CantoriaTV.apk` gerado.
- [ ] **Step 5: Verify no simulador** (o mesmo AVD SDK 25 do teste, com o cartão FAT de vídeos reais que está no scratchpad). Sirva o Cantoria da branch `tvbox` com `python3 -m http.server 8000` e instale com `--es url http://10.0.2.2:8000/`. Esperado:
  - o catálogo mostra as músicas do cartão;
  - OK numa música toca o vídeo, e a mudança de tom muda o som (mesma origem);
  - Voltar fecha, nesta ordem, a janela, a música (pergunta antes) e a aba, e por fim sai do app.
- [ ] **Step 6: Commit** (repositório novo) `"App da TV: abre o Cantoria, lista o HD e serve os vídeos"`

### Task 6: Microfone e HD ligado/desligado

**Files:**
- Modify: `Pessoal/cantoria-tv/src/br/cantoria/tv/Principal.java`

**Interfaces:**
- Consumes: `Hd`, `boxListou`.
- Produces:
  - Na abertura, se não houver a permissão `RECORD_AUDIO`, `requestPermissions`.
  - `WebChromeClient.onPermissionRequest` libera só `RESOURCE_AUDIO_CAPTURE` e nega o resto.
  - Um `BroadcastReceiver` para `ACTION_MEDIA_MOUNTED`, `ACTION_MEDIA_UNMOUNTED`, `ACTION_MEDIA_EJECT` e `ACTION_MEDIA_REMOVED` (com `addDataScheme("file")`) lê o HD de novo e chama `boxListou`. Fica registrado em `onResume` e sai em `onPause`, e `onResume` também lê o HD de novo.

- [ ] **Step 1: Verify no simulador (antes):** com o cartão desmontado (`adb shell sm unmount`), a lista continua igual. Esse é o defeito a corrigir.
- [ ] **Step 2: Implement** a permissão, o `onPermissionRequest` e o receptor.
- [ ] **Step 3: Verify no simulador:**
  - desmontar o cartão → aparece "Ligue o HD das músicas." e as músicas do HD somem;
  - montar de novo → elas voltam com os mesmos números;
  - ligar o microfone no palco → a página não mostra erro de permissão, e a nota aparece no fim (o simulador usa o microfone do Mac).
- [ ] **Step 4: Commit** `"App da TV: microfone liberado e lista do HD acompanha o HD ligado e desligado"`

### Task 7: Chave do app e teste na box de Rayana

**Files:**
- Create: `Pessoal/cantoria-tv/chave/cantoria.keystore` (fora do Git), `.env` com `SENHA_CHAVE=...` (fora do Git)
- Modify: `compilar.sh` (lê a senha de `.env`; não monta sem ela)

- [ ] **Step 1: Criar a chave** com `keytool -genkeypair -keystore chave/cantoria.keystore -alias cantoria -keyalg RSA -validity 10000`, com uma senha gerada e guardada em `.env`. Avisar Rayana: sem essa chave, o app não se atualiza na box da mãe sem desinstalar, e desinstalar apaga o ranking.
- [ ] **Step 2: Montar e instalar** na box de Rayana (`192.168.0.108`), com o Cantoria da branch servido pelo Mac (`--es url http://192.168.0.115:8000/`; o endereço do Mac pode mudar, conferir com `ipconfig getifaddr en0`).
- [ ] **Step 3: Verify na box** com o pen drive de 2 músicas, pelo controle (comandos `adb shell input keyevent DPAD_*`, `BACK`, `ENTER` e fotos com `screencap`). Esperado:
  - as 2 músicas aparecem;
  - as setas andam pelo Início, pela lista e pelas janelas;
  - OK canta, e o nome de quem canta sai dos nomes já usados ou do teclado da box;
  - Voltar segue a ordem da Task 4;
  - o QR da fila pelo celular aparece, e um celular entra na fila.
- [ ] **Step 4: Verify com o HD** quando Rayana ligar o SSD: medir quanto tempo a lista leva e se a tela trava enquanto o HD é lido. Se passar de 15 s, guardar a última lista e mostrar ela enquanto lê.
- [ ] **Step 5: Verify o microfone** quando Rayana tiver o microfone USB: ligar o microfone no palco e conferir se a nota aparece no fim.
- [ ] **Step 6: Commit** o que mudou em `compilar.sh`.

### Task 8: Publicar e instalar na box da mãe (só com o ok de Rayana a cada passo)

- [ ] **Step 1:** pedir a Rayana para juntar a branch `tvbox` na `main` e enviar (GitHub Pages publica). Antes, puxar a `main` (a outra conversa pode ter mudado o `index.html`) e rodar os três testes.
- [ ] **Step 2:** conferir no Chrome do computador que nada mudou (os três testes passam no site publicado), e na box de Rayana que o app sem o extra `url` abre o site publicado. Depois, com o Wi-Fi da box desligado, fechar e abrir o app: o Cantoria abre pela cópia guardada e as músicas do HD tocam.
- [ ] **Step 3:** organização, pelas regras do `CLAUDE.md`:
  - `cantoria-tv` entra na lista `PROJETOS` de `_config/checagem-projetos.sh`, com uma nota `tipo: sistema` em `Segundo Cérebro/03 Recursos/Sistemas/`;
  - `cantoria-tv/chave` e `.env` entram no `_config/backup-icloud.sh`.
- [ ] **Step 4:** na box da mãe:
  - atualizar o "Android System WebView" pela Play Store e ativar a depuração;
  - instalar o app e ligar o HD e o microfone;
  - fazer a mesma verificação da Task 7.
