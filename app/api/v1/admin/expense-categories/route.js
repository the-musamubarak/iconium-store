import { route } from '@/lib/server/route'
import { z, reqStr } from '@/lib/server/validation'
import { listExpenseCategories, saveExpenseCategory } from '@/lib/server/services/finance'
export const GET = route({ permission: 'expenses.manage' }, async () => listExpenseCategories())
export const POST = route({ permission: 'expenses.manage', body: z.object({ name: reqStr(80, 'Name') }) }, async ({ body, user }) => saveExpenseCategory(body, user))
