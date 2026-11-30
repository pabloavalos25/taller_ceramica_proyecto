export function canRemoveAccess(item,canRemoveAdmins){
 return item.active&&!item.isOwner&&(item.accessLevel==='TEACHER'||(item.accessLevel==='PRINCIPAL'&&canRemoveAdmins));
}
export function accessDescription(item){
 const role=item.isOwner?'Administradora principal':item.accessLevel==='PRINCIPAL'?'Acceso total':'Profesor';
 return `${role} · ${item.active?'Activo':'Inactivo'}`;
}
