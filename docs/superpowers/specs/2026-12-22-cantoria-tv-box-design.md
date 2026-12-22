# Cantoria na TV box — desenho

Data: 22/12/2026 · Aprovado por Rayana na conversa ("Pode seguir").

## Para quê

A mãe de Rayana quer cantar quando quiser, sozinha, na TV dela: liga a TV box, abre o Cantoria com o controle remoto e canta as músicas de um HD externo que fica sempre ligado na box. Tem que ser o mesmo Cantoria do computador, com fila pelo celular, ranking e microfone (pedido de Rayana), e não uma versão reduzida.

Sucesso: a mãe faz tudo só com o controle de setas, sem computador e sem ajuda; com o HD ligado, as músicas estão lá; o que Rayana muda no Cantoria chega à TV sem reinstalar nada (quando a box conseguir atualizar o componente web, ver Restrições).

## Objetivos

- App Android "Cantoria" na TV box (ícone na tela inicial) que abre o Cantoria completo.
- O Cantoria usa as músicas do HD da box sozinho: sem "Escolher a pasta", sem pedir de novo a cada vez.
- Todo o Cantoria funciona só com o controle: setas, OK, Voltar e os números.
- Fila pelo celular (QR code), ranking, microfone com nota, batalha e dupla funcionando como no computador.
- Abre sem internet (com o que não depende de internet: catálogo do HD, vídeo, fila na TV, ranking, nota).

## Fora do escopo

- Abrir sozinho quando a box liga.
- Juntar o ranking da TV com o do computador (cada aparelho guarda o seu).
- Ajustes para outros modelos de TV box além da XPLUS V3 (rk322x, Android interno 7.1, SDK 25).
- Comprar ou configurar o microfone USB.

## O que não pode acontecer (anti-objetivos)

- Mudar o Cantoria no computador: tudo o que é novo só liga dentro do app da TV.
- Deixar a mãe presa numa tela sem saída pelo controle (Voltar sempre leva para algum lugar).
- Apagar ou alterar qualquer arquivo do HD: o app só lê.
- Ficar dependendo de Rayana reinstalar o app pelo Mac a cada mudança, se houver como evitar.

## Restrições (medidas na box de Rayana, mesmo modelo da da mãe)

- XPLUS V3, rk322x, Android interno 7.1 (SDK 25; anuncia "10.0"), 32 bits (armeabi-v7a), 1280×720, ~2 GB de RAM.
- Componente web (Android System WebView) 64.0.3282.137. O Cantoria atual não roda nele: `Uncaught SyntaxError: Unexpected token ?` (operadores `?.`, `??`, `??=`). Tem Play Store (9.0.15, antiga) e Google Play Services; não se sabe ainda se ela atualiza o componente web. O último Chrome/WebView para Android 7 é o 119.
- Pen drive FAT32 lido direto por app comum em `/storage/<ID>` (leitura direta, sem pedir permissão especial): 2 músicas em 1,3 s. Vídeo 1024x768 H.264 + AAC toca liso, com o processador folgado.
- HD de músicas (SSD RAY, em preparação): 10.213 vídeos `.mp4` (mais 10.228 arquivos ocultos `._` criados pelo Mac, a ignorar) e nenhum `.lrc`. A lista inteira tem de caber e abrir rápido numa box de 32 bits com 2 GB.
- O Cantoria usa AudioWorklet (mudança de tom), que só existe a partir do Chrome 66: no componente web 64 essa parte não funciona.
- Sem entrada de microfone: precisa de microfone USB, que disputa as portas USB com o HD.
- Controle remoto só de setas (sem ponteiro): setas, OK, Voltar, números.
- Fila pelo celular e "Levar para a TV" dependem do Supabase Realtime (internet). A biblioteca do Supabase vem de `cdn.jsdelivr.net` em sintaxe moderna.
- Há outra conversa mexendo no Cantoria (`index.html`) ao mesmo tempo. Este trabalho fica na branch `tvbox` (worktree em `Pessoal/cantoria-tvbox`).

## Caminhos considerados

1. **Versão simples só para TV, nativa** (lista, busca, número, fila e vídeo). Segura e leve, mas sem fila pelo celular, ranking e microfone. Rayana recusou: quer o Cantoria completo.
2. **Abrir o Cantoria no navegador da box.** Não lê o HD (só o computador tem "Escolher a pasta") e o navegador é antigo. Descartado.
3. **Refazer o Cantoria em Android.** Duplicaria o app inteiro e as duas versões se separariam. Descartado.
4. **(Escolhido) App Android que é uma moldura para o próprio Cantoria.** Abre o Cantoria publicado, entrega a ele a lista e os vídeos do HD e o microfone, e o Cantoria ganha um "modo TV box" com navegação pelas setas. Um só Cantoria para computador e TV.

## Como fica

### Para a mãe

- Ícone "Cantoria" na tela inicial. Abre o Cantoria de sempre já com as músicas do HD; a primeira vez pode pedir para liberar o microfone (Rayana faz isso na instalação).
- Um contorno amarelo grosso mostra o botão escolhido. As setas levam o contorno para o botão mais próximo naquela direção, em qualquer tela. OK aperta. Nenhuma tela é redesenhada só para a TV, salvo onde a navegação pelas setas não alcançar algo.
- Voltar fecha a janela aberta ou volta para a tela anterior; durante a música, pergunta antes de sair. Na tela inicial, Voltar sai do app como qualquer app da box.
- Os números do controle vão para a busca, que já aceita o número da música (número exato + OK canta na hora).
- Nome de quem canta: os nomes já usados aparecem como botões (já existe); nome novo pelo teclado da box.
- "Levar para a TV" e "Escolher a pasta" não aparecem dentro do app (a box já é a TV e já tem o HD).
- HD desligado: aviso "Ligue o HD das músicas" e a lista volta sozinha quando o HD é conectado.

### Por dentro (decidido)

- **App da TV**: projeto novo em `Pessoal/cantoria-tv` (Git próprio), em Java sem Gradle como o teste (`Pessoal/TV/cantoria-tv-teste`), que serve de ponto de partida. Uma tela com o componente web em tela cheia.
- **Endereço**: o app abre o Cantoria publicado (https://rayanasalvinski.github.io/cantoria/). O service worker que o Cantoria já tem guarda a cópia para abrir sem internet. Assim, o que mudar no Cantoria chega à TV sozinho.
- **Se o componente web não atualizar** (fica no 64): o app passa a abrir uma cópia do Cantoria guardada dentro dele, convertida para a versão 64 na hora de montar o app. Atualizar a TV, nesse caso, exige reinstalar o app pelo Mac.
- **Modo TV box no Cantoria**: liga só quando o Cantoria está dentro do app (o app se anuncia à página). Cuida das setas, do HD e do microfone. No computador nada muda.
- **HD**: o app procura a pasta de karaokê nos volumes USB (mesma regra do teste: se houver pasta com "karaok" na raiz, só ela; a primeira subpasta vira o gênero), lista os arquivos e entrega a lista ao Cantoria, que monta o catálogo com as mesmas regras de hoje (nome "Artista - Título", arquivos só com número ficam de fora, `.lrc` ao lado). O vídeo é tocado por um endereço que o app serve, sem copiar o arquivo.
- **Microfone**: o app pede a permissão de gravar áudio ao Android e libera o microfone para a página; a nota usa o mesmo código de hoje.

### Deixado para quem constrói

- Como o app serve os vídeos à página (interceptar pedidos do componente web ou um servidor local em 127.0.0.1) — precisa aceitar pedidos parciais (avançar no vídeo).
- Como a navegação pelas setas escolhe o "botão mais próximo" e o que fazer em listas longas (a lista de músicas cresce ao rolar).
- Como a página fica sabendo que está no app e recebe a lista do HD.
- Como guardar o número de cada música do HD (o Cantoria já guarda os números das músicas da pasta; manter o mesmo comportamento).
- Testes: os de hoje (`.github/teste-app.mjs`) continuam passando; novos testes do modo TV box com teclado de setas; teste no simulador Android (SDK 25), depois na box de Rayana, por último na da mãe.

## Decisões tomadas na revisão (chamadas minhas, para Rayana conferir)

- **Publicação**: o modo TV box vai para a `main` e para o site publicado só quando Rayana pedir, como todo envio. Ele fica desligado no computador, então publicar não muda nada lá. Até lá, a TV é testada com o Cantoria servido pelo Mac na rede de casa.
- **Número das músicas**: cada aparelho dá o seu número, como o Cantoria já faz com a pasta. O número da TV não bate com o do computador nem com o PDF de catálogo do HD. Se a mãe for usar uma lista impressa, isso muda (Rayana não pediu).
- **Caminho da cópia convertida** (se o componente web não atualizar): a biblioteca do Supabase vai junto dentro do app e a mudança de tom fica desligada.

## Respondido por Rayana (22/12)

- **Componente web**: a Play Store da box atualizou o "Android System WebView" para a versão 119.0.6045.193, e o Cantoria publicado abriu na box sem erro. Fica o caminho do site publicado com o service worker. O caminho da cópia convertida não será feito (a box da mãe precisa da mesma atualização, feita na instalação).
- **Microfone**: a box não tem microfone (só saídas de som). Rayana vai comprar um microfone USB pequeno para a box, que ouve o ambiente de longe (a voz sai pelos microfones da caixa de som). A nota é para brincar: não precisa ser exata. O HD e o microfone dividem as portas USB da box; se faltar porta ou energia, um hub USB com fonte.

## Ordem de entrega

1. (Feito) A Play Store atualiza o componente web: abrir o Cantoria publicado.
2. Modo TV box no Cantoria (setas, Voltar, números) testado no navegador do computador com teclado.
3. App da TV com HD e microfone, testado no simulador e na box de Rayana.
4. Instalação na box da mãe, com o HD dela.
