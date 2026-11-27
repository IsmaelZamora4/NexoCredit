from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from typing import Annotated, Literal

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, PlainSerializer, field_validator

from .financial import Rate, RateKind


def decimal_input(value: object) -> Decimal:
    if isinstance(value, bool) or isinstance(value, float):
        raise ValueError("Envía importes y tasas como cadenas decimales.")
    try:
        result = value if isinstance(value, Decimal) else Decimal(str(value))
    except (InvalidOperation, ValueError):
        raise ValueError("Usa un número decimal válido.") from None
    if not result.is_finite():
        raise ValueError("El valor debe ser finito.")
    return result


DecimalText = Annotated[Decimal, BeforeValidator(decimal_input), PlainSerializer(lambda value: format(value, "f"), return_type=str)]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RateInput(StrictModel):
    rate_type: Literal["nominal", "effective"]
    value: DecimalText = Field(ge=0, le=999999999)
    periods_per_year: int = Field(ge=1, le=360)

    def to_rate(self) -> Rate:
        return Rate(RateKind(self.rate_type), self.value, self.periods_per_year)


class RateConversionInput(StrictModel):
    rate: RateInput
    target_periods_per_year: int = Field(default=12, ge=1, le=360)


class MonthEndInput(StrictModel):
    principal: DecimalText = Field(gt=0, le=9999999999999.99)
    purchase_at: datetime
    cutoff_day: int = Field(ge=1, le=31)
    payment_day: int = Field(ge=1, le=31)
    rate: RateInput

    @field_validator("purchase_at")
    @classmethod
    def purchase_must_be_zoned(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("La compra debe incluir zona horaria.")
        return value


class SalePreviewItem(StrictModel):
    catalog_item_id: str
    name: str = Field(min_length=1, max_length=160)
    quantity: DecimalText = Field(gt=0, le=999999999)
    cash_unit_price: DecimalText = Field(ge=0, le=999999999999.99)
    credit_unit_price: DecimalText = Field(ge=0, le=999999999999.99)


class SalePreviewInput(StrictModel):
    mode: Literal["month_end", "installments"]
    currency: str = Field(pattern=r"^[A-Z]{3}$")
    purchase_at: datetime
    cutoff_day: int = Field(ge=1, le=31)
    payment_day: int = Field(ge=1, le=31)
    rate: RateInput
    items: list[SalePreviewItem] = Field(min_length=1, max_length=100)
    installments: int = Field(default=1, ge=1, le=32767)
    max_installments: int = Field(ge=1, le=360)

    @field_validator("purchase_at")
    @classmethod
    def sale_purchase_must_be_zoned(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("La compra debe incluir zona horaria.")
        return value


class InstallmentInput(StrictModel):
    principal: DecimalText = Field(gt=0, le=9999999999999.99)
    purchase_date: date
    first_due_date: date
    installments: int = Field(ge=1, le=360)
    initial_grace_days: int = Field(ge=0, le=360)
    rate: RateInput


class MoratoryInput(StrictModel):
    overdue_total: DecimalText = Field(ge=0, le=9999999999999.99)
    due_date: date
    paid_at: date
    rate: RateInput


class MoratoryBatchItem(StrictModel):
    obligation_id: str = Field(min_length=1, max_length=80)
    overdue_total: DecimalText = Field(ge=0, le=9999999999999.99)
    due_date: date


class MoratoryBatchInput(StrictModel):
    paid_at: date
    rate: RateInput
    obligations: list[MoratoryBatchItem] = Field(max_length=1000)

    @field_validator('obligations')
    @classmethod
    def unique_obligations(cls, value: list[MoratoryBatchItem]) -> list[MoratoryBatchItem]:
        ids = [item.obligation_id for item in value]
        if len(ids) != len(set(ids)):
            raise ValueError('No repitas obligaciones en el cálculo de mora.')
        return value


class IRRReceiptInput(StrictModel):
    due_date: date
    amount: DecimalText = Field(gt=0, le=9999999999999.99)


class SaleIRRInput(StrictModel):
    sale_id: str = Field(min_length=1, max_length=80)
    purchase_date: date
    principal: DecimalText = Field(gt=0, le=9999999999999.99)
    receipts: list[IRRReceiptInput] = Field(min_length=1, max_length=360)


class IRRBatchInput(StrictModel):
    sales: list[SaleIRRInput] = Field(max_length=1000)


class PaymentAllocationInput(StrictModel):
    amount: DecimalText = Field(ge=0, le=9999999999999.99)
    moratory: DecimalText = Field(ge=0, le=9999999999999.99)
    compensatory: DecimalText = Field(ge=0, le=9999999999999.99)
    principal: DecimalText = Field(ge=0, le=9999999999999.99)


class CutCalendarInput(StrictModel):
    as_of: date
    cutoff_day: int = Field(ge=1, le=31)
    payment_day: int = Field(ge=1, le=31)
