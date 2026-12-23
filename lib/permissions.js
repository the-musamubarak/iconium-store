// Granular permissions (shared so the UI can hide what a user can't do; the server always re-checks).
export const PERMISSIONS = {
    'dashboard.view': 'View dashboard',
    'products.view': 'View products',
    'products.create': 'Create products',
    'products.update': 'Edit products & prices',
    'products.delete': 'Archive/delete products',
    'catalog.manage': 'Manage categories & brands',
    'inventory.view': 'View inventory',
    'inventory.receive': 'Receive stock / opening stock',
    'inventory.adjust': 'Adjust stock & mark damaged',
    'imei.view': 'View IMEI / serial records',
    'imei.manage': 'Edit IMEI / serial records',
    'orders.view': 'View orders',
    'orders.update': 'Update order status & notes',
    'orders.confirm_payment': 'Confirm payments & review receipts',
    'orders.cancel': 'Cancel orders',
    'orders.refund': 'Record returns & refunds',
    'pos.sell': 'Record in-store sales',
    'customers.view': 'View customers',
    'customers.manage': 'Edit customers',
    'suppliers.view': 'View suppliers',
    'suppliers.manage': 'Manage suppliers',
    'purchasing.manage': 'Create & receive purchase orders',
    'supplier_payments.manage': 'Record supplier payments',
    'finance.view': 'View costs, profit & financial reports',
    'expenses.manage': 'Record expenses',
    'reports.view': 'View sales reports',
    'coupons.manage': 'Manage coupons',
    'reviews.manage': 'Moderate reviews',
    'delivery.manage': 'Manage delivery zones',
    'staff.view': 'View staff',
    'staff.manage': 'Create & manage staff',
    'settings.manage': 'Manage store settings',
    'audit.view': 'View audit log',
}
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS)

export const DEFAULT_ROLES = [
    { key: 'OWNER', name: 'Owner / Super Admin', description: 'Full business access', permissions: ALL_PERMISSIONS },
    {
        key: 'STORE_MANAGER', name: 'Store Manager', description: 'Products, inventory, orders, customers and sales reports', permissions: [
            'dashboard.view', 'products.view', 'products.create', 'products.update', 'products.delete', 'catalog.manage',
            'inventory.view', 'inventory.receive', 'inventory.adjust', 'imei.view', 'imei.manage', 'orders.view', 'orders.update',
            'orders.confirm_payment', 'orders.cancel', 'orders.refund', 'pos.sell', 'customers.view', 'customers.manage',
            'suppliers.view', 'suppliers.manage', 'purchasing.manage', 'reports.view', 'coupons.manage', 'reviews.manage', 'delivery.manage', 'staff.view'],
    },
    {
        key: 'SALES_REP', name: 'Sales Representative', description: 'Sales, customer registration and order processing', permissions: [
            'dashboard.view', 'products.view', 'inventory.view', 'imei.view', 'orders.view', 'orders.update', 'pos.sell', 'customers.view', 'customers.manage'],
    },
    {
        key: 'INVENTORY_OFFICER', name: 'Inventory Officer', description: 'Stock receiving, adjustments, inventory and IMEI records', permissions: [
            'dashboard.view', 'products.view', 'inventory.view', 'inventory.receive', 'inventory.adjust', 'imei.view', 'imei.manage',
            'orders.view', 'suppliers.view', 'purchasing.manage'],
    },
    {
        key: 'ACCOUNTANT', name: 'Accountant', description: 'Revenue, expenses, payment reconciliation and financial reporting', permissions: [
            'dashboard.view', 'products.view', 'inventory.view', 'orders.view', 'orders.confirm_payment', 'orders.refund', 'customers.view',
            'suppliers.view', 'supplier_payments.manage', 'finance.view', 'expenses.manage', 'reports.view', 'audit.view'],
    },
    {
        key: 'CUSTOMER_SUPPORT', name: 'Customer Support', description: 'Customer profiles, order enquiries and support', permissions: [
            'dashboard.view', 'products.view', 'inventory.view', 'imei.view', 'orders.view', 'orders.update', 'customers.view', 'customers.manage', 'reviews.manage'],
    },
]

export const can = (user, perm) => !!user?.permissions?.includes(perm)
