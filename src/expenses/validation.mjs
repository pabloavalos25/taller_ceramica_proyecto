export function validateExpense({date,concept,detail,amount}={}) {
  if(typeof amount!=='string'||!/^\d{1,17}$/.test(amount))throw new RangeError('Ingresá un importe válido');
  const cents=BigInt(amount)*100n;
  if(cents>9223372036854775807n)throw new RangeError('Importe fuera de rango');
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.slice(0,4)==='0000')throw new RangeError('Fecha inválida');
  const parsed=new Date(`${date}T00:00:00Z`);
  if(Number.isNaN(parsed.valueOf())||parsed.toISOString().slice(0,10)!==date)throw new RangeError('Fecha inválida');
  if(typeof concept!=='string'||!concept.trim()||concept.trim().length>200||typeof detail!=='string'||detail.length>2000)throw new RangeError('Completá un concepto válido');
  return {date,concept:concept.trim(),detail:detail.trim(),amountCents:cents.toString()};
}
