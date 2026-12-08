# Inventário de revisão — SEO e estado do workspace

## Limites desta comparação

Comparação local dos arquivos de texto rastreados no HEAD com os arquivos atuais, normalizando CRLF/LF. O repositório está em uma unidade de rede (J:). git rev-parse e leitura de blobs funcionam, mas git status/diff falham com “must be run in a work tree” e “cannot come back to cwd: Permission denied”. Assim, esta lista é um inventário contra HEAD, não atribui autoria nem separa alterações preexistentes das desta rodada. Arquivos binários rastreados não foram comparados por conteúdo.

- Conteúdo textual diferente de HEAD: **111** arquivos.
- Arquivos textuais rastreados ausentes: **0**.
- Caminhos não ignorados e não rastreados antes deste relatório: **37**.
- Renomes: não determinados pelo Git; nenhum arquivo rastreado ausente foi observado.
- A comparação inclui alterações preexistentes do workspace. Não publique o inventário inteiro como lote.
- Diff textual para revisão: scripts/seo_tracked_changes_vs_HEAD.patch (111 arquivos; LF normalizado; não inclui binários).

## Arquivos de texto diferentes de HEAD

- .htaccess
- Reposicao/backend/api/app.py
- Reposicao/backend/api/config.py
- Reposicao/backend/api/pedidos_email.py
- Reposicao/backend/api/routes/carrinho.py
- Reposicao/backend/api/routes/whatsapp.py
- Reposicao/backend/requirements.txt
- Reposicao/cadastro.html
- Reposicao/catalogo.html
- Reposicao/detalhes.html
- Reposicao/frontend/carrinho.html
- Reposicao/frontend/css/main.css
- Reposicao/frontend/definir-senha.html
- Reposicao/frontend/index.html
- Reposicao/frontend/index_funcional.html
- Reposicao/frontend/js/auth.js
- Reposicao/frontend/js/carrinho.js
- Reposicao/frontend/js/config.js
- Reposicao/frontend/js/filtros.js
- Reposicao/frontend/js/produtos.js
- beneficiamento-en.html
- beneficiamento-es.html
- beneficiamento.html
- contatos-en.html
- contatos-es.html
- contatos.html
- empacotamento-en.html
- empacotamento-es.html
- empacotamento.html
- footer-rodape/footer.css
- index-en.html
- index-es.html
- index.html
- maq/bjnh/bjnh-en.html
- maq/bjnh/bjnh-es.html
- maq/bjnh/bjnh.html
- maq/bsnh/pnh60-en.html
- maq/bsnh/pnh60-es.html
- maq/bsnh/pnh60.html
- maq/cknh/cknh-en.html
- maq/cknh/cknh-es.html
- maq/cknh/cknh.html
- maq/crnh/crnh-en.html
- maq/crnh/crnh-es.html
- maq/crnh/crnh.html
- maq/csnh/csnh-en.html
- maq/csnh/csnh-es.html
- maq/csnh/csnh.html
- maq/dsnh dosador/acucar e farinha.html
- maq/dsnh dosador/fuba.html
- maq/dsnh dosador/granulado.html
- maq/dsnh/ccnh-en.html
- maq/dsnh/ccnh-es.html
- maq/dsnh/ccnh.html
- maq/dtnh/tto-en.html
- maq/dtnh/tto-es.html
- maq/dtnh/tto.html
- maq/elnh/elnh-en.html
- maq/elnh/elnh-es.html
- maq/elnh/elnh.html
- maq/emanh/emanh-en.html
- maq/emanh/emanh-es.html
- maq/emanh/emanh.html
- maq/enfnh/enfnh-en.html
- maq/enfnh/enfnh-es.html
- maq/enfnh/enfnh.html
- maq/esteira-en.html
- maq/esteira-es.html
- maq/esteira.html
- maq/evanh/evanh-en.html
- maq/evanh/evanh-es.html
- maq/evanh/evanh.html
- maq/evanh/evanh1000e-en.html
- maq/evanh/evanh1000e-es.html
- maq/evanh/evanh1000e.html
- maq/mgnh/mgnh-en.html
- maq/mgnh/mgnh-es.html
- maq/mgnh/mgnh.html
- maq/pnh400/pnh400-en.html
- maq/pnh400/pnh400-es.html
- maq/pnh400/pnh400.html
- maq/ptnh/ptnh-en.html
- maq/ptnh/ptnh-es.html
- maq/ptnh/ptnh.html
- maq/snh/smnh-en.html
- maq/snh/smnh-es.html
- maq/snh/smnh.html
- maq/spnh/spnh-en.html
- maq/spnh/spnh-es.html
- maq/spnh/spnh.html
- maq/tcnh/tcnh-en.html
- maq/tcnh/tcnh-es.html
- maq/tcnh/tcnh.html
- maq/ttnh/ttnh-en.html
- maq/ttnh/ttnh-es.html
- maq/ttnh/ttnh.html
- menu/sidebar-component.html
- menu/sidebar.css
- node_modules/.package-lock.json
- package-lock.json
- package.json
- politica_de_privacidade-en.html
- politica_de_privacidade-es.html
- politica_de_privacidade.html
- robots.txt
- simulador-payback-nh.html
- sitemap.xml
- sobre-en.html
- sobre-es.html
- sobre.html
- trabalhe_conosco.html

## Rastreados ausentes

- Nenhum observado na árvore atual.

## Não rastreados e não ignorados

Este inventário lista os caminhos retornados por git ls-files --others --exclude-standard antes de gerar estes dois relatórios; a lista inclui artefatos anteriores do usuário e não significa que devam ser publicados. O inventário e o diff são novos e ficam fora daquela contagem.

- Imgs/Logo_NH_simples-black.jpeg
- Imgs/_backup_resize/Imgs/Fotos/enf-frontal.webp
- Imgs/_backup_resize/Imgs/Fotos/enf-fundo-desfocado.webp
- Imgs/_backup_resize/Imgs/Fotos/enf-nh.ind.br.webp
- Imgs/_backup_resize/Imgs/Fotos/enf-solda-vertical.webp
- Imgs/_backup_resize/Imgs/Logo_NH_simples.png
- Imgs/_backup_resize/Imgs/background-factory.webp
- Imgs/_backup_resize/Imgs/industria/Novo Horizonte 2015.webp
- Imgs/_backup_resize/Imgs/maquinas-produtos/Empacotadeira/cknh/cknh.jpeg
- Imgs/_backup_resize/Imgs/maquinas-produtos/Empacotadeira/datador/Date Coding Machine.jpg
- Imgs/_backup_resize/Imgs/maquinas-produtos/Empacotadeira/datador/print date.jpg
- Imgs/_backup_resize/Imgs/maquinas-produtos/Empacotadeira/datador/versatile print contents.jpg
- Imgs/_backup_resize/Imgs/sobre-maq/old1.webp
- Imgs/_backup_resize/Imgs/sobre-maq/old2.webp
- Imgs/_backup_resize/Imgs/visao solda enfardadeira.webp
- Imgs/_backup_resize/Paleta de cores.png
- Imgs/favicon-32x32-black.jpeg
- Imgs/maquinas-produtos/Empacotadeira/cknh/M231.00 - CKNH-5000 Estático.PNG
- Imgs/maquinas-produtos/Empacotadeira/cknh/M231.00 - CKNH-5000 Estático3d.png
- Reposicao/fazer.md
- Reposicao/frontend/.htaccess
- Reposicao/frontend/js/ajuda.js
- Reposicao/frontend/js/zoom.js
- build-css.mjs
- css/animations_on_scroll.min.css
- css/redesign_style.min.css
- css/whatsapp-flutuante.min.css
- footer-rodape/footer.min.css
- maq/nh360.html
- menu/sidebar.min.css
- scripts/seo_postdeploy_check.py
- scripts/seo_regression_audit.py
- seo-dedup.mjs
- seo-hreflang.mjs
- seo-imgresize.py
- seo-price.mjs
- simulador-payback-nh-alteracoes.md

## Mudanças e pendências do escopo SEO

- .htaccess, robots.txt e sitemap.xml: candidatos a publicação após validação Apache e backup; o bloco de redirects no .htaccess já tinha alterações locais antes desta rodada.
- Páginas HTML raiz e de máquinas listadas acima: contêm links, canonicals ou hreflang revisados em rodadas anteriores; revisar o diff por página antes de publicar.
- politica_de_privacidade.html: recuperada do blob HEAD porque estava ausente no workspace; o conteúdo principal e a data de atualização coincidem com a visualização pública consultada. Links de navegação foram corrigidos para destinos locais existentes. Tratar como sincronização candidata, não sobrescrever produção sem backup e comparação de fonte.
- scripts/seo_regression_audit.py e scripts/seo_postdeploy_check.py: ferramentas de validação, não arquivos públicos do site.
- maq/nh360.html e outros arquivos não rastreados já existiam antes desta etapa segundo o histórico da tarefa; não adicionar ao deploy sem revisão.
- Nenhuma renomeação ou remoção de arquivo foi executada nesta etapa.
