import "server-only";
import { runQuery } from "@/server/http/action";
import * as service from "./service";

export const getMyTasks = () => runQuery((ctx) => service.getMyTasks(ctx));
