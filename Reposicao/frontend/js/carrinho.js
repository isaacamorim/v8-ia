// js/carrinho.js
// ─────────────────────────────────────────────────────────────
// Responsabilidades:
//   • Estado do carrinho (array em memória)
//   • Adicionar / remover / alterar quantidade
//   • Sincronizar com servidor
//   • Renderizar sidebar do carrinho
//   • Animação de badge
//
// Depende de: config.js, ui.js
// ─────────────────────────────────────────────────────────────

/* ── Estado ─────────────────────────────────────────────────── */
let carrinho = [];

/* ── Utilitários ────────────────────────────────────────────── */
function obterSessionId() {
    let sid = localStorage.getItem("session_id");
    if (!sid) {
        sid = `sess_${Date.now()}_${Math.floor(Math.random() * 1e5)}`;
        localStorage.setItem("session_id", sid);
    }
    return sid;
}

function obterCNPJLogado() {
    return localStorage.getItem("cnpj_logado") || "";
}

/* ── Badge ──────────────────────────────────────────────────── */
function atualizarBadgeCarrinho() {
    const count = document.getElementById("cartCount");
    if (!count) return;
    const total = new Set(carrinho.map(p => p.id)).size;
    count.textContent = total;
    animarBadgeCarrinho(); // definido em ui.js
}

/* ── Adicionar ──────────────────────────────────────────────── */
function adicionarAoCarrinho(id, descricao, qtd, cod, imagem, qtdMin = 1, passoQtd = 1) {
    id = parseInt(id);
    qtd = parseInt(qtd);

    const existente = carrinho.find(i => i.id === id);

    if (existente) {
        existente.qtd = qtd;
        existente.qtd_minima = qtdMin;
        existente.passo_qtd = passoQtd;
        exibirMensagem(`Quantidade atualizada: ${descricao.substring(0, 30)}`, "aviso");
        atualizarQuantidadeNoServidor(id, qtd);
    } else {
        carrinho.push({ id, descricao, qtd, cod, imagem, qtd_minima: qtdMin, passo_qtd: passoQtd });
        exibirMensagem(`✓ Adicionado: ${descricao.substring(0, 30)}`, "sucesso");
        salvarNoServidor({ id, qtd });
    }

    atualizarBadgeCarrinho();
    renderizarCarrinhoSidebar();
}
window.adicionarAoCarrinho = adicionarAoCarrinho;

/* ── Remover ────────────────────────────────────────────────── */
function removerDoCarrinho(id) {
    const idx = carrinho.findIndex(i => i.id === parseInt(id));
    if (idx === -1) return;
    const nome = carrinho[idx].descricao;
    carrinho.splice(idx, 1);
    exibirMensagem(`Removido: ${nome.substring(0, 30)}`, "info");
    atualizarBadgeCarrinho();
    renderizarCarrinhoSidebar();
    marcarExcluidoNoServidor(id);
}

/* ── Alterar quantidade ─────────────────────────────────────── */
function alterarQuantidade(id, novaQtd) {
    novaQtd = parseInt(novaQtd);
    const item = carrinho.find(i => i.id === parseInt(id));
    if (!item) return;

    if (isNaN(novaQtd) || novaQtd < item.qtd_minima) novaQtd = item.qtd_minima;
    if (novaQtd % item.passo_qtd !== 0) {
        novaQtd = Math.ceil(novaQtd / item.passo_qtd) * item.passo_qtd;
    }

    item.qtd = novaQtd;
    atualizarBadgeCarrinho();
    renderizarCarrinhoSidebar();
    atualizarQuantidadeNoServidor(id, novaQtd);
}

/* ── Renderizar sidebar ─────────────────────────────────────── */
function renderizarCarrinhoSidebar() {
    const container = document.querySelector(".cart-items");
    if (!container) return;

    container.innerHTML = "";

    if (!carrinho.length) {
        container.innerHTML = `
            <div class="cart-empty">
                <i class="fas fa-shopping-cart"></i>
                <p>Seu carrinho está vazio.</p>
            </div>`;
        const btnEnviar = document.getElementById("enviar-pedido");
        if (btnEnviar) btnEnviar.disabled = true;
        return;
    }

    const fragment = document.createDocumentFragment();

    carrinho.forEach(p => {
        const imgSrc = p.imagem
            ? (p.imagem.startsWith("data:") ? p.imagem : `data:image/jpeg;base64,${p.imagem}`)
            : "img/sem-imagem.jpg";

        const el = document.createElement("div");
        el.classList.add("cart-item");
        el.innerHTML = `
            <img src="${imgSrc}"
                 class="cart-item-image"
                 alt="${p.descricao}"
                 loading="lazy"
                 onerror="this.src='img/sem-imagem.jpg'">
            <div class="cart-item-info">
                <div class="cart-item-title">${p.descricao}</div>
                <small class="cart-item-code">${p.cod || ""}</small>
            </div>
            <div class="cart-item-controls">
                <input
                    type="number"
                    class="qtd-input"
                    value="${p.qtd}"
                    min="${p.qtd_minima}"
                    step="${p.passo_qtd}"
                    data-id="${p.id}"
                    aria-label="Quantidade">
                <button class="btn-remove" data-id="${p.id}" aria-label="Remover item">
                    <i class="fas fa-trash-alt"></i>
                </button>
            </div>
        `;
        fragment.appendChild(el);
    });

    container.appendChild(fragment);

    // Eventos
    container.querySelectorAll(".qtd-input").forEach(input => {
        input.addEventListener("change", () => alterarQuantidade(input.dataset.id, input.value));
    });
    container.querySelectorAll(".btn-remove").forEach(btn => {
        btn.addEventListener("click", () => removerDoCarrinho(btn.dataset.id));
    });

    // Habilitar botão de envio
    const btnEnviar = document.getElementById("enviar-pedido");
    if (btnEnviar) btnEnviar.disabled = false;
}

/* ── Enviar pedido ──────────────────────────────────────────── */
document.addEventListener("DOMContentLoaded", () => {
    const btnEnviar = document.getElementById("enviar-pedido");
    if (!btnEnviar) return;

    btnEnviar.addEventListener("click", async () => {
        const cnpj = obterCNPJLogado();
        const sessionId = obterSessionId();

        if (!cnpj || !sessionId || !carrinho.length) {
            exibirMensagem("Adicione produtos ao carrinho antes de enviar.", "aviso");
            return;
        }

        setButtonLoading(btnEnviar, true, "Enviando pedido...");

        try {
            const res = await fetch(`${API_URL}/enviar-pedido`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ cnpj, session_id: sessionId }),
            });
            const data = await res.json();

            if (res.ok && data.success) {
                mostrarAnimacaoPedidoSucesso();
                exibirMensagem("✅ Pedido enviado! Em breve entraremos em contato.", "sucesso", 5000);

                // Limpar carrinho
                carrinho = [];
                atualizarBadgeCarrinho();
                renderizarCarrinhoSidebar();
                // Fechar sidebar se estiver aberta
                document.querySelector(".cart-sidebar")?.classList.remove("active");

            } else {
                exibirMensagem(data.error || "Falha ao enviar pedido.", "erro", 4000);
            }

        } catch {
            exibirMensagem("Erro de conexão. Verifique a rede e tente novamente.", "erro", 4000);
        } finally {
            setButtonLoading(btnEnviar, false);
        }
    });
});

/* ── Carregar carrinho do servidor ──────────────────────────── */
async function carregarCarrinhoDoServidor() {
    const cnpj = obterCNPJLogado();
    if (!cnpj) return;

    try {
        const res = await fetch(`${API_URL}/api/carrinho/${cnpj}`);
        if (!res.ok) return;

        const dados = await res.json();
        if (!Array.isArray(dados)) return;

        carrinho = dados
            .filter(i => i.status === "ATIVO")
            .map(i => ({
                id: i.produto_id,
                descricao: i.descricao,
                qtd: i.quantidade,
                cod: i.codigo,
                imagem: i.imagem,
                qtd_minima: i.qtd_minima || 1,
                passo_qtd: i.passo_qtd || 1,
            }));

        atualizarBadgeCarrinho();
        renderizarCarrinhoSidebar();

    } catch (err) {
        console.warn("[carrinho] Erro ao carregar do servidor:", err);
    }
}
window.carregarCarrinhoDoServidor = carregarCarrinhoDoServidor;

/* ── Trocar cliente (admin) ─────────────────────────────────── */
function trocarCliente(cnpj) {
    localStorage.setItem("cnpj_logado", cnpj);
    carrinho = [];
    atualizarBadgeCarrinho();
    renderizarCarrinhoSidebar();
    carregarCarrinhoDoServidor();
}
window.trocarCliente = trocarCliente;

/* ── API helpers ─────────────────────────────────────────────── */
function salvarNoServidor(item, callback) {
    fetch(`${API_URL}/api/carrinho/adicionar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            session_id: obterSessionId(),
            produto_id: parseInt(item.id),
            quantidade: parseInt(item.qtd),
            cnpj_temp: obterCNPJLogado(),
        }),
    })
        .then(res => { if (res.ok && typeof callback === "function") callback(); })
        .catch(() => console.warn("[carrinho] Erro ao salvar no servidor."));
}

function atualizarQuantidadeNoServidor(id, novaQtd) {
    fetch(`${API_URL}/api/carrinho/quantidade`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            session_id: obterSessionId(),
            produto_id: parseInt(id),
            quantidade: parseInt(novaQtd),
            cnpj_temp: obterCNPJLogado(),
        }),
    }).catch(() => console.warn("[carrinho] Erro ao atualizar quantidade."));
}

function marcarExcluidoNoServidor(id) {
    fetch(`${API_URL}/api/carrinho/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            session_id: obterSessionId(),
            produto_id: id,
            cnpj_temp: obterCNPJLogado(),
            status: "EXCLUIDO",
        }),
    }).catch(() => console.warn("[carrinho] Erro ao marcar excluído."));
}

/* ── Sidebar toggle ─────────────────────────────────────────── */
document.addEventListener("DOMContentLoaded", () => {
    const cartIcon = document.querySelector(".cart-icon");
    const sidebar = document.querySelector(".cart-sidebar");
    if (!cartIcon || !sidebar) return;

    cartIcon.addEventListener("click", () => sidebar.classList.toggle("active"));

    document.addEventListener("click", (e) => {
        if (!sidebar.contains(e.target) && !e.target.closest(".cart-icon")) {
            sidebar.classList.remove("active");
        }
    });
});