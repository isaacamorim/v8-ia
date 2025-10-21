# /backend/config/db_config.py
import os
import oracledb as cx_Oracle
import logging

# Configurações do banco de dados
DB_USER = os.getenv("DB_USER", "HORIZONTE")
DB_PASS = os.getenv("DB_PASS", "LARANJA")
DB_HOST = os.getenv("DB_HOST", "10.42.92.200")
DB_PORT = os.getenv("DB_PORT", "1521")
DB_SERVICE = os.getenv("DB_SERVICE", "ORCL")


def get_db_connection():
    """Estabelece e retorna uma conexão com o banco de dados Oracle."""
    try:
        dsn = f"{DB_HOST}:{DB_PORT}/{DB_SERVICE}"
        logging.debug(f"Tentando conectar ao Oracle: {DB_USER}@{dsn}")

        # Tenta conexão sem encoding primeiro (modo thin)
        try:
            connection = cx_Oracle.connect(user=DB_USER, password=DB_PASS, dsn=dsn)
        except TypeError:
            # Se falhar, tenta com encoding (modo thick)
            connection = cx_Oracle.connect(
                user=DB_USER, password=DB_PASS, dsn=dsn, encoding="UTF-8"
            )

        logging.info("Conexão com o Oracle estabelecida com sucesso.")
        return connection

    except cx_Oracle.Error as e:
        logging.error(f"Erro ao conectar ao Oracle Database: {e}")
        # ... (mantenha o tratamento de erro original)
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
