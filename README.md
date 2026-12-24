# Dublador do Coursera (Microsoft Edge)

Extensão que lê a legenda em português das aulas do Coursera com a voz natural do Edge, no lugar da voz original e no ritmo do vídeo. Não precisa de conta, chave nem programa extra.

Projeto independente, sem ligação com o Coursera ou a Microsoft.

> Versão inicial (0.1.0): testada no Edge com vídeo e legenda de teste; ainda falta confirmar em aulas reais. Se algo falhar, abra uma *issue* com a mensagem do painel.

## Instalar
1. Baixe o [`dublador-coursera-edge.zip`](https://github.com/1luizaugusto/dublador-coursera/releases/latest/download/dublador-coursera-edge.zip) e extraia numa pasta que você não vá apagar.
2. No Edge, abra `edge://extensions` e ligue o **Modo de desenvolvedor**.
3. Clique em **Carregar sem pacote** e escolha a pasta `extensao`.
4. Abra a aula no Coursera (recarregue a página, se já estava aberta) e dê o play.

## Usar
- Escolha a velocidade no próprio Coursera.
- No ícone da extensão: voz (Francisca, Antônio ou Thalita), velocidade máxima da voz e volumes.
- **Alt+D** liga e desliga.
- O ícone mostra PT (pronto ou dublando), … (preparando) ou ! (problema, explicado no painel).

## Limites
- A aula precisa ter legenda em português; a extensão não traduz.
- A voz do Edge vai até 2x. Quando a frase não cabe no tempo, o vídeo desacelera um pouco em vez de a fala ser cortada.
- As vozes naturais precisam de internet.

## Privacidade
O texto da legenda é enviado pelo Edge ao serviço de voz da Microsoft para virar áudio. A extensão não coleta nem guarda dados; só as suas preferências ficam no navegador.

## Testes
`node testes/testar.mjs 1x` (ou `2x`, `dificil`, `semvoz`, `controle`, `painel saida.png`). Precisa de Node 22+ e do Edge.

## Licença
Código sob licença MIT. As vozes pertencem à Microsoft e não fazem parte deste projeto: não grave nem distribua os áudios.
