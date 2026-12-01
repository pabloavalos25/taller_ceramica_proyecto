import test from 'node:test';
import assert from 'node:assert/strict';
import { preparePasswordReset, groupPasswordResetAccounts } from '../src/auth/password-reset-presentation.mjs';

test('prepara solicitud con cuenta, contraseña y motivo sin cambiar la contraseña', () => {
  assert.deepEqual(preparePasswordReset({id:'42',temporaryPassword:'clave temporal segura',reason:'  Olvidó acceso  '}), {targetId:'42',temporaryPassword:'clave temporal segura',reason:'Olvidó acceso'});
  assert.throws(()=>preparePasswordReset({id:'42',temporaryPassword:'corta',reason:'Olvido'}), /12/);
  assert.throws(()=>preparePasswordReset({id:'42',temporaryPassword:'clave temporal segura',reason:'  '}), /motivo/i);
  assert.throws(()=>preparePasswordReset({temporaryPassword:'clave temporal segura',reason:'Olvido'}), /cuenta/i);
});
test('agrupa cuentas de alumnas y personal por tipo', () => {
  const result=groupPasswordResetAccounts([{id:'1',name:'Ana',kind:'STUDENT'},{id:'2',name:'Luis',kind:'ADMIN'}]);
  assert.deepEqual(result.students.map(x=>x.name),['Ana']);
  assert.deepEqual(result.staff.map(x=>x.name),['Luis']);
  assert.deepEqual(groupPasswordResetAccounts([]),{students:[],staff:[]});
  assert.deepEqual(groupPasswordResetAccounts([{id:'3',kind:'UNKNOWN'}]),{students:[],staff:[]});
});
