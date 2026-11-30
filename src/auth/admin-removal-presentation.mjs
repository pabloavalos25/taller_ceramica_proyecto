export function canRemoveAccess(item,canRemoveAdmins){
 return item.active&&!item.isOwner&&(item.accessLevel==='TEACHER'||(item.accessLevel==='PRINCIPAL'&&canRemoveAdmins));
}
export function accessLabels(item){
 return {role:item.isOwner?'Principal':item.accessLevel==='PRINCIPAL'?'Acceso total':'Profesor',status:item.active?'Activo':'Inactivo'};
}
export function accessDescription(item){
 const role=item.isOwner?'Administradora principal':item.accessLevel==='PRINCIPAL'?'Acceso total':'Profesor';
 return `${role} · ${item.active?'Activo':'Inactivo'}`;
}
