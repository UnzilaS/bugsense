import "server-only";
import { runQuery } from "@/server/http/action";
import * as service from "./service";

/** Read loaders for Server Components. They throw AppError on failure. */
export const getShellContext = () => runQuery((ctx) => service.getShellContext(ctx));
export const getOrganization = () => runQuery((ctx) => service.getOrganization(ctx));
export const listMembers = () => runQuery((ctx) => service.listMembers(ctx));
