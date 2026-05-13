"""Domain enums for templates and coverage."""

from enum import StrEnum


class UncertaintyLevel(StrEnum):
    """Per-section evidence strength (plan section 3)."""

    SUPPORTED = "supported"
    THIN_EVIDENCE = "thin_evidence"
    NOT_FOUND = "not_found"
    STALE = "stale"


class SectionExportFormat(StrEnum):
    MARKDOWN = "markdown"
    JSON = "json"
