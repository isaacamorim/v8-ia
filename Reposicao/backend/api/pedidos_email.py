# backend/api/pedidos_email.py

from flask import Blueprint, request, jsonify
from datetime import datetime
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from email.mime.text import MIMEText
import base64
import os

from .config import get_db_connection

email_pedido_bp = Blueprint("email_pedido", __name__)

# Caminhos e configs
TOKEN_PATH = os.path.join(os.getcwd(), "token.json")
EMAIL_DESTINO = (
    "isaacvinicius.carvalho@gmail.com"  # altere para o e-mail real da empresa
)


def get_cliente_por_cnpj(cnpj, cursor):
    """
    Busca os dados do cliente pela tabela J_V_ENDERECO_COMPLEMENTO
    com base no CNPJ.
    """
    cursor.execute(
        """
        SELECT 
            JND_ENDID, 
            JMP_NFANTA, 
            JND_DESCRI, 
            JND_NUMCGC,  
            JMP_ERAZAO,
            JNC_SENHA_HASH
        FROM J_V_ENDERECO_COMPLEMENTO
        WHERE JND_NUMCGC = :cnpj
            AND JMP_TIPEMP = 'B'
    """,
        {"cnpj": cnpj},
    )

    row = cursor.fetchone()
    if not row:
        return None

    return {
        "endereco_id": row[0],
        "nome_fantasia": row[1],
        "descricao": row[2],
        "cgc": row[3],
        "razao_social": row[4],
        "senha_hash": row[5],
    }


@email_pedido_bp.route("/enviar-pedido", methods=["POST"])
def enviar_pedido():
    cnpj = request.json.get("cnpj")
    session_id = request.json.get("session_id")

    if not cnpj:
        return jsonify({"success": False, "error": "CNPJ não fornecido."}), 400

    if not session_id:
        return jsonify({"success": False, "error": "Session ID não fornecido."}), 400

    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        # Recuperar cliente
        cliente = get_cliente_por_cnpj(cnpj, cursor)
        if not cliente:
            return jsonify({"success": False, "error": "Cliente não encontrado."}), 404

        # Recuperar itens do carrinho
        cursor.execute(
            """
            SELECT p.JRO_PROERP, p.JRO_DESCRI, c.JCT_QUANTIDADE, c.JCT_ID, p.JRO_PRCVEN
            FROM J_CARRINHO_TEMP c
                JOIN J_PRODUTO p ON c.JCT_PROID = p.JRO_PROID AND P.JRO_DATA_EXCLUSAO IS NULL AND P.JRO_STATUS <> 'NT'
            WHERE c.JCT_SESSION_ID = :session_id
                AND c.JCT_STATUS = 'ATIVO'
            """,
            {"session_id": session_id},
        )

        itens = cursor.fetchall()

        if not itens:
            return jsonify({"success": False, "error": "Carrinho vazio"}), 400

        # Montar o corpo HTML
        total = 0
        linhas_html = ""
        for codigo, nome, qtd, item_id, preco in itens:
            subtotal = qtd * preco
            total += subtotal
            linhas_html += f"""
                <tr>
                    <td>{codigo}</td>
                    <td>{nome}</td>
                    <td style='text-align:center'>{qtd}</td>
                    <td style='text-align:right'>R$ {preco:.2f}</td>
                    <td style='text-align:right'>R$ {subtotal:.2f}</td>
                </tr>
            """

        corpo_html = f"""
        <html>
        <body style="margin:0; padding:0; background-color:#f7f7f7; font-family: Arial, sans-serif; color:#333;">
            <div style="max-width:700px; margin:30px auto; background-color:#ffffff; border-radius:10px; overflow:hidden; box-shadow:0 2px 8px rgba(0,0,0,0.1);">
            
            <!-- Cabeçalho -->
            <div style="background-color:#b80000; padding:15px 30px; text-align:center;">
                <img src="/../../Imgs/favicon-32x32.png" alt="Logo Novo Horizonte" style="max-height:60px; margin-bottom:5px;">
                <h2 style="color:white; margin:0; font-weight:600;">Pedido de Reposição</h2>
            </div>

            <!-- Informações do cliente -->
            <div style="padding:20px 30px;">
                <p style="font-size:15px; line-height:1.6; margin:0 0 10px 0;">
                <b>Cliente:</b> {cliente["razao_social"]} ({cliente["cgc"]})<br>
                <b>Contato:</b> {cliente.get("telefone", cliente.get("celular", "Não informado"))}<br>
                <b>Data:</b> {datetime.now().strftime("%d/%m/%Y %H:%M")}
                </p>
            </div>

            <!-- Tabela dos itens -->
            <div style="padding:0 30px 20px 30px;">
                <table style="width:100%; border-collapse:collapse; font-size:14px;">
                <thead>
                    <tr style="background-color:#f0f0f0; color:#b80000; text-align:left;">
                    <th style="padding:8px; border-bottom:2px solid #b80000;">Código</th>
                    <th style="padding:8px; border-bottom:2px solid #b80000;">Produto</th>
                    <th style="padding:8px; border-bottom:2px solid #b80000; text-align:center;">Qtd</th>
                    <th style="padding:8px; border-bottom:2px solid #b80000; text-align:right;">Preço Unitário</th>
                    <th style="padding:8px; border-bottom:2px solid #b80000; text-align:right;">Subtotal</th>
                    </tr>
                </thead>
                <tbody>{linhas_html}</tbody>
                </table>
            </div>

            <!-- Total -->
            <div style="padding:0 30px 20px 30px;">
                <h3 style="text-align:right; color:#b80000; margin-top:10px;">💰 Total: R$ {total:.2f}</h3>
            </div>

            <!-- Rodapé -->
            <div style="background-color:#f0f0f0; padding:15px 30px; text-align:center; font-size:12px; color:#666;">
                <p style="margin:0;">Enviado automaticamente pelo sistema de pedidos <b>Indústria de Máquinas Agrícolas Novo Horizonte</b>.</p>
            </div>
            </div>
        </body>
        </html>
        """

        # Enviar e-mail via Gmail API
        creds = Credentials.from_authorized_user_file(
            TOKEN_PATH, ["https://www.googleapis.com/auth/gmail.send"]
        )
        service = build("gmail", "v1", credentials=creds)

        message = MIMEText(corpo_html, "html")
        message["to"] = EMAIL_DESTINO
        message["subject"] = f"Pedido - {cliente['razao_social']} ({cliente['cgc']})"

        raw = base64.urlsafe_b64encode(message.as_bytes()).decode()
        send_message = {"raw": raw}
        service.users().messages().send(userId="me", body=send_message).execute()

        # Atualizar o status dos itens do carrinho
        for codigo, nome, qtd, item_id, preco in itens:
            cursor.execute(
                """
                UPDATE J_CARRINHO_TEMP
                SET JCT_STATUS = 'ENVIADO'
                WHERE JCT_ID = :id
            """,
                {"id": item_id},
            )
        conn.commit()

        return jsonify({"success": True, "message": "Pedido enviado com sucesso!"})

    except HttpError as error:
        print(f"Erro Gmail API: {error}")
        return jsonify({"success": False, "error": "Falha ao enviar o e-mail."}), 500

    except Exception as e:
        print(f"Erro geral: {e}")
        return jsonify({"success": False, "error": str(e)}), 500

    finally:
        try:
            if cursor:
                cursor.close()
            if conn:
                conn.close()
        except Exception as e:
            print(f"Erro ao fechar conexão: {e}")
