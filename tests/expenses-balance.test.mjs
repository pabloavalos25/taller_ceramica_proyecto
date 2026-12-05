import {test} from 'node:test';import assert from 'node:assert/strict';import {formatBalance} from '../src/expenses/balance.mjs';
test('balance muestra resultado positivo, cero y pérdida con centavos exactos',()=>{assert.equal(formatBalance('8500000','3500000'),'$ 50.000,00');assert.equal(formatBalance('100','100'),'$ 0,00');assert.equal(formatBalance('0','125'),'− $ 1,25');});
test('balance rechaza datos inválidos',()=>{assert.throws(()=>formatBalance('-1','0'),RangeError);assert.throws(()=>formatBalance('a','1'),RangeError);});
