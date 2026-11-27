from calendar import monthrange
from datetime import date
from decimal import Decimal
import hmac
import os

from fastapi import FastAPI, HTTPException
from fastapi.responses import JSONResponse

from . import financial
from .models import (
    InstallmentInput,
    IRRBatchInput,
    CutCalendarInput,
    MonthEndInput,
    MoratoryBatchInput,
    MoratoryInput,
    PaymentAllocationInput,
    RateConversionInput,
    SalePreviewInput,
)


app = FastAPI(title="NexoCredit Financial Engine", version=financial.RULESET_VERSION)


@app.middleware("http")
async def require_internal_token(request, call_next):
    if request.url.path == "/health":
        return await call_next(request)

    expected = os.environ.get("FINANCIAL_API_TOKEN", "")
    supplied = request.headers.get("x-internal-token", "")
    if not expected:
        return JSONResponse(status_code=503, content={"detail": "El motor financiero no tiene autenticación interna configurada."})
    if not hmac.compare_digest(supplied, expected):
        return JSONResponse(status_code=401, content={"detail": "No autorizado."})
    return await call_next(request)


def decimal_string(value: Decimal) -> str:
    return format(value, "f")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "ruleset_version": financial.RULESET_VERSION}


@app.post("/calendar/cutoff")
def calendar_cutoff(payload: CutCalendarInput) -> dict[str, date]:
    current = date(payload.as_of.year, payload.as_of.month,
                   min(payload.cutoff_day, monthrange(payload.as_of.year, payload.as_of.month)[1]))
    cutoff = current if payload.as_of <= current else financial.add_months_clamped(current, 1, payload.cutoff_day)
    return {"cutoff_date": cutoff, "due_date": financial.due_date_for_cutoff(cutoff, payload.payment_day)}


@app.post("/rates/convert")
def convert_rate(payload: RateConversionInput) -> dict[str, str | int]:
    rate = payload.rate.to_rate()
    annual = financial.effective_annual_rate(rate)
    equivalent = financial.equivalent_period_rate(rate, payload.target_periods_per_year)
    daily = financial.effective_rate_for_days(rate, 1)
    return {
        "ruleset_version": financial.RULESET_VERSION,
        "annual_effective_rate": decimal_string(annual),
        "target_periods_per_year": payload.target_periods_per_year,
        "equivalent_period_rate": decimal_string(equivalent),
        "effective_daily_rate": decimal_string(daily),
    }


@app.post("/credit/month-end")
def simulate_month_end(payload: MonthEndInput) -> dict[str, str | date | int]:
    try:
        result = financial.month_end_quote(
            payload.principal, payload.purchase_at, payload.cutoff_day, payload.payment_day, payload.rate.to_rate()
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {
        "ruleset_version": financial.RULESET_VERSION,
        "cutoff_date": result.cutoff_date,
        "due_date": result.due_date,
        "financing_days": result.financing_days,
        "principal": decimal_string(result.principal),
        "compensatory_interest": decimal_string(result.compensatory_interest),
        "amount_due": decimal_string(result.amount_due),
    }


@app.post("/credit/installments")
def simulate_installments(payload: InstallmentInput) -> dict[str, object]:
    try:
        grace_interest, adjusted_principal, schedule = financial.installment_schedule(
            payload.principal,
            payload.purchase_date,
            payload.first_due_date,
            payload.installments,
            payload.initial_grace_days,
            payload.rate.to_rate(),
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {
        "ruleset_version": financial.RULESET_VERSION,
        "grace_interest": decimal_string(grace_interest),
        "adjusted_principal": decimal_string(adjusted_principal),
        "installments": [
            {
                "number": row.number,
                "due_date": row.due_date,
                "opening_balance": decimal_string(row.opening_balance),
                "interest": decimal_string(row.interest),
                "payment": decimal_string(row.payment),
                "principal": decimal_string(row.principal),
                "closing_balance": decimal_string(row.closing_balance),
            }
            for row in schedule
        ],
    }


@app.post("/obligations/moratory")
def calculate_moratory(payload: MoratoryInput) -> dict[str, str | int]:
    try:
        days, interest = financial.moratory_interest(
            payload.overdue_total, payload.due_date, payload.paid_at, payload.rate.to_rate()
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {
        "ruleset_version": financial.RULESET_VERSION,
        "days_late": days,
        "moratory_interest": decimal_string(interest),
    }


@app.post('/obligations/moratory/batch')
def calculate_moratory_batch(payload: MoratoryBatchInput) -> dict[str, object]:
    try:
        rows = []
        for obligation in payload.obligations:
            days, interest = financial.moratory_interest(
                obligation.overdue_total, obligation.due_date, payload.paid_at, payload.rate.to_rate()
            )
            rows.append({
                'obligation_id': obligation.obligation_id,
                'days_late': days,
                'moratory_interest': decimal_string(interest),
            })
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {'ruleset_version': financial.RULESET_VERSION, 'obligations': rows}


@app.post('/analytics/irr')
def calculate_operation_irr(payload: IRRBatchInput) -> dict[str, object]:
    result = []
    for sale in payload.sales:
        try:
            irr = financial.annual_effective_irr(
                sale.principal,
                [(row.due_date, row.amount) for row in sale.receipts],
                sale.purchase_date,
            )
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        result.append({'sale_id': sale.sale_id, 'annual_effective_irr': decimal_string(irr)})
    return {'ruleset_version': financial.RULESET_VERSION, 'sales': result}


@app.post("/sales/preview")
def preview_sale(payload: SalePreviewInput) -> dict[str, object]:
    if payload.mode == "installments" and payload.installments > payload.max_installments:
        raise HTTPException(status_code=422, detail="La venta supera el máximo de cuotas pactado.")
    if payload.mode == "month_end" and payload.installments != 1:
        raise HTTPException(status_code=422, detail="La modalidad de fin de mes admite una sola obligación.")
    principal = sum((financial.money(item.quantity * item.credit_unit_price) for item in payload.items), Decimal("0"))
    cash_total = sum((financial.money(item.quantity * item.cash_unit_price) for item in payload.items), Decimal("0"))
    effective_annual = financial.effective_annual_rate(payload.rate.to_rate())
    equivalent_monthly = financial.equivalent_period_rate(payload.rate.to_rate(), 12)
    item_rows = [
        {
            "catalog_item_id": item.catalog_item_id,
            "name": item.name,
            "quantity": decimal_string(item.quantity),
            "cash_unit_price": decimal_string(item.cash_unit_price),
            "credit_unit_price": decimal_string(item.credit_unit_price),
            "cash_line_total": decimal_string(financial.money(item.quantity * item.cash_unit_price)),
            "credit_line_total": decimal_string(financial.money(item.quantity * item.credit_unit_price)),
        }
        for item in payload.items
    ]
    try:
        if payload.mode == "month_end":
            quote = financial.month_end_quote(principal, payload.purchase_at, payload.cutoff_day, payload.payment_day, payload.rate.to_rate())
            obligations = [{
                "sequence": 1,
                "due_date": quote.due_date,
                "principal": decimal_string(quote.principal),
                "compensatory": decimal_string(quote.compensatory_interest),
                "total": decimal_string(quote.amount_due),
            }]
            cutoff_date = quote.cutoff_date
            financing_days = quote.financing_days
            credit_basis = quote.principal
        else:
            purchase_date = payload.purchase_at.astimezone(financial.BUSINESS_TIMEZONE).date()
            cutoff = financial.cutoff_for_purchase(payload.purchase_at, payload.cutoff_day)
            due_date = financial.due_date_for_cutoff(cutoff, payload.payment_day)
            grace_days = financial.financial_days(purchase_date, due_date)
            first_due = financial.first_installment_date(cutoff, payload.payment_day)
            grace_interest, adjusted, schedule = financial.installment_schedule(
                principal, purchase_date, first_due, payload.installments, grace_days, payload.rate.to_rate()
            )
            obligations = [{
                "sequence": row.number,
                "due_date": row.due_date,
                "principal": decimal_string(row.principal),
                "compensatory": decimal_string(row.interest),
                "total": decimal_string(row.payment),
            } for row in schedule]
            cutoff_date = cutoff
            financing_days = grace_days
            credit_basis = adjusted
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {
        "ruleset_version": financial.RULESET_VERSION,
        "mode": payload.mode,
        "currency": payload.currency,
        "rate_type": payload.rate.rate_type,
        "quoted_rate": decimal_string(payload.rate.value),
        "rate_periods_per_year": payload.rate.periods_per_year,
        "annual_effective_rate": decimal_string(effective_annual),
        "equivalent_monthly_rate": decimal_string(equivalent_monthly),
        "cash_total": decimal_string(financial.money(cash_total)),
        "credit_principal": decimal_string(principal),
        "credit_basis": decimal_string(credit_basis),
        "cutoff_date": cutoff_date,
        "financing_days": financing_days,
        "grace_interest": decimal_string(grace_interest if payload.mode == "installments" else Decimal("0")),
        "total_payable": decimal_string(sum((Decimal(row["total"]) for row in obligations), Decimal("0"))),
        "obligations": obligations,
        "items": item_rows,
    }


@app.post("/obligations/settle")
def settle_obligation(payload: PaymentAllocationInput) -> dict[str, str]:
    try:
        moratory, compensatory, principal = financial.allocate_full_payment(
            payload.amount, payload.moratory, payload.compensatory, payload.principal
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {
        "moratory": decimal_string(moratory),
        "compensatory": decimal_string(compensatory),
        "principal": decimal_string(principal),
    }
