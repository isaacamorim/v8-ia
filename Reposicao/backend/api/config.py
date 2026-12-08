# \backend\api\config.py
import os
from pathlib import Path
import oracledb
from dotenv import load_dotenv

# O .env é local e não é versionado: mantém as credenciais fora do código.
load_dotenv(Path(__file__).resolve().parents[2] / ".env")

ORACLE_CLIENT_DIR = os.getenv(
    "ORACLE_CLIENT_DIR", r"C:\app\nh_9\product\11.2.0\client_2\BIN"
)
oracledb.init_oracle_client(lib_dir=ORACLE_CLIENT_DIR)
class Config:
    DB_USER = os.getenv("DB_USER", "SYSALL")
    # Compatível com o nome usado no .env existente; nunca embute senha no código.
    DB_PASSWORD = os.getenv("DB_PASSWORD") or os.getenv("DB_PASS")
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
    SECRET_KEY = os.getenv("SECRET_KEY") or os.urandom(32)

    # flask-session
    SESSION_TYPE = "filesystem"
    SESSION_PERMANENT = False
    SESSION_FILE_DIR = "./.flask_session/"
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    SESSION_COOKIE_SECURE = os.getenv("SESSION_COOKIE_SECURE", "false").lower() == "true"
    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "https://nh.ind.br,http://localhost:5500,http://127.0.0.1:5500,http://localhost:5502,http://127.0.0.1:5502,http://10.42.92.77",
        ).split(",")
        if origin.strip()
    ]


def get_db_connection():
    """
    Retorna uma conexão Oracle usando as configurações da classe Config.
    """
    if not Config.DB_PASSWORD:
        raise RuntimeError("DB_PASSWORD (ou DB_PASS) não configurada")
    dsn = f"{Config.DB_HOST}:{Config.DB_PORT}/{Config.DB_SERVICE}"
    conn = oracledb.connect(
        user=Config.DB_USER, password=Config.DB_PASSWORD, dsn=dsn
    )
    return conn
