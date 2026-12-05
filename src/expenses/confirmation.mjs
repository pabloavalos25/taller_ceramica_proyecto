import {validateExpense} from './validation.mjs';
export function prepareExpenseConfirmation(input){
 const expense=validateExpense(input);
 return {date:expense.date,concept:expense.concept,detail:expense.detail,amount:(BigInt(expense.amountCents)/100n).toString()};
}
