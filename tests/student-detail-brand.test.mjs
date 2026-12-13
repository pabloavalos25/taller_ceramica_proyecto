import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('el logo de la ficha comparte los límites de tamaño del listado en escritorio y móvil',async()=>{
 const css=await readFile(new URL('../app/globals.css',import.meta.url),'utf8');
 const rules=[...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)].filter(([,selector])=>selector.includes('.list-side .admin-side-brand img'));
 assert.ok(rules.length>=2,'faltan las reglas de escritorio y móvil');
 for(const [,selector] of rules)assert.match(selector,/\.detail-side\s+\.admin-side-brand\s+img/,'el logo de la ficha debe seguir la misma regla');
 const sizes=rules.map(([, ,body])=>Number(body.match(/(?:^|;)\s*width\s*:\s*(\d+)px/)?.[1]));
 assert.ok(sizes.includes(60),'el logo debe mantenerse contenido en escritorio');
 assert.ok(sizes.includes(42),'el logo debe mantenerse contenido en móvil');
});
