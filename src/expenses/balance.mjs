import {formatArsCents} from '../fees/amounts.mjs';
export function formatBalance(income,expenses){
 if(typeof income!=='string'||!/^\d+$/.test(income)||typeof expenses!=='string'||!/^\d+$/.test(expenses))throw new RangeError('Importe inválido');
 const value=BigInt(income)-BigInt(expenses);
 return `${value<0n?'− ':''}${formatArsCents((value<0n?-value:value).toString())}`;
}
