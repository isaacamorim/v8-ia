// js/ui.js
// ─────────────────────────────────────────────────────────────
// Funções de UI reutilizáveis (feedback visual, toasts, badges)
// Não depende de nenhum outro módulo.
// ─────────────────────────────────────────────────────────────

/* ── Toast ─────────────────────────────────────────────────── */
const TOAST_ICONS = {
    sucesso: "fa-check-circle",
    erro: "fa-times-circle",
    aviso: "fa-exclamation-circle",
    info: "fa-info-circle",
};

/**
 * Exibe um toast flutuante.
 * @param {string} texto
 * @param {"sucesso"|"erro"|"aviso"|"info"} tipo
 * @param {number} duracao ms
 */
function exibirMensagem(texto, tipo = "info", duracao = 3000) {
    let container = document.getElementById("toastContainer");
    if (!container) {
        container = document.createElement("div");
        container.id = "toastContainer";
        document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = `toast-msg ${tipo}`;
    const icon = TOAST_ICONS[tipo] || "fa-info-circle";
    toast.innerHTML = `<i class="fas ${icon}"></i> ${texto}`;

    container.appendChild(toast);

    // Forçar reflow antes de adicionar a classe de visibilidade
    requestAnimationFrame(() => {
        requestAnimationFrame(() => toast.classList.add("visivel"));
    });

    setTimeout(() => {
        toast.classList.remove("visivel");
        setTimeout(() => toast.remove(), 400);
    }, duracao);
}

/* ── Loading no botão ───────────────────────────────────────── */
/**
 * Alterna estado de loading num botão.
 * Salva/restaura o HTML original via dataset.
 */
function setButtonLoading(btn, ativo, textoCarregando = "Aguarde...") {
    if (!btn) return;
    if (ativo) {
        btn.dataset.originalHtml = btn.innerHTML;
        btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${textoCarregando}`;
        btn.disabled = true;
    } else {
        btn.innerHTML = btn.dataset.originalHtml || btn.innerHTML;
        btn.disabled = false;
        delete btn.dataset.originalHtml;
    }
}

/* ── Animação do badge do carrinho ──────────────────────────── */
/**
 * Dá um "pop" no badge do carrinho para feedback visual imediato.
 */
function animarBadgeCarrinho() {
    const badge = document.getElementById("cartCount");
    if (!badge) return;
    badge.style.transform = "scale(1.5)";
    badge.style.transition = "transform 0.15s ease";
    setTimeout(() => {
        badge.style.transform = "scale(1)";
    }, 180);
}

/* ── Animação de login ──────────────────────────────────────── */
function animacaoLoginSucesso() {
    const overlay = document.getElementById("loginSucesso");
    if (!overlay) return;
    overlay.classList.add("visivel");
    setTimeout(() => overlay.classList.remove("visivel"), 3000);
}

/* ── Animação de pedido enviado ─────────────────────────────── */
function mostrarAnimacaoPedidoSucesso() {
    const overlay = document.getElementById("pedidoSucesso");
    if (!overlay) return;
    overlay.classList.add("visivel");
    setTimeout(() => overlay.classList.remove("visivel"), 4000);
}

/* ── Exportar para window (acesso global entre módulos) ─────── */
window.exibirMensagem = exibirMensagem;
window.setButtonLoading = setButtonLoading;
window.animarBadgeCarrinho = animarBadgeCarrinho;
window.animacaoLoginSucesso = animacaoLoginSucesso;
window.mostrarAnimacaoPedidoSucesso = mostrarAnimacaoPedidoSucesso;