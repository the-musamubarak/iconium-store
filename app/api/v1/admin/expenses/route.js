import { route } from '@/lib/server/route'
import { expenseSchema } from '@/lib/server/admin-schemas'
import { z, uuid, posKobo, reqStr, optStr, dateStr } from '@/lib/server/validation'
import { listExpenses, saveExpense } from '@/lib/server/services/finance'

export const GET = route({ permission: 'finance.view' }, async ({ query }) => listExpenses({ ...query, page: Number(query.page) || 1 }))
export const POST = route({ permission: 'expenses.manage', body: expenseSchema }, async ({ body, user }) => saveExpense(body, user))
