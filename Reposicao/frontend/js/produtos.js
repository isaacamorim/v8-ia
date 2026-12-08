// js/produtos.js
// ─────────────────────────────────────────────────────────────
// Responsabilidades:
//   • Carregar produtos da API (com cache de 5 min)
//   • Criar cards de produto no DOM
//   • Barra de busca (debounce 400ms)
//
// Depende de: config.js, ui.js, carrinho.js
// ─────────────────────────────────────────────────────────────

/* ── Cache simples em memória ───────────────────────────────── */
let _cacheProdutos = null;   // Array de produtos
let _cacheTimestamp = 0;      // Timestamp do último fetch

/**
 * Retorna lista de produtos da API (usa cache se ainda válido).
 * @returns {Promise<Array>}
 */
async function _fetchProdutos(filtros = {}) {
    const agora = Date.now();
    const cacheValido = _cacheProdutos && (agora - _cacheTimestamp) < CACHE_TTL;

    // Filtros ativos → sempre busca no servidor (não usa cache)
    const temFiltros = filtros.palavras_chave?.length || filtros.busca?.trim();

    if (!temFiltros && cacheValido) {
        return _cacheProdutos;
    }

    const params = new URLSearchParams();
    if (filtros.palavras_chave?.length) params.set("tags", filtros.palavras_chave.join(","));
    if (filtros.busca?.trim()) params.set("q", filtros.busca.trim());
    const qs = [...params].length ? `?${params}` : "";

    const produtos = (await portalApi(`/produtos${qs}`)).itens;

    // Só armazena no cache quando não há filtros ativos
    if (!temFiltros) {
        _cacheProdutos = produtos;
        _cacheTimestamp = agora;
    }

    return produtos;
}

/** Invalida o cache manualmente (usar após mutation no servidor) */
function invalidarCacheProdutos() {
    _cacheProdutos = null;
    _cacheTimestamp = 0;
}


/* ── Carregar e renderizar produtos ─────────────────────────── */
async function carregarProdutos(filtros = {}) {
    const grid = document.getElementById("productsGrid");
    if (!grid) return;

    grid.innerHTML = `
        <div class="loading-state">
            <i class="fas fa-spinner fa-spin"></i>
            <span>Carregando produtos...</span>
        </div>`;

    try {
        const produtos = await _fetchProdutos(filtros);

        grid.innerHTML = "";

        if (!Array.isArray(produtos) || !produtos.length) {
            grid.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-search"></i>
                    <p>Nenhum produto encontrado.<br>
                       <small>Tente outros termos ou limpe os filtros.</small></p>
                </div>`;
            return;
        }

        const fragment = document.createDocumentFragment();
        produtos.forEach(p => fragment.appendChild(criarCardProduto(p)));
        grid.appendChild(fragment);

    } catch (err) {
        console.error("[produtos] Erro ao carregar:", err);
        grid.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-triangle"></i>
                <p>Erro ao carregar produtos.<br>
                   <small>Verifique a conexão e tente novamente.</small></p>
            </div>`;
    }
}

/* ── Criar card ─────────────────────────────────────────────── */
/**
 * Card de produto (catálogo e seções da página inicial: mesmo card, mesmo carrinho).
 * opcoes (todas opcionais):
 *   rotuloBotao  texto do botão (padrão "Adicionar")
 *   usarCurta    mostra descricao_curta no lugar da descricao, se vier
 *   detalhe      linha extra pequena abaixo do código (ex.: "Comprado em 03/2026")
 */
function criarCardProduto(produto, opcoes = {}) {
    const rotulo = opcoes.rotuloBotao || "Adicionar";
    const titulo = (opcoes.usarCurta && produto.descricao_curta) || produto.descricao || "";
    const minima = Number(produto.minima) > 0 ? Number(produto.minima) : 1;
    const passo = Number(produto.passo) > 0 ? Number(produto.passo) : 1;

    const card = document.createElement("div");
    card.classList.add("product-card");
    card.dataset.id = produto.id;

    const imgSrc = portalImagem(produto.imagem_url);

    card.innerHTML = `
        <div class="product-image-wrap">
            <img src="${esc(imgSrc)}"
                 alt="${esc(titulo)}"
                 class="product-image"
                 loading="lazy"
                 onerror="this.src='img/sem-imagem.jpg'">
        </div>
        <div class="product-info">
            <h4 class="product-title">${esc(titulo)}</h4>
            <p class="product-code">Cód: ${esc(produto.cod || "-")}${produto.unidade ? ` · ${esc(produto.unidade)}` : ""}</p>
            ${opcoes.detalhe ? `<p class="product-code product-detalhe">${esc(opcoes.detalhe)}</p>` : ""}
        </div>
        <div class="product-actions">
            <input
                type="number"
                class="qtd-input"
                value="${minima}"
                min="${minima}"
                step="${passo}"
                aria-label="Quantidade">
            <button class="btn-add-cart" aria-label="${esc(rotulo)}: ${esc(titulo)}">
                <i class="fas fa-cart-plus"></i>
                <span>${esc(rotulo)}</span>
            </button>
        </div>
    `;

    const input = card.querySelector(".qtd-input");
    const btn = card.querySelector(".btn-add-cart");

    btn.addEventListener("click", async () => {
        // respeita a quantidade mínima e o passo, como o carrinho já faz
        let qtd = parseFloat(input.value);
        if (isNaN(qtd) || qtd < minima) qtd = minima;
        qtd = Number((Math.ceil(qtd / passo - 1e-9) * passo).toFixed(6));
        input.value = qtd;
        const ok = await adicionarAoCarrinho(produto.id, produto.descricao || titulo, qtd);
        if (!ok) return;
        // Feedback visual no botão
        btn.classList.add("added");
        btn.innerHTML = `<i class="fas fa-check"></i> <span>Adicionado</span>`;
        setTimeout(() => {
            btn.classList.remove("added");
            btn.innerHTML = `<i class="fas fa-cart-plus"></i> <span>${esc(rotulo)}</span>`;
        }, 1800);
    });

    return card;
}
window.criarCardProduto = criarCardProduto;

/* ── Barra de busca ─────────────────────────────────────────── */
let _debounceTimer = null;

const btnBuscar = document.getElementById("btnBuscar");
const searchBarContainer = document.getElementById("searchBarContainer");
const searchInput = document.getElementById("searchInput");
const btnCloseSearch = document.getElementById("btnCloseSearch");

if (btnBuscar) {
    btnBuscar.addEventListener("click", () => {
        const aberto = searchBarContainer?.style.display === "block";
        if (searchBarContainer) searchBarContainer.style.display = aberto ? "none" : "block";
        if (!aberto && searchInput) searchInput.focus();
    });
}

if (btnCloseSearch) {
    btnCloseSearch.addEventListener("click", () => {
        if (searchBarContainer) searchBarContainer.style.display = "none";
        if (searchInput) searchInput.value = "";
        carregarProdutos({ palavras_chave: Array.from(palavrasChaveSelecionadas) });
    });
}

if (searchInput) {
    // Debounce: dispara a busca 400ms após o usuário parar de digitar
    searchInput.addEventListener("input", () => {
        clearTimeout(_debounceTimer);
        _debounceTimer = setTimeout(() => {
            carregarProdutos({
                busca: searchInput.value.trim(),
                palavras_chave: typeof palavrasChaveSelecionadas !== "undefined"
                    ? Array.from(palavrasChaveSelecionadas)
                    : [],
            });
        }, 400);
    });

    searchInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
            clearTimeout(_debounceTimer);
            carregarProdutos({
                busca: searchInput.value.trim(),
                palavras_chave: typeof palavrasChaveSelecionadas !== "undefined"
                    ? Array.from(palavrasChaveSelecionadas)
                    : [],
            });
        }
    });
}

/* ── Exportar ───────────────────────────────────────────────── */
window.carregarProdutos = carregarProdutos;
window.invalidarCacheProdutos = invalidarCacheProdutos;
