export function preparePasswordReset({id,temporaryPassword,reason}) {
  if (!id) throw new Error('Elegí una cuenta.');
  if (typeof temporaryPassword !== 'string' || [...temporaryPassword].length < 12) throw new Error('La contraseña temporal debe tener al menos 12 caracteres.');
  if (typeof reason !== 'string' || !reason.trim()) throw new Error('Ingresá un motivo.');
  return {targetId:id,temporaryPassword,reason:reason.trim()};
}
export function groupPasswordResetAccounts(items) {
  return {students:items.filter(item=>item.kind==='STUDENT'),staff:items.filter(item=>item.kind==='ADMIN')};
}
