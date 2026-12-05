import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateExpense} from '../src/expenses/validation.mjs';
test('acepta importes enteros no negativos y convierte a centavos exactos',()=>{
 assert.equal(validateExpense({date:'2026-12-05',concept:' Alquiler ',detail:' Diciembre ',amount:'25000'}).amountCents,'2500000');
 assert.equal(validateExpense({date:'2026-12-05',concept:'Luz',detail:'',amount:'0'}).amountCents,'0');
});
test('rechaza importes negativos, letras y valores fuera de rango',()=>{
 for(const amount of ['-1','a1','1.5','','92233720368547759']) assert.throws(()=>validateExpense({date:'2026-12-05',concept:'Luz',detail:'',amount}),RangeError);
});
test('rechaza fechas inválidas y conceptos vacíos',()=>{
 for(const date of ['2026-02-30','2026-13-01','bad'])assert.throws(()=>validateExpense({date,concept:'Luz',detail:'',amount:'1'}),RangeError);
 assert.throws(()=>validateExpense({date:'2026-12-05',concept:' ',detail:'',amount:'1'}),RangeError);
});
