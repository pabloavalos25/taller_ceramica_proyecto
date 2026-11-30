import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canRemoveAccess,accessDescription} from '../src/auth/admin-removal-presentation.mjs';

test('el botón depende de la titular y del acceso seleccionado',()=>{
 assert.equal(canRemoveAccess({active:true,accessLevel:'PRINCIPAL',isOwner:false},true),true);
 assert.equal(canRemoveAccess({active:true,accessLevel:'PRINCIPAL',isOwner:false},false),false);
 assert.equal(canRemoveAccess({active:true,accessLevel:'PRINCIPAL',isOwner:true},true),false);
 assert.equal(canRemoveAccess({active:true,accessLevel:'TEACHER'},false),true);
 assert.equal(canRemoveAccess({active:false,accessLevel:'PRINCIPAL'},true),false);
 assert.match(accessDescription({active:false,accessLevel:'PRINCIPAL'}),/Inactivo/);
});
