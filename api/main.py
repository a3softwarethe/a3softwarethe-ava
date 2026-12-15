from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
import mysql.connector
import json
import math

app = FastAPI(title="A3 Secretária Virtual API")

# Habilitar CORS para requisições do frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configuração do banco de dados (credenciais do Moodle)
DB_CONFIG = {
    'host': 'localhost',
    'user': 'moodleuser',
    'password': 'Nik2906*#',
    'database': 'moodle'
}

def get_db_connection():
    return mysql.connector.connect(**DB_CONFIG)

def init_db():
    """Garante que a tabela de biometria exista no banco de dados automaticamente."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS mdl_user_face (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,
                user_id BIGINT NOT NULL,
                embedding LONGTEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_user_id (user_id),
                UNIQUE KEY unique_user_face (user_id),
                CONSTRAINT fk_user_face_user FOREIGN KEY (user_id) REFERENCES mdl_user(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
        """)
        conn.commit()
        cursor.close()
        conn.close()
        print("Tabela 'mdl_user_face' verificada/criada com sucesso.")
    except Exception as e:
        print(f"Aviso na inicialização do banco: {e}")

# Executa a verificação/criação da tabela na inicialização da API
@app.on_event("startup")
def startup_event():
    init_db()

def calculate_distance(a, b):
    """Calcula a distância euclidiana entre dois vetores de 128 dimensões."""
    try:
        return math.dist(a, b)
    except Exception:
        return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))

@app.get("/")
def read_root():
    return {"message": "A3 Secretária Virtual API", "status": "online"}

@app.post("/api/admin/init-db")
def trigger_init_db():
    """Endpoint administrativo para criar/verificar as tabelas necessárias."""
    init_db()
    return {"status": "success", "message": "Tabela mdl_user_face verificada com sucesso"}

@app.post("/api/auth/cadastrar")
async def cadastrar_rosto(request: Request):
    """
    Cadastra ou atualiza o rosto de um aluno.
    Aceita username ou e-mail no campo 'identifier' e o vetor 'embedding'.
    """
    data = await request.json()
    identifier = data.get("identifier", "").strip()
    embedding = data.get("embedding")

    if not identifier:
        raise HTTPException(status_code=400, detail="Informe o usuário ou e-mail do aluno.")

    if not embedding or not isinstance(embedding, list) or len(embedding) < 128:
        raise HTTPException(status_code=400, detail="Vetor de biometria facial inválido.")

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        # Busca o usuário no Moodle por username ou email
        cursor.execute(
            "SELECT id, username, firstname, lastname, email FROM mdl_user WHERE (username = %s OR email = %s) AND deleted = 0 LIMIT 1",
            (identifier.lower(), identifier.lower())
        )
        user = cursor.fetchone()

        if not user:
            raise HTTPException(status_code=404, detail="Usuário não encontrado no AVA. Verifique o usuário ou e-mail digitado.")

        user_id = user["id"]
        embedding_json = json.dumps(embedding)

        # Insere ou atualiza o vetor facial
        sql = """
            INSERT INTO mdl_user_face (user_id, embedding)
            VALUES (%s, %s)
            ON DUPLICATE KEY UPDATE
                embedding = VALUES(embedding),
                updated_at = CURRENT_TIMESTAMP
        """
        cursor.execute(sql, (user_id, embedding_json))
        conn.commit()

        nome_completo = f"{user['firstname']} {user['lastname']}".strip()
        return {
            "status": "success",
            "message": f"Biometria facial cadastrada com sucesso para {nome_completo}!",
            "user": {
                "id": user_id,
                "username": user["username"],
                "name": nome_completo
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=500, detail=f"Erro ao salvar biometria: {str(e)}")
    finally:
        cursor.close()
        conn.close()

@app.post("/api/auth/biometria")
async def verify_biometria(request: Request):
    """
    Verifica o rosto do aluno comparando o embedding recebido com a base de dados.
    """
    data = await request.json()
    received_embedding = data.get("embedding")

    if not received_embedding or not isinstance(received_embedding, list):
        raise HTTPException(status_code=400, detail="Embedding não recebido ou inválido.")

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT f.user_id, f.embedding, u.username, u.firstname, u.lastname, u.email
            FROM mdl_user_face f
            INNER JOIN mdl_user u ON f.user_id = u.id
            WHERE u.deleted = 0
        """)
        registered_faces = cursor.fetchall()
    except mysql.connector.Error as err:
        cursor.close()
        conn.close()
        raise HTTPException(status_code=500, detail=f"Erro ao acessar tabela de biometria: {err}")

    best_match = None
    min_dist = 0.55  # Threshold de aceitação do face-api.js (< 0.55 indica a mesma pessoa)

    for face in registered_faces:
        try:
            stored_embedding = json.loads(face['embedding'])
            dist = calculate_distance(received_embedding, stored_embedding)

            if dist < min_dist:
                min_dist = dist
                best_match = face
        except Exception:
            continue

    cursor.close()
    conn.close()

    if best_match:
        nome_completo = f"{best_match['firstname']} {best_match['lastname']}".strip()
        return {
            "status": "success",
            "user_id": best_match["user_id"],
            "username": best_match["username"],
            "name": nome_completo,
            "distance": round(min_dist, 4)
        }
    else:
        return {"status": "error", "message": "Rosto não reconhecido. Certifique-se de ter boa iluminação ou cadastre seu rosto primeiro."}

@app.get("/api/conteudo/{query}")
def buscar_conteudo(query: str):
    return {"query": query, "result": "conteudo_encontrado"}
