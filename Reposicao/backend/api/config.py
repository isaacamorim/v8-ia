# \backend\api\config.py
import os
import oracledb

try:
    oracledb.init_oracle_client(lib_dir=r"C:\app\nh_9\product\11.2.0\client_2\BIN")
except Exception:
    pass
class Config:
    DB_USER = os.getenv("DB_USER", "SYSALL")
    DB_PASSWORD = os.getenv("DB_PASSWORD", "LEGEND")
    DB_HOST = os.getenv("DB_HOST", "10.42.92.200")
    DB_PORT = os.getenv("DB_PORT", "1521")
    DB_SERVICE = os.getenv("DB_SERVICE", "ORCL")
    DSN = f"{DB_HOST}:{DB_PORT}/{DB_SERVICE}"

    SQLALCHEMY_DATABASE_URI = f"oracle+oracledb://{DB_USER}:{DB_PASSWORD}@{DSN}"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    # Configurar binds para múltiplos bancos
    SQLALCHEMY_BINDS = {
        'principal': SQLALCHEMY_DATABASE_URI,
        'temp': 'sqlite:///temp.db'  # Banco temporário
    }

    # Configurações do WhatsApp
    WHATSAPP_NUMBER = os.getenv("WHATSAPP_NUMBER", "55119989335816")

    # Chave secreta para sessões
    SECRET_KEY = os.getenv("SECRET_KEY", "segredo_dev")

    # flask-session
    SESSION_TYPE = "filesystem"
    SESSION_PERMANENT = False
    SESSION_FILE_DIR = "./.flask_session/"


def get_db_connection():
    """
    Retorna uma conexão Oracle usando as configurações da classe Config.
    """
    dsn = f"{Config.DB_HOST}:{Config.DB_PORT}/{Config.DB_SERVICE}"
    conn = oracledb.connect(
        user=Config.DB_USER, password=Config.DB_PASSWORD, dsn=dsn, encoding="UTF-8"
    )
    return conn
