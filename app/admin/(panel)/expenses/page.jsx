import { PageHeader, Table, Td, Pagination, FilterBar, input, btn, fmtDate } from '@/components/admin/ui'
import { FormModalButton, ActionButton } from '@/components/admin/client'
import { requireStaffPage, has } from '@/lib/server/admin-page'
import { listExpenses, listExpenseCategories } from '@/lib/server/services/finance'
import { paymentMethodOptions, today } from '@/lib/admin-fields'
import { naira } from '@/lib/money'

export const metadata = { title: 'Expenses' }
export default async function ExpensesPage({ searchParams }) {
    const user = await requireStaffPage('finance.view')
    const sp = await searchParams
    const [data, cats] = await Promise.all([listExpenses({ ...sp, page: Number(sp.page) || 1 }), listExpenseCategories()])
    const manage = has(user, 'expenses.manage')
    const fields = [{ name: 'categoryId', label: 'Category', type: 'select', required: true, options: cats.filter((c) => c.isActive).map((c) => ({ value: c.id, label: c.name })) },
        { name: 'amountKobo', label: 'Amount', type: 'money', required: true }, { name: 'description', label: 'Description', required: true, col: 2 },
        { name: 'paidAt', label: 'Date', type: 'date', required: true, default: today() }, { name: 'method', label: 'Paid by', type: 'select', options: paymentMethodOptions }, { name: 'reference', label: 'Reference / receipt no.', col: 2 }]
    return (
        <div>
            <PageHeader title="Expenses" subtitle={`Operating expenses reduce net profit. ${data.total} record(s) · ${naira(data.sumKobo)} in this view`}
                actions={manage && <><FormModalButton label="+ Category" buttonClass={btn.ghost} title="New expense category" fields={[{ name: 'name', label: 'Name', required: true, col: 2 }]} path="admin/expense-categories" /><FormModalButton label="+ Record expense" title="Record expense" fields={fields} path="admin/expenses" /></>} />
            <FilterBar action="/admin/expenses">
                <select name="categoryId" defaultValue={sp.categoryId || ''} className={`${input} w-48`}><option value="">All categories</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                <input type="date" name="from" defaultValue={sp.from} className={`${input} w-36`} aria-label="From" /><input type="date" name="to" defaultValue={sp.to} className={`${input} w-36`} aria-label="To" />
            </FilterBar>
            <Table head={['Date', 'Category', 'Description', 'Amount', 'Paid by', 'Recorded by', '']} empty="No expenses recorded">
                {data.items.map((e) => (
                    <tr key={e.id}><Td className="whitespace-nowrap">{fmtDate(e.paid_at)}</Td><Td>{e.category}</Td><Td>{e.description}{e.reference && <span className="block text-xs text-slate-500">Ref {e.reference}</span>}</Td><Td className="font-medium">{naira(e.amount_kobo)}</Td><Td className="text-xs">{e.method}</Td><Td className="text-xs text-slate-500">{e.recorded_by}</Td>
                        <Td className="text-right whitespace-nowrap">{manage && <><FormModalButton label="Edit" buttonClass="text-xs text-blue-700 mr-3" title="Edit expense" fields={fields} path={`admin/expenses/${e.id}`} method="PUT" initial={{ categoryId: e.category_id, amountKobo: e.amount_kobo, description: e.description, paidAt: e.paid_at, method: e.method, reference: e.reference }} />
                            <ActionButton path={`admin/expenses/${e.id}`} method="DELETE" confirm="Delete this expense? This is recorded in the audit log." className="text-xs text-red-600" success="Deleted">Delete</ActionButton></>}</Td></tr>
                ))}
            </Table>
            <Pagination page={data.page} pages={data.pages} basePath="/admin/expenses" params={{ categoryId: sp.categoryId, from: sp.from, to: sp.to }} />
        </div>
    )
}
