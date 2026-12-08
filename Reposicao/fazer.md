# Melhorias pendentes - Portal de Reposicao

Este documento organiza as proximas melhorias do portal de reposicao para transformar o fluxo atual em uma experiencia mais confiavel para clientes finais.

## Status atual

O portal ja permite:

- identificar o cliente por CNPJ/CPF;
- restaurar sessao ao atualizar a pagina;
- carregar produtos e carrinho;
- adicionar, remover e atualizar quantidades;
- enviar pedido por e-mail para a empresa;
- enviar copia do pedido para o e-mail informado pelo cliente;
- abrir WhatsApp como canal complementar;
- manter menu lateral, carrinho e identidade visual do site.

## Prioridade 1 - Confirmacao e protocolo do pedido

Objetivo: dar ao cliente uma confirmacao clara e rastreavel depois do envio.

Melhorias:

- gerar um numero de protocolo/pedido no backend;
- incluir esse protocolo no e-mail interno;
- incluir esse protocolo na copia enviada ao cliente;
- mostrar na tela: `Pedido #000123 enviado com sucesso`;
- informar destino interno e e-mail de copia;
- nao limpar o carrinho se o envio falhar.

Criterios de aceite:

- ao enviar com sucesso, a tela mostra o protocolo;
- o cliente recebe copia com o mesmo protocolo;
- a empresa recebe o pedido com CNPJ, cliente, itens e protocolo;
- em caso de erro, o carrinho permanece intacto.

## Prioridade 2 - Historico de pedidos

Objetivo: permitir que o cliente consulte pedidos enviados anteriormente.

Melhorias:

- criar tabela ou estrutura para cabecalho do pedido;
- salvar data, CNPJ, e-mail de copia, status e protocolo;
- salvar itens vinculados ao pedido;
- criar endpoint para listar pedidos por CNPJ;
- criar tela ou aba "Meus pedidos";
- permitir visualizar itens de cada pedido.

Criterios de aceite:

- cliente logado ve apenas pedidos do proprio CNPJ;
- cada pedido mostra data, protocolo, status e quantidade de itens;
- clique em um pedido mostra os itens enviados;
- pedidos enviados nao dependem mais da tabela temporaria do carrinho.

## Prioridade 3 - Carrinho mais consistente

Objetivo: reduzir dependencia de `session_id` e evitar duplicidade.

Melhorias:

- tratar o CNPJ como chave principal do carrinho;
- manter `session_id` apenas como apoio temporario;
- consolidar itens duplicados antigos;
- impedir duas linhas ativas do mesmo produto para o mesmo CNPJ;
- revisar rotas de adicionar, atualizar quantidade e excluir.

Criterios de aceite:

- apos F5, o carrinho volta corretamente;
- adicionar o mesmo produto atualiza quantidade, nao duplica linha;
- envio usa exatamente os itens exibidos no carrinho;
- exclusao nao afeta itens de outro cliente.

## Prioridade 4 - Mensagens e UX de erro

Objetivo: deixar o usuario seguro quando algo falhar.

Melhorias:

- trocar mensagens tecnicas por textos claros;
- diferenciar erro de conexao, erro de e-mail e carrinho vazio;
- avisar que o carrinho continua salvo se o pedido nao for enviado;
- melhorar o feedback visual do botao durante envio;
- evitar duas mensagens de sucesso ao mesmo tempo.

Criterios de aceite:

- usuario entende o que aconteceu sem abrir console;
- erros nao limpam o carrinho;
- sucesso aparece apenas depois de confirmacao real do backend.

## Prioridade 5 - Revisao mobile do carrinho e filtros

Objetivo: garantir uso confortavel em celular.

Melhorias:

- revisar largura das sidebars;
- melhorar tamanho dos botoes;
- testar busca, filtro, carrinho e envio em tela pequena;
- garantir que o campo de e-mail nao fique espremido;
- ajustar espacamentos do header e botao sair.

Criterios de aceite:

- fluxo completo funciona em celular;
- nenhum texto importante fica cortado;
- botoes principais sao faceis de tocar;
- carrinho e filtros fecham de forma previsivel.

## Prioridade 6 - Seguranca e publicacao

Objetivo: preparar o portal para ficar publico com menos risco.

Melhorias:

- revisar `.env` e remover credenciais do Git;
- trocar senhas/tokens que ja passaram pelo repositorio;
- restringir CORS para os dominios finais;
- revisar autenticacao por CNPJ/senha;
- proteger endpoints de carrinho e pedido;
- validar se um cliente nao consegue acessar dados de outro CNPJ;
- configurar envio de e-mail definitivo via SMTP oficial ou Gmail valido.

Criterios de aceite:

- nenhuma credencial sensivel fica versionada;
- CORS permite apenas origens esperadas;
- endpoints exigem cliente autenticado ou validacao equivalente;
- e-mail de producao envia para o destino correto e copia o cliente.

## Prioridade 7 - Politica de privacidade e LGPD

Objetivo: publicar uma politica coerente com o funcionamento real do portal.

Melhorias:

- revisar tratamentos reais de dados;
- documentar dados de cadastro, pedidos, e-mail e WhatsApp;
- informar finalidade e canal de atendimento;
- revisar cookies/analytics se houver;
- atualizar `politica_de_privacidade.html` depois da definicao operacional.

Criterios de aceite:

- politica descreve apenas processos realmente praticados;
- canal de privacidade esta claro;
- texto fica alinhado ao visual do site institucional.

## Configuracoes importantes

E-mail de pedidos:

- destino interno padrao: `vendas@nh.ind.br`;
- cliente informa e-mail no carrinho para receber copia;
- backend aceita SMTP por `.env`;
- backend tambem tenta Gmail via `token.json`, se existir.

Variaveis de e-mail aceitas:

```env
SMTP_SERVER=smtp.gmail.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=usuario@gmail.com
SMTP_USER=usuario@gmail.com
SMTP_PASSWORD=senha-ou-app-password
SMTP_USE_TLS=true
EMAIL_FROM=usuario@gmail.com
ORDER_EMAIL_FROM=usuario@gmail.com
ORDER_EMAIL_TO=vendas@nh.ind.br
EMAIL_DESTINO=vendas@nh.ind.br
GMAIL_TOKEN_PATH=token.json
```

## Ordem sugerida de execucao

1. Criar protocolo de pedido.
2. Persistir pedidos enviados em tabela propria.
3. Criar historico de pedidos no frontend.
4. Consolidar carrinho por CNPJ.
5. Melhorar mensagens e UX mobile.
6. Revisar seguranca/publicacao.
7. Finalizar LGPD.

