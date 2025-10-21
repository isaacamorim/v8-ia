# backend/database/oracle_conn.py
import os
import oracledb as cx_Oracle
import logging

# Configurações do banco de dados
DB_USER = os.getenv("DB_USER", "HORIZONTE")
DB_PASS = os.getenv("DB_PASS", "LARANJA")
DB_HOST = os.getenv("DB_HOST", "10.42.92.200")
DB_PORT = os.getenv("DB_PORT", "1521")
DB_SERVICE = os.getenv("DB_SERVICE", "ORCL")

# Detecta se o Oracle Client (modo thick) está disponível
try:
    cx_Oracle.init_oracle_client()
    THICK_MODE = True
    logging.info("Modo thick ativado (Oracle Client encontrado).")
except cx_Oracle.DatabaseError:
    THICK_MODE = False
    logging.info("Oracle Client não encontrado, usando modo thin.")


def get_db_connection():
    """Estabelece e retorna uma conexão com o banco de dados Oracle."""
    try:
        logging.debug(
            f"Tentando conectar ao Oracle: {DB_USER}@{DB_HOST}:{DB_PORT}/{DB_SERVICE}"
        )

        if THICK_MODE:
            # Modo thick: suporta encoding
            dsn = cx_Oracle.makedsn(DB_HOST, int(DB_PORT), service_name=DB_SERVICE)
            connection = cx_Oracle.connect(
                user=DB_USER,
                password=DB_PASS,
                dsn=dsn,
                encoding="UTF-8",
                nencoding="UTF-8",
            )
        else:
            # Modo thin: não suporta parâmetros encoding
            dsn = f"{DB_HOST}:{DB_PORT}/{DB_SERVICE}"
            connection = cx_Oracle.connect(user=DB_USER, password=DB_PASS, dsn=dsn)

        logging.info("Conexão com o Oracle estabelecida com sucesso.")
        return connection

    except cx_Oracle.Error as e:
        logging.error(f"Erro ao conectar ao Oracle Database: {e}")
        (error_obj,) = e.args
        logging.error(f"Oracle Error Code: {error_obj.code}")
        logging.error(f"Oracle Error Message: {error_obj.message}")

        if error_obj.code == 12541:  # TNS:no listener
            logging.error(
                "Verifique se o listener do Oracle está em execução no host e porta especificados."
            )
        elif (
            error_obj.code == 12514
        ):  # TNS:listener does not currently know of service requested
            logging.error("Verifique se o SERVICE_NAME está correto.")
        elif (
            error_obj.code == 1017
        ):  # ORA-01017: invalid username/password; logon denied
            logging.error("Usuário ou senha inválidos.")

        raise


# Teste da conexão
if __name__ == "__main__":
    logging.basicConfig(level=logging.DEBUG)
    try:
        conn = get_db_connection()
        if conn:
            print("Conexão bem-sucedida!")
            conn.close()
    except Exception as e:
        print(f"Falha na conexão principal: {e}")
