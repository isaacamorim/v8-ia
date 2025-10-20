from flask import Flask, jsonify
from .extensions import db, bcrypt, session_ext
from .config import Config, get_db_connection  # Adicione get_db_connection aqui
from flask_cors import CORS


def create_app():
    app = Flask(__name__)
    CORS(app)
    app.config.from_object(Config)

    # Inicializar extensões
    db.init_app(app)
    bcrypt.init_app(app)
    session_ext.init_app(app)

    # Configurar CORS
    CORS(
        app,
        resources={r"/api/*": {"origins": "http://127.0.0.1:5500"}},
        supports_credentials=True,
        allow_headers=["Content-Type", "Authorization"],
    )

    # Registrar blueprints
    from .routes import auth_bp, produtos_bp, carrinho_bp, whatsapp_bp
    from .routes.cnpj_verification import cnpj_bp
    from .pedidos_email import email_pedido_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(produtos_bp, url_prefix="/api/produtos")
    app.register_blueprint(carrinho_bp, url_prefix="/api/carrinho")
    app.register_blueprint(whatsapp_bp, url_prefix="/api/pedido")
    app.register_blueprint(cnpj_bp, url_prefix="/api/cnpj")
    app.register_blueprint(email_pedido_bp)

    # Adicione a rota de teste DENTRO da função create_app
    @app.route("/teste_select")
    def teste_select():
        try:
            conn = get_db_connection()
            cur = conn.cursor()
            cur.execute("SELECT 1 FROM DUAL")
            result = cur.fetchone()
            cur.close()
            conn.close()
            return jsonify({"status": "ok", "mensagem": f"SELECT 1 retornou {result}"})
        except Exception as e:
            return jsonify({"status": "erro", "mensagem": str(e)})

    return app

if __name__ == "__main__":
    app = create_app()
    app.run(debug=True)
