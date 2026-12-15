from fastapi import FastAPI, HTTPException, Request
import mysql.connector
import numpy as np
import json

app = FastAPI()

# Database configuration (using Moodle credentials)
DB_CONFIG = {
    'host': 'localhost',
    'user': 'moodleuser',
    'password': 'Nik2906*#',
    'database': 'moodle'
}

# Helper para calcular distância euclidiana
def euclidean_distance(a, b):
    a = np.array(a)
    b = np.array(b)
    return np.linalg.norm(a - b)

@app.get("/")
def read_root():
    return {"message": "A3 Secretária Virtual API"}

@app.post("/api/auth/biometria")
async def verify_biometria(request: Request):
    data = await request.json()
    received_embedding = data.get("embedding")

    if not received_embedding:
        raise HTTPException(status_code=400, detail="Embedding não recebido")

    conn = mysql.connector.connect(**DB_CONFIG)
    cursor = conn.cursor(dictionary=True)

    # Busca rostos cadastrados (Assumindo uma tabela 'mdl_user_face' que precisaremos criar)
    # Se não existir a tabela, retornamos erro por enquanto
    try:
        cursor.execute("SELECT user_id, embedding FROM mdl_user_face")
        registered_faces = cursor.fetchall()
    except mysql.connector.Error:
        cursor.close()
        conn.close()
        raise HTTPException(status_code=500, detail="Tabela de biometria não encontrada. Execute a migração.")

    best_match = None
    min_dist = 0.6  # Threshold de aceitação

    for face in registered_faces:
        stored_embedding = json.loads(face['embedding'])
        dist = euclidean_distance(received_embedding, stored_embedding)

        if dist < min_dist:
            min_dist = dist
            best_match = face['user_id']

    cursor.close()
    conn.close()

    if best_match:
        return {"status": "success", "user_id": best_match}
    else:
        return {"status": "error", "message": "Rosto não reconhecido"}

@app.get("/api/conteudo/{query}")
def buscar_conteudo(query: str):
    return {"query": query, "result": "conteudo_encontrado"}
