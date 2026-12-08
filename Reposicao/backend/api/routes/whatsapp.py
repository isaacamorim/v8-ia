from datetime import datetime
from urllib.parse import quote

from flask import Blueprint, current_app, jsonify, request

from ..config import Config, get_db_connection

whatsapp_bp = Blueprint("whatsapp", __name__)


@whatsapp_bp.route("/enviar-whatsapp", methods=["POST"])
def preparar_pedido_whatsapp():
    """Monta um link de WhatsApp para o cliente revisar e enviar o pedido."""
    data = request.get_json(silent=True) or {}
    cnpj = "".join(filter(str.isdigit, str(data.get("cnpj", ""))))
    session_id = str(data.get("session_id", "")).strip()

    if not cnpj:
        return jsonify({"success": False, "error": "Cliente ou carrinho não informado."}), 400
    if not Config.WHATSAPP_NUMBER:
        return jsonify({"success": False, "error": "Número de WhatsApp da empresa não configurado."}), 503

    conn = cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""SELECT JMP_ERAZAO, JMP_NFANTA, JND_NUMCGC FROM J_V_ENDERECO_COMPLEMENTO WHERE JND_NUMCGC = :cnpj AND JMP_TIPEMP = 'B'""", {"cnpj": cnpj})
        cliente = cursor.fetchone()
        if not cliente:
            return jsonify({"success": False, "error": "Cliente não encontrado."}), 404
        cursor.execute(
            """
            SELECT p.JRO_PROERP, p.JRO_DESCRI, c.JCT_QUANTIDADE
              FROM J_CARRINHO_TEMP c
              JOIN (
                    SELECT JCT_PROID, MAX(JCT_ID) AS JCT_ID
                      FROM J_CARRINHO_TEMP
                     WHERE JCT_CNPJ_TEMP = :cnpj
                       AND JCT_STATUS = 'ATIVO'
                     GROUP BY JCT_PROID
                   ) ult ON ult.JCT_ID = c.JCT_ID
              JOIN J_PRODUTO p ON p.JRO_PROID = c.JCT_PROID
             ORDER BY p.JRO_PROERP
            """,
            {"cnpj": cnpj},
        )
        itens = cursor.fetchall()
        if not itens:
            return jsonify({"success": False, "error": "Carrinho vazio."}), 400

        nome = cliente[1] or cliente[0] or "Cliente"
        linhas = ["PEDIDO DE REPOSIÇÃO DE PEÇAS", "", f"Cliente: {nome}", f"CNPJ/CPF: {cliente[2]}", "", "ITENS:"]
        linhas.extend(f"• {codigo} — {descricao} | Qtd.: {quantidade}" for codigo, descricao, quantidade in itens)
        linhas.extend(["", f"Solicitado em: {datetime.now().strftime('%d/%m/%Y %H:%M')}"])
        return jsonify({"success": True, "whatsapp_url": f"https://wa.me/{Config.WHATSAPP_NUMBER}?text={quote(chr(10).join(linhas))}", "message": "Revise a mensagem no WhatsApp e confirme o envio."})
    except Exception:
        current_app.logger.exception("Falha ao preparar pedido para WhatsApp")
        return jsonify({"success": False, "error": "Não foi possível preparar o pedido. Tente novamente."}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
