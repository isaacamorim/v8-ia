// js/carrinho.js
// ─────────────────────────────────────────────────────────────
// Carrinho do portal. O servidor (nh-platform, /api/portal/carrinho) é a fonte
// da verdade: cada mudança devolve o carrinho inteiro e a tela redesenha a
// partir dele. Um produto = uma linha (definir a quantidade não duplica).
//
// Depende de: config.js, ui.js
// ─────────────────────────────────────────────────────────────

/* ── Estado ─────────────────────────────────────────────────── */
let carrinho = [];

function emailValido(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** Resposta do servidor → formato usado pela tela. */
function aplicarCarrinhoDoServidor(itens) {
    carrinho = (itens || []).map(i => ({
        id: i.id,
        descricao: i.descricao,
        qtd: i.quantidade,
        cod: i.cod,
        unidade: i.unidade,
        imagem: portalImagem(i.imagem_url),
        qtd_minima: i.minima || 1,
        passo_qtd: i.passo || 1,
    }));
    atualizarBadgeCarrinho();
    renderizarCarrinhoSidebar();
}

/* ── Badge ──────────────────────────────────────────────────── */
function atualizarBadgeCarrinho() {
    const count = document.getElementById("cartCount");
    if (!count) return;
    count.textContent = carrinho.length;
    animarBadgeCarrinho(); // definido em ui.js
}

/* ── Adicionar (define a quantidade do item) ────────────────── */
async function adicionarAoCarrinho(id, descricao, qtd) {
    const existia = carrinho.some(i => i.id === parseInt(id));
    try {
        const r = await portalApi("/carrinho", {
            metodo: "PUT", corpo: { produto_id: parseInt(id), quantidade: parseFloat(qtd) },
        });
        aplicarCarrinhoDoServidor(r.itens);
        exibirMensagem(existia ? `Quantidade atualizada: ${descricao.substring(0, 30)}`
            : `✓ Adicionado: ${descricao.substring(0, 30)}`, existia ? "aviso" : "sucesso");
        return true;
    } catch (err) {
        exibirMensagem(err.message, "erro", 5000);
        return false;
    }
}
window.adicionarAoCarrinho = adicionarAoCarrinho;

/* ── Remover ────────────────────────────────────────────────── */
async function removerDoCarrinho(id) {
    const item = carrinho.find(i => i.id === parseInt(id));
    try {
        const r = await portalApi("/carrinho", {
            metodo: "PUT", corpo: { produto_id: parseInt(id), quantidade: 0 },
        });
        aplicarCarrinhoDoServidor(r.itens);
        if (item) exibirMensagem(`Removido: ${item.descricao.substring(0, 30)}`, "info");
    } catch (err) {
        exibirMensagem(err.message, "erro", 5000);
    }
}

/* ── Alterar quantidade ─────────────────────────────────────── */
async function alterarQuantidade(id, novaQtd) {
    const item = carrinho.find(i => i.id === parseInt(id));
    if (!item) return;
    novaQtd = parseFloat(novaQtd);
    if (isNaN(novaQtd) || novaQtd < item.qtd_minima) novaQtd = item.qtd_minima;
    const passo = item.passo_qtd;
    novaQtd = Math.ceil(novaQtd / passo - 1e-9) * passo;
    try {
        const r = await portalApi("/carrinho", {
            metodo: "PUT", corpo: { produto_id: item.id, quantidade: novaQtd },
        });
        aplicarCarrinhoDoServidor(r.itens);
    } catch (err) {
        exibirMensagem(err.message, "erro", 5000);
        renderizarCarrinhoSidebar();   // volta o campo para o valor salvo
    }
}

/* ── Renderizar sidebar ─────────────────────────────────────── */
function renderizarCarrinhoSidebar() {
    const container = document.querySelector(".cart-items");
    if (!container) return;
    const btnEnviar = document.getElementById("enviar-pedido");

    if (!carrinho.length) {
        container.innerHTML = `
            <div class="cart-empty">
                <i class="fas fa-shopping-cart"></i>
                <p>Seu carrinho está vazio.</p>
            </div>`;
        if (btnEnviar) btnEnviar.disabled = true;
        return;
    }

    container.innerHTML = carrinho.map(p => `
        <div class="cart-item">
            <img src="${esc(p.imagem)}" class="cart-item-image" alt="${esc(p.descricao)}"
                 loading="lazy" onerror="this.src='img/sem-imagem.jpg'">
            <div class="cart-item-info">
                <div class="cart-item-title">${esc(p.descricao)}</div>
                <small class="cart-item-code">${esc(p.cod)}${p.unidade ? ` · ${esc(p.unidade)}` : ""}</small>
            </div>
            <div class="cart-item-controls">
                <input type="number" class="qtd-input" value="${p.qtd}" min="${p.qtd_minima}"
                       step="${p.passo_qtd}" data-id="${p.id}" aria-label="Quantidade">
                <button class="btn-remove" data-id="${p.id}" aria-label="Remover item">
                    <i class="fas fa-trash-alt"></i>
                </button>
            </div>
        </div>`).join("");

    container.querySelectorAll(".qtd-input").forEach(input => {
        input.addEventListener("change", () => alterarQuantidade(input.dataset.id, input.value));
    });
    container.querySelectorAll(".btn-remove").forEach(btn => {
        btn.addEventListener("click", () => removerDoCarrinho(btn.dataset.id));
    });

    if (btnEnviar) btnEnviar.disabled = false;
}

/* ── Enviar pedido de orçamento ─────────────────────────────── */
document.addEventListener("DOMContentLoaded", () => {
    const btnEnviar = document.getElementById("enviar-pedido");
    const emailCopiaInput = document.getElementById("emailCopiaPedido");
    const obsInput = document.getElementById("obsPedido");
    if (!btnEnviar) return;

    if (emailCopiaInput) {
        try { emailCopiaInput.value = localStorage.getItem("email_copia_pedido") || emailCopiaInput.value; } catch { /* ok */ }
        emailCopiaInput.addEventListener("input", () => {
            try { localStorage.setItem("email_copia_pedido", emailCopiaInput.value.trim()); } catch { /* ok */ }
        });
    }

    btnEnviar.addEventListener("click", async () => {
        const emailCliente = emailCopiaInput?.value.trim() || "";
        if (!carrinho.length) {
            exibirMensagem("Adicione produtos ao carrinho antes de enviar.", "aviso");
            return;
        }
        if (emailCliente && !emailValido(emailCliente)) {
            exibirMensagem("O e-mail para cópia parece errado. Confira.", "aviso", 5000);
            emailCopiaInput?.focus();
            return;
        }

        setButtonLoading(btnEnviar, true, "Enviando...");
        try {
            // Só limpa o carrinho depois que o servidor confirmou e gravou.
            const r = await portalApi("/solicitacoes", {
                metodo: "POST",
                corpo: { email_copia: emailCliente, obs: obsInput?.value.trim() || "" },
            });
            const texto = document.getElementById("pedidoSucessoTexto");
            if (texto) {
                texto.innerHTML = `Pedido de orçamento <strong>${esc(r.numero)}</strong> enviado!`
                    + `<br><small>Nosso comercial vai mandar o orçamento em breve.</small>`;
            }
            mostrarAnimacaoPedidoSucesso();
            exibirMensagem(r.email_copia && r.email_copia_ok
                ? `Orçamento ${r.numero} enviado. Mandamos uma cópia para ${r.email_copia}.`
                : `Orçamento ${r.numero} enviado. Guarde esse número para falar com a gente.`,
                "sucesso", 7000);
            if (obsInput) obsInput.value = "";
            aplicarCarrinhoDoServidor([]);
            document.querySelector(".cart-sidebar")?.classList.remove("active");
        } catch (err) {
            exibirMensagem(`${err.message} Seu carrinho continua salvo.`, "erro", 7000);
        } finally {
            setButtonLoading(btnEnviar, false);
        }
    });
});

/* ── Carregar carrinho do servidor ──────────────────────────── */
async function carregarCarrinhoDoServidor() {
    if (!portalToken()) return;
    try {
        const r = await portalApi("/carrinho");
        aplicarCarrinhoDoServidor(r.itens);
    } catch (err) {
        console.warn("[carrinho] Erro ao carregar do servidor:", err);
    }
}
window.carregarCarrinhoDoServidor = carregarCarrinhoDoServidor;

/* ── Sidebar toggle ─────────────────────────────────────────── */
document.addEventListener("DOMContentLoaded", () => {
    const cartIcon = document.querySelector(".cart-icon");
    const sidebar = document.querySelector(".cart-sidebar");
    if (!cartIcon || !sidebar) return;

    cartIcon.addEventListener("click", () => {
        document.getElementById("orcamentosSidebar")?.classList.remove("active");
        sidebar.classList.toggle("active");
    });

    document.addEventListener("click", (e) => {
        if (!sidebar.contains(e.target) && !e.target.closest(".cart-icon")) {
            sidebar.classList.remove("active");
        }
    });
});
