from typing import List, Optional
from pydantic import BaseModel, Field


class Fonte(BaseModel):
    """Fonte citada no relatório de pesquisa."""
    titulo: Optional[str] = Field(default=None, description="Título da fonte ou documento")
    url: str = Field(..., description="URL ou referência da fonte")


class TarefaCreate(BaseModel):
    """Payload de entrada para criação de uma nova tarefa de pesquisa."""
    prompt: str = Field(
        ...,
        min_length=1,
        description="Instrução detalhada da pesquisa a ser realizada pelo Gemini Deep Research"
    )


class TarefaResponse(BaseModel):
    """Modelo de representação de uma tarefa no banco de dados."""
    id: str = Field(..., description="Identificador único (UUID4)")
    prompt: str = Field(..., description="Instrução enviada")
    status: str = Field(..., description="Estado atual: pendente, em_progresso, concluida, falha")
    markdown_relatorio: Optional[str] = Field(default=None, description="Relatório final em Markdown")
    fontes: Optional[List[Fonte]] = Field(default=None, description="Fontes citadas estruturadas")
    erro: Optional[str] = Field(default=None, description="Mensagem de erro em caso de falha")
    created_at: str = Field(..., description="Timestamp ISO-8601 UTC de criação")
    updated_at: str = Field(..., description="Timestamp ISO-8601 UTC da última atualização")


class ConcluirTarefaRequest(BaseModel):
    """Payload enviado pela extensão para registrar a conclusão do relatório."""
    id: str = Field(..., description="UUID da tarefa")
    markdown_relatorio: str = Field(
        ...,
        min_length=1,
        description="Conteúdo do relatório em Markdown"
    )
    fontes: Optional[List[Fonte]] = Field(
        default_factory=list,
        description="Lista de fontes citadas com titulo e url"
    )


class FalhaTarefaRequest(BaseModel):
    """Payload enviado pela extensão para registrar falha na execução."""
    id: str = Field(..., description="UUID da tarefa")
    erro: str = Field(..., min_length=1, description="Mensagem descritiva do erro")
    codigo: Optional[str] = Field(
        default="UNKNOWN_ERROR",
        description="Código do erro (ex: AUTH_REQUIRED, TIMEOUT, 503_LIMIT_REACHED)"
    )


class ProximaTarefaResponse(BaseModel):
    """Resposta ao buscar próxima tarefa pendente na fila."""
    tarefa: Optional[TarefaResponse] = Field(
        default=None,
        description="Próxima tarefa pendente ou null caso a fila esteja vazia"
    )
