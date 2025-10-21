// app.js

// Variáveis globais
let intervaloAtualizacao = null;
let selectedJob = null;

const operatorInput = document.getElementById("operator");
const loadBtn = document.getElementById("loadBtn");
const loadText = document.getElementById("loadText");
const loadSpinner = document.getElementById("loadSpinner");
const jobTable = document.getElementById('jobTable');
const jobBody = document.getElementById('jobBody');

// Ao carregar a página, configure eventos
document.addEventListener("DOMContentLoaded", () => {
    console.log("✅ DOM carregado");

    // Conecta os botões do apontamento
    const btnStart = document.getElementById("startApontamentoBtn");
    const btnPause = document.getElementById("pauseApontamentoBtn");
    const btnFinish = document.getElementById("manualFinishApontamentoBtn");
    const btnConfirm = document.getElementById("confirmAllPendingBtn");

    if (btnStart) btnStart.addEventListener("click", iniciarApontamentoTeste);
    if (btnPause) btnPause.addEventListener("click", pauseApontamento);
    if (btnFinish) btnFinish.addEventListener("click", finishApontamento);
    if (btnConfirm) btnConfirm.addEventListener("click", confirmBatch);
});


async function iniciarApontamentoTeste() {
    const dadosTeste = {
        of_id: "OFTESTE123",
        empresa_id: "01",
        operator_code: "999",     // código fictício de operador
        operac: "OP01",           // código da operação
        codtur: "1"               // código do turno
    };

    try {
        const resp = await fetch("http://localhost:5000/api/laser/apontamento/start", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(dadosTeste)
        });

        const json = await resp.json();
        console.log("Resultado:", json);

        if (json.success) {
            alert("✅ Apontamento inserido com sucesso! ID: " + json.apontamento_id);
        } else {
            alert("❌ Erro: " + json.error);
        }
    } catch (err) {
        console.error(err);
        alert("Erro ao chamar API: " + err.message);
    }
}

let currentApontamentoId = null;

// Supondo que você tenha o operador e a OF já carregados no contexto:
const currentOperator = {
    codigo: operatorInput.value.trim()
};

const selectedOF = {
    of_id: "OF123", // substitua com valor real
    empresa_id: "01",
    soc_codseq: "SEQ1",
    soc_codtur: "1"
};

async function startApontamento(ofId, empresaId, operatorCode, operac, codtur) {
    try {
        console.log("Iniciando apontamento com dados:", { ofId, empresaId, operatorCode, operac, codtur });

        const res = await fetch(`${API_BASE}/laser/apontamento/start`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                of_id: ofId,
                empresa_id: empresaId,
                operator_code: operatorCode,
                operac: operac,
                codtur: codtur
            })
        });

        const json = await res.json();
        console.log("Resposta do start:", json);

        if (json.success) {
            currentApontamentoId = json.apontamento_id;
            alert("Apontamento iniciado com sucesso.");
            document.getElementById("pauseApontamentoBtn").disabled = false;
            document.getElementById("manualFinishApontamentoBtn").disabled = false;
            renderPendingApontamentosTable();

            // ✅ ATUALIZA APONTAMENTOS EXISTENTES
            loadExistingApontamentos(ofId);

            return json;
        } else {
            alert("Erro ao iniciar apontamento: " + json.error);
            renderPendingApontamentosTable();
            return null;
        }
    } catch (error) {
        console.error("Erro no startApontamento:", error);
        alert("Erro ao iniciar apontamento: " + error.message);
        return null;
    }
}

async function pauseApontamento() {
    if (!currentApontamentoId) return alert("Nenhum apontamento ativo.");

    const res = await fetch(`${API_BASE}/laser/apontamento/pause`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apontamento_id: currentApontamentoId })
    });

    const json = await res.json();
    if (json.success) {
        alert("Apontamento pausado.");
        renderPendingApontamentosTable();
        // ✅ ATUALIZA APONTAMENTOS EXISTENTES
        if (selectedOF && selectedOF.of_id) {
            loadExistingApontamentos(selectedOF.of_id);
        }
    } else {
        alert("Erro ao pausar: " + json.error);
        renderPendingApontamentosTable();
    }
}


async function finishApontamento() {
    const qtd = prompt("Digite a quantidade boa:");
    if (!qtd || isNaN(qtd)) return alert("Quantidade inválida.");

    const res = await fetch(`${API_BASE}/laser/apontamento/finish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            apontamento_id: currentApontamentoId,
            quantidade_boa: Number(qtd)
        })
    });

    const json = await res.json();
    if (json.success) {
        alert("Apontamento finalizado.");
        renderPendingApontamentosTable();
        // ✅ ATUALIZA APONTAMENTOS EXISTENTES
        if (selectedOF && selectedOF.of_id) {
            loadExistingApontamentos(selectedOF.of_id);
        }
        // Limpa o apontamento atual
        currentApontamentoId = null;
        document.getElementById("pauseApontamentoBtn").disabled = true;
        document.getElementById("manualFinishApontamentoBtn").disabled = true;
    } else {
        alert("Erro ao finalizar: " + json.error);
        renderPendingApontamentosTable();
    }
}


async function confirmBatch() {
    try {
        if (pendingApontamentos.length === 0) {
            showToast("info", "Nenhum apontamento pendente para confirmar.");
            return;
        }

        if (!currentApontamentoId) {
            showToast("error", "Nenhum apontamento ativo para associar estas confirmações.");
            return;
        }

        const items = pendingApontamentos.map(item => ({
            pdf_filename: item.pdfFileName,
            start_time: item.startTime,
            total_time: item.totalTime,
            part_name: item.partName,
            qtd_pdf: item.qtdPdf,
            qtd_apontar: item.qtdApontar
        }));

        const originalText = confirmAllPendingBtn.innerHTML;
        confirmAllPendingBtn.disabled = true;
        confirmAllPendingBtn.innerHTML = "Confirmando... <span class=\"loading\"></span>";

        // ✅ CORREÇÃO: Use a URL correta sem /api duplicado
        const res = await fetch(`${API_BASE}/laser/apontamento/confirm_batch`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                apontamento_id: currentApontamentoId,
                items
            })
        });

        const json = await res.json();

        if (!res.ok || !json.success) {
            throw new Error(json.error || "Erro ao confirmar os apontamentos");
        }

        showToast("success", "Todos os PDFs confirmados com sucesso!");

        pendingApontamentos = [];
        renderPendingApontamentosTable();

        // ✅ ATUALIZA APONTAMENTOS EXISTENTES
        if (selectedOF && selectedOF.of_id) {
            loadExistingApontamentos(selectedOF.of_id);
        }

        currentApontamentoId = null;
        updateApontamentoControlButtons();

    } catch (err) {
        console.error("Erro ao confirmar lote:", err);
        showToast("error", `Erro: ${err.message}`);
    } finally {
        confirmAllPendingBtn.disabled = false;
        confirmAllPendingBtn.innerHTML = "Confirmar Todos os Apontamentos Pendentes";
    }
}


const API_BASE = 'http://10.42.92.200:5050/api';

// Carrega sequenciamento para o operador
async function loadSequencing() {
    const operatorId = operatorInput.value.trim();
    if (!operatorId) {
        alert('Digite o número do operador.');
        return;
    }

    // Estado de loading
    loadText.style.display = 'none';
    loadSpinner.style.display = 'inline-block';
    loadBtn.disabled = true;

    try {
        const res = await fetch(
            `${API_BASE}/laser/sequencing?operator=${operatorId}`
        );
        const json = await res.json();

        if (!json.success) {
            throw new Error(json.error || 'Erro desconhecido');
        }

        renderJobs(json.jobs);
        iniciarAtualizacaoAutomatica();
    } catch (err) {
        console.error(err);
        alert(`Erro ao buscar sequenciamento: ${err.message}`);
    } finally {
        // Restaura botão
        loadText.style.display = 'inline-block';
        loadSpinner.style.display = 'none';
        loadBtn.disabled = false;
    }
}

// Renderiza a tabela de jobs
function renderJobs(jobs) {
    function renderJobs(jobs) {
        // Armazena a lista de jobs globalmente para uso posterior
        window.jobsList = jobs;

        jobBody.innerHTML = '';

        for (const job of jobs) {
            const fileName = job.stepPath.split('/').pop();
            const row = document.createElement('tr');

            row.innerHTML = `
        <td>${job.of}</td>
        <td>${job.sequencia}</td>
        <td>${job.produto}</td>
        <td>${job.quantidade}</td>
        <td>
        ${job.stepPath
                    ? `<a href="${job.stepPath}" target="_blank">${fileName}</a>`
                    : '<span style="color:#a00">—</span>'}
        </td>
        <td>
        ${job.stepPath
                    ? `<button class="btn" onclick="abrirJob('${job.jobId}')">▶ Iniciar</button>`
                    : `<button class="btn" disabled style="opacity:.5;cursor:default">Indisponível</button>`}
        </td>
    `;

            jobBody.appendChild(row);
        }

        jobTable.style.display = jobs.length ? 'table' : 'none';
    }

    // Função auxiliar para debug - verifique se está sendo chamada
    function debugStartApontamento() {
        console.log("=== DEBUG START APONTAMENTO ===");
        console.log("currentApontamentoId:", currentApontamentoId);
        console.log("operatorInput value:", operatorInput.value);
        console.log("jobsList:", window.jobsList);
        console.log("===============================");
    }

    // Adicione este evento para debug (opcional)
    document.addEventListener("DOMContentLoaded", () => {
        const debugBtn = document.getElementById("debugBtn");
        if (debugBtn) {
            debugBtn.addEventListener("click", debugStartApontamento);
        }
    });


// Atualização automática a cada 30s
function iniciarAtualizacaoAutomatica() {
    clearInterval(intervaloAtualizacao);
    intervaloAtualizacao = setInterval(loadSequencing, 30_000);
}

// Abre (ou copia + abre) o arquivo .STEP
async function abrirJob(jobId) {
    try {
        // 1. Buscar informações completas do job
        const jobInfo = await getJobInfo(jobId);
        if (!jobInfo) {
            alert("Não foi possível obter informações do job");
            return;
        }

        console.log("Job info:", jobInfo);

        // 2. Verifica se já existe localmente
        const resp = await fetch(`/api/laser/verificar-arquivo/${jobId}`);
        const { existe, caminho } = await resp.json();

        // 3. Se não existir, copia do servidor
        if (!existe) {
            if (!confirm('Arquivo .STEP não encontrado. Deseja copiar do servidor?')) {
                return;
            }
            const copyRes = await fetch(`/api/laser/copiar-arquivo/${jobId}`, { method: 'POST' });
            if (!copyRes.ok) {
                throw new Error('Falha ao copiar arquivo');
            }
        }

        // 4. Iniciar apontamento ANTES de abrir o arquivo
        const operatorCode = operatorInput.value.trim();
        if (!operatorCode) {
            alert("Por favor, informe o código do operador primeiro");
            return;
        }

        // Inicia o apontamento com os dados do job
        const startResult = await startApontamento(
            jobInfo.of,           // OF ID
            "01",                 // empresa_id (padrão)
            operatorCode,         // código do operador
            jobInfo.sequencia,    // operação
            "1"                   // turno (padrão)
        );

        // 5. Se o apontamento foi iniciado com sucesso, abre o arquivo
        if (startResult && startResult.success) {
            window.open(`file://${caminho}`, '_blank');
        }

    } catch (err) {
        console.error("Erro ao abrir job:", err);
        alert(`Erro: ${err.message}`);
    }
}


// Completa o apontamento enviando o PDF
async function completeJob() {
    if (!selectedJob) {
        alert('Selecione primeiro um job (Iniciar).');
        return;
    }

    // Abre seletor de arquivo PDF
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf';

    input.onchange = async () => {
        const file = input.files[0];
        if (!file) return;

        try {
            const form = new FormData();
            form.append('pdf', file);

            const resp = await fetch(`/api/laser/complete?jobId=${selectedJob}`, {
                method: 'POST',
                body: form
            });
            const json = await resp.json();

            if (!json.success) {
                throw new Error(json.error || 'Erro desconhecido');
            }

            alert('Apontamento concluído com sucesso!');
            loadSequencing();
        } catch (err) {
            alert(`Erro ao concluir apontamento: ${err.message}`);
        }
    };

    input.click();
}

// --- Funções para Carregar Apontamentos Existentes ---
async function loadExistingApontamentos(ofId) {
    console.log("Carregando apontamentos para OF:", ofId);
    try {
        // ✅ CORREÇÃO: Use a URL correta sem /api duplicado
        const response = await fetch(`${API_BASE}/laser/apontamento/list/${encodeURIComponent(ofId)}`);
        console.log("Resposta da API:", response);
        const data = await response.json();
        console.log("Dados recebidos:", data);

        if (data.success) {
            renderExistingApontamentos(data.apontamentos);
        } else {
            console.error("Erro ao carregar apontamentos:", data.error);
            showToast("error", "Erro ao carregar apontamentos existentes");
        }
    } catch (error) {
        console.error("Erro na requisição de apontamentos:", error);
        showToast("error", "Erro ao carregar apontamentos existentes");
    }
}
function renderExistingApontamentos(apontamentos) {
    const tbody = document.getElementById("existingApontamentosBody");
    const table = document.getElementById("existingApontamentosTable");
    const noData = document.getElementById("noExistingApontamentos");

    tbody.innerHTML = "";

    if (!apontamentos || apontamentos.length === 0) {
        table.style.display = "none";
        noData.style.display = "block";
        return;
    }

    table.style.display = "table";
    noData.style.display = "none";

    apontamentos.forEach(apontamento => {
        const row = tbody.insertRow();

        // Determinar status com base nas datas
        let status = "Finalizado";
        let statusColor = "#28a745";

        if (apontamento.SOF_DTAFIM === null || apontamento.SOF_DTAFIM === "") {
            status = "Em Andamento";
            statusColor = "#007bff";
        }

        row.innerHTML = `
            <td style="padding: 8px; border: 1px solid #ddd;">${apontamento.SOF_OPERAD || "-"}</td>
            <td style="padding: 8px; border: 1px solid #ddd;">${apontamento.SOF_DTINIC || "-"}</td>
            <td style="padding: 8px; border: 1px solid #ddd;">${apontamento.SOF_DTAFIM || "-"}</td>
            <td style="padding: 8px; border: 1px solid #ddd;">${apontamento.SOF_QNTBOA || "0"}</td>
            <td style="padding: 8px; border: 1px solid #ddd; color: ${statusColor}; font-weight: bold;">${status}</td>
        `;
    });
}

// Notificações do navegador
function mostrarNotificacoes() {
    if (!("Notification" in window)) {
        alert("Notificações não suportadas!");
        return;
    }
    if (Notification.permission !== "granted") {
        Notification.requestPermission();
    }
    new Notification("🛎️ Novas OFs", {
        body: "Você tem novas ordens de fabricação.",
        icon: "/Imgs/logo-notificacao.png"
    });
}

console.log("✅ app.js carregado com sucesso!");



// Adicione esta função para buscar informações do job
async function getJobInfo(jobId) {
    try {
        // Se você já tem a lista de jobs, busca nela
        if (window.jobsList && window.jobsList.length > 0) {
            const job = window.jobsList.find(j => j.jobId === jobId);
            if (job) return job;
        }

        // Se não encontrou, busca na API
        const response = await fetch(`${API_BASE}/laser/job-info/${jobId}`);
        const data = await response.json();

        if (data.success) {
            return data.job;
        } else {
            console.error("Erro ao buscar job info:", data.error);
            return null;
        }
    } catch (error) {
        console.error("Erro na requisição do job:", error);
        return null;
    }
}