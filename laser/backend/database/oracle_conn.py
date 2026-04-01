# backend/database/oracle_conn.py
import os
import oracledb as cx_Oracle
import logging

# Configurações do banco de dados
DB_USER = os.getenv("DB_USER", "SYSALL")
DB_PASS = os.getenv("DB_PASS", "LEGEND")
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
    try:
        logging.debug(
            f"Tentando conectar ao Oracle: {DB_USER}@{DB_HOST}:{DB_PORT}/{DB_SERVICE}"
        )

        dsn = cx_Oracle.makedsn(DB_HOST, int(DB_PORT), service_name=DB_SERVICE)
        connection = cx_Oracle.connect(user=DB_USER, password=DB_PASS, dsn=dsn)

        logging.info("Conexão com o Oracle estabelecida com sucesso.")
        return connection

    except cx_Oracle.Error as e:
        logging.error(f"Erro ao conectar ao Oracle Database: {e}")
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
