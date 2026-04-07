// js/auth.js
// ─────────────────────────────────────────────────────────────
// Fluxo de autenticação em 2 passos:
//   Passo 1 → verificar CNPJ/CPF
//   Passo 2 → login (senha existente) ou criar senha
//
// Depende de: config.js, ui.js
// ─────────────────────────────────────────────────────────────

/* ── Elementos ──────────────────────────────────────────────── */
const formVerificacao = document.getElementById("verificacaoRapida");
const docQuick = document.getElementById("docQuick");
const senhaBox = document.getElementById("boxSenha");
const formSenha = document.getElementById("formSenha");
const senhaTitle = document.getElementById("senhaTitle");
const senhaDescricao = document.getElementById("senhaDescricao");
const boxVerificacao = document.getElementById("boxVerificacao");
const novaSenhaInput = document.getElementById("novaSenha");
const confirmarSenhaInput = document.getElementById("confirmarSenha");
const grupoConfirmar = document.getElementById("grupoConfirmar");

/* ── Estado local ───────────────────────────────────────────── */
let cnpjGlobal = "";
let modo = ""; // "login" | "criar_senha"

/* ── Formatar CNPJ enquanto digita ──────────────────────────── */
if (docQuick) {
    docQuick.addEventListener("input", () => {
        let v = docQuick.value.replace(/\D/g, "").slice(0, 14);

        if (v.length <= 11) {
            // CPF: 000.000.000-00
            v = v
                .replace(/(\d{3})(\d)/, "$1.$2")
                .replace(/(\d{3})(\d)/, "$1.$2")
                .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
        } else {
            // CNPJ: 00.000.000/0001-00
            v = v
                .replace(/(\d{2})(\d)/, "$1.$2")
                .replace(/(\d{3})(\d)/, "$1.$2")
                .replace(/(\d{3})(\d)/, "$1.$2")
                .replace(/(\d{4})(\d)/, "$1/$2")
                .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
        }
        docQuick.value = v;
    });
}

/* ── Passo 1: verificar documento ───────────────────────────── */
if (formVerificacao) {
    formVerificacao.addEventListener("submit", async (e) => {
        e.preventDefault();
        const documento = docQuick.value.trim();
        if (!documento) {
            exibirMensagem("Digite seu CNPJ pra começar.", "aviso");
            return;
        }

        const btnSubmit = formVerificacao.querySelector("button[type=submit]");
        setButtonLoading(btnSubmit, true, "Verificando...");

        try {
            const res = await fetch(
                `${API_URL}/api/cnpj/verificar?documento=${encodeURIComponent(documento)}`
            );
            const data = await res.json();

            // ✅ FIX: usa startsWith para suportar "existente_com_senha"
            //         e "existente_sem_senha" sem quebrar variações futuras
            if (data.status?.startsWith("existente")) {
                cnpjGlobal = documento;
                const temSenha = data.status === "existente_com_senha";
                modo = temSenha ? "login" : "criar_senha";

                senhaBox.style.display = "block";
                boxVerificacao.style.display = "none";

                const nome = data.nome || "cliente";
                senhaTitle.textContent = temSenha ? "Boa, te achei! 👋" : "Primeiro acesso";
                senhaDescricao.innerHTML = temSenha
                    ? `Olá, <strong>${nome}</strong>! Digite sua senha pra entrar.`
                    : `Olá, <strong>${nome}</strong>! Crie uma senha pra continuar.`;

                grupoConfirmar.style.display = temSenha ? "none" : "block";
                novaSenhaInput.focus();

            } else if (data.status === "nao_encontrado") {
                exibirMensagem("CNPJ não cadastrado. Fale conosco pelo WhatsApp.", "erro", 4000);
                // Oferecer WhatsApp sem `confirm()` bloqueante
                setTimeout(() => _oferecerWhatsApp(documento), 700);

            } else {
                exibirMensagem(data.mensagem || "Erro ao verificar. Tente novamente.", "erro");
            }

        } catch {
            exibirMensagem("Sem conexão com o servidor. Tente novamente.", "erro");
        } finally {
            setButtonLoading(btnSubmit, false);
        }
    });
}

/* ── Passo 2: senha ─────────────────────────────────────────── */
if (formSenha) {
    formSenha.addEventListener("submit", async (e) => {
        e.preventDefault();

        const novaSenha = novaSenhaInput.value.trim();
        const confirmarSenha = confirmarSenhaInput.value.trim();

        if (!novaSenha) { exibirMensagem("Informe sua senha.", "aviso"); return; }
        if (modo === "criar_senha" && novaSenha !== confirmarSenha) {
            exibirMensagem("As senhas não coincidem.", "erro");
            return;
        }

        const btnSubmit = formSenha.querySelector("button[type=submit]");
        setButtonLoading(btnSubmit, true, "Entrando...");

        const rota = modo === "login" ? "login" : "definir-senha";

        try {
            const res = await fetch(`${API_URL}/api/cnpj/${rota}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ documento: cnpjGlobal, senha: novaSenha }),
            });
            const data = await res.json();

            if (res.ok && data.success) {
                // Persistir sessão
                const cnpjLimpo = (data.usuario?.cnpj || cnpjGlobal).replace(/\D/g, "");
                localStorage.setItem("cnpj_logado", cnpjLimpo);
                localStorage.setItem("clienteNome", data.usuario?.nome || "");
                localStorage.setItem("clienteCNPJ", data.usuario?.cnpj || cnpjGlobal);

                // Atualizar header
                const clientName = document.getElementById("clientName");
                const clientDoc = document.getElementById("clientDoc");
                if (clientName) clientName.textContent = data.usuario?.nome || "";
                if (clientDoc) clientDoc.textContent = data.usuario?.cnpj || cnpjGlobal;

                // Animação e transição
                animacaoLoginSucesso();
                setTimeout(() => {
                    document.getElementById("verifyOverlay").style.display = "none";
                    document.getElementById("appHeader").style.display = "flex";
                    document.getElementById("conteudoPrincipal").style.display = "block";

                    // Carregar dados da sessão
                    if (typeof carregarProdutos === "function") carregarProdutos();
                    if (typeof carregarCarrinhoDoServidor === "function") carregarCarrinhoDoServidor();
                    if (typeof inicializarFiltroLateral === "function") {
                        inicializarFiltroLateral((filtros) => carregarProdutos(filtros));
                    }
                }, 1200);

            } else {
                exibirMensagem(data.error || data.mensagem || "Credenciais inválidas.", "erro");
            }

        } catch {
            exibirMensagem("Falha na conexão. Tente novamente.", "erro");
        } finally {
            setButtonLoading(btnSubmit, false);
        }
    });
}

/* ── Voltar ao passo 1 ───────────────────────────────────────── */
function voltarParaVerificacao() {
    senhaBox.style.display = "none";
    boxVerificacao.style.display = "block";
    novaSenhaInput.value = "";
    confirmarSenhaInput.value = "";
    cnpjGlobal = "";
    modo = "";
}
window.voltarParaVerificacao = voltarParaVerificacao;

/* ── WhatsApp não bloqueante ────────────────────────────────── */
function _oferecerWhatsApp(documento) {
    // Exibe um banner inline em vez de confirm() (que bloqueia a UI)
    const banner = document.createElement("div");
    banner.className = "wpp-banner";
    banner.innerHTML = `
        <span>Não encontrado. Solicitar cadastro?</span>
        <a href="https://wa.me/551934512822?text=${encodeURIComponent(
        `Olá! Gostaria de solicitar meu cadastro para o sistema de peças. Meu CNPJ é ${documento}.`
    )}" target="_blank" class="wpp-link">
            <i class="fab fa-whatsapp"></i> WhatsApp
        </a>
        <button class="wpp-close" onclick="this.parentElement.remove()">✕</button>
    `;
    document.getElementById("boxVerificacao")?.appendChild(banner);
}

/* ── Restaurar sessão ao abrir a página ─────────────────────── */
document.addEventListener("DOMContentLoaded", () => {
    const cnpj = localStorage.getItem("cnpj_logado");
    const nome = localStorage.getItem("clienteNome");
    const cnpjDisplay = localStorage.getItem("clienteCNPJ");

    if (cnpj && nome) {
        const clientName = document.getElementById("clientName");
        const clientDoc = document.getElementById("clientDoc");
        if (clientName) clientName.textContent = nome;
        if (clientDoc) clientDoc.textContent = cnpjDisplay || cnpj;

        document.getElementById("verifyOverlay").style.display = "none";
        document.getElementById("appHeader").style.display = "flex";
        document.getElementById("conteudoPrincipal").style.display = "block";
    }

    // Inicializar filtros após DOM pronto
    if (typeof inicializarFiltroLateral === "function") {
        inicializarFiltroLateral((filtros) => {
            if (typeof carregarProdutos === "function") carregarProdutos(filtros);
        });
    }
});