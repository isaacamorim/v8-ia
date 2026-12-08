// js/config.js
// ─────────────────────────────────────────────────────────────
// O site de reposição usa o backend do nh-platform (rotas /api/portal/*).
//   • nh.ind.br (publicado)     → API pública do nh-platform (Cloudflare)
//   • rede interna / localhost  → servidor da plataforma direto
// O login do cliente é um token (não cookie), guardado no localStorage e
// mandado no header Authorization. O backend confere o token a cada chamada.
// ─────────────────────────────────────────────────────────────
const host = window.location.hostname;

const API_URL =
    host === "localhost" || host === "127.0.0.1" || host.startsWith("10.")
        ? "http://10.42.92.200:8000/api"
        : "https://nh-plataform.nh.ind.br/api";

// Tempo de cache dos produtos em ms (5 min)
const CACHE_TTL = 5 * 60 * 1000;

const PORTAL_TOKEN_KEY = "nh_portal_token";
// Empresa escolhida pelo representante (só 14 dígitos). Cliente comum nunca grava.
const PORTAL_CNPJ_KEY = "nh_portal_cnpj_ativo";

function portalToken() {
    try { return localStorage.getItem(PORTAL_TOKEN_KEY) || ""; } catch { return ""; }
}

function portalSalvarToken(token) {
    try {
        localStorage.setItem(PORTAL_TOKEN_KEY, token);
        // login novo: a escolha de empresa de outra sessão não vale mais
        localStorage.removeItem(PORTAL_CNPJ_KEY);
    } catch { /* modo privado */ }
}

/** Empresa que o representante escolheu ("" se não escolheu nenhuma). */
function portalCnpjAtivo() {
    try {
        const v = (localStorage.getItem(PORTAL_CNPJ_KEY) || "").replace(/\D/g, "");
        return v.length === 14 ? v : "";
    } catch { return ""; }
}

function portalDefinirCnpjAtivo(cnpj) {
    const v = String(cnpj ?? "").replace(/\D/g, "");
    try {
        if (v.length === 14) localStorage.setItem(PORTAL_CNPJ_KEY, v);
        else localStorage.removeItem(PORTAL_CNPJ_KEY);
    } catch { /* ok */ }
}

function portalLimparCnpjAtivo() {
    try { localStorage.removeItem(PORTAL_CNPJ_KEY); } catch { /* ok */ }
}

/**
 * Cabeçalhos das chamadas autenticadas: Bearer e, se um representante escolheu
 * a empresa, X-Portal-Cnpj. Sem token não manda nada (rotas abertas).
 */
function portalCabecalhos(extra) {
    const headers = Object.assign({}, extra || {});
    const token = portalToken();
    if (!token) return headers;
    headers["Authorization"] = `Bearer ${token}`;
    const cnpj = portalCnpjAtivo();
    if (cnpj) headers["X-Portal-Cnpj"] = cnpj;
    return headers;
}

function portalLimparSessao() {
    try {
        localStorage.removeItem(PORTAL_TOKEN_KEY);
        localStorage.removeItem(PORTAL_CNPJ_KEY);
        localStorage.removeItem("clienteNome");
        localStorage.removeItem("clienteCNPJ");
        // chaves do portal antigo (login só no navegador)
        localStorage.removeItem("cnpj_logado");
        localStorage.removeItem("session_id");
    } catch { /* ok */ }
}

/**
 * Chamada à API do portal. Devolve o JSON; em erro lança Error com a mensagem
 * pronta do backend (campo "mensagem"). Sessão vencida → volta ao login.
 */
async function portalApi(caminho, { metodo = "GET", corpo } = {}) {
    const token = portalToken();
    const headers = portalCabecalhos();
    if (corpo !== undefined) headers["Content-Type"] = "application/json";

    let res;
    try {
        res = await fetch(`${API_URL}/portal${caminho}`, {
            method: metodo,
            headers,
            body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
        });
    } catch {
        throw new Error("Sem conexão com o servidor. Verifique a internet e tente de novo.");
    }

    let dados = null;
    try { dados = await res.json(); } catch { /* resposta sem corpo */ }

    if (!res.ok) {
        if (res.status === 401 && token) {
            portalLimparSessao();
            setTimeout(() => window.location.reload(), 1500);
        }
        const erro = new Error(dados?.mensagem || dados?.detail || "Não foi possível concluir. Tente de novo.");
        erro.status = res.status;   // quem chama decide (ex.: 404 = rota ainda não existe no servidor)
        throw erro;
    }
    return dados;
}

/** Imagem do produto: a API devolve caminho relativo (/portal/produtos/…). */
function portalImagem(url) {
    return url ? `${API_URL}${url}` : "img/sem-imagem.jpg";
}

/** Escapa texto antes de pôr em innerHTML. */
function esc(v) {
    return String(v ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
