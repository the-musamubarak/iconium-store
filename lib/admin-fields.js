// Shared form field definitions for admin EntityForm modals.
export const supplierFields = [
    { name: 'name', label: 'Company / supplier name', required: true, col: 2 }, { name: 'contactName', label: 'Contact person' }, { name: 'phone', label: 'Phone' },
    { name: 'email', label: 'Email', type: 'email' }, { name: 'address', label: 'Address' },
    { name: 'bankName', label: 'Bank name' }, { name: 'accountName', label: 'Account name' }, { name: 'accountNumber', label: 'Account number' },
    { name: 'notes', label: 'Notes', type: 'textarea' }, { name: 'isActive', label: 'Active', type: 'checkbox', default: true },
]
export const paymentMethodOptions = ['Bank transfer', 'Cash', 'POS', 'Cheque', 'Other'].map((v) => ({ value: v, label: v }))
export const today = () => new Date(Date.now() + 3600e3).toISOString().slice(0, 10)
