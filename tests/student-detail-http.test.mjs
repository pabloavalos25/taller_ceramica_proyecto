import {test} from 'node:test';import assert from 'node:assert/strict';
import {createAuthHandlers} from '../src/auth/http-handlers.mjs';
test('ficha requiere sesión y escritura del mismo origen, y rechaza campos ajenos',async()=>{
 const token='A'.repeat(43);let captured;
 const handlers=createAuthHandlers({origin:'https://suyai.example',production:true,getStudentDetail:async input=>(captured=input,{profile:{}}),updateAttendanceDays:async input=>(captured=input,{weekdays:input.weekdays})});
 const cookie=`__Host-suyai_session=${token}`;
 assert.equal((await handlers.studentDetail(new Request('https://suyai.example/api/admin/student-detail?studentId=x'))).status,401);
 assert.equal((await handlers.studentDetail(new Request('https://suyai.example/api/admin/student-detail?studentId=x',{headers:{cookie}}))).status,200);assert.equal(captured.studentId,'x');
 const request=(origin,body)=>new Request('https://suyai.example/api/admin/student-detail',{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(body)});
 const body={studentId:'x',weekdays:[2],expectedWeekdays:[1]};
 assert.equal((await handlers.studentDetail(request('https://evil.example',body))).status,403);
 assert.equal((await handlers.studentDetail(request('https://suyai.example',{...body,actorId:'forged'}))).status,400);
 assert.equal((await handlers.studentDetail(request('https://suyai.example',body))).status,200);assert.deepEqual(captured.weekdays,[2]);assert.equal(captured.actorToken,token);
});
