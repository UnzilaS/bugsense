import "server-only";
import { runQuery } from "@/server/http/action";
import * as service from "./service";

export const listIntegrations = () => runQuery((ctx) => service.listIntegrations(ctx));
