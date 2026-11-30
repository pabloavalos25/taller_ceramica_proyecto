import {webAuthHandlers,unavailable} from '../../../../src/auth/web.mjs';
export const dynamic='force-dynamic';
export async function POST(request){return webAuthHandlers()?.reports(request) ?? unavailable();}
