from fastapi import APIRouter, status

from app.dependencies import repository
from app.models import ExpenseCreate, ExpenseUpdate

router = APIRouter(prefix="/api/expenses", tags=["Expenses"])


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_expense(payload: ExpenseCreate):
    return await repository.create_expense(payload)


@router.get("")
async def list_expenses(trip_id: str | None = None):
    return await repository.list_expenses(trip_id)


@router.get("/{expense_id}")
async def get_expense(expense_id: str):
    return await repository.get_expense(expense_id)


@router.patch("/{expense_id}")
async def update_expense(expense_id: str, payload: ExpenseUpdate):
    return await repository.update_expense(expense_id, payload)


@router.delete("/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_expense(expense_id: str):
    await repository.delete_expense(expense_id)
