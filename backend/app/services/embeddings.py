"""Embeddings via OpenRouter's OpenAI-compatible endpoint (vector lane / future RAG)."""

from __future__ import annotations

from langchain_openai import OpenAIEmbeddings

from app.core.config import Settings


def embedding_model(settings: Settings) -> OpenAIEmbeddings:
    """Same API key + base URL as chat; model id must be supported by your provider."""
    if not settings.openrouter_api_key:
        raise RuntimeError("OPENROUTER_API_KEY is required for embeddings.")
    return OpenAIEmbeddings(
        model=settings.embedding_model,
        api_key=settings.openrouter_api_key,
        base_url=settings.openrouter_base_url,
    )
