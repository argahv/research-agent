"""Unit tests for PDF sniffing, extraction, and fetch_page PDF error handling."""

from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.services import web as web_mod


@pytest.mark.parametrize(
    ("body", "ctype", "fetch_url", "expected"),
    [
        (b"%PDF-1.4\n%EOF", "application/octet-stream", "https://example.com/x", True),
        (b"not magic", "application/pdf", "https://example.com/x", True),
        (b"not magic", "application/pdf; charset=binary", "https://example.com/x", True),
        (b"not magic", "text/html", "https://example.com/report.pdf", True),
        (b"not magic", "text/html", "https://example.com/page", False),
        (b"", "application/pdf", "https://example.com/noext", True),
    ],
)
def test_is_pdf_response(
    body: bytes, ctype: str, fetch_url: str, expected: bool
) -> None:
    assert web_mod._is_pdf_response(body, ctype, fetch_url) is expected


def test_extract_pdf_plain_text_none_when_pdfreader_raises(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import pypdf

    def _boom(*_a: object, **_k: object) -> None:
        raise ValueError("corrupt")

    monkeypatch.setattr(pypdf, "PdfReader", _boom)
    assert web_mod.extract_pdf_plain_text(b"%PDF-1.4\n") is None


@pytest.mark.asyncio
async def test_fetch_page_pdf_parse_error_returns_placeholder(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import pypdf

    def _boom(*_a: object, **_k: object) -> None:
        raise RuntimeError("pdf parse failed")

    monkeypatch.setattr(pypdf, "PdfReader", _boom)

    mock_resp = MagicMock()
    mock_resp.content = b"%PDF-1.4\n"
    mock_resp.headers = {"content-type": "application/pdf"}
    mock_resp.raise_for_status = MagicMock(return_value=None)

    instance = MagicMock()
    instance.get = AsyncMock(return_value=mock_resp)
    cm = MagicMock()
    cm.__aenter__ = AsyncMock(return_value=instance)
    cm.__aexit__ = AsyncMock(return_value=None)

    trace: list = []
    url = "https://example.com/My_Report-File.pdf"
    with patch.object(web_mod.httpx, "AsyncClient", return_value=cm):
        title, text = await web_mod.fetch_page(url, trace)

    assert title == "My Report File"
    assert text is not None
    assert web_mod._pdf_placeholder(url)[: web_mod.MAX_TEXT_CHARS] == text
    steps = [t.step for t in trace]
    assert "fetch_page_pdf_parse_error" in steps


@pytest.mark.asyncio
async def test_fetch_page_pdf_empty_extract_uses_placeholder(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """No extractable text: empty pages -> empty_extract step and placeholder body."""
    import pypdf

    class _EmptyReader:
        metadata = None

        @property
        def pages(self) -> list[object]:
            class _P:
                def extract_text(self) -> str:
                    return ""

            return [_P(), _P()]

    monkeypatch.setattr(pypdf, "PdfReader", lambda *_a, **_k: _EmptyReader())

    mock_resp = MagicMock()
    mock_resp.content = b"%PDF-1.4 minimal"
    mock_resp.headers = {"content-type": "application/pdf"}
    mock_resp.raise_for_status = MagicMock(return_value=None)

    instance = MagicMock()
    instance.get = AsyncMock(return_value=mock_resp)
    cm = MagicMock()
    cm.__aenter__ = AsyncMock(return_value=instance)
    cm.__aexit__ = AsyncMock(return_value=None)

    trace = []
    url = "https://example.com/paper.pdf"
    with patch.object(web_mod.httpx, "AsyncClient", return_value=cm):
        title, text = await web_mod.fetch_page(url, trace)

    assert title == "paper"
    assert text == web_mod._pdf_placeholder(url)[: web_mod.MAX_TEXT_CHARS]
    steps = [t.step for t in trace]
    assert "fetch_page_pdf_empty_extract" in steps
