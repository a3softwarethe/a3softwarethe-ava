# Projeto: Secretária Virtual A3 Software

Este projeto implementa uma secretária virtual interativa com login biométrico (facial) e integração com o Moodle AVA.

## Arquitetura
- **Frontend (PWA):** Interface Web usando Three.js para o avatar e Face-api.js para detecção facial no lado do cliente.
- **Backend (API):** FastAPI (Python) para gerenciamento de biometria e consulta de dados no banco de dados do Moodle.
- **Servidor:** Apache atuando como proxy reverso para o FastAPI.

## Estrutura
- `/secretaria.html`: Interface do usuário.
- `/api/`: Backend Python.
- `/manifest.json`: Configuração PWA.

## Requisitos
- Python 3.10+
- MySQL/MariaDB
- Moodle 4.3+

## Como rodar
1. Instale as dependências na pasta `/api`: `pip install -r requirements.txt`.
2. Configure o Proxy Reverso no Apache conforme documentação interna.
3. Inicie o servidor: `uvicorn main:app --port 8000`.
