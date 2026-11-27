from __future__ import annotations

from calendar import monthrange
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP, localcontext
from enum import StrEnum
from zoneinfo import ZoneInfo


ZERO = Decimal("0")
ONE = Decimal("1")
CENT = Decimal("0.01")
DAYS_PER_YEAR = Decimal("360")
DAYS_PER_MONTH = Decimal("30")
RULESET_VERSION = "2026-11-25.1"
BUSINESS_TIMEZONE = ZoneInfo("America/Lima")


class RateKind(StrEnum):
    NOMINAL = "nominal"
    EFFECTIVE = "effective"


class SaleMode(StrEnum):
    MONTH_END = "month_end"
    INSTALLMENTS = "installments"


@dataclass(frozen=True)
class Rate:
    kind: RateKind
    value: Decimal
    periods_per_year: int

    def __post_init__(self) -> None:
        if not self.value.is_finite() or self.value < ZERO:
            raise ValueError("La tasa debe ser finita y no negativa.")
        if not 1 <= self.periods_per_year <= 360:
            raise ValueError("La periodicidad debe estar entre 1 y 360 períodos por año.")


@dataclass(frozen=True)
class Installment:
    number: int
    due_date: date
    opening_balance: Decimal
    interest: Decimal
    payment: Decimal
    principal: Decimal
    closing_balance: Decimal


@dataclass(frozen=True)
class MonthEndQuote:
    cutoff_date: date
    due_date: date
    financing_days: int
    principal: Decimal
    compensatory_interest: Decimal
    amount_due: Decimal


def money(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def effective_annual_rate(rate: Rate) -> Decimal:
    """Interpret rate.value as annual nominal convertible m times, or effective per period."""
    with localcontext() as context:
        context.prec = 40
        if rate.kind is RateKind.NOMINAL:
            return (ONE + rate.value / rate.periods_per_year) ** rate.periods_per_year - ONE
        return (ONE + rate.value) ** rate.periods_per_year - ONE


def effective_rate_for_days(rate: Rate, days: int) -> Decimal:
    if days < 0:
        raise ValueError("Los días no pueden ser negativos.")
    annual = effective_annual_rate(rate)
    with localcontext() as context:
        context.prec = 40
        return (ONE + annual) ** (Decimal(days) / DAYS_PER_YEAR) - ONE


def equivalent_period_rate(rate: Rate, periods_per_year: int = 12) -> Decimal:
    if not 1 <= periods_per_year <= 360:
        raise ValueError("La periodicidad debe estar entre 1 y 360 períodos por año.")
    annual = effective_annual_rate(rate)
    with localcontext() as context:
        context.prec = 40
        return (ONE + annual) ** (ONE / periods_per_year) - ONE


def financial_days(start: date, end: date) -> int:
    """30/360 US (NASD), including end-of-February normalization."""
    if end < start:
        raise ValueError("La fecha final debe ser igual o posterior a la inicial.")
    start_is_february_end = start.month == 2 and start.day == monthrange(start.year, 2)[1]
    end_is_february_end = end.month == 2 and end.day == monthrange(end.year, 2)[1]
    d1 = 30 if start_is_february_end or start.day == 31 else start.day
    d2 = 30 if end_is_february_end and start_is_february_end else end.day
    if d2 == 31 and d1 >= 30:
        d2 = 30
    return (end.year - start.year) * 360 + (end.month - start.month) * 30 + d2 - d1


def annual_effective_irr(principal: Decimal, dated_receipts: list[tuple[date, Decimal]], purchase_date: date) -> Decimal:
    """Solve lender-perspective IRR using the documented 30/360 time basis."""
    if principal <= ZERO or not dated_receipts or any(amount <= ZERO or due <= purchase_date for due, amount in dated_receipts):
        raise ValueError("La TIR requiere capital positivo y cobranzas positivas posteriores a la compra.")

    with localcontext() as context:
        context.prec = 40
        timed = [(Decimal(financial_days(purchase_date, due)) / DAYS_PER_YEAR, amount)
                 for due, amount in dated_receipts]

        def npv(rate: Decimal) -> Decimal:
            growth = ONE + rate
            return -principal + sum((amount / (growth ** years) for years, amount in timed), ZERO)

        lower = Decimal("-0.999999999999999999999999999999")
        upper = ONE
        while npv(upper) > ZERO and upper < Decimal("1000000"):
            upper = upper * 2 + ONE
        if npv(upper) > ZERO:
            raise ValueError("No se pudo acotar la TIR de la operación.")

        for _ in range(160):
            middle = (lower + upper) / 2
            if npv(middle) > ZERO:
                lower = middle
            else:
                upper = middle
        return ((lower + upper) / 2).quantize(Decimal("0.000000001"), rounding=ROUND_HALF_UP)


def add_months_clamped(value: date, months: int, day_of_month: int | None = None) -> date:
    month_index = value.year * 12 + value.month - 1 + months
    year, month_zero = divmod(month_index, 12)
    month = month_zero + 1
    day = min(day_of_month or value.day, monthrange(year, month)[1])
    return date(year, month, day)


def cutoff_for_purchase(purchase_at: datetime, cutoff_day: int) -> date:
    if purchase_at.tzinfo is None or purchase_at.utcoffset() is None:
        raise ValueError("La fecha de compra debe incluir zona horaria.")
    local_date = purchase_at.astimezone(BUSINESS_TIMEZONE).date()
    if not 1 <= cutoff_day <= 31:
        raise ValueError("El día de corte debe estar entre 1 y 31.")
    current_cutoff = date(local_date.year, local_date.month, min(cutoff_day, monthrange(local_date.year, local_date.month)[1]))
    if local_date <= current_cutoff:
        return current_cutoff
    return add_months_clamped(current_cutoff, 1, cutoff_day)


def due_date_for_cutoff(cutoff: date, payment_day: int) -> date:
    if not 1 <= payment_day <= 31:
        raise ValueError("El día de pago debe estar entre 1 y 31.")
    payment_this_month = date(cutoff.year, cutoff.month, min(payment_day, monthrange(cutoff.year, cutoff.month)[1]))
    if payment_this_month < cutoff:
        payment_this_month = add_months_clamped(payment_this_month, 1, payment_day)
    return payment_this_month


def first_installment_date(cutoff: date, payment_day: int) -> date:
    return add_months_clamped(due_date_for_cutoff(cutoff, payment_day), 1, payment_day)


def month_end_quote(principal: Decimal, purchase_at: datetime, cutoff_day: int, payment_day: int, rate: Rate) -> MonthEndQuote:
    if principal <= ZERO or not principal.is_finite():
        raise ValueError("El capital debe ser positivo y finito.")
    cutoff = cutoff_for_purchase(purchase_at, cutoff_day)
    local_purchase_date = purchase_at.astimezone(BUSINESS_TIMEZONE).date()
    due = due_date_for_cutoff(cutoff, payment_day)
    days = financial_days(local_purchase_date, due)
    interest = money(principal * effective_rate_for_days(rate, days))
    return MonthEndQuote(cutoff, due, days, money(principal), interest, money(principal + interest))


def installment_schedule(
    principal: Decimal,
    purchase_date: date,
    first_due_date: date,
    installments: int,
    initial_grace_days: int,
    rate: Rate,
) -> tuple[Decimal, Decimal, tuple[Installment, ...]]:
    if not principal.is_finite() or principal <= ZERO:
        raise ValueError("El capital debe ser positivo y finito.")
    if not 1 <= installments <= 360:
        raise ValueError("El número de cuotas debe estar entre 1 y 360.")
    if not 0 <= initial_grace_days <= 360:
        raise ValueError("La gracia debe estar entre 0 y 360 días.")
    if first_due_date <= purchase_date:
        raise ValueError("El primer vencimiento debe ser posterior a la compra.")
    with localcontext() as context:
        context.prec = 40
        grace_interest = principal * effective_rate_for_days(rate, initial_grace_days)
        adjusted_principal = money(principal + grace_interest)
        periodic_rate = equivalent_period_rate(rate, 12)
        if periodic_rate == ZERO:
            regular_payment = money(adjusted_principal / installments)
        else:
            factor = (ONE + periodic_rate) ** (-installments)
            regular_payment = money(adjusted_principal * periodic_rate / (ONE - factor))

        balance = adjusted_principal
        rows: list[Installment] = []
        due = first_due_date
        for number in range(1, installments + 1):
            opening = balance
            interest = money(opening * periodic_rate)
            payment = regular_payment if number < installments else money(opening + interest)
            principal_paid = money(payment - interest)
            balance = money(opening - principal_paid)
            if number == installments:
                balance = ZERO
            rows.append(Installment(number, due, opening, interest, payment, principal_paid, balance))
            due = add_months_clamped(due, 1, first_due_date.day)
        return money(grace_interest), adjusted_principal, tuple(rows)


def moratory_interest(overdue_total: Decimal, due_date: date, paid_at: date, rate: Rate) -> tuple[int, Decimal]:
    if not overdue_total.is_finite() or overdue_total < ZERO:
        raise ValueError("La deuda vencida debe ser finita y no negativa.")
    days = max(0, financial_days(due_date, paid_at))
    return days, money(overdue_total * effective_rate_for_days(rate, days))


def allocate_full_payment(
    amount: Decimal, moratory: Decimal, compensatory: Decimal, principal: Decimal,
) -> tuple[Decimal, Decimal, Decimal]:
    parts = (amount, moratory, compensatory, principal)
    if any(not part.is_finite() or part < ZERO for part in parts):
        raise ValueError("El pago y sus conceptos deben ser finitos y no negativos.")
    expected = moratory + compensatory + principal
    if money(amount) != money(expected):
        raise ValueError("No se admiten pagos parciales ni excedentes de la deuda exigible.")
    paid_moratory = min(amount, moratory)
    remaining = amount - paid_moratory
    paid_compensatory = min(remaining, compensatory)
    paid_principal = remaining - paid_compensatory
    return money(paid_moratory), money(paid_compensatory), money(paid_principal)
