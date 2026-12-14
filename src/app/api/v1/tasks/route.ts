import { route } from "@/server/http/route";
import * as tasks from "@/modules/tasks/service";

export const GET = route(({ ctx }) => tasks.getMyTasks(ctx));
