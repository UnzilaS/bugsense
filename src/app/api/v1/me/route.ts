import { route } from "@/server/http/route";
import * as organization from "@/modules/organization/service";

export const GET = route(({ ctx }) => organization.getShellContext(ctx));
