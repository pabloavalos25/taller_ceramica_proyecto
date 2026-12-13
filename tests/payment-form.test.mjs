import {test} from 'node:test';import assert from 'node:assert/strict';import {preparePayment} from '../src/payments/form.mjs';
test('prepara asignaciones parciales en centavos exactos y rechaza sobrepagos',()=>{
 const charges=[{id:'a',outstandingCents:'1000000',inconsistent:false},{id:'b',outstandingCents:'600000',inconsistent:false}];
 const result=preparePayment({studentId:'student',method:'CASH',notes:'',amounts:{a:'5.000,00',b:'6.000,00'}},charges);
 assert.deepEqual(result.allocations,[{chargeId:'a',amountCents:'500000'},{chargeId:'b',amountCents:'600000'}]);assert.equal(result.totalCents,'1100000');
 assert.throws(()=>preparePayment({studentId:'student',method:'CASH',amounts:{a:'10.001'}},charges),/pendiente/i);
 assert.throws(()=>preparePayment({studentId:'student',method:'CASH',amounts:{}},charges),/cargo/i);
 assert.throws(()=>preparePayment({studentId:'student',method:'CASH',amounts:{a:'1'}},[{...charges[0],inconsistent:true}]),/revisión/i);
});
test('exige abonar completa la cuota y permite pagos parciales de otros cargos',()=>{
 const charges=[{id:'fee',category:'FEE',outstandingCents:'4500000',inconsistent:false},{id:'kiln',category:'KILN',outstandingCents:'100000',inconsistent:false}];
 assert.throws(()=>preparePayment({studentId:'student',method:'CASH',amounts:{fee:'10.000'}},charges),/cuota.*complet/i);
 const result=preparePayment({studentId:'student',method:'CASH',amounts:{fee:'45.000',kiln:'500'}},charges);
 assert.equal(result.totalCents,'4550000');
});
test('incluye la fecha real de pago y rechaza fechas inválidas',()=>{
 const form={studentId:'student',method:'CASH',paymentDate:'2026-12-09',amounts:{fee:'45.000'}};
 const charges=[{id:'fee',category:'FEE',outstandingCents:'4500000',inconsistent:false}];
 assert.equal(preparePayment(form,charges).paymentDate,'2026-12-09');
 assert.throws(()=>preparePayment({...form,paymentDate:'2026-02-30'},charges),/fecha/i);
});
