from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from backend.app import config
from backend.app.database import init_db
from backend.app.models import TarefaCreate, TarefaResponse
from backend.app.services import criar_tarefa, obter_tarefa_por_id


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Gerencia ciclo de vida da aplicação FastAPI: inicializa banco no startup."""
    await init_db(config.DB_PATH)
    yield


app = FastAPI(
    title="Gemini Web Deep Research Bridge API",
    description="Ponte REST assíncrona entre clientes locais e a interface do Gemini Deep Research",
    version="1.0.0",
    lifespan=lifespan,
)

# Configuração de CORS permissivo para permitir origens localhost e chrome-extension://*
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["Monitoramento"])
async def health_check():
    """Verificação básica de integridade da API."""
    return {"status": "ok"}


@app.post(
    "/tarefas",
    response_model=TarefaResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Tarefas"],
)
async def endpoint_criar_tarefa(payload: TarefaCreate):
    """Enfileira uma nova tarefa de pesquisa para o Gemini Deep Research."""
    tarefa = await criar_tarefa(config.DB_PATH, payload.prompt)
    return tarefa


@app.get(
    "/tarefas/{id}",
    response_model=TarefaResponse,
    tags=["Tarefas"],
)
async def endpoint_obter_tarefa(id: str):
    """Consulta os detalhes, status e relatório final de uma tarefa pelo ID."""
    tarefa = await obter_tarefa_por_id(config.DB_PATH, id)
    if not tarefa:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tarefa não encontrada",
        )
    return tarefa
