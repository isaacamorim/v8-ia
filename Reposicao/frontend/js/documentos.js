// js/documentos.js - Meus Documentos (backend: GET /api/portal/documentos...)
// Depende de: config.js (portalApi, portalToken, API_URL, esc), ui.js
(function () {
    "use strict";

    const ICO = (d) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    const SVG = {
        ver: ICO('<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>'),
        baixar: ICO('<path d="M12 3v12m0 0l-4-4m4 4l4-4M4 21h16"/>'),
        ant: ICO('<path d="M15 6l-6 6 6 6"/>'),
        prox: ICO('<path d="M9 6l6 6-6 6"/>'),
        mais: ICO('<path d="M12 5v14M5 12h14"/>'),
        menos: ICO('<path d="M5 12h14"/>'),
        tela: ICO('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
        doc: '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
    };

    const $ = (id) => document.getElementById(id);
    const estado = { status: "", itens: [] };

    /* Sessao */
    function irParaLogin() { window.location.href = "index.html"; }
    function sair() { portalLimparSessao(); irParaLogin(); }
    $("btnSair").addEventListener("click", sair);

    /* Formatadores */
    const moeda = (v) => (v === null || v === undefined || v === "") ? "" :
        Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const data = (v) => { if (!v) return ""; const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + "T00:00:00" : v); return isNaN(d) ? "" : d.toLocaleDateString("pt-BR"); };
    const dataHora = (v) => { if (!v) return ""; const d = new Date(v); return isNaN(d) ? "" : d.toLocaleString("pt-BR"); };
    function classeStatus(s) {
        s = String(s || "").toUpperCase();
        if (s.includes("CANCEL")) return "canc";
        if (s.includes("ASSINADO") && !s.includes("AGUARD")) return "ass";
        return "pend";
    }
    const badge = (d) => `<span class="badge ${classeStatus(d.status)}">${esc(d.status_nome || d.status)}</span>`;

    /* Lista */
    function mostrarCarregando() {
        $("lista").innerHTML = '<div class="skel"></div><div class="skel"></div><div class="skel"></div>';
    }
    function mostrarErro(msg, retentar) {
        $("lista").innerHTML = `<div class="doc-estado erro"><p>${esc(msg)}</p>
            <button type="button" class="btn-doc" id="btnRetentar">Tentar de novo</button></div>`;
        $("btnRetentar").addEventListener("click", retentar);
    }

    function indicadores(ind) {
        ind = ind || {};
        $("indicadores").innerHTML = [
            ["tot", ind.total, "Total"], ["pend", ind.pendentes, "Pendentes"],
            ["ass", ind.assinados, "Assinados"], ["canc", ind.cancelados, "Cancelados"],
        ].map(([c, n, t]) => `<div class="ind ${c}"><b>${Number(n || 0)}</b><span>${t}</span></div>`).join("");
    }

    const tiposVistos = new Map();
    function preencherTipos(itens) {
        itens.forEach((i) => tiposVistos.set(i.tipo, i.tipo_nome || i.tipo));
        const sel = $("fTipo"), atual = sel.value;
        if (sel.options.length - 1 === tiposVistos.size) return;
        sel.innerHTML = '<option value="">Todos</option>' +
            [...tiposVistos].map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join("");
        sel.value = atual;
    }

    function cardHtml(d) {
        return `<article class="doc-card">
            <div>
                <div class="tipo">${esc(d.tipo_nome || d.tipo)}</div>
                <div class="pedido">Pedido ${esc(d.pedido)}</div>
                <div class="desc">${esc(d.descricao)}</div>
                <div class="meta">
                    <span>${esc(data(d.emitido_em))}</span>
                    ${d.valor != null ? `<span class="valor">${esc(moeda(d.valor))}</span>` : ""}
                    ${badge(d)}
                </div>
            </div>
            <div class="doc-acoes">
                <button type="button" class="btn-doc cheio" data-ver="${esc(d.id)}">${SVG.ver} Ver</button>
                <button type="button" class="btn-doc" data-baixar="${esc(d.id)}">${SVG.baixar} Baixar</button>
            </div></article>`;
    }

    async function carregar() {
        mostrarCarregando();
        const q = new URLSearchParams();
        if (estado.status) q.set("status", estado.status);
        if ($("fTipo").value) q.set("tipo", $("fTipo").value);
        if ($("fBusca").value.trim()) q.set("q", $("fBusca").value.trim());
        if ($("fDe").value) q.set("de", $("fDe").value);
        if ($("fAte").value) q.set("ate", $("fAte").value);
        try {
            const r = await portalApi("/documentos" + (q.toString() ? "?" + q : ""));
            estado.itens = r.itens || [];
            indicadores(r.indicadores);
            preencherTipos(estado.itens);
            if (!estado.itens.length) {
                $("lista").innerHTML = `<div class="doc-estado">${SVG.doc}<p>${q.toString()
                    ? "Nenhum documento encontrado com esses filtros."
                    : "Você ainda não tem documentos."}</p></div>`;
                return;
            }
            $("lista").innerHTML = estado.itens.map(cardHtml).join("");
        } catch (err) {
            mostrarErro(err.message, carregar);
        }
    }

    $("lista").addEventListener("click", (e) => {
        const v = e.target.closest("[data-ver]"), b = e.target.closest("[data-baixar]");
        if (v) abrirDetalhe(v.dataset.ver);
        if (b) baixar(b.dataset.baixar, b);
    });

    $("chips").addEventListener("click", (e) => {
        const c = e.target.closest(".chip"); if (!c) return;
        document.querySelectorAll("#chips .chip").forEach((x) => x.classList.remove("ativo"));
        c.classList.add("ativo");
        estado.status = c.dataset.status;
        carregar();
    });
    ["fTipo", "fDe", "fAte"].forEach((id) => $(id).addEventListener("change", carregar));
    let tBusca;
    $("fBusca").addEventListener("input", () => { clearTimeout(tBusca); tBusca = setTimeout(carregar, 400); });

    /* Arquivo (PDF com Bearer: fetch + blob, nunca link direto) */
    function nomeDoCabecalho(res, padrao) {
        const cd = res.headers.get("Content-Disposition") || "";
        let m = cd.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
        if (m) { try { return decodeURIComponent(m[1].trim()); } catch (e) { /* segue */ } }
        m = cd.match(/filename\s*=\s*"?([^";]+)"?/i);
        return m ? m[1].trim() : padrao;
    }

    async function buscarArquivo(id, baixarFlag) {
        let res;
        try {
            res = await fetch(`${API_URL}/portal/documentos/${encodeURIComponent(id)}/arquivo${baixarFlag ? "?baixar=1" : ""}`,
                { headers: typeof portalCabecalhos === "function"
                    ? portalCabecalhos() : { Authorization: `Bearer ${portalToken()}` } });
        } catch (e) { throw new Error("Sem conexão com o servidor. Verifique a internet e tente de novo."); }
        if (res.status === 401) { sair(); throw new Error("Sessão vencida."); }
        if (!res.ok) {
            let msg = "Não foi possível abrir o arquivo.";
            try { const j = await res.json(); msg = j.mensagem || j.detail || msg; } catch (e) { /* ok */ }
            throw new Error(msg);
        }
        const blob = await res.blob();
        return { blob, nome: nomeDoCabecalho(res, `documento-${id}.pdf`) };
    }

    function salvarBlob(blob, nome) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = nome;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
    }

    async function baixar(id, btn) {
        const html = btn.innerHTML;
        btn.disabled = true; btn.textContent = "Baixando...";
        try {
            const { blob, nome } = await buscarArquivo(id, true);
            salvarBlob(blob, nome);
        } catch (err) { exibirMensagem(esc(err.message), "erro", 5000); }
        finally { btn.disabled = false; btn.innerHTML = html; }
    }

    /* Detalhe */
    const modal = $("modal");
    let leitor = null;

    function fecharModal() {
        modal.hidden = true; $("mCorpo").innerHTML = "";
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        if (leitor) { leitor.destruir(); leitor = null; }
        document.body.style.overflow = "";
    }
    $("mFechar").addEventListener("click", fecharModal);
    modal.addEventListener("click", (e) => { if (e.target === modal) fecharModal(); });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !modal.hidden && !document.fullscreenElement) fecharModal();
    });

    async function abrirDetalhe(id) {
        modal.hidden = false;
        document.body.style.overflow = "hidden";
        $("mTitulo").textContent = "Documento";
        $("mCorpo").innerHTML = '<div class="skel"></div>';
        try {
            renderDetalhe(await portalApi(`/documentos/${encodeURIComponent(id)}`));
        } catch (err) {
            $("mCorpo").innerHTML = `<div class="doc-estado erro"><p>${esc(err.message)}</p></div>`;
        }
    }

    function renderDetalhe(d) {
        $("mTitulo").textContent = `${d.tipo_nome || d.tipo} - Pedido ${d.pedido}`;
        const emp = d.empresa;
        const empTxt = typeof emp === "string" ? emp : (emp && (emp.fantasia || emp.razao || emp.nome)) || "";
        const aguardando = String(d.status).toUpperCase() === "AGUARDANDO_ASSINATURA";
        const eventos = (d.eventos || []).map((e) =>
            `<li><b>${esc(e.evento)}</b>${e.descricao ? " - " + esc(e.descricao) : ""}<small>${esc(dataHora(e.quando))}</small></li>`).join("");
        $("mCorpo").innerHTML = `
            <div class="det-grade">
                <div><small>Pedido</small><span>${esc(d.pedido)}</span></div>
                <div><small>Situação</small><span>${badge(d)}</span></div>
                <div><small>Valor</small><span>${esc(moeda(d.valor)) || "-"}</span></div>
                <div><small>Emitido em</small><span>${esc(data(d.emitido_em)) || "-"}</span></div>
                <div><small>Disponibilizado em</small><span>${esc(data(d.disponibilizado_em)) || "-"}</span></div>
                <div><small>Empresa</small><span>${esc(empTxt) || "-"}</span></div>
            </div>
            ${d.descricao ? `<p>${esc(d.descricao)}</p>` : ""}
            <div class="det-acoes">
                <button type="button" class="btn-doc cheio" id="dBaixar">${SVG.baixar} Baixar contrato em PDF</button>
                ${aguardando ? '<button type="button" class="btn-doc" disabled>Visualizar e assinar contrato - Assinatura eletrônica em breve</button>' : ""}
            </div>
            <div id="dPdf"></div>
            <h3 class="det-h">Histórico</h3>
            ${eventos ? `<ul class="eventos">${eventos}</ul>` : '<p class="doc-sub">Sem eventos registrados.</p>'}`;
        $("dBaixar").addEventListener("click", (e) => baixar(d.id, e.currentTarget));
        abrirPdf(d.id);
    }

    /* Visualizador PDF.js (com fallback iframe) */
    async function abrirPdf(id) {
        const area = $("dPdf");
        area.innerHTML = '<div class="pdf-box"><div class="pdf-tela"><div class="pdf-msg">Carregando documento...</div></div></div>';
        let arq;
        try { arq = await buscarArquivo(id, false); }
        catch (err) { area.innerHTML = `<div class="doc-estado erro"><p>${esc(err.message)}</p></div>`; return; }
        if (modal.hidden) return;
        const url = URL.createObjectURL(arq.blob);
        leitor = { destruir() { URL.revokeObjectURL(url); } };
        if (window.pdfjsLib) {
            try {
                pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
                const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await arq.blob.arrayBuffer()) }).promise;
                if (modal.hidden) { pdf.destroy(); return; }
                leitor = montarLeitor(area, pdf, url);
                return;
            } catch (e) { /* cai no fallback */ }
        }
        area.innerHTML = `<div class="pdf-box"><div class="pdf-tela"><iframe src="${url}" title="Documento"></iframe></div></div>`;
    }

    function montarLeitor(area, pdf, url) {
        area.innerHTML = `<div class="pdf-box" id="pdfBox">
            <div class="pdf-barra">
                <button type="button" id="pAnt" aria-label="Página anterior">${SVG.ant}</button>
                <span id="pInfo"></span>
                <button type="button" id="pProx" aria-label="Próxima página">${SVG.prox}</button>
                <span class="sep"></span>
                <button type="button" id="pMenos" aria-label="Diminuir zoom">${SVG.menos}</button>
                <span id="pZoom"></span>
                <button type="button" id="pMais" aria-label="Aumentar zoom">${SVG.mais}</button>
                <span class="sep"></span>
                <button type="button" id="pTela" aria-label="Tela cheia">${SVG.tela}</button>
            </div>
            <div class="pdf-tela" id="pTelaArea"><canvas id="pCanvas"></canvas></div></div>`;
        const box = $("pdfBox"), tela = $("pTelaArea"), canvas = $("pCanvas");
        let pag = 1, zoom = 1, ocupado = false, pendente = false;

        async function desenhar() {
            if (ocupado) { pendente = true; return; }
            ocupado = true;
            try {
                const page = await pdf.getPage(pag);
                const base = page.getViewport({ scale: 1 });
                const largura = Math.max(tela.clientWidth - 24, 200);
                const vp = page.getViewport({ scale: (largura / base.width) * zoom });
                const dpr = window.devicePixelRatio || 1;
                canvas.width = Math.floor(vp.width * dpr); canvas.height = Math.floor(vp.height * dpr);
                canvas.style.width = Math.floor(vp.width) + "px"; canvas.style.height = Math.floor(vp.height) + "px";
                await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp,
                    transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null }).promise;
            } catch (e) { /* tela fechada durante o desenho */ }
            ocupado = false;
            $("pInfo") && ($("pInfo").textContent = `${pag} / ${pdf.numPages}`);
            $("pZoom") && ($("pZoom").textContent = Math.round(zoom * 100) + "%");
            $("pAnt") && ($("pAnt").disabled = pag <= 1);
            $("pProx") && ($("pProx").disabled = pag >= pdf.numPages);
            if (pendente) { pendente = false; desenhar(); }
        }
        $("pAnt").onclick = () => { if (pag > 1) { pag--; tela.scrollTop = 0; desenhar(); } };
        $("pProx").onclick = () => { if (pag < pdf.numPages) { pag++; tela.scrollTop = 0; desenhar(); } };
        $("pMais").onclick = () => { zoom = Math.min(zoom + 0.25, 4); desenhar(); };
        $("pMenos").onclick = () => { zoom = Math.max(zoom - 0.25, 0.5); desenhar(); };
        $("pTela").onclick = () => {
            if (document.fullscreenElement) document.exitFullscreen();
            else if (box.requestFullscreen) box.requestFullscreen().catch(() => {});
            else exibirMensagem("Seu navegador não permite tela cheia aqui.", "aviso");
        };
        const refazer = () => desenhar();
        document.addEventListener("fullscreenchange", refazer);
        window.addEventListener("resize", refazer);
        desenhar();
        return { destruir() {
            document.removeEventListener("fullscreenchange", refazer);
            window.removeEventListener("resize", refazer);
            URL.revokeObjectURL(url); pdf.destroy();
        } };
    }

    /* Inicio */
    async function iniciar() {
        if (!portalToken()) { irParaLogin(); return; }
        try {
            let r;
            try { r = await portalApi("/me"); } catch (e) {
                // empresa escolhida antes e recusada agora: tenta de novo sem ela
                if (typeof portalCnpjAtivo === "function" && portalCnpjAtivo() && e.status && e.status !== 401) {
                    portalLimparCnpjAtivo();
                    r = await portalApi("/me");
                } else { throw e; }
            }
            $("clientName").textContent = r.cliente?.fantasia || r.cliente?.razao || "";
            $("clientDoc").textContent = r.cliente?.cnpj || "";
        } catch (e) { portalLimparSessao(); irParaLogin(); return; }
        carregar();
    }

    // Modo de teste: ?mock=1 so em localhost, sem tocar o backend.
    if (["localhost", "127.0.0.1"].includes(location.hostname) && /[?&]mock=/.test(location.search)) {
        const s = document.createElement("script");
        s.src = "js/documentos-mock.js";
        s.onload = iniciar;
        document.head.appendChild(s);
    } else {
        iniciar();
    }
})();
