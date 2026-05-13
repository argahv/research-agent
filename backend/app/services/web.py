"""Web search and page fetch (web browsing lane)."""

from __future__ import annotations

import asyncio
import re
from datetime import UTC, datetime
from io import BytesIO
from urllib.parse import unquote, urlparse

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


MAX_PDF_PAGES = 48
MAX_TEXT_CHARS = 50_000


def _looks_like_pdf_bytes(body: bytes) -> bool:
    if len(body) < 5:
        return False
    if body[:5] == b"%PDF-" or body[:4] == b"%PDF":
        return True
    # Some servers omit magic; "%PDF" can appear slightly later in rare cases.
    head = body[:2048]
    return b"%PDF" in head


def _is_pdf_response(body: bytes, content_type_header: str, fetch_url: str) -> bool:
    ct_main = (content_type_header or "").split(";")[0].strip().lower()
    if ct_main == "application/pdf":
        return True
    path = urlparse(fetch_url).path.lower()
    if path.endswith(".pdf"):
        return True
    return _looks_like_pdf_bytes(body)


def _decode_html(body: bytes, content_type_header: str) -> str:
    charset_m = re.search(r"charset=([^;\s]+)", content_type_header or "", re.IGNORECASE)
    encodings: list[str] = []
    if charset_m:
        encodings.append(charset_m.group(1).strip("'\""))
    encodings.extend(["utf-8", "utf-8-sig", "iso-8859-1", "windows-1252"])
    tried: set[str] = set()
    for enc in encodings:
        if enc.lower() in tried:
            continue
        tried.add(enc.lower())
        try:
            return body.decode(enc)
        except (UnicodeDecodeError, LookupError):
            continue
    return body.decode("utf-8", errors="replace")


def _title_from_pdf_url(fetch_url: str) -> str | None:
    seg = urlparse(fetch_url).path.rstrip("/").split("/")[-1]
    seg = unquote(seg)
    if not seg:
        return None
    base = seg[:-4] if seg.lower().endswith(".pdf") else seg
    base = base.replace("-", " ").replace("_", " ").strip()
    return base[:220] if base else None


def _pdf_placeholder(fetch_url: str) -> str:
    return (
        "[PDF — no extractable text (scanned pages, DRM, or empty extract).]\n"
        f"Open the original link to read this document: {fetch_url}"
    )


def extract_pdf_plain_text(body: bytes, *, max_chars: int = MAX_TEXT_CHARS) -> str | None:
    """Decode PDF bytes to plain UTF-8 text (best-effort). Used by retrieval."""
    try:
        from pypdf import PdfReader
    except ImportError:
        return None
    try:
        reader = PdfReader(BytesIO(body), strict=False)
        parts: list[str] = []
        for page in reader.pages[:MAX_PDF_PAGES]:
            part = page.extract_text() or ""
            part = part.strip()
            if part:
                parts.append(part)
        merged = "\n\n".join(parts).strip()
        if not merged:
            return None
        return merged[:max_chars]
    except Exception:
        return None


def pdf_document_title(reader: object) -> str | None:
    """Best-effort title from PDF metadata (pypdf reader)."""
    md = getattr(reader, "metadata", None)
    if not md:
        return None
    raw = None
    if hasattr(md, "get"):
        raw = md.get("/Title") or md.get("/title")
    if raw is None:
        try:
            t = getattr(md, "title", None)
            raw = str(t).strip() if t else None
        except Exception:
            raw = None
    if not raw:
        return None
    s = str(raw).strip().strip("'\"")
    return s[:280] if s else None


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
            raw = r.content
            ctype = r.headers.get("content-type", "")

            if _is_pdf_response(raw, ctype, url):
                trace.append(
                    RetrievalAttempt(
                        step="fetch_page_pdf",
                        detail=f"bytes={len(raw)} url={url!r}",
                        ts_iso=datetime.now(tz=UTC).isoformat(),
                    )
                )
                try:
                    from pypdf import PdfReader
                except ImportError:
                    trace.append(
                        RetrievalAttempt(
                            step="fetch_page_pdf_missing_pypdf",
                            detail=url,
                            ts_iso=datetime.now(tz=UTC).isoformat(),
                        )
                    )
                    txt = _pdf_placeholder(url)
                    tit = _title_from_pdf_url(url)
                    return tit, txt[:MAX_TEXT_CHARS]

                try:
                    reader = PdfReader(BytesIO(raw), strict=False)
                    title = pdf_document_title(reader) or _title_from_pdf_url(url)
                    extracted = extract_pdf_plain_text(raw, max_chars=MAX_TEXT_CHARS)
                    if extracted is None or len(extracted.strip()) < 20:
                        trace.append(
                            RetrievalAttempt(
                                step="fetch_page_pdf_empty_extract",
                                detail=url,
                                ts_iso=datetime.now(tz=UTC).isoformat(),
                            )
                        )
                        extracted = _pdf_placeholder(url)
                    else:
                        trace.append(
                            RetrievalAttempt(
                                step="fetch_page_pdf_extracted",
                                detail=f"chars={len(extracted)}",
                                ts_iso=datetime.now(tz=UTC).isoformat(),
                            )
                        )
                    return title, extracted[:MAX_TEXT_CHARS]
                except Exception as exc:
                    trace.append(
                        RetrievalAttempt(
                            step="fetch_page_pdf_parse_error",
                            detail=f"{url} — {exc}",
                            ts_iso=datetime.now(tz=UTC).isoformat(),
                        )
                    )
                    tit = _title_from_pdf_url(url)
                    txt = _pdf_placeholder(url)
                    return tit, txt[:MAX_TEXT_CHARS]

            html_str = _decode_html(raw, ctype)
            title = None
            soup = BeautifulSoup(html_str, "html.parser")
            if soup.title and soup.title.string:
                title = soup.title.string.strip()
            text = _strip_text(html_str)[:MAX_TEXT_CHARS]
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
        # Drop obvious PDF/binary bleed-through if extraction ever slips.
        if "\ufffd" in c:
            bad_ratio = c.count("\ufffd") / max(len(c), 1)
            if bad_ratio > 0.02:
                continue
        lc = c.lower()
        if "endstream" in lc and "obj" in lc:
            continue
        if lc.startswith("[pdf ") and "open the original link" in lc:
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
