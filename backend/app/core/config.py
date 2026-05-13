"""Application settings."""

from functools import lru_cache

from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",
        env_ignore_empty=True,
    )

    database_url: str = "sqlite+aiosqlite:///./data/research.db"

    # LLM via OpenRouter (OpenAI-compatible HTTP API)
    openrouter_api_key: str | None = None
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    openrouter_model: str = "openai/gpt-4o-mini"
    openrouter_http_referer: str | None = None
    openrouter_app_title: str = "research-agent"

    # Embeddings (same OpenRouter-compatible endpoint unless you override base URL elsewhere)
    embedding_model: str = Field(
        default="openai/text-embedding-3-small",
        validation_alias=AliasChoices("OPENAI_EMBEDDING_MODEL", "EMBEDDING_MODEL"),
    )
    vector_dim: int = Field(default=1536, validation_alias="VECTOR_DIM")

    stub_llm: bool = False
    max_subquestions: int = 8
    max_pages_fetched: int = 5
    max_retrieval_concurrency: int = Field(
        default=6,
        ge=1,
        le=64,
        description="Max concurrent search/fetch operations across retrieval branches (semaphore).",
    )
    max_tool_tokens_budget: int = 120_000
    request_timeout_s: float = 30.0

    def llm_available(self) -> bool:
        return bool(self.openrouter_api_key) and not self.stub_llm


@lru_cache
def get_settings() -> Settings:
    return Settings()
