/* ── Zoom na foto do produto ────────────────────────────────────
   Clique na foto abre ampliada; lá dentro: roda do mouse, pinça no
   celular, botões +/-, duplo clique; arrastar move. Esc ou clique
   fora fecha. Vale para qualquer img.product-image / .cart-item-image,
   inclusive as criadas depois (delegação no document). */
(function () {
    const SELETOR = "img.product-image, img.cart-item-image";
    const MIN = 1, MAX = 8;
    const limitar = (z) => Math.min(MAX, Math.max(MIN, z));

    const css = document.createElement("style");
    css.textContent = `
        ${SELETOR} { cursor: zoom-in; }
        .zoom-visor { position: fixed; inset: 0; z-index: 10000; background: rgba(15,23,42,.88);
            display: flex; align-items: center; justify-content: center; overflow: hidden;
            touch-action: none; user-select: none; cursor: zoom-out; }
        .zoom-visor img { max-width: min(1100px, 94vw); max-height: 88vh; border-radius: 12px;
            background: #fff; object-fit: contain; transition: transform .12s ease-out; cursor: zoom-in; }
        .zoom-visor.arrastando img { transition: none; }
        .zoom-visor.ampliado, .zoom-visor.ampliado img { cursor: grab; }
        .zoom-barra { position: fixed; top: 16px; right: 16px; display: flex; gap: 8px; align-items: center; }
        .zoom-barra span { color: #fff; font: 700 13px sans-serif; min-width: 44px; text-align: right; }
        .zoom-barra button { width: 40px; height: 40px; border: 0; border-radius: 10px;
            background: rgba(255,255,255,.92); color: #0f172a; font-size: 16px; cursor: pointer; }`;
    document.head.appendChild(css);

    function abrir(src, alt) {
        let zoom = 1, x = 0, y = 0, arrasto = null, pinca = null;
        const toques = new Map();

        const visor = document.createElement("div");
        visor.className = "zoom-visor";
        visor.innerHTML = `
            <img draggable="false">
            <div class="zoom-barra">
                <span>100%</span>
                <button data-a="menos" title="Diminuir"><i class="fas fa-minus"></i></button>
                <button data-a="mais" title="Aumentar"><i class="fas fa-plus"></i></button>
                <button data-a="reset" title="Tamanho original"><i class="fas fa-rotate-left"></i></button>
                <button data-a="fechar" title="Fechar (Esc)"><i class="fas fa-xmark"></i></button>
            </div>`;
        const img = visor.querySelector("img");
        const rotulo = visor.querySelector(".zoom-barra span");
        img.src = src;
        img.alt = alt || "";

        function desenhar() {
            img.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
            rotulo.textContent = Math.round(zoom * 100) + "%";
            visor.classList.toggle("ampliado", zoom > 1);
        }
        function aplicar(z) {
            zoom = limitar(z);
            if (zoom === 1) { x = 0; y = 0; }
            desenhar();
        }
        function fechar() {
            visor.remove();
            window.removeEventListener("keydown", tecla);
        }
        function tecla(e) {
            if (e.key === "Escape") fechar();
            else if (e.key === "+" || e.key === "=") aplicar(zoom * 1.25);
            else if (e.key === "-") aplicar(zoom / 1.25);
        }

        visor.querySelector(".zoom-barra").addEventListener("pointerdown", (e) => e.stopPropagation());
        visor.querySelector(".zoom-barra").addEventListener("click", (e) => {
            const a = e.target.closest("button")?.dataset.a;
            if (a === "menos") aplicar(zoom / 1.25);
            if (a === "mais") aplicar(zoom * 1.25);
            if (a === "reset") aplicar(1);
            if (a === "fechar") fechar();
        });
        img.addEventListener("dblclick", () => aplicar(zoom > 1 ? 1 : 2.5));
        visor.addEventListener("wheel", (e) => {
            e.preventDefault();
            aplicar(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
        }, { passive: false });

        visor.addEventListener("pointerdown", (e) => {
            visor.setPointerCapture(e.pointerId);
            toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (toques.size === 2) {
                const [a, b] = [...toques.values()];
                pinca = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
                arrasto = null;
            } else {
                arrasto = { x: e.clientX, y: e.clientY, px: x, py: y, moveu: false, fora: e.target === visor };
            }
            visor.classList.add("arrastando");
        });
        visor.addEventListener("pointermove", (e) => {
            if (!toques.has(e.pointerId)) return;
            toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pinca && toques.size === 2) {
                const [a, b] = [...toques.values()];
                aplicar(pinca.zoom * Math.hypot(a.x - b.x, a.y - b.y) / pinca.dist);
                return;
            }
            if (!arrasto) return;
            const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y;
            if (Math.abs(dx) + Math.abs(dy) > 4) arrasto.moveu = true;
            if (zoom > 1) { x = arrasto.px + dx; y = arrasto.py + dy; desenhar(); }
        });
        const soltar = (e) => {
            toques.delete(e.pointerId);
            if (toques.size < 2) pinca = null;
            const d = arrasto;
            arrasto = null;
            visor.classList.remove("arrastando");
            if (d && !d.moveu && d.fora) fechar();
        };
        visor.addEventListener("pointerup", soltar);
        visor.addEventListener("pointercancel", soltar);

        window.addEventListener("keydown", tecla);
        document.body.appendChild(visor);
        desenhar();
    }

    document.addEventListener("click", (e) => {
        const img = e.target.closest?.(SELETOR);
        if (!img) return;
        // produto sem foto mostra o placeholder: nada para ampliar
        if (!img.currentSrc || /sem-imagem/.test(img.currentSrc)) return;
        e.preventDefault();
        e.stopPropagation();
        abrir(img.currentSrc, img.alt);
    }, true);
})();
