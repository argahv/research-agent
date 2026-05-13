"""Web search and page fetch (web browsing lane)."""

from __future__ import annotations

import asyncio
import re
from datetime import UTC, datetime
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup

from app.core.config import get_settings
from app.schemas.evidence import Evidence, SourceRef
from app.schemas.plan import RetrievalAttempt


def _domain(url: str) -> str:
    try:
        return urlparse(url).netloc or url
    except Exception:
        return url


async def search_web(
    query: str,
    max_results: int,
    trace: list[RetrievalAttempt],
) -> list[str]:
    """Return top result URLs (DuckDuckGo HTML)."""
    settings = get_settings()
    trace.append(
        RetrievalAttempt(
            step="web_search",
            detail=f"query={query!r} max={max_results}",
            ts_iso=datetime.now(tz=UTC).isoformat(),
        )
    )
    try:
        from ddgs import DDGS

        def _ddg() -> list[dict]:
            with DDGS() as ddgs:
                return list(ddgs.text(query, max_results=max_results))

        results = await asyncio.to_thread(_ddg)
        urls = [r["href"] for r in results if r.get("href")]
        trace.append(
            RetrievalAttempt(
                step="web_search_result",
                detail=f"urls={len(urls)}",
                ts_iso=datetime.now(tz=UTC).isoformat(),
            )
        )
        return urls[:max_results]
    except Exception as exc:
        trace.append(
            RetrievalAttempt(
                step="web_search_fallback",
                detail=str(exc),
                ts_iso=datetime.now(tz=UTC).isoformat(),
            )
        )
        return []


def _strip_text(html: str) -> str:
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()
    text = soup.get_text(separator="\n")
    lines = [re.sub(r"\s+", " ", line).strip() for line in text.splitlines()]
    return "\n".join(line for line in lines if line)


async def fetch_page(
    url: str,
    trace: list[RetrievalAttempt],
) -> tuple[str | None, str | None]:
    """Fetch URL; return (title, plain_text)."""
    settings = get_settings()
    trace.append(
        RetrievalAttempt(
            step="fetch_page",
            detail=url,
            ts_iso=datetime.now(tz=UTC).isoformat(),
        )
    )
    try:
        async with httpx.AsyncClient(
            timeout=settings.request_timeout_s,
            follow_redirects=True,
            headers={
                "User-Agent": "ResearchAgent/0.1 (+https://localhost; research bot)",
            },
        ) as client:
            r = await client.get(url)
            r.raise_for_status()
            title = None
            ct = r.text
            soup = BeautifulSoup(ct, "html.parser")
            if soup.title and soup.title.string:
                title = soup.title.string.strip()
            text = _strip_text(ct)[:50_000]
            return title, text
    except Exception as exc:
        trace.append(
            RetrievalAttempt(
                step="fetch_page_error",
                detail=f"{url} — {exc}",
                ts_iso=datetime.now(tz=UTC).isoformat(),
            )
        )
        return None, None


def naive_extract_facts(
    page_text: str,
    source: SourceRef,
    max_facts: int = 8,
) -> list[Evidence]:
    """Deterministic extraction when LLM unavailable — sentences as facts."""
    sentences = re.split(r"(?<=[.!?])\s+", page_text.replace("\n", " "))
    out: list[Evidence] = []
    for chunk in sentences:
        c = chunk.strip()
        if len(c) < 40:
            continue
        if len(c) > 400:
            c = c[:397] + "..."
        out.append(
            Evidence(
                fact=c,
                quote=c[:200],
                source=source,
                confidence=0.45,
            )
        )
        if len(out) >= max_facts:
            break
    return out
