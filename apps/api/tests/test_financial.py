from datetime import date
from datetime import datetime
from decimal import Decimal

import pytest

from app.financial import (
    Rate,
    RateKind,
    allocate_full_payment,
    effective_annual_rate,
    effective_rate_for_days,
    financial_days,
    installment_schedule,
    money,
    month_end_quote,
    moratory_interest,
)

TEST_INTERNAL_TOKEN = "test-internal-token-" + "x" * 32


def authenticated_client():
    from fastapi.testclient import TestClient
    from app.main import app

    return TestClient(app, headers={"x-internal-token": TEST_INTERNAL_TOKEN})


def test_nominal_annual_12_percent_monthly_converts_to_effective_annual() -> None:
    # Independent identity: (1 + 0.12 / 12)^12 - 1 = 0.1268250301319697...
    rate = Rate(RateKind.NOMINAL, Decimal("0.12"), 12)
    assert effective_annual_rate(rate).quantize(Decimal("0.0000000001")) == Decimal("0.1268250301")


def test_effective_annual_12_percent_accrues_11_360_days() -> None:
    # Independent formula: (1 + .12)^(11/360) - 1, then 1000 * factor, half-up cents.
    rate = Rate(RateKind.EFFECTIVE, Decimal("0.12"), 1)
    interest = money(Decimal("1000") * effective_rate_for_days(rate, 11))
    assert interest == Decimal("3.47")


def test_month_end_quote_before_cutoff_uses_compensatory_interest_through_due_date() -> None:
    # Synthetic reference: 1000.00 at 12% effective annual, 11/360 day interval.
    quote = month_end_quote(
        Decimal("1000"), datetime.fromisoformat("2026-09-15T10:00:00-05:00"), 20, 26,
        Rate(RateKind.EFFECTIVE, Decimal("0.12"), 1),
    )
    assert quote.cutoff_date == date(2026, 9, 20)
    assert quote.due_date == date(2026, 9, 26)
    assert quote.financing_days == 11
    assert quote.compensatory_interest == Decimal("3.47")
    assert quote.amount_due == Decimal("1003.47")


def test_installment_schedule_capitalizes_grace_before_french_annuity() -> None:
    # Synthetic case, not a professor-provided solution:
    # P=1000, effective annual rate=12%, grace=11/360 years.
    # Independent calculation gives adjusted principal 1003.47 and monthly effective
    # rate (1.12)^(1/12)-1; rounded level payment is 340.86.
    grace, adjusted, rows = installment_schedule(
        Decimal("1000"), date(2026, 9, 15), date(2026, 10, 26), 3, 11,
        Rate(RateKind.EFFECTIVE, Decimal("0.12"), 1),
    )
    assert grace == Decimal("3.47")
    assert adjusted == Decimal("1003.47")
    assert [row.due_date for row in rows] == [date(2026, 10, 26), date(2026, 11, 26), date(2026, 12, 26)]
    assert rows[0].payment == Decimal("340.86")
    assert rows[-1].closing_balance == Decimal("0.00")


def test_zero_rate_french_schedule_splits_principal_and_closes() -> None:
    _, _, rows = installment_schedule(
        Decimal("100"), date(2026, 9, 15), date(2026, 10, 26), 3, 11,
        Rate(RateKind.EFFECTIVE, Decimal("0"), 1),
    )
    assert [row.payment for row in rows] == [Decimal("33.33"), Decimal("33.33"), Decimal("33.34")]
    assert rows[-1].closing_balance == Decimal("0.00")


def test_late_interest_uses_total_overdue_and_360_day_basis() -> None:
    # Synthetic case: 1000 overdue, annual effective 36%, one commercial day.
    days, interest = moratory_interest(
        Decimal("1000"), date(2026, 9, 26), date(2026, 9, 27),
        Rate(RateKind.EFFECTIVE, Decimal("0.36"), 1),
    )
    assert days == 1
    assert interest == Decimal("0.85")


def test_payment_waterfall_is_moratory_then_compensatory_then_principal() -> None:
    assert allocate_full_payment(Decimal("118"), Decimal("8"), Decimal("10"), Decimal("100")) == (
        Decimal("8.00"), Decimal("10.00"), Decimal("100.00")
    )


@pytest.mark.parametrize("amount", ["117.99", "118.01"])
def test_payment_rejects_partial_and_excess(amount: str) -> None:
    with pytest.raises(ValueError, match="No se admiten pagos parciales"):
        allocate_full_payment(Decimal(amount), Decimal("8"), Decimal("10"), Decimal("100"))


def test_rejects_non_finite_amount_and_unzoned_purchase_at_api_boundary() -> None:
    client = authenticated_client()
    response = client.post("/credit/month-end", json={
        "principal": "NaN", "purchase_at": "2026-09-15T12:00:00", "cutoff_day": 20,
        "payment_day": 26, "rate": {"rate_type": "effective", "value": "0.12", "periods_per_year": 1},
    })
    assert response.status_code == 422


def test_commercial_calendar_case_generates_due_dates_from_cutoff() -> None:
    response = authenticated_client().post("/sales/preview", json={
        "mode": "installments", "currency": "PEN", "purchase_at": "2026-09-15T10:00:00-05:00",
        "cutoff_day": 20, "payment_day": 26,
        "rate": {"rate_type": "effective", "value": "0.12", "periods_per_year": 1},
        "items": [{"catalog_item_id": "item-1", "name": "Caso sintético", "quantity": "1",
                   "cash_unit_price": "1000", "credit_unit_price": "1000"}],
        "installments": 3, "max_installments": 3,
    })
    assert response.status_code == 200
    assert [row["due_date"] for row in response.json()["obligations"]] == [
        "2026-10-26", "2026-11-26", "2026-12-26"
    ]


def test_batched_moratory_preserves_per_obligation_rounding() -> None:
    response = authenticated_client().post('/obligations/moratory/batch', json={
        'paid_at': '2026-09-27',
        'rate': {'rate_type': 'effective', 'value': '0.36', 'periods_per_year': 1},
        'obligations': [
            {'obligation_id': 'a', 'overdue_total': '1000.00', 'due_date': '2026-09-26'},
            {'obligation_id': 'b', 'overdue_total': '1000.00', 'due_date': '2026-09-26'},
        ],
    })
    assert response.status_code == 200
    assert [row['moratory_interest'] for row in response.json()['obligations']] == ['0.85', '0.85']


def test_month_end_purchase_after_cutoff_moves_to_next_cycle() -> None:
    response = authenticated_client().post("/sales/preview", json={
        "mode": "month_end", "currency": "PEN", "purchase_at": "2026-09-21T10:00:00-05:00",
        "cutoff_day": 20, "payment_day": 26,
        "rate": {"rate_type": "effective", "value": "0", "periods_per_year": 1},
        "items": [{"catalog_item_id": "item-1", "name": "Caso sintético", "quantity": "1",
                   "cash_unit_price": "100", "credit_unit_price": "100"}],
        "installments": 1, "max_installments": 12,
    })
    assert response.status_code == 200
    assert response.json()["cutoff_date"] == "2026-10-20"
    assert response.json()["obligations"][0]["due_date"] == "2026-10-26"


def test_sale_preview_rejects_missing_or_exceeded_agreed_installment_limit() -> None:
    payload = {
        "mode": "installments", "currency": "PEN", "purchase_at": "2026-09-15T10:00:00-05:00",
        "cutoff_day": 20, "payment_day": 26,
        "rate": {"rate_type": "effective", "value": "0.12", "periods_per_year": 1},
        "items": [{"catalog_item_id": "item-1", "name": "Caso sintético", "quantity": "1",
                   "cash_unit_price": "100", "credit_unit_price": "100"}],
        "installments": 3,
    }
    assert authenticated_client().post("/sales/preview", json=payload).status_code == 422
    payload["max_installments"] = 2
    assert authenticated_client().post("/sales/preview", json=payload).status_code == 422


def test_operation_irr_uses_360_day_effective_annual_basis() -> None:
    response = authenticated_client().post('/analytics/irr', json={
        'sales': [{
            'sale_id': 'sale-irr-test', 'purchase_date': '2026-01-01', 'principal': '1000.00',
            'receipts': [{'due_date': '2027-01-01', 'amount': '1100.00'}],
        }],
    })
    assert response.status_code == 200
    assert response.json()['sales'][0]['annual_effective_irr'] == '0.100000000'


def test_operation_irr_rejects_receipts_before_purchase() -> None:
    response = authenticated_client().post('/analytics/irr', json={
        'sales': [{
            'sale_id': 'sale-irr-invalid', 'purchase_date': '2026-01-02', 'principal': '1000',
            'receipts': [{'due_date': '2026-01-01', 'amount': '100'}],
        }],
    })
    assert response.status_code == 422


def test_thirty_360_uses_us_february_end_adjustment() -> None:
    assert financial_days(date(2026, 2, 28), date(2026, 3, 30)) == 30
    assert financial_days(date(2026, 1, 31), date(2026, 2, 28)) == 28


def test_financial_api_requires_internal_token_but_keeps_health_public(monkeypatch: pytest.MonkeyPatch) -> None:
    from fastapi.testclient import TestClient
    from app.main import app

    token = "test-internal-token-" + "x" * 32
    monkeypatch.setenv("FINANCIAL_API_TOKEN", token)
    client = TestClient(app)

    assert client.get("/health").status_code == 200
    assert client.post("/rates/convert", json={
        "rate": {"rate_type": "effective", "value": "0.12", "periods_per_year": 1},
        "target_periods_per_year": 12,
    }).status_code == 401
    monkeypatch.delenv("FINANCIAL_API_TOKEN")
    assert client.post("/rates/convert", json={
        "rate": {"rate_type": "effective", "value": "0.12", "periods_per_year": 1},
        "target_periods_per_year": 12,
    }).status_code == 503
    monkeypatch.setenv("FINANCIAL_API_TOKEN", token)
    assert authenticated_client().post("/rates/convert", headers={"x-internal-token": token}, json={
        "rate": {"rate_type": "effective", "value": "0.12", "periods_per_year": 1},
        "target_periods_per_year": 12,
    }).status_code == 200
