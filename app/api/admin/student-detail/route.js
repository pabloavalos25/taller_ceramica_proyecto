import {webAuthHandlers,unavailable} from '../../../../src/auth/web.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request){return webAuthHandlers()?.studentDetail(request) ?? unavailable();}
export async function POST(request){return webAuthHandlers()?.studentDetail(request) ?? unavailable();}
