// js/inicio.js
// ─────────────────────────────────────────────────────────────
// Página inicial do cliente depois do login:
//   • três áreas: "Peças das minhas máquinas", "Compradas anteriormente" e
//     "Mais vendidos" (GET /portal/home). Cada área só aparece se tiver itens.
//     Os cards são os mesmos do catálogo (criarCardProduto) e o botão usa o
//     mesmo carrinho (adicionarAoCarrinho).
//   • posse das máquinas: cartão "Confirme as máquinas que você tem" e painel
//     Tenho / Não tenho mais (GET/PUT /portal/maquinas).
//   • representante: seletor "Atendendo: [empresa]"; a escolha vai no
//     cabeçalho X-Portal-Cnpj (config.js, portalCabecalhos).
//
// Regra de ouro: se o servidor ainda for uma versão antiga (rota 404, campo
// faltando), nada aqui derruba a tela. O catálogo segue como sempre.
// O cliente não vê NP, estrutura, métricas nem texto de algoritmo.
//
// Depende de: config.js, ui.js, produtos.js (criarCardProduto), carrinho.js
// ─────────────────────────────────────────────────────────────
(function (root) {
    "use strict";

    const MAX_INICIAL = 8;                       // cards por área antes do "Ver mais"
    const ROTULO_BOTAO = "Adicionar ao orçamento";

    /* ═══ Funções puras (sem DOM): testáveis no node ═══════════ */

    function lista(v) { return Array.isArray(v) ? v : []; }

    function soDigitos(v) { return String(v == null ? "" : v).replace(/\D/g, ""); }

    function produtoValido(p) {
        return !!p && typeof p === "object" && p.id != null && p.id !== "";
    }

    /** Resposta de /home -> formato seguro. Devolve null se não for objeto. */
    function normalizarHome(r) {
        if (!r || typeof r !== "object" || Array.isArray(r)) return null;
        const n = Number(r.maquinas_pendentes);
        return {
            pecas: lista(r.pecas_das_maquinas).filter(produtoValido),
            compradas: lista(r.compradas).filter(produtoValido),
            maisVendidos: lista(r.mais_vendidos).filter(produtoValido),
            pendentes: Number.isFinite(n) && n > 0 ? Math.floor(n) : 0,
            // servidor novo sempre manda o campo; antigo não manda
            temMaquinas: typeof r.maquinas_pendentes === "number",
        };
    }

    /** Resposta de /me -> campos novos são opcionais. */
    function normalizarMe(r) {
        const base = r && typeof r === "object" ? r : {};
        const perfil = String(base.perfil ?? "CLIENTE").toUpperCase();
        const empresas = lista(base.empresas)
            .map((e) => ({ cnpj: soDigitos(e && e.cnpj), nome: String((e && e.nome) || "").trim() }))
            .filter((e) => e.cnpj.length === 14);
        return { perfil, empresas, cnpjAtivo: soDigitos(base.cnpj_ativo) };
    }

    /** Empresa que o seletor deve mostrar: a guardada (se ainda vale), senão a ativa do servidor. */
    function empresaInicial(me, guardado) {
        const g = soDigitos(guardado);
        if (g && me.empresas.some((e) => e.cnpj === g)) return g;
        if (me.cnpjAtivo && me.empresas.some((e) => e.cnpj === me.cnpjAtivo)) return me.cnpjAtivo;
        return me.empresas[0] ? me.empresas[0].cnpj : "";
    }

    function formatarCnpj(c) {
        const d = soDigitos(c);
        return d.length === 14
            ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")
            : d;
    }

    function anoDe(v) {
        if (v == null || v === "") return "";
        const m = String(v).match(/^(\d{4})/);
        if (m) return m[1];
        const d = new Date(v);
        return isNaN(d) ? "" : String(d.getFullYear());
    }

    function mesAnoDe(v) {
        if (v == null || v === "") return "";
        const m = String(v).match(/^(\d{4})-(\d{2})/);
        if (m) return `${m[2]}/${m[1]}`;
        const d = new Date(v);
        return isNaN(d) ? "" : `${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
    }

    const ORDEM_STATUS = { PENDENTE: 0, EM_ANALISE: 1, CONFIRMADA: 2, NAO_POSSUI: 3 };

    function normalizarMaquinas(r) {
        const itens = Array.isArray(r) ? r : lista(r && r.itens);
        return itens
            .filter((m) => m && typeof m === "object" && m.id != null)
            .map((m) => ({
                id: m.id,
                produto: m.produto == null ? "" : String(m.produto),
                descricao: String(m.descricao || m.produto || "Máquina"),
                status: String(m.status || "PENDENTE").toUpperCase(),
                ultima_venda: m.ultima_venda || "",
            }))
            .sort((a, b) => (ORDEM_STATUS[a.status] ?? 9) - (ORDEM_STATUS[b.status] ?? 9));
    }

    function normalizarModelos(r) {
        const itens = Array.isArray(r) ? r : lista(r && r.itens);
        return itens
            .map((m) => {
                const o = m && typeof m === "object" ? m : {};
                const produto = o.produto ?? o.codigo ?? o.cod ?? "";
                return { produto: String(produto), nome: String(o.descricao || o.nome || produto) };
            })
            .filter((m) => m.produto);
    }

    function contarPendentes(maquinas) {
        return maquinas.filter((m) => m.status === "PENDENTE").length;
    }

    const api = {
        normalizarHome, normalizarMe, empresaInicial, formatarCnpj, anoDe, mesAnoDe,
        normalizarMaquinas, normalizarModelos, contarPendentes, MAX_INICIAL,
    };

    if (typeof document === "undefined") {          // node: só as funções puras
        if (typeof module !== "undefined" && module.exports) module.exports = api;
        return;
    }

    /* ═══ Estado ═══════════════════════════════════════════════ */

    const estado = {
        me: normalizarMe(null),
        home: null,
        maquinas: [],
        maquinasOk: false,
        modo: "pendentes",          // "pendentes" | "todas"
        mudou: false,               // posse mudou: recarrega as áreas ao fechar o painel
        versaoHome: 0,
        versaoBusca: 0,
        gatilhoModal: null,
    };

    const $ = (id) => document.getElementById(id);

    const SECOES = [
        { id: "secPecas", chave: "pecas" },
        {
            id: "secCompradas", chave: "compradas",
            detalhe: (p) => { const m = mesAnoDe(p.ultima_compra); return m ? `Última compra: ${m}` : ""; },
        },
        { id: "secMaisVendidos", chave: "maisVendidos" },
    ];

    /* ═══ Áreas da página inicial ══════════════════════════════ */

    function renderSecao(def, itens) {
        const sec = $(def.id);
        if (!sec) return false;
        const grid = sec.querySelector(".inicio-grid");
        const btn = sec.querySelector(".inicio-vermais");
        if (!grid || typeof root.criarCardProduto !== "function") { sec.hidden = true; return false; }

        grid.innerHTML = "";
        let montados = 0;
        itens.forEach((p) => {
            try {
                const card = root.criarCardProduto(p, {
                    rotuloBotao: ROTULO_BOTAO,
                    usarCurta: true,
                    detalhe: def.detalhe ? def.detalhe(p) : "",
                });
                if (montados >= MAX_INICIAL) card.hidden = true;
                grid.appendChild(card);
                montados++;
            } catch (err) {
                console.warn("[inicio] item ignorado:", err);
            }
        });

        sec.hidden = montados === 0;
        if (btn) {
            const extras = montados - MAX_INICIAL;
            btn.hidden = extras <= 0;
            btn.setAttribute("aria-expanded", "false");
            btn.textContent = "Ver mais";
            btn.onclick = () => {
                const abrir = btn.getAttribute("aria-expanded") !== "true";
                grid.querySelectorAll(".product-card").forEach((c, i) => { if (i >= MAX_INICIAL) c.hidden = !abrir; });
                btn.setAttribute("aria-expanded", abrir ? "true" : "false");
                btn.textContent = abrir ? "Ver menos" : "Ver mais";
            };
        }
        return montados > 0;
    }

    function atualizarAviso() {
        const aviso = $("maqAviso");
        const home = estado.home;
        const n = home ? home.pendentes : 0;
        if (aviso) {
            aviso.hidden = !(n > 0);
            const q = $("maqAvisoQtd");
            if (q) q.textContent = n === 1 ? "Falta 1 máquina." : `Faltam ${n} máquinas.`;
        }
        const link = $("btnMinhasMaq");
        if (link) link.hidden = !(home && home.temMaquinas);
        atualizarTopo();
    }

    function atualizarTopo() {
        const topo = $("inicioTopo");
        if (!topo) return;
        const rep = $("repBox");
        const link = $("btnMinhasMaq");
        topo.hidden = (!rep || rep.hidden) && (!link || link.hidden);
    }

    function renderHome() {
        const home = estado.home;
        let algum = false;
        SECOES.forEach((def) => {
            const itens = home ? home[def.chave] : [];
            if (renderSecao(def, itens)) algum = true;
        });
        const titulo = $("catalogoTitulo");
        if (titulo) titulo.hidden = !algum;
        atualizarAviso();
    }

    async function carregarHome() {
        const v = ++estado.versaoHome;
        let home = null;
        try {
            home = normalizarHome(await root.portalApi("/home"));
        } catch (err) {
            // servidor antigo (404) ou erro: a página segue só com o catálogo
            console.warn("[inicio] /home indisponível:", err && err.message);
        }
        if (v !== estado.versaoHome) return;       // chegou depois de uma troca de empresa
        estado.home = home;
        try { renderHome(); } catch (err) { console.warn("[inicio] erro ao montar:", err); }
    }

    /* ═══ Representante ════════════════════════════════════════ */

    function nomeDaEmpresa(e) {
        return e.nome ? `${e.nome} (${formatarCnpj(e.cnpj)})` : formatarCnpj(e.cnpj);
    }

    function prepararSeletor() {
        const box = $("repBox");
        const sel = $("repSelect");
        if (!box || !sel) return;
        const me = estado.me;
        const ehRep = me.perfil === "REPRESENTANTE" && me.empresas.length > 0;
        if (!ehRep) {
            box.hidden = true;
            root.portalLimparCnpjAtivo();           // cliente comum nunca manda o cabeçalho
            atualizarTopo();
            return;
        }
        const guardado = root.portalCnpjAtivo();
        const escolhida = empresaInicial(me, guardado);
        if (guardado && guardado !== escolhida) root.portalLimparCnpjAtivo();   // empresa que não vale mais
        sel.innerHTML = me.empresas
            .map((e) => `<option value="${esc(e.cnpj)}">${esc(nomeDaEmpresa(e))}</option>`)
            .join("");
        sel.value = escolhida;
        sel.dataset.atual = escolhida;
        box.hidden = false;
        atualizarTopo();
    }

    function mostrarClienteNoTopo(cliente) {
        const nome = $("clientName");
        const doc = $("clientDoc");
        if (nome) nome.textContent = (cliente && (cliente.fantasia || cliente.razao)) || "";
        if (doc) doc.textContent = (cliente && cliente.cnpj) || "";
    }

    async function trocarEmpresa(cnpj) {
        const sel = $("repSelect");
        const anterior = sel ? sel.dataset.atual || "" : "";
        const anteriorGuardado = root.portalCnpjAtivo();
        root.portalDefinirCnpjAtivo(cnpj);
        let me;
        try {
            me = await root.portalApi("/me");          // o servidor confere se a empresa vale
        } catch (err) {
            root.portalDefinirCnpjAtivo(anteriorGuardado);
            if (sel) sel.value = anterior;
            root.exibirMensagem(esc(err && err.message ? err.message : "Não foi possível trocar de empresa."), "erro", 5000);
            return;
        }
        if (sel) sel.dataset.atual = cnpj;
        fecharMaquinas(true);
        estado.maquinas = [];
        estado.maquinasOk = false;
        estado.home = null;
        renderHome();                                   // limpa as áreas da empresa anterior
        mostrarClienteNoTopo(me && me.cliente);
        try { if (typeof root.guardarCliente === "function") root.guardarCliente(me && me.cliente); } catch { /* ok */ }

        if (typeof root.invalidarCacheProdutos === "function") root.invalidarCacheProdutos();
        if (typeof root.carregarProdutos === "function") {
            root.carregarProdutos(typeof root.getFiltrosAtuais === "function" ? root.getFiltrosAtuais() : {});
        }
        if (typeof root.carregarCarrinhoDoServidor === "function") root.carregarCarrinhoDoServidor();
        await carregarHome();
    }

    /* ═══ Máquinas: painel ═════════════════════════════════════ */

    const ROTULO_STATUS = {
        PENDENTE: "Falta confirmar",
        CONFIRMADA: "Você tem",
        NAO_POSSUI: "Você não tem mais",
        EM_ANALISE: "Estamos confirmando",
    };

    function htmlMaquina(m) {
        const ano = anoDe(m.ultima_venda);
        const pode = m.status !== "EM_ANALISE";
        const botao = (acao, classe, icone, texto) => `
            <button type="button" class="maq-btn ${classe}" data-acao="${acao}"
                    aria-pressed="${m.status === acao ? "true" : "false"}">
                <i class="fas ${icone}" aria-hidden="true"></i> ${texto}
            </button>`;
        return `
            <div class="maq-item maq-st-${esc(m.status.toLowerCase())}" data-id="${esc(m.id)}">
                <div class="maq-info">
                    <strong class="maq-nome">${esc(m.descricao)}</strong>
                    ${ano ? `<span class="maq-ano">Última compra: ${esc(ano)}</span>` : ""}
                    <span class="maq-status">${esc(ROTULO_STATUS[m.status] || "")}</span>
                </div>
                ${pode ? `<div class="maq-botoes">
                    ${botao("CONFIRMADA", "maq-btn-sim", "fa-check", "Tenho")}
                    ${botao("NAO_POSSUI", "maq-btn-nao", "fa-xmark", "Não tenho mais")}
                </div>` : ""}
                <p class="maq-erro" role="alert" hidden></p>
            </div>`;
    }

    function renderMaquinas() {
        const alvo = $("maqLista");
        const titulo = $("maqTitulo");
        const todas = $("maqVerTodas");
        if (!alvo) return;
        const pendentes = estado.modo === "pendentes";
        if (titulo) titulo.textContent = pendentes ? "Confirme as máquinas que você tem" : "Minhas máquinas";

        const itens = pendentes ? estado.maquinas.filter((m) => m.status === "PENDENTE") : estado.maquinas;
        if (todas) todas.hidden = !(pendentes && estado.maquinas.length > 0);

        if (!itens.length) {
            alvo.innerHTML = `
                <div class="maq-vazio">
                    <i class="fas fa-circle-check" aria-hidden="true"></i>
                    <p>${estado.maquinas.length
                        ? "Tudo certo! Obrigado."
                        : "Nenhuma máquina na sua lista ainda."}</p>
                </div>`;
            return;
        }
        alvo.innerHTML = itens.map(htmlMaquina).join("");
    }

    async function carregarMaquinas() {
        const alvo = $("maqLista");
        if (alvo && !estado.maquinasOk) {
            alvo.innerHTML = `<div class="maq-vazio"><i class="fas fa-spinner fa-spin" aria-hidden="true"></i><p>Carregando...</p></div>`;
        }
        try {
            estado.maquinas = normalizarMaquinas(await root.portalApi("/maquinas"));
            estado.maquinasOk = true;
            if (estado.home) {                       // mantém o cartão do topo igual à lista
                estado.home.pendentes = contarPendentes(estado.maquinas);
                atualizarAviso();
            }
            renderMaquinas();
        } catch (err) {
            if (!alvo) return;
            alvo.innerHTML = `
                <div class="maq-vazio">
                    <i class="fas fa-triangle-exclamation" aria-hidden="true"></i>
                    <p>Não foi possível carregar agora. Tente de novo em instantes.</p>
                    <button type="button" class="inicio-btn" data-tentar="1">Tentar de novo</button>
                </div>`;
        }
    }

    async function responderMaquina(item, status) {
        const id = item.dataset.id;
        const erro = item.querySelector(".maq-erro");
        const botoes = item.querySelectorAll(".maq-btn");
        botoes.forEach((b) => { b.disabled = true; });
        if (erro) erro.hidden = true;
        try {
            await root.portalApi(`/maquinas/${encodeURIComponent(id)}`, { metodo: "PUT", corpo: { status } });
            const m = estado.maquinas.find((x) => String(x.id) === String(id));
            if (m) m.status = status;
            estado.mudou = true;
            if (estado.home) {
                estado.home.pendentes = contarPendentes(estado.maquinas);
                atualizarAviso();
            }
            renderMaquinas();
            const painel = document.querySelector("#maqModal .maq-painel");
            if (painel) painel.focus({ preventScroll: true });
            root.exibirMensagem(status === "CONFIRMADA" ? "Anotado: você tem essa máquina." : "Anotado: você não tem mais essa máquina.", "sucesso", 2500);
        } catch (err) {
            botoes.forEach((b) => { b.disabled = false; });
            if (erro) {
                erro.textContent = (err && err.message) || "Não foi possível salvar. Tente de novo.";
                erro.hidden = false;
            }
        }
    }

    /* ── Painel: abrir / fechar ─────────────────────────────── */

    function abrirMaquinas(modo, gatilho) {
        const fundo = $("maqModal");
        if (!fundo) return;
        estado.modo = modo === "todas" ? "todas" : "pendentes";
        estado.mudou = false;
        estado.gatilhoModal = gatilho || document.activeElement;
        fundo.hidden = false;
        document.body.classList.add("inicio-modal-aberto");
        resetarBusca();
        renderMaquinas();
        carregarMaquinas();
        const painel = fundo.querySelector(".maq-painel");
        if (painel) painel.focus();
    }

    function fecharMaquinas(semRecarregar) {
        const fundo = $("maqModal");
        if (!fundo || fundo.hidden) return;
        fundo.hidden = true;
        document.body.classList.remove("inicio-modal-aberto");
        const g = estado.gatilhoModal;
        estado.gatilhoModal = null;
        if (g && typeof g.focus === "function" && document.contains(g) && !g.hidden) g.focus();
        if (estado.mudou && !semRecarregar) { estado.mudou = false; carregarHome(); }   // posse nova muda "Peças das minhas máquinas"
    }

    /* ── "Não achou sua máquina?" ───────────────────────────── */

    function resetarBusca() {
        const area = $("maqBuscaArea");
        const gatilho = $("maqNaoAchou");
        const campo = $("maqBusca");
        const res = $("maqModelos");
        if (area) area.hidden = true;
        if (gatilho) gatilho.setAttribute("aria-expanded", "false");
        if (campo) campo.value = "";
        if (res) res.innerHTML = "";
        estado.versaoBusca++;
    }

    async function buscarModelos(q) {
        const res = $("maqModelos");
        if (!res) return;
        const v = ++estado.versaoBusca;
        q = String(q || "").trim();
        if (q.length < 2) { res.innerHTML = ""; return; }
        res.innerHTML = `<p class="maq-dica">Procurando...</p>`;
        let modelos;
        try {
            modelos = normalizarModelos(await root.portalApi(`/maquinas/modelos?q=${encodeURIComponent(q)}`));
        } catch (err) {
            if (v !== estado.versaoBusca) return;
            res.innerHTML = `<p class="maq-dica">Não foi possível buscar agora. Tente de novo.</p>`;
            return;
        }
        if (v !== estado.versaoBusca) return;
        if (!modelos.length) {
            res.innerHTML = `<p class="maq-dica">Não encontramos. Tente outro nome.</p>`;
            return;
        }
        const jaTem = new Set(estado.maquinas.map((m) => m.produto));
        res.innerHTML = modelos.slice(0, 8).map((m) => `
            <div class="maq-modelo" data-produto="${esc(m.produto)}">
                <span class="maq-modelo-nome">${esc(m.nome)}</span>
                ${jaTem.has(m.produto)
                    ? `<span class="maq-dica">Já está na sua lista</span>`
                    : `<button type="button" class="inicio-btn" data-pedir="1">Pedir inclusão</button>`}
            </div>`).join("");
    }

    async function pedirInclusao(linha) {
        const produto = linha.dataset.produto;
        const btn = linha.querySelector("[data-pedir]");
        if (btn) btn.disabled = true;
        try {
            await root.portalApi("/maquinas/solicitar", { metodo: "POST", corpo: { produto } });
            linha.innerHTML = `<span class="maq-ok" role="status"><i class="fas fa-circle-check" aria-hidden="true"></i> Recebemos seu pedido. Nossa equipe vai confirmar.</span>`;
            estado.mudou = true;
            carregarMaquinas();                      // o pedido aparece como "Estamos confirmando"
        } catch (err) {
            if (btn) btn.disabled = false;
            root.exibirMensagem(esc((err && err.message) || "Não foi possível enviar o pedido."), "erro", 5000);
        }
    }

    /* ═══ Ligações da tela (uma vez) ═══════════════════════════ */

    let ligado = false;
    let debounce = null;

    function ligar() {
        if (ligado) return;
        ligado = true;

        const sel = $("repSelect");
        if (sel) sel.addEventListener("change", () => trocarEmpresa(sel.value));

        const confirmar = $("btnConfirmarMaq");
        if (confirmar) confirmar.addEventListener("click", () => abrirMaquinas("pendentes", confirmar));
        const minhas = $("btnMinhasMaq");
        if (minhas) minhas.addEventListener("click", () => abrirMaquinas("todas", minhas));

        const fundo = $("maqModal");
        if (!fundo) return;
        const fechar = $("maqFechar");
        if (fechar) fechar.addEventListener("click", () => fecharMaquinas());
        fundo.addEventListener("click", (e) => { if (e.target === fundo) fecharMaquinas(); });
        document.addEventListener("keydown", (e) => {
            if (fundo.hidden) return;
            if (e.key === "Escape") { fecharMaquinas(); return; }
            if (e.key === "Tab") {                    // mantém o foco dentro do painel
                const f = [...fundo.querySelectorAll("button, input, select, a[href]")]
                    .filter((el) => !el.disabled && !el.hidden && el.offsetParent !== null);
                if (!f.length) return;
                const primeiro = f[0], ultimo = f[f.length - 1];
                if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
                else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
            }
        });

        const lista = $("maqLista");
        if (lista) {
            lista.addEventListener("click", (e) => {
                const b = e.target.closest("button");
                if (!b) return;
                if (b.dataset.tentar) { carregarMaquinas(); return; }
                const item = b.closest(".maq-item");
                if (item && b.dataset.acao) responderMaquina(item, b.dataset.acao);
            });
        }
        const todas = $("maqVerTodas");
        if (todas) todas.addEventListener("click", () => { estado.modo = "todas"; renderMaquinas(); });

        const naoAchou = $("maqNaoAchou");
        const area = $("maqBuscaArea");
        const campo = $("maqBusca");
        if (naoAchou && area) {
            naoAchou.addEventListener("click", () => {
                const abrir = area.hidden;
                area.hidden = !abrir;
                naoAchou.setAttribute("aria-expanded", abrir ? "true" : "false");
                if (abrir && campo) campo.focus();
            });
        }
        if (campo) {
            campo.addEventListener("input", () => {
                clearTimeout(debounce);
                debounce = setTimeout(() => buscarModelos(campo.value), 400);
            });
        }
        const modelos = $("maqModelos");
        if (modelos) {
            modelos.addEventListener("click", (e) => {
                const b = e.target.closest("[data-pedir]");
                if (b) pedirInclusao(b.closest(".maq-modelo"));
            });
        }
    }

    /* ═══ Ponto de entrada ═════════════════════════════════════ */

    /**
     * Chamada pelo auth.js depois do login (ou ao reabrir a página).
     * `me` é a resposta de /me quando já se tem; sem ela busca aqui.
     */
    async function iniciarInicio(me) {
        const area = $("inicioPortal");
        if (!area) return;
        ligar();
        area.hidden = false;
        let bruto = me;
        if (bruto === undefined) {
            try { bruto = await root.portalApi("/me"); } catch { bruto = null; }
        }
        estado.me = normalizarMe(bruto);
        try { prepararSeletor(); } catch (err) { console.warn("[inicio] seletor:", err); }
        await carregarHome();
    }

    root.iniciarInicio = iniciarInicio;
    root.nhInicio = Object.assign({ estado, renderHome, abrirMaquinas, fecharMaquinas, trocarEmpresa, carregarHome }, api);
})(typeof window !== "undefined" ? window : globalThis);
