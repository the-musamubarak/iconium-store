import { route } from '@/lib/server/route'
import { expenseSchema } from '@/lib/server/admin-schemas'
import { saveExpense, deleteExpense } from '@/lib/server/services/finance'
export const PUT = route({ permission: 'expenses.manage', body: expenseSchema }, async ({ params, body, user }) => saveExpense(body, user, params.id))
export const DELETE = route({ permission: 'expenses.manage' }, async ({ params, user }) => { await deleteExpense(params.id, user); return { ok: true } })
