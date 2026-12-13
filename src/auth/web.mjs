import pg from 'pg';
import { authenticate } from './login.mjs';
import { getSession, revokeSession } from './sessions.mjs';
import { changePassword } from './change-password.mjs';
import { resetStudentPassword } from './reset-student-password.mjs';
import { listPasswordResetAccounts, resetAccountPassword } from './password-reset-owner.mjs';
import { createStudent } from '../students/create-student.mjs';
import { changeStudentStatus } from '../students/change-status.mjs';
import { listStudents } from '../students/list-students.mjs';
import {getStudentDetail,updateAttendanceDays} from '../students/detail.mjs';
import { getDashboardCounts } from '../students/dashboard-counts.mjs';
import { setFeePrice, getFeePrices } from '../fees/prices.mjs';
import { initializeDueDay, scheduleDueDay, getDueDays } from '../fees/due-settings.mjs';
import { adjustFee, listAdjustableFees } from '../fees/adjust-fee.mjs';
import { saveKilnBatch } from '../batches/kiln-batches.mjs';
import { listKilnBatches,getKilnBatch } from '../batches/kiln-history.mjs';
import { correctKilnItem } from '../batches/kiln-corrections.mjs';
import { saveMaterial,listMaterials } from '../materials/catalog.mjs';
import { saveMaterialBatch } from '../materials/batches.mjs';
import { listMaterialBatches,getMaterialBatch } from '../materials/history.mjs';
import { listPayableCharges,recordAuthorizedPayment,listPayments,getPayment,voidAuthorizedPayment } from '../payments/web.mjs';
import { getStudentPortal } from '../students/portal.mjs';
import {getFeeTierSchedules,scheduleFeeTiers} from '../fees/tier-schedules.mjs';
import {ensureTierGeneration} from '../fees/ensure-tier-generation.mjs';
import {createTierGenerationGate} from '../fees/tier-generation-gate.mjs';
import { getAdminSummary } from '../students/admin-summary.mjs';
import { saveExpense } from '../expenses/store.mjs';
import { correctExpense, listExpenseHistory } from '../expenses/corrections.mjs';
import { correctMaterialItem } from '../materials/corrections.mjs';
import { listDrafts,getDraft,saveDraft,confirmDraft } from '../drafts/store.mjs';
import { createAuthHandlers } from './http-handlers.mjs';
import { createTeacher, listTeachers, deactivateTeacher } from './admin-management.mjs';
import { assignStudentTeacher, listStudentTeacherHistory } from '../students/teacher-assignment.mjs';
import {createReportHandler} from '../reports/handler.mjs';
import {createReportMailer} from '../reports/mailer.mjs';
import {allowReport} from '../reports/rate-limit.mjs';
import {storeReport,markSent,listReports} from '../reports/history.mjs';

let pool;
const ensureFeesForSession=createTierGenerationGate({loadSession:(token)=>getSession(pool,token),run:()=>ensureTierGeneration(pool)});
export function webAuthHandlers() {
  if (process.env.AUTH_WEB_ENABLED !== 'true' || !process.env.DATABASE_URL || !process.env.APP_ORIGIN) return null;
  pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10, connectionTimeoutMillis: 5000 });
  const handlers=createAuthHandlers({
    origin: process.env.APP_ORIGIN,
    production: process.env.NODE_ENV === 'production',
    authenticate: (input) => authenticate(pool, input),
    getSession: (token) => getSession(pool, token),
    revokeSession: (token) => revokeSession(pool, token),
    changePassword: (token, current, next) => changePassword(pool, token, current, next),
    resetStudentPassword: (input) => resetStudentPassword(pool, input),
    listPasswordResetAccounts: (input) => listPasswordResetAccounts(pool,input),
    resetAccountPassword: (input) => resetAccountPassword(pool,input),
    createStudent: (input) => createStudent(pool, input),
    changeStudentStatus: (input) => changeStudentStatus(pool, input),
    listStudents: async (input) => {await ensureFeesForSession(input.actorToken,'ADMIN');return listStudents(pool,input);},
    getStudentDetail: async (input) => {await ensureFeesForSession(input.actorToken,'ADMIN');return getStudentDetail(pool,input);},
    updateAttendanceDays: (input) => updateAttendanceDays(pool,input),
    getDashboardCounts: async (input) => {await ensureFeesForSession(input.actorToken,'ADMIN');return getDashboardCounts(pool,input);},
    setFeePrice: (input) => setFeePrice(pool, input),
    getFeePrices: (input) => getFeePrices(pool, input),
    setDueDay: ({ mode, ...input }) => mode === 'INITIAL' ? initializeDueDay(pool,input) : scheduleDueDay(pool,input),
    getDueDays: (input) => getDueDays(pool,input),
    adjustFee: (input) => adjustFee(pool,input),
    listAdjustableFees: async (input) => {await ensureFeesForSession(input.actorToken,'ADMIN');return listAdjustableFees(pool,input);},
    saveKilnBatch: (input) => saveKilnBatch(pool,input),
    listKilnBatches: (input) => listKilnBatches(pool,input),
    getKilnBatch: (input) => getKilnBatch(pool,input),
    correctKilnItem: (input) => correctKilnItem(pool,input),
    saveMaterial: (input) => saveMaterial(pool,input),
    listMaterials: (input) => listMaterials(pool,input),
    saveMaterialBatch: (input) => saveMaterialBatch(pool,input),
    listMaterialBatches: (input) => listMaterialBatches(pool,input),
    getMaterialBatch: (input) => getMaterialBatch(pool,input),
    listPayableCharges: async (input) => {await ensureFeesForSession(input.actorToken,'ADMIN');return listPayableCharges(pool,input);},
    recordAuthorizedPayment: (input) => recordAuthorizedPayment(pool,input),
    listPayments: (input) => listPayments(pool,input),
    getPayment: (input) => getPayment(pool,input),
    voidAuthorizedPayment: (input) => voidAuthorizedPayment(pool,input),
    getStudentPortal: async (input) => {await ensureFeesForSession(input.actorToken,'USER');return getStudentPortal(pool,input);},
    getFeeTierSchedules: (input) => getFeeTierSchedules(pool,input),
    scheduleFeeTiers: (input) => scheduleFeeTiers(pool,input),
    getAdminSummary: async (input) => {await ensureFeesForSession(input.actorToken,'ADMIN');return getAdminSummary(pool,input);},
    saveExpense: (input) => saveExpense(pool,input),
    correctExpense: (input) => correctExpense(pool,input),
    listExpenseHistory: (input) => listExpenseHistory(pool,input),
    correctMaterialItem: (input) => correctMaterialItem(pool,input),
    listDrafts: (input) => listDrafts(pool,input),
    getDraft: (input) => getDraft(pool,input),
    saveDraft: (input) => saveDraft(pool,input),
    confirmDraft: (input) => confirmDraft(pool,input),
    createTeacher: (input) => createTeacher(pool,input),
    listTeachers: (input) => listTeachers(pool,input),
    deactivateTeacher: (input) => deactivateTeacher(pool,input),
    assignStudentTeacher: (input) => assignStudentTeacher(pool,input),
    listStudentTeacherHistory: (input) => listStudentTeacherHistory(pool,input),
  });
  return {...handlers,reports:createReportHandler({
    origin:process.env.APP_ORIGIN,production:process.env.NODE_ENV==='production',
    getSession:token=>getSession(pool,token),allowReport:userId=>allowReport(pool,userId),
    storeReport:report=>storeReport(pool,report),markSent:report=>markSent(pool,report),listReports:(userId,offset)=>listReports(pool,userId,offset),
    sendReport:createReportMailer({apiKey:process.env.RESEND_API_KEY,from:process.env.REPORTS_FROM_EMAIL,to:process.env.REPORTS_TO_EMAIL}),
  })};
}
export function unavailable() {
  return Response.json({ error: 'Servicio no disponible' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
}
