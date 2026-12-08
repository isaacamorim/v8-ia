from datetime import datetime
from email.mime.text import MIMEText
from pathlib import Path
import base64
import os
import re
import smtplib

from flask import Blueprint, current_app, jsonify, request
from google.auth.exceptions import RefreshError
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError

from .config import get_db_connection

email_pedido_bp = Blueprint("email_pedido", __name__)


def _limpar_cnpj(valor):
    return "".join(filter(str.isdigit, str(valor or "")))


def _email_valido(email):
    return bool(re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email or ""))


def _email_destino():
    return os.getenv("ORDER_EMAIL_TO") or os.getenv("EMAIL_DESTINO") or "vendas@nh.ind.br"


def _email_origem():
    return os.getenv("ORDER_EMAIL_FROM") or os.getenv("EMAIL_FROM") or os.getenv("SMTP_USER") or os.getenv("SMTP_USERNAME") or _email_destino()


def _gmail_token_path():
    candidatos = [
        os.getenv("GMAIL_TOKEN_PATH"),
        Path.cwd() / "token.json",
        Path(__file__).resolve().parents[2] / "token.json",
        Path(__file__).resolve().parents[3] / "token.json",
    ]
    for candidato in candidatos:
        if candidato and Path(candidato).exists():
            return Path(candidato)
    return None


def _buscar_cliente(cursor, cnpj):
    cursor.execute(
        """
        SELECT JMP_ERAZAO, JMP_NFANTA, JND_NUMCGC
          FROM J_V_ENDERECO_COMPLEMENTO
         WHERE JND_NUMCGC = :cnpj
           AND JMP_TIPEMP = 'B'
        """,
        {"cnpj": cnpj},
    )
    row = cursor.fetchone()
    if not row:
        return None
    return {"razao_social": row[0], "nome_fantasia": row[1], "cnpj": row[2]}


def _buscar_itens(cursor, cnpj):
    cursor.execute(
        """
        SELECT p.JRO_PROERP, p.JRO_DESCRI, c.JCT_QUANTIDADE, c.JCT_ID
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
    return cursor.fetchall()


def _montar_email(cliente, itens):
    nome = cliente["nome_fantasia"] or cliente["razao_social"] or "Cliente"
    data_pedido = datetime.now().strftime("%d/%m/%Y %H:%M")
    linhas = []

    for codigo, descricao, quantidade, _item_id in itens:
        linhas.append(
            f"""
            <tr>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;">{codigo}</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;">{descricao}</td>
                <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:center;">{quantidade}</td>
            </tr>
            """
        )

    corpo = f"""
    <html>
      <body style="margin:0;padding:0;background:#f5f5f5;font-family:Arial,sans-serif;color:#222;">
        <div style="max-width:720px;margin:24px auto;background:#fff;border:1px solid #e5e7eb;">
          <div style="background:#d52029;color:#fff;padding:18px 24px;">
            <h2 style="margin:0;font-size:22px;">Pedido de reposição de peças</h2>
            <p style="margin:6px 0 0;font-size:14px;">Enviado pelo portal Novo Horizonte</p>
          </div>
          <div style="padding:20px 24px;">
            <p style="margin:0 0 12px;line-height:1.5;">
              <strong>Cliente:</strong> {nome}<br>
              <strong>Razão social:</strong> {cliente["razao_social"] or "-"}<br>
              <strong>CNPJ/CPF:</strong> {cliente["cnpj"]}<br>
              <strong>Data:</strong> {data_pedido}
            </p>
            <table style="width:100%;border-collapse:collapse;font-size:14px;">
              <thead>
                <tr style="background:#f3f4f6;color:#7f1d1d;text-align:left;">
                  <th style="padding:8px;border-bottom:2px solid #d52029;">Código</th>
                  <th style="padding:8px;border-bottom:2px solid #d52029;">Produto</th>
                  <th style="padding:8px;border-bottom:2px solid #d52029;text-align:center;">Qtd</th>
                </tr>
              </thead>
              <tbody>{''.join(linhas)}</tbody>
            </table>
          </div>
          <div style="background:#f3f4f6;padding:14px 24px;font-size:12px;color:#555;">
            Pedido enviado automaticamente pelo portal de reposição da Indústria de Máquinas Agrícolas Novo Horizonte.
          </div>
        </div>
      </body>
    </html>
    """
    assunto = f"Pedido de reposição - {nome} ({cliente['cnpj']})"
    return assunto, corpo


def _enviar_por_smtp(message):
    host = os.getenv("SMTP_HOST") or os.getenv("SMTP_SERVER")
    if not host:
        return False

    port = int(os.getenv("SMTP_PORT", "587"))
    user = os.getenv("SMTP_USER") or os.getenv("SMTP_USERNAME")
    password = os.getenv("SMTP_PASSWORD")
    use_tls = os.getenv("SMTP_USE_TLS", "true").lower() == "true"

    with smtplib.SMTP(host, port, timeout=20) as smtp:
        if use_tls:
            smtp.starttls()
        if user and password:
            smtp.login(user, password)
        smtp.send_message(message)
    return True


def _enviar_por_gmail(message):
    token_path = _gmail_token_path()
    if not token_path:
        return False

    creds = Credentials.from_authorized_user_file(
        str(token_path), ["https://www.googleapis.com/auth/gmail.send"]
    )
    service = build("gmail", "v1", credentials=creds)
    raw = base64.urlsafe_b64encode(message.as_bytes()).decode()
    service.users().messages().send(userId="me", body={"raw": raw}).execute()
    return True


def _enviar_email(assunto, corpo_html, email_copia=None):
    message = MIMEText(corpo_html, "html", "utf-8")
    destino = _email_destino()
    message["to"] = destino
    message["from"] = _email_origem()
    message["subject"] = assunto
    if email_copia:
        message["cc"] = email_copia
        message["reply-to"] = email_copia

    try:
        if _enviar_por_smtp(message):
            return {"canal": "smtp", "destino": destino, "copia": email_copia}
        if _enviar_por_gmail(message):
            return {"canal": "gmail", "destino": destino, "copia": email_copia}
    except RefreshError:
        current_app.logger.warning("Token do Gmail expirado ou invÃ¡lido para envio de pedidos.")
        return None
    return None


@email_pedido_bp.route("/api/pedido/enviar-email", methods=["POST"])
@email_pedido_bp.route("/enviar-pedido", methods=["POST"])
def enviar_pedido_email():
    data = request.get_json(silent=True) or {}
    cnpj = _limpar_cnpj(data.get("cnpj"))
    email_cliente = str(data.get("email_cliente", "")).strip().lower()
    dry_run = bool(data.get("dry_run"))

    if not cnpj:
        return jsonify({"success": False, "error": "Cliente não informado."}), 400

    if not _email_valido(email_cliente):
        return jsonify({"success": False, "error": "Informe um e-mail valido para receber a copia do pedido."}), 400

    conn = cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cliente = _buscar_cliente(cursor, cnpj)
        if not cliente:
            return jsonify({"success": False, "error": "Cliente não encontrado."}), 404

        itens = _buscar_itens(cursor, cnpj)
        if not itens:
            return jsonify({"success": False, "error": "Carrinho vazio."}), 400

        assunto, corpo_html = _montar_email(cliente, itens)
        if dry_run:
            return jsonify({
                "success": True,
                "message": f"Teste ok: pedido seria enviado para {_email_destino()} com copia para {email_cliente}.",
                "canal": "dry-run",
                "destino": _email_destino(),
                "copia": email_cliente,
            })

        envio = _enviar_email(assunto, corpo_html, email_cliente)
        if not envio:
            return jsonify({"success": False, "error": "Envio por e-mail não configurado no servidor."}), 503

        for _codigo, _descricao, _quantidade, item_id in itens:
            cursor.execute(
                """
                UPDATE J_CARRINHO_TEMP
                   SET JCT_STATUS = 'ENVIADO'
                 WHERE JCT_ID = :id
                """,
                {"id": item_id},
            )
        conn.commit()

        return jsonify({
            "success": True,
            "message": f"Pedido enviado para {envio['destino']} com copia para {email_cliente}.",
            "canal": envio["canal"],
            "destino": envio["destino"],
            "copia": envio["copia"],
        })

    except HttpError:
        current_app.logger.exception("Falha ao enviar pedido por Gmail")
        return jsonify({"success": False, "error": "Falha ao enviar o e-mail."}), 500
    except Exception:
        current_app.logger.exception("Falha ao enviar pedido por e-mail")
        return jsonify({"success": False, "error": "Não foi possível enviar o pedido por e-mail."}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()
