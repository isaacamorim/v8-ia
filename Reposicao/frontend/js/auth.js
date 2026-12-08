// js/auth.js
// ─────────────────────────────────────────────────────────────
// Acesso ao portal (backend: nh-platform, /api/portal/*).
//   • Entrar: CNPJ + senha → token guardado no navegador.
//   • Primeiro acesso / esqueci a senha: o link de criar senha vai para o
//     e-mail que JÁ está no cadastro da NH. Sem e-mail no cadastro (ou "não
//     tenho mais esse e-mail"), a pessoa deixa nome/e-mail/telefone e o
//     comercial libera depois de ligar.
//
// Depende de: config.js, ui.js
// ─────────────────────────────────────────────────────────────

/* ── Elementos ──────────────────────────────────────────────── */
const formVerificacao = document.getElementById("verificacaoRapida");
const docQuick = document.getElementById("docQuick");
const senhaLogin = document.getElementById("senhaLogin");
const boxVerificacao = document.getElementById("boxVerificacao");
const boxAcesso = document.getElementById("boxAcesso");
const formAcesso = document.getElementById("formAcesso");
const docAcesso = document.getElementById("docAcesso");
const grupoContato = document.getElementById("grupoContato");
const acessoResultado = document.getElementById("acessoResultado");
const btnEmailMudou = document.getElementById("btnEmailMudou");

let filtrosPortalInicializados = false;
let emailMudou = false;

/* ── Máscara de CNPJ/CPF ────────────────────────────────────── */
function mascararDocumento(input) {
    input.addEventListener("input", () => {
        let v = input.value.replace(/\D/g, "").slice(0, 14);
        if (v.length <= 11) {
            v = v.replace(/(\d{3})(\d)/, "$1.$2")
                .replace(/(\d{3})(\d)/, "$1.$2")
                .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
        } else {
            v = v.replace(/(\d{2})(\d)/, "$1.$2")
                .replace(/(\d{3})(\d)/, "$1.$2")
                .replace(/(\d{3})(\d)/, "$1.$2")
                .replace(/(\d{4})(\d)/, "$1/$2")
                .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
        }
        input.value = v;
    });
}
if (docQuick) mascararDocumento(docQuick);
if (docAcesso) mascararDocumento(docAcesso);

/* ── Entrar ─────────────────────────────────────────────────── */
if (formVerificacao) {
    formVerificacao.addEventListener("submit", async (e) => {
        e.preventDefault();
        const cnpj = docQuick.value.trim();
        const senha = senhaLogin.value;
        if (!cnpj) { exibirMensagem("Digite o CNPJ da empresa.", "aviso"); return; }
        if (!senha) { exibirMensagem("Digite sua senha.", "aviso"); senhaLogin.focus(); return; }

        const btn = formVerificacao.querySelector("button[type=submit]");
        setButtonLoading(btn, true, "Entrando...");
        try {
            const r = await portalApi("/login", { metodo: "POST", corpo: { cnpj, senha } });
            portalSalvarToken(r.token);
            guardarCliente(r.cliente);
            senhaLogin.value = "";
            animacaoLoginSucesso();
            setTimeout(() => {
                mostrarPortalLogado(r.cliente);
                inicializarFiltrosPortal();
                carregarDadosPortal();
            }, 1200);
        } catch (err) {
            exibirMensagem(err.message, "erro", 5000);
        } finally {
            setButtonLoading(btn, false);
        }
    });
}

/* ── Primeiro acesso / esqueci a senha ──────────────────────── */
function abrirPrimeiroAcesso() {
    boxVerificacao.style.display = "none";
    boxAcesso.style.display = "block";
    formAcesso.style.display = "block";
    grupoContato.style.display = "none";
    acessoResultado.style.display = "none";
    btnEmailMudou.style.display = "none";
    emailMudou = false;
    if (docQuick.value && !docAcesso.value) docAcesso.value = docQuick.value;
    docAcesso.focus();
}
window.abrirPrimeiroAcesso = abrirPrimeiroAcesso;

function emailDoCadastroMudou() {
    emailMudou = true;
    formAcesso.style.display = "block";
    grupoContato.style.display = "block";
    acessoResultado.style.display = "none";
    btnEmailMudou.style.display = "none";
    document.getElementById("contatoNome").focus();
}
window.emailDoCadastroMudou = emailDoCadastroMudou;

function mostrarResultadoAcesso(html) {
    formAcesso.style.display = "none";
    acessoResultado.innerHTML = html;
    acessoResultado.style.display = "block";
}

if (formAcesso) {
    formAcesso.addEventListener("submit", async (e) => {
        e.preventDefault();
        const cnpj = docAcesso.value.trim();
        if (!cnpj) { exibirMensagem("Digite o CNPJ da empresa.", "aviso"); return; }

        const corpo = { cnpj, email_mudou: emailMudou };
        if (grupoContato.style.display === "block") {
            corpo.nome = document.getElementById("contatoNome").value.trim();
            corpo.email = document.getElementById("contatoEmail").value.trim();
            corpo.telefone = document.getElementById("contatoTelefone").value.trim();
            if (!corpo.nome || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(corpo.email)
                || corpo.telefone.replace(/\D/g, "").length < 10) {
                exibirMensagem("Preencha nome, e-mail e telefone com DDD.", "aviso", 4000);
                return;
            }
        }

        const btn = document.getElementById("btnAcesso");
        setButtonLoading(btn, true, "Enviando...");
        try {
            const r = await portalApi("/acesso/solicitar", { metodo: "POST", corpo });
            if (r.modo === "link") {
                mostrarResultadoAcesso(
                    `<strong>Pronto!</strong> Mandamos o link para criar a senha para `
                    + `<strong>${r.emails.map(esc).join(", ")}</strong>. `
                    + `Ele vale por um dia. Confira também a caixa de spam.`);
                btnEmailMudou.style.display = "block";
            } else if (r.modo === "contato") {
                grupoContato.style.display = "block";
                document.getElementById("acessoDesc").textContent = r.cliente
                    ? "Não encontramos um e-mail no cadastro da sua empresa. Deixe seus dados "
                      + "que o nosso comercial entra em contato para liberar o acesso."
                    : "Esse CNPJ ainda não está no nosso cadastro de clientes. Deixe seus dados "
                      + "que o nosso comercial entra em contato.";
                document.getElementById("contatoNome").focus();
            } else {
                mostrarResultadoAcesso(
                    "<strong>Recebemos seu pedido.</strong> Nosso comercial vai entrar em contato "
                    + "para confirmar os dados e liberar o acesso.");
            }
        } catch (err) {
            exibirMensagem(err.message, "erro", 5000);
        } finally {
            setButtonLoading(btn, false);
        }
    });
}

/* ── Voltar ao login ────────────────────────────────────────── */
function voltarParaVerificacao() {
    boxAcesso.style.display = "none";
    boxVerificacao.style.display = "block";
    emailMudou = false;
}
window.voltarParaVerificacao = voltarParaVerificacao;

/* ── Sessão ─────────────────────────────────────────────────── */
function guardarCliente(c) {
    try {
        localStorage.setItem("clienteNome", c?.fantasia || c?.razao || "");
        localStorage.setItem("clienteCNPJ", c?.cnpj || "");
        const campoEmail = document.getElementById("emailCopiaPedido");
        if (c?.email && campoEmail && !campoEmail.value) campoEmail.value = c.email;
    } catch { /* ok */ }
}

function mostrarPortalLogado(cliente) {
    const clientName = document.getElementById("clientName");
    const clientDoc = document.getElementById("clientDoc");
    if (clientName) clientName.textContent = cliente?.fantasia || cliente?.razao || "";
    if (clientDoc) clientDoc.textContent = cliente?.cnpj || "";

    document.getElementById("verifyOverlay").style.display = "none";
    document.getElementById("appHeader").style.display = "flex";
    document.getElementById("conteudoPrincipal").style.display = "block";
    ajudaPrimeiraVez();
}

function inicializarFiltrosPortal() {
    if (filtrosPortalInicializados || typeof inicializarFiltroLateral !== "function") return;
    inicializarFiltroLateral((filtros) => {
        if (typeof window.carregarProdutos === "function") window.carregarProdutos(filtros);
    });
    filtrosPortalInicializados = true;
}

// `me` = resposta de /me quando já se tem (reabrir a página); no login vem vazio
// e o inicio.js busca sozinho. A página inicial (inicio.js) é um extra: se faltar
// ou falhar, o catálogo e o carrinho seguem como sempre.
function carregarDadosPortal(me, tentativa = 0) {
    const prontos = typeof window.carregarProdutos === "function"
        && typeof window.carregarCarrinhoDoServidor === "function";
    if (!prontos) {
        if (tentativa < 20) { setTimeout(() => carregarDadosPortal(me, tentativa + 1), 150); return; }
        exibirMensagem("Não foi possível carregar o portal. Atualize a página.", "erro", 5000);
        return;
    }
    window.carregarProdutos();
    window.carregarCarrinhoDoServidor();
    if (typeof window.iniciarInicio === "function") {
        try {
            Promise.resolve(window.iniciarInicio(me)).catch((err) => console.warn("[inicio]", err));
        } catch (err) { console.warn("[inicio]", err); }
    }
}

function sairPortal() {
    portalLimparSessao();
    window.location.reload();
}
window.sairPortal = sairPortal;

/* ── Meus orçamentos ────────────────────────────────────────── */
async function abrirMeusOrcamentos() {
    const painel = document.getElementById("orcamentosSidebar");
    const lista = document.getElementById("orcamentosLista");
    document.querySelector(".cart-sidebar")?.classList.remove("active");
    painel.classList.add("active");
    lista.innerHTML = `<div class="loading-state"><i class="fas fa-spinner fa-spin"></i><span>Carregando...</span></div>`;
    try {
        const r = await portalApi("/solicitacoes");
        if (!r.itens.length) {
            lista.innerHTML = `<div class="cart-empty"><i class="fas fa-file-alt"></i><p>Nenhum orçamento pedido ainda.</p></div>`;
            return;
        }
        const rotulo = { ENVIADA: "Recebido", IMPORTADA: "Em atendimento", CANCELADA: "Cancelado" };
        lista.innerHTML = r.itens.map((s) => `
            <div class="cart-item" style="display:block;">
                <div style="display:flex;justify-content:space-between;gap:8px;">
                    <strong>${esc(s.numero)}</strong>
                    <small>${esc(rotulo[s.status] || s.status)}</small>
                </div>
                <small>${s.data ? new Date(s.data).toLocaleString("pt-BR") : ""}</small>
                <ul style="margin:6px 0 0 16px;padding:0;font-size:.85rem;">
                    ${s.itens.map((i) => `<li>${esc(i.codigo)} - ${esc(i.descricao)} (${i.quantidade})</li>`).join("")}
                </ul>
            </div>`).join("");
    } catch (err) {
        lista.innerHTML = `<div class="cart-empty"><p>${esc(err.message)}</p></div>`;
    }
}
window.abrirMeusOrcamentos = abrirMeusOrcamentos;

/* ── Ao abrir a página: sessão ainda vale? ──────────────────── */
document.addEventListener("DOMContentLoaded", async () => {
    inicializarFiltrosPortal();
    if (!portalToken()) { portalLimparSessao(); return; }
    try {
        let r;
        try {
            r = await portalApi("/me");
        } catch (err) {
            // representante: a empresa escolhida da última vez foi recusada. Tenta sem ela.
            if (portalCnpjAtivo() && err.status && err.status !== 401) {
                portalLimparCnpjAtivo();
                r = await portalApi("/me");
            } else { throw err; }
        }
        guardarCliente(r.cliente);
        mostrarPortalLogado(r.cliente);
        carregarDadosPortal(r);
    } catch {
        portalLimparSessao();   // token vencido: fica na tela de login
    }
});
