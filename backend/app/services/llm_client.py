"""Shared OpenRouter-backed chat model (OpenAI-compatible SDK)."""

from __future__ import annotations

from langchain_openai import ChatOpenAI

from app.core.config import Settings


def chat_model(settings: Settings) -> ChatOpenAI:
    """Chat completions via OpenRouter."""
    if not settings.openrouter_api_key:
        raise RuntimeError("OPENROUTER_API_KEY is required when LLM is enabled.")

    headers: dict[str, str] = {"X-Title": settings.openrouter_app_title}
    if settings.openrouter_http_referer:
        headers["HTTP-Referer"] = settings.openrouter_http_referer

    return ChatOpenAI(
        model=settings.openrouter_model,
        api_key=settings.openrouter_api_key,
        base_url=settings.openrouter_base_url,
        temperature=0.2,
        default_headers=headers,
    )
