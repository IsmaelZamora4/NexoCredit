import pytest

TEST_INTERNAL_TOKEN = "test-internal-token-" + "x" * 32


@pytest.fixture(autouse=True)
def financial_api_token(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("FINANCIAL_API_TOKEN", TEST_INTERNAL_TOKEN)
