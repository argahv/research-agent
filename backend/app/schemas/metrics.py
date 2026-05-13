"""Run metrics and budgets (admin observability)."""

from pydantic import BaseModel, Field


class RunMetrics(BaseModel):
    """Cost/latency/token signals per research run."""

    run_id: str
    latency_ms_total: float = 0.0
    tokens_prompt: int = 0
    tokens_completion: int = 0
    estimated_cost_usd: float = 0.0
    subquestions_used: int = 0
    pages_fetched: int = 0
    low_confidence: bool = False
    eval_flags: list[str] = Field(default_factory=list)


class BudgetStatus(BaseModel):
    """Per-run limits vs actuals."""

    max_subquestions: int
    max_pages: int
    max_tool_tokens: int
    subquestions_used: int = 0
    pages_fetched: int = 0
    tokens_used_estimate: int = 0
