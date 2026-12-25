import { auth } from "../../../../server/auth";

type Context = { params: Promise<{ path: string[] }> };
export const GET = (request: Request, context: Context) => auth().handler().GET(request, context);
export const POST = (request: Request, context: Context) => auth().handler().POST(request, context);
