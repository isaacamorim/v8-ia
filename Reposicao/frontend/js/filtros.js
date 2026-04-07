// js/filtros.js
// ─────────────────────────────────────────────────────────────
// Responsabilidades:
//   • Buscar palavras-chave da API
//   • Renderizar checkboxes/tags na sidebar de filtros
//   • Controlar estado dos filtros selecionados
//   • Integrar com carregarProdutos()
//
// Depende de: config.js, ui.js, produtos.js
// ─────────────────────────────────────────────────────────────

/* ── Estado dos filtros (exportado para produtos.js via window) */
let palavrasChaveSelecionadas = new Set();
window.palavrasChaveSelecionadas = palavrasChaveSelecionadas;

/* ── Elementos ──────────────────────────────────────────────── */
const filtroSidebar = document.querySelector(".filter-sidebar");
const cartSidebar = document.querySelector(".cart-sidebar");
const btnFiltrar = document.getElementById("btnFiltrar");
const btnAplicarFiltro = document.querySelector(".apply-filter");
const filtroContainer = document.querySelector(".filter-options");

/* ── Abrir / fechar sidebars ────────────────────────────────── */
function fecharTodasSidebars() {
    filtroSidebar?.classList.remove("active");
    cartSidebar?.classList.remove("active");
}

function abrirSidebar(sidebar) {
    fecharTodasSidebars();
    sidebar?.classList.add("active");
}

/* ── Inicializar ────────────────────────────────────────────── */
function inicializarFiltroLateral(callbackAplicar) {
    window._filtroCallback = callbackAplicar;

    if (btnFiltrar && filtroSidebar) {
        btnFiltrar.addEventListener("click", () => abrirSidebar(filtroSidebar));
    }

    if (btnAplicarFiltro) {
        btnAplicarFiltro.addEventListener("click", () => {
            callbackAplicar?.(getFiltrosAtuais());
            filtroSidebar?.classList.remove("active");
        });
    }

    carregarTagsDaAPI();
}
window.inicializarFiltroLateral = inicializarFiltroLateral;

/* ── Fechar ao clicar fora ──────────────────────────────────── */
document.addEventListener("click", (e) => {
    const dentroDeFiltro = filtroSidebar?.contains(e.target);
    const dentroDeCarrinho = cartSidebar?.contains(e.target);
    const clicouBtnFiltrar = btnFiltrar?.contains(e.target);
    const clicouBtnCart = e.target.closest(".cart-icon");

    if (dentroDeFiltro || dentroDeCarrinho || clicouBtnFiltrar || clicouBtnCart) return;
    fecharTodasSidebars();
});

/* ── Buscar tags da API ─────────────────────────────────────── */
async function carregarTagsDaAPI() {
    if (!filtroContainer) return;

    try {
        const res = await fetch(`${API_URL}/api/produtos/reposicao`);
        if (!res.ok) return;

        const produtos = await res.json();
        const todasTags = new Set();

        produtos.forEach(p => {
            p.palavras_chave?.split(";").forEach(tag => {
                const t = tag.trim().toUpperCase();
                if (t) todasTags.add(t);
            });
        });

        renderizarTags([...todasTags].sort());

    } catch (err) {
        console.warn("[filtros] Erro ao carregar tags:", err);
    }
}

/* ── Renderizar tags como botões pill ───────────────────────── */
function renderizarTags(tags) {
    if (!filtroContainer) return;
    filtroContainer.innerHTML = "";

    if (!tags.length) {
        filtroContainer.innerHTML = `<p class="filtros-vazio">Sem filtros disponíveis.</p>`;
        return;
    }

    const fragment = document.createDocumentFragment();

    tags.forEach(tag => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `filter-tag ${palavrasChaveSelecionadas.has(tag) ? "selected" : ""}`;
        btn.textContent = tag;

        btn.addEventListener("click", () => {
            const selecionado = palavrasChaveSelecionadas.has(tag);
            if (selecionado) {
                palavrasChaveSelecionadas.delete(tag);
                btn.classList.remove("selected");
            } else {
                palavrasChaveSelecionadas.add(tag);
                btn.classList.add("selected");
            }
            atualizarVisualBotaoFiltro();
        });

        fragment.appendChild(btn);
    });

    // Botão limpar no final
    const limpar = document.createElement("button");
    limpar.type = "button";
    limpar.className = "btn-limpar-filtros";
    limpar.innerHTML = `<i class="fas fa-times"></i> Limpar tudo`;
    limpar.addEventListener("click", () => limparFiltros());
    fragment.appendChild(limpar);

    filtroContainer.appendChild(fragment);
    atualizarVisualBotaoFiltro();
}

/* ── Limpar filtros ─────────────────────────────────────────── */
function limparFiltros() {
    palavrasChaveSelecionadas.clear();
    filtroContainer?.querySelectorAll(".filter-tag.selected")
        .forEach(b => b.classList.remove("selected"));
    atualizarVisualBotaoFiltro();
    window._filtroCallback?.(getFiltrosAtuais());
    filtroSidebar?.classList.remove("active");
}

/* ── Feedback visual no botão de filtro ─────────────────────── */
function atualizarVisualBotaoFiltro() {
    if (!btnFiltrar) return;
    const temFiltros = palavrasChaveSelecionadas.size > 0;
    btnFiltrar.classList.toggle("ativo", temFiltros);

    // Exibe contagem no botão
    const countEl = btnFiltrar.querySelector(".filter-count");
    if (countEl) {
        countEl.textContent = temFiltros ? palavrasChaveSelecionadas.size : "";
        countEl.style.display = temFiltros ? "inline" : "none";
    }
}

/* ── Retornar filtros atuais ────────────────────────────────── */
function getFiltrosAtuais() {
    const termoBusca = document.getElementById("searchInput")?.value.trim() || "";
    return {
        palavras_chave: Array.from(palavrasChaveSelecionadas),
        busca: termoBusca,
    };
}
window.getFiltrosAtuais = getFiltrosAtuais;