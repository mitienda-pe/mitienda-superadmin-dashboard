import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'

// Layouts
import AuthLayout from '@/layouts/AuthLayout.vue'
import DashboardLayout from '@/layouts/DashboardLayout.vue'

// Auth Views
import LoginView from '@/views/auth/LoginView.vue'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/dashboard'
  },
  {
    path: '/login',
    component: AuthLayout,
    children: [
      {
        path: '',
        name: 'Login',
        component: LoginView,
        meta: { requiresAuth: false }
      }
    ]
  },
  {
    path: '/dashboard',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'Overview',
        component: () => import('@/views/dashboard/OverviewDashboardView.vue')
      }
    ]
  },
  {
    path: '/stores',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'Stores',
        component: () => import('@/views/stores/StoresListView.vue')
      },
      {
        path: 'create',
        name: 'CreateStore',
        component: () => import('@/views/stores/CreateStoreView.vue')
      },
      {
        path: ':id',
        name: 'StoreDetail',
        component: () => import('@/views/stores/StoreDetailView.vue')
      }
    ]
  },
  {
    path: '/users',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'Users',
        component: () => import('@/views/users/UsersListView.vue')
      }
    ]
  },
  {
    path: '/revenue',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'Revenue',
        component: () => import('@/views/revenue/RevenueView.vue')
      }
    ]
  },
  {
    path: '/store-sales',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'StoreSales',
        component: () => import('@/views/store-sales/StoreSalesReportView.vue')
      }
    ]
  },
  {
    path: '/alerts',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'Alerts',
        component: () => import('@/views/alerts/AlertsView.vue')
      }
    ]
  },
  {
    path: '/pipeline',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'PipelineDashboard',
        component: () => import('@/views/pipeline/PipelineDashboardView.vue')
      },
      {
        path: 'leads',
        name: 'PipelineLeads',
        component: () => import('@/views/pipeline/PipelineLeadsView.vue')
      },
      {
        path: 'kanban',
        name: 'PipelineKanban',
        component: () => import('@/views/pipeline/PipelineKanbanView.vue')
      },
      {
        path: 'calendar',
        name: 'PipelineCalendar',
        component: () => import('@/views/pipeline/PipelineCalendarView.vue')
      },
      {
        path: 'unverified',
        name: 'PipelineUnverified',
        component: () => import('@/views/pipeline/PipelineUnverifiedView.vue')
      },
      {
        // Antes de ':id' para que 'landing' y 'backoffice' no se lean como id de un lead.
        path: 'landing',
        name: 'LandingAnalytics',
        component: () => import('@/views/pipeline/SiteAnalyticsView.vue'),
        props: { site: 'landing' }
      },
      {
        path: 'backoffice',
        name: 'BackofficeAnalytics',
        component: () => import('@/views/pipeline/SiteAnalyticsView.vue'),
        props: { site: 'backoffice' }
      },
      {
        path: ':id',
        name: 'PipelineDetail',
        component: () => import('@/views/pipeline/PipelineDetailView.vue')
      }
    ]
  },
  {
    path: '/billing',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        redirect: '/billing/commissions'
      },
      {
        path: 'commissions',
        name: 'BillingCommissions',
        component: () => import('@/views/billing/CommissionsListView.vue')
      },
      {
        path: 'invoices',
        name: 'BillingInvoices',
        component: () => import('@/views/billing/InvoicesListView.vue')
      },
      {
        // Formulario libre: lo que no sale de una fila de plan o de comision.
        path: 'emit',
        name: 'BillingEmit',
        component: () => import('@/views/billing/ManualEmitView.vue')
      },
      {
        // Links de pago con tarjeta (Culqi): la página que cobra sigue en el legacy.
        path: 'payment-links',
        name: 'BillingPaymentLinks',
        component: () => import('@/views/billing/PaymentLinksView.vue')
      },
      {
        path: 'plan-sales',
        name: 'BillingPlanSales',
        component: () => import('@/views/billing/PlanSalesListView.vue')
      },
      {
        // Proyectos y servicios a la medida, cobrados por cuotas o hitos.
        path: 'projects',
        name: 'BillingProjects',
        component: () => import('@/views/billing/ProjectsView.vue')
      },
      {
        path: 'projects/:id',
        name: 'BillingProjectDetail',
        component: () => import('@/views/billing/ProjectDetailView.vue')
      },
      {
        // Cargos de suscripción de Culqi que el webhook no aplicó solo.
        path: 'culqi-charges',
        name: 'BillingCulqiCharges',
        component: () => import('@/views/billing/CulqiChargesView.vue')
      },
      {
        // Ventas vigentes con el comprobante anulado o con un cargo de Culqi repetido.
        path: 'plan-sale-integrity',
        name: 'BillingPlanSaleIntegrity',
        component: () => import('@/views/billing/PlanSaleIntegrityView.vue')
      },
      {
        // El cierre del mes: comisiones calculadas al vuelo y emitibles. Es una
        // vista aparte de `commissions`, que lista las ya emitidas.
        path: 'commission-period',
        name: 'BillingCommissionPeriod',
        component: () => import('@/views/billing/CommissionPeriodView.vue')
      },
      {
        // Libro de comprobantes: lineas facturadas con sus etiquetas. Es donde
        // se clasifica lo que la sincronizacion no pudo etiquetar sola.
        path: 'ledger',
        name: 'BillingLedger',
        component: () => import('@/views/billing/LedgerItemsView.vue')
      },
      {
        // Ingresos facturados: lo realmente emitido, leido del libro de
        // comprobantes. No es el MRR, que proyecta desde los planes activos.
        path: 'income',
        name: 'BillingIncome',
        component: () => import('@/views/billing/LedgerIncomeView.vue')
      },
      {
        // Lineas agrupadas por codigo de producto: se etiqueta el concepto y
        // aplica a todas sus lineas.
        path: 'concepts',
        name: 'BillingConcepts',
        component: () => import('@/views/billing/LedgerConceptsView.vue')
      },
      {
        path: 'tags',
        name: 'BillingTags',
        component: () => import('@/views/billing/LedgerTagsView.vue')
      }
    ]
  },
  {
    // Estado de cuenta de un cliente: página suelta (sin menú) para imprimir o guardar en PDF.
    path: '/customers/:id/statement',
    name: 'CustomerStatement',
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    component: () => import('@/views/customers/CustomerStatementView.vue')
  },
  {
    // Directorio de clientes: quien paga (RUC/razón social) y sus tiendas.
    path: '/customers',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      { path: '', name: 'Customers', component: () => import('@/views/customers/CustomersView.vue') },
      { path: ':id', name: 'CustomerDetail', component: () => import('@/views/customers/CustomerDetailView.vue') }
    ]
  },
  {
    // Valoración de la empresa: solo Master.
    path: '/valuation',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      { path: '', name: 'Valuation', component: () => import('@/views/valuation/ValuationView.vue') }
    ]
  },
  {
    // Programas de convenio (Tu Empresa): el partner solo ve el suyo.
    path: '/programs',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      { path: '', name: 'Programs', component: () => import('@/views/programs/ProgramsView.vue') }
    ]
  },
  {
    // Contabilidad de gestión: gastos de la empresa. Área de finanzas.
    path: '/accounting',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      { path: '', redirect: '/accounting/expenses' },
      {
        path: 'expenses',
        name: 'AccountingExpenses',
        component: () => import('@/views/accounting/ExpensesView.vue')
      },
      {
        path: 'banks',
        name: 'AccountingBanks',
        component: () => import('@/views/accounting/BanksView.vue')
      },
      {
        path: 'payroll',
        name: 'AccountingPayroll',
        component: () => import('@/views/accounting/PayrollView.vue')
      },
      {
        // Cuenta corriente de cada socio: aportes, préstamos y retiros.
        path: 'partners',
        name: 'AccountingPartners',
        component: () => import('@/views/accounting/PartnersView.vue')
      },
      {
        path: 'results',
        name: 'AccountingResults',
        component: () => import('@/views/accounting/IncomeStatementView.vue')
      },
      {
        path: 'cash-flow',
        name: 'AccountingCashFlow',
        component: () => import('@/views/accounting/CashFlowView.vue')
      },
      {
        // Liquidación de impuestos del mes (control contra el PDT 621 y el PLAME) y retenciones recibidas.
        path: 'taxes',
        name: 'AccountingTaxes',
        component: () => import('@/views/accounting/TaxesView.vue')
      },
      {
        path: 'journal',
        name: 'AccountingJournal',
        component: () => import('@/views/accounting/JournalView.vue')
      },
      {
        path: 'chart',
        name: 'AccountingChart',
        component: () => import('@/views/accounting/ChartOfAccountsView.vue')
      },
      {
        path: 'payees',
        name: 'AccountingPayees',
        component: () => import('@/views/accounting/PayeesView.vue')
      },
      {
        path: 'categories',
        name: 'AccountingCategories',
        component: () => import('@/views/accounting/ExpenseCategoriesView.vue')
      }
    ]
  },
  {
    path: '/subscriptions',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'SubscriptionsList',
        component: () => import('@/views/subscriptions/SubscriptionsListView.vue')
      },
      {
        path: 'movement',
        name: 'SubscriptionMovement',
        component: () => import('@/views/subscriptions/SubscriptionMovementView.vue')
      },
      {
        path: ':id',
        name: 'SubscriptionDetail',
        component: () => import('@/views/subscriptions/SubscriptionDetailView.vue')
      }
    ]
  },
  {
    path: '/plans',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'PlansMatrix',
        component: () => import('@/views/plans/PlansMatrixView.vue')
      },
      {
        path: 'list',
        name: 'PlansList',
        component: () => import('@/views/plans/PlansListView.vue')
      },
      {
        path: 'pricing',
        name: 'PlansPricing',
        component: () => import('@/views/plans/PlansPricingView.vue')
      },
      {
        path: ':id',
        name: 'PlanDetail',
        component: () => import('@/views/plans/PlanDetailView.vue')
      }
    ]
  },
  {
    path: '/mcp-tokens',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'McpTokens',
        component: () => import('@/views/mcp-tokens/McpTokensView.vue')
      }
    ]
  },
  {
    path: '/complaints',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'ComplaintsList',
        component: () => import('@/views/complaints/ComplaintsListView.vue')
      },
      {
        path: ':id',
        name: 'ComplaintDetail',
        component: () => import('@/views/complaints/ComplaintDetailView.vue')
      }
    ]
  },
  {
    // Qué le preguntan los comerciantes al asistente del panel. Área platform.
    path: '/assistant-questions',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'AssistantQuestions',
        component: () => import('@/views/assistant/AssistantQuestionsView.vue')
      }
    ]
  },
  {
    path: '/broadcasts',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'Broadcasts',
        component: () => import('@/views/broadcasts/BroadcastsListView.vue')
      }
    ]
  },
  {
    path: '/benefits',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'Benefits',
        component: () => import('@/views/broadcasts/BenefitsListView.vue')
      }
    ]
  },
  {
    path: '/plugins',
    component: DashboardLayout,
    meta: { requiresAuth: true, requiresSuperAdmin: true },
    children: [
      {
        path: '',
        name: 'Plugins',
        component: () => import('@/views/plugins/PluginsManagementView.vue')
      }
    ]
  },
  {
    path: '/access-denied',
    name: 'AccessDenied',
    component: () => import('@/views/AccessDeniedView.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/dashboard'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// Navigation Guard
router.beforeEach((_to, _from, next) => {
  const authStore = useAuthStore()

  // Restore session if needed
  if (!authStore.isAuthenticated) {
    authStore.restoreSession()
  }

  const requiresAuth = _to.matched.some(record => record.meta.requiresAuth !== false)
  const requiresSuperAdmin = _to.matched.some(record => record.meta.requiresSuperAdmin === true)

  // Requires auth but not authenticated
  if (requiresAuth && !authStore.isAuthenticated) {
    if (_to.path !== '/login') {
      next('/login')
      return
    }
  }

  // Already authenticated and going to login
  if (_to.path === '/login' && authStore.isAuthenticated) {
    next(authStore.homePath)
    return
  }

  // Cada rol solo entra a las rutas de sus áreas. Quien tiene otra área va a
  // su pantalla de inicio en vez de a "acceso denegado": un rol de
  // contabilidad que abre /dashboard cae en Comprobantes.
  if (requiresSuperAdmin && !authStore.canPath(_to.path)) {
    next(authStore.hasPanelAccess ? authStore.homePath : '/access-denied')
    return
  }

  next()
})

// --- Versión nueva publicada con la pestaña abierta ---
//
// Cada pantalla se descarga la primera vez que se entra, desde un archivo cuyo
// nombre cambia en cada publicación. Una pestaña abierta desde antes sigue
// pidiendo los nombres viejos, que ya no existen: el servidor contesta la
// página de inicio en su lugar, la descarga falla y el clic no hace nada hasta
// refrescar. Acá se refresca solo, directo a donde se quería ir.
const RELOAD_KEY = 'stale-build-reload'

function isStaleBuildError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '')
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported|Unable to preload CSS|MIME type/i.test(message)
}

/** Recarga una sola vez cada 10 segundos: si el fallo es otro, no se queda en un bucle. */
function reloadTo(path: string) {
  let last = 0
  try {
    last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  } catch {
    // Sin sessionStorage se recarga igual: una vez basta en el caso normal.
  }
  if (Date.now() - last < 10_000) return
  window.location.assign(path)
}

router.onError((error, to) => {
  if (isStaleBuildError(error)) reloadTo(to.fullPath)
})

// Lo mismo para lo que se descarga fuera de una navegación (un componente diferido).
window.addEventListener('vite:preloadError', event => {
  event.preventDefault()
  reloadTo(window.location.pathname + window.location.search)
})

export default router
