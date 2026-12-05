import {webAuthHandlers,unavailable} from '../../../../src/auth/web.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(request){const handlers=webAuthHandlers();return handlers?handlers.expenses(request):unavailable();}
