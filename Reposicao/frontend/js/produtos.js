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

    let url = `${API_URL}/api/produtos/reposicao`;
    const params = new URLSearchParams();
    if (filtros.palavras_chave?.length) params.set("tags", filtros.palavras_chave.join(","));
    if (filtros.busca?.trim()) params.set("q", filtros.busca.trim());
    if ([...params].length) url += "?" + params;

    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const produtos = await res.json();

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
function criarCardProduto(produto) {
    const card = document.createElement("div");
    card.classList.add("product-card");
    card.dataset.id = produto.id;

    const imgSrc = produto.imagem
        ? `data:image/jpeg;base64,${produto.imagem}`
        : "img/sem-imagem.jpg";

    card.innerHTML = `
        <div class="product-image-wrap">
            <img src="${imgSrc}"
                 alt="${produto.descricao}"
                 class="product-image"
                 loading="lazy"
                 onerror="this.src='img/sem-imagem.jpg'">
        </div>
        <div class="product-info">
            <h4 class="product-title">${produto.descricao}</h4>
            <p class="product-code">Cód: ${produto.cod || produto.codigo || "—"}</p>
        </div>
        <div class="product-actions">
            <input
                type="number"
                class="qtd-input"
                value="${produto.minima || 1}"
                min="${produto.minima || 1}"
                step="${produto.passo || 1}"
                aria-label="Quantidade">
            <button class="btn-add-cart" aria-label="Adicionar ao carrinho">
                <i class="fas fa-cart-plus"></i>
                <span>Adicionar</span>
            </button>
        </div>
    `;

    const input = card.querySelector(".qtd-input");
    const btn = card.querySelector(".btn-add-cart");

    btn.addEventListener("click", () => {
        const qtd = parseInt(input.value) || produto.minima || 1;
        adicionarAoCarrinho(
            produto.id,
            produto.descricao,
            qtd,
            produto.cod || produto.codigo,
            imgSrc,
            produto.minima || 1,
            produto.passo || 1
        );
        // Feedback visual no botão
        btn.classList.add("added");
        btn.innerHTML = `<i class="fas fa-check"></i> <span>Adicionado</span>`;
        setTimeout(() => {
            btn.classList.remove("added");
            btn.innerHTML = `<i class="fas fa-cart-plus"></i> <span>Adicionar</span>`;
        }, 1800);
    });

    return card;
}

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