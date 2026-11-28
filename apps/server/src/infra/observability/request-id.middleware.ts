import { Injectable, NestMiddleware } from "@nestjs/common";
import { REQUEST_ID_HEADER, resolveRequestId } from "./request-id.js";

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(
    req: {
      headers: Record<string, string | string[] | undefined>;
      requestId?: string;
    },
    res: { setHeader: (name: string, value: string) => void },
    next: () => void,
  ) {
    const id = resolveRequestId(req.headers[REQUEST_ID_HEADER]);
    req.requestId = id;
    res.setHeader(REQUEST_ID_HEADER, id);
    next();
  }
}
