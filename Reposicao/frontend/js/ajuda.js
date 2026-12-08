// js/ajuda.js
// Passo a passo "Como pedir uma peça" para o cliente.
// Abre num painel com botão Anterior/Próximo, um passo por vez, linguagem simples.
// Uso: abrirAjuda() (passo 1) ou abrirAjuda("entrar") para o bloco de acesso.
// Na primeira entrada do cliente neste aparelho, abre sozinho uma vez.

const AJUDA_PASSOS = [
    {
        icone: "fa-thumbs-up",
        titulo: "Pedir peça é fácil",
        texto: "São só <strong>4 passos</strong>: achar a peça, pôr no carrinho, conferir e enviar. " +
            "Você não paga nada aqui. A gente manda o <strong>orçamento</strong> e você decide.",
    },
    {
        icone: "fa-magnifying-glass",
        titulo: "1. Ache a peça",
        texto: "Toque em <span class='aj-tag'><i class='fas fa-search'></i> Buscar</span> e escreva o " +
            "<strong>nome</strong> da peça (ex.: <em>correia</em>, <em>rolamento</em>) ou o <strong>código</strong> dela.",
        dica: "Não achou pelo nome? Use <span class='aj-tag'><i class='fas fa-sliders-h'></i> Filtros</span> " +
            "e escolha a máquina ou o tipo de peça.",
    },
    {
        icone: "fa-cart-plus",
        titulo: "2. Coloque no carrinho",
        texto: "No quadrinho da peça, escolha a <strong>quantidade</strong> e toque em " +
            "<span class='aj-tag aj-verde'><i class='fas fa-cart-plus'></i> Adicionar</span>.",
        dica: "O número vermelho no carrinho <i class='fas fa-shopping-cart'></i> lá em cima mostra quantas peças você já pôs. " +
            "Pode pôr várias peças antes de enviar.",
    },
    {
        icone: "fa-shopping-cart",
        titulo: "3. Confira o carrinho",
        texto: "Toque no <strong>carrinho</strong> <i class='fas fa-shopping-cart'></i> no alto da tela. " +
            "Ali dá para mudar a quantidade ou tirar uma peça na <i class='fas fa-trash-alt'></i> lixeirinha.",
        dica: "Em <strong>Observação</strong> conte o que ajudar a gente: qual máquina, se é urgente, como quer receber.",
    },
    {
        icone: "fa-paper-plane",
        titulo: "4. Envie o pedido",
        texto: "Toque em <span class='aj-tag aj-vermelho'><i class='fas fa-paper-plane'></i> Pedir orçamento</span>. " +
            "Pronto! Nossa equipe recebe na hora e <strong>entra em contato</strong> com você.",
        dica: "Quer uma cópia? Coloque seu e-mail em <strong>Receber cópia no e-mail</strong> antes de enviar.",
    },
    {
        icone: "fa-file-alt",
        titulo: "Acompanhe seus pedidos",
        texto: "Em <span class='aj-tag'><i class='fas fa-file-alt'></i> Meus orçamentos</span> você vê tudo o que já pediu.",
        dica: "Ficou alguma dúvida? Chame no WhatsApp <a class='aj-zap' href='https://wa.me/551934512822' target='_blank' rel='noopener'><i class='fab fa-whatsapp'></i> (19) 3451-2822</a>",
    },
];

const AJUDA_ENTRAR = [
    {
        icone: "fa-id-card",
        titulo: "Como entrar",
        texto: "Digite o <strong>CNPJ da sua empresa</strong> (só os números servem) e a sua <strong>senha</strong>. " +
            "Depois toque em <span class='aj-tag aj-vermelho'>Entrar</span>.",
    },
    {
        icone: "fa-key",
        titulo: "Primeira vez ou esqueceu a senha?",
        texto: "Toque em <strong>Primeiro acesso ou esqueci minha senha</strong> e digite o CNPJ. " +
            "A gente manda um link para o <strong>e-mail que está no nosso cadastro</strong>. Abra o e-mail e crie a senha.",
        dica: "Não chegou? Olhe a caixa de <strong>Spam</strong> ou <strong>Lixo eletrônico</strong>. " +
            "Se o e-mail mudou, toque em <strong>Não tenho mais acesso a esse e-mail</strong>.",
    },
];

let _ajudaPassos = AJUDA_PASSOS;
let _ajudaAtual = 0;

// Estilo embutido: a ajuda não depende do main.css (evita cache velho no navegador).
const AJUDA_CSS = `
/* ── Ajuda: passo a passo "Como pedir" (js/ajuda.js) ───────── */
.ajuda-fundo {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.45);
    z-index: 9600;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.25s ease;
}

.ajuda-fundo.active {
    opacity: 1;
    pointer-events: auto;
}

.ajuda-painel {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -46%) scale(0.96);
    width: calc(100% - 32px);
    max-width: 420px;
    max-height: calc(100vh - 40px);
    background: var(--white, #fff);
    border-radius: 16px;
    z-index: 9700;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.3);
    opacity: 0;
    visibility: hidden;
    transition: opacity 0.25s ease, transform 0.25s ease, visibility 0.25s;
}

.ajuda-painel.active {
    opacity: 1;
    visibility: visible;
    transform: translate(-50%, -50%) scale(1);
}

.ajuda-corpo {
    flex: 1;
    overflow-y: auto;
    padding: 28px 24px 12px;
    text-align: center;
}

.ajuda-icone {
    width: 88px;
    height: 88px;
    margin: 0 auto 18px;
    border-radius: 50%;
    background: var(--red-light);
    color: var(--red);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 2.4rem;
}

.ajuda-corpo h3 {
    font-size: 1.35rem;
    color: var(--dark);
    margin-bottom: 12px;
}

.ajuda-corpo p {
    font-size: 1.08rem;
    line-height: 1.7;
}

.ajuda-dica {
    display: flex;
    gap: 10px;
    text-align: left;
    margin-top: 20px;
    padding: 12px 14px;
    background: var(--yellow-light);
    border-radius: var(--radius-md);
    font-size: 0.97rem;
    line-height: 1.6;
}

.ajuda-dica > i {
    color: var(--yellow);
    margin-top: 4px;
}

.aj-tag {
    display: inline-block;
    padding: 1px 8px;
    border-radius: var(--radius-sm);
    background: var(--gray-100);
    border: 1px solid var(--gray-300);
    font-weight: 600;
    white-space: nowrap;
}

.aj-tag.aj-verde { background: var(--green-light); border-color: var(--green); color: var(--green); }
.aj-tag.aj-vermelho { background: var(--red); border-color: var(--red); color: var(--white); }

.ajuda-bolinhas {
    display: flex;
    justify-content: center;
    gap: 8px;
    padding: 10px 0;
}

.ajuda-bolinhas span {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--gray-300);
}

.ajuda-bolinhas span.ativa {
    background: var(--red);
    width: 26px;
    border-radius: 5px;
}

.ajuda-botoes {
    display: flex;
    gap: 10px;
    padding: 14px 20px 20px;
    border-top: 1px solid var(--gray-300);
}

.ajuda-botoes button {
    flex: 1;
    padding: 14px;
    font-size: 1.05rem;
    font-weight: 600;
    border-radius: var(--radius-md);
}

.ajuda-voltar { background: var(--gray-100); color: var(--gray-700); }
.ajuda-proximo { background: var(--red); color: var(--white); }
.ajuda-proximo:hover { background: var(--red-hover); }
.aj-zap { color: var(--green); font-weight: 700; white-space: nowrap; }
`;

function _montarAjuda() {
    if (document.getElementById("ajudaPainel")) return;
    const estilo = document.createElement("style");
    estilo.textContent = AJUDA_CSS;
    document.head.appendChild(estilo);
    const fundo = document.createElement("div");
    fundo.id = "ajudaFundo";
    fundo.className = "ajuda-fundo";
    fundo.addEventListener("click", fecharAjuda);

    const painel = document.createElement("aside");
    painel.id = "ajudaPainel";
    painel.className = "ajuda-painel";
    painel.setAttribute("role", "dialog");
    painel.setAttribute("aria-label", "Como pedir uma peça");
    painel.innerHTML = `
        <div class="cart-header">
            <h2><i class="fas fa-circle-question"></i> Como pedir</h2>
            <button class="btn-fechar-cart" type="button" aria-label="Fechar ajuda" onclick="fecharAjuda()">
                <i class="fas fa-times"></i>
            </button>
        </div>
        <div class="ajuda-corpo" id="ajudaCorpo" aria-live="polite"></div>
        <div class="ajuda-bolinhas" id="ajudaBolinhas"></div>
        <div class="ajuda-botoes">
            <button type="button" class="ajuda-voltar" id="ajudaVoltar" onclick="_ajudaIr(-1)">
                <i class="fas fa-arrow-left"></i> Voltar
            </button>
            <button type="button" class="ajuda-proximo" id="ajudaProximo" onclick="_ajudaIr(1)">
                Próximo <i class="fas fa-arrow-right"></i>
            </button>
        </div>`;
    document.body.appendChild(fundo);
    document.body.appendChild(painel);
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && painel.classList.contains("active")) fecharAjuda();
    });
}

function _desenharAjuda() {
    const p = _ajudaPassos[_ajudaAtual];
    const ultimo = _ajudaAtual === _ajudaPassos.length - 1;
    document.getElementById("ajudaCorpo").innerHTML = `
        <div class="ajuda-icone"><i class="fas ${p.icone}"></i></div>
        <h3>${p.titulo}</h3>
        <p>${p.texto}</p>
        ${p.dica ? `<div class="ajuda-dica"><i class="fas fa-lightbulb"></i><span>${p.dica}</span></div>` : ""}`;
    document.getElementById("ajudaBolinhas").innerHTML = _ajudaPassos
        .map((_, i) => `<span class="${i === _ajudaAtual ? "ativa" : ""}"></span>`).join("");
    document.getElementById("ajudaVoltar").style.visibility = _ajudaAtual === 0 ? "hidden" : "visible";
    document.getElementById("ajudaProximo").innerHTML = ultimo
        ? `Entendi <i class="fas fa-check"></i>`
        : `Próximo <i class="fas fa-arrow-right"></i>`;
}

function _ajudaIr(delta) {
    const novo = _ajudaAtual + delta;
    if (novo >= _ajudaPassos.length) return fecharAjuda();
    if (novo < 0) return;
    _ajudaAtual = novo;
    _desenharAjuda();
}

function abrirAjuda(qual) {
    _montarAjuda();
    _ajudaPassos = qual === "entrar" ? AJUDA_ENTRAR : AJUDA_PASSOS;
    _ajudaAtual = 0;
    _desenharAjuda();
    const fundo = document.getElementById("ajudaFundo");
    const painel = document.getElementById("ajudaPainel");
    fundo.classList.add("active");
    painel.classList.add("active");
    fundo.style.opacity = "1";
    fundo.style.pointerEvents = "auto";
}

function fecharAjuda() {
    const fundo = document.getElementById("ajudaFundo");
    const painel = document.getElementById("ajudaPainel");
    if (fundo) { fundo.classList.remove("active"); fundo.style.opacity = ""; fundo.style.pointerEvents = ""; }
    if (painel) { painel.classList.remove("active"); }
}

/** Abre o passo a passo sozinho só na primeira vez neste aparelho. */
function ajudaPrimeiraVez() {
    try {
        if (localStorage.getItem("nh_ajuda_vista")) return;
        localStorage.setItem("nh_ajuda_vista", "1");
    } catch (_) {
        return;
    }
    setTimeout(() => abrirAjuda(), 900);
}
