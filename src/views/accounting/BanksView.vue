<template>
  <div class="space-y-6">
    <SectionTabs :tabs="ACCOUNTING_TABS" />

    <!-- Header -->
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Bancos</h1>
        <p class="text-sm text-gray-500 mt-1 max-w-3xl">
          Los movimientos que descargas de cada banco. Conciliar uno es decir a qué corresponde: al hacerlo queda
          registrado el cobro del comprobante o el pago del gasto, con la fecha y la referencia del banco.
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <Button
          v-if="authStore.areas.includes('accounting') && accounts.length > 0"
          label="Ingresos y egresos"
          icon="pi pi-chart-bar"
          severity="secondary"
          outlined
          v-tooltip.bottom="'Cuánto entró y salió de los bancos en un período, sin contar las transferencias entre cuentas propias'"
          @click="openInflows()"
        />
        <template v-if="authStore.canWriteFinance">
        <Button
          v-if="accounts.length > 0"
          label="Conciliar automáticamente"
          icon="pi pi-bolt"
          severity="secondary"
          outlined
          :loading="autoRunning"
          v-tooltip.bottom="'Cobros de Culqi por su código, sus abonos al banco, y consumos de proveedores que se reconocen por la glosa'"
          @click="runAuto"
        />
        <Button label="Nueva cuenta" icon="pi pi-plus" severity="secondary" outlined @click="openAccount(null)" />
        <Button label="Reporte de detracciones" icon="pi pi-file-import" severity="secondary" outlined @click="detractionsVisible = true" />
        <Button label="Importar movimientos" icon="pi pi-upload" @click="openImport" />
        </template>
      </div>
    </div>

    <!-- Lo que entró y salió en el mes -->
    <BankMonthScorecard
      v-if="authStore.areas.includes('accounting') && accounts.length > 0"
      @detail="openInflows"
    />

    <!-- Cuentas -->
    <div v-if="accounts.length > 0" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      <button
        v-for="account in accounts"
        :key="account.id"
        type="button"
        class="bg-white rounded-xl border p-5 text-left transition-colors hover:border-primary-300"
        :class="filters.account_id === account.id ? 'border-primary-400 ring-1 ring-primary-200' : 'border-gray-200'"
        @click="setAccount(account.id)"
      >
        <div class="flex items-center justify-between">
          <span class="text-sm font-medium text-gray-700">{{ account.name }}</span>
          <i
            v-if="authStore.canWriteFinance"
            class="pi pi-pencil text-xs text-gray-300 hover:text-gray-600"
            @click.stop="openAccount(account)"
          ></i>
        </div>
        <div v-if="account.is_cash" class="text-xs text-gray-400">Efectivo · se anota a mano</div>
        <template v-else>
          <div class="text-xs text-gray-400 font-mono">{{ account.number || 'sin número' }}</div>
          <div v-if="account.cci" class="text-xs text-gray-400 font-mono">CCI {{ account.cci }}</div>
        </template>
        <div class="text-2xl font-bold text-gray-900 mt-2">
          {{ account.balance !== null ? money(account.balance, account.currency) : '—' }}
        </div>
        <div class="text-xs text-gray-400 mt-1">
          <template v-if="account.is_cash">Según lo anotado</template>
          <template v-else-if="account.balance_at">Saldo al {{ formatDate(account.balance_at) }}</template>
          <template v-else>El archivo de este banco no trae saldo</template>
        </div>
        <div class="text-xs mt-1" :class="account.pending > 0 ? 'text-orange-600' : 'text-green-600'">
          {{ account.pending > 0 ? `${account.pending} por conciliar` : 'Todo conciliado' }}
          <span class="text-gray-400">· {{ account.movements }} movimientos</span>
        </div>
        <div v-if="account.is_cash && authStore.canWriteFinance" class="flex flex-wrap gap-x-3 gap-y-1 mt-3 text-xs font-medium text-primary">
          <span role="button" class="hover:underline" @click.stop="openCashMovement(account)"><i class="pi pi-plus text-[10px]"></i> Anotar</span>
          <span v-if="cashAccounts.some(a => a.currency !== account.currency)" role="button" class="hover:underline" @click.stop="openExchange(account)">
            <i class="pi pi-sync text-[10px]"></i> Cambio de moneda
          </span>
          <span role="button" class="hover:underline" @click.stop="openCount(account)"><i class="pi pi-calculator text-[10px]"></i> Arqueo</span>
        </div>
      </button>
    </div>

    <!-- Sin cuentas: por dónde empezar -->
    <div v-else-if="!loading" class="bg-white rounded-xl border border-gray-200 p-12 text-center">
      <i class="pi pi-building-columns text-4xl text-gray-300 mb-3"></i>
      <p class="text-gray-500 font-medium">Todavía no hay movimientos de banco</p>
      <p class="text-sm text-gray-400 mt-1 max-w-xl mx-auto">
        Descarga los movimientos en Excel desde la banca por internet y súbelos con "Importar movimientos". BBVA trae el
        número de cuenta y se crea sola; para BCP crea antes la cuenta con "Nueva cuenta".
      </p>
    </div>

    <template v-if="accounts.length > 0">
      <!-- Filters -->
      <div class="bg-white rounded-xl border border-gray-200 p-4">
        <div class="flex flex-wrap items-center gap-3">
          <div class="flex-1 min-w-[200px]">
            <span class="p-input-icon-left w-full">
              <i class="pi pi-search" />
              <InputText v-model="searchQuery" placeholder="Buscar en la descripción, la referencia o #ID..." class="w-full" @keyup.enter="applySearch" />
            </span>
          </div>
          <SelectButton v-model="filters.status" :options="statusOptions" optionLabel="label" optionValue="value" :allowEmpty="false" @change="reload" />
          <Dropdown v-model="directionFilter" :options="directionOptions" optionLabel="label" optionValue="value" class="w-40" @change="reload" />
          <InputText v-model="monthFilter" type="month" class="w-44" v-tooltip.top="'Un mes en particular'" @change="pickMonth" />
          <InputText v-model="dayFilter" type="date" class="w-44" v-tooltip.top="'Un día en particular'" @change="pickDay" />
        </div>
        <p class="text-xs text-gray-400 mt-3">
          {{ formatNumber(summary.movements) }} movimientos · entró {{ plain(summary.inflow) }} · salió {{ plain(-summary.outflow) }}
          <template v-if="summary.itf !== 0"> · ITF y comisiones {{ plain(-summary.itf) }}</template>
          <template v-if="!filters.account_id && mixedCurrencies"> (suma soles y dólares: filtra una cuenta para ver importes reales)</template>
        </p>
      </div>

      <!-- Error -->
      <div v-if="error" class="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
        <p class="text-red-700 font-medium">{{ error }}</p>
        <Button label="Reintentar" icon="pi pi-refresh" class="mt-4" severity="danger" outlined @click="load" />
      </div>

      <div v-else-if="!loading && movements.length === 0" class="bg-white rounded-xl border border-gray-200 p-12 text-center">
        <i class="pi pi-check-circle text-4xl text-gray-300 mb-3"></i>
        <p class="text-gray-500 font-medium">Nada con estos filtros</p>
        <p v-if="filters.status === 'pending'" class="text-sm text-gray-400 mt-1">No queda ningún movimiento por conciliar.</p>
        <p v-else-if="filters.status === 'unpaired'" class="text-sm text-gray-400 mt-1">Todas las transferencias, pagos de tarjeta y retiros tienen su otro lado.</p>
      </div>

      <div v-else class="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <!-- Varios que no son ingreso ni gasto: los ITF, las comisiones -->
        <div v-if="selected.length > 0" class="flex flex-wrap items-center gap-3 border-b border-gray-100 bg-gray-50 px-5 py-3">
          <span class="text-sm font-medium text-gray-700">{{ selected.length }} seleccionado{{ selected.length === 1 ? '' : 's' }}</span>
          <Dropdown v-model="bulkLabel" :options="otherOptions" optionLabel="label" optionValue="value" placeholder="No es ingreso ni gasto: es…" class="w-80" />
          <Button label="Marcar" icon="pi pi-check" :loading="saving" :disabled="!bulkLabel" @click="submitBulk" />
          <Button label="Quitar selección" text severity="secondary" @click="selected = []" />
        </div>

        <DataTable
          v-model:selection="selected" :value="movements" :loading="loading" dataKey="id" stripedRows class="p-datatable-sm"
          lazy removableSort :sortField="filters.sort" :sortOrder="filters.sort ? (filters.dir === 'asc' ? 1 : -1) : 0" @sort="onSort"
        >
          <Column v-if="authStore.canWriteFinance" selectionMode="multiple" style="width: 3rem" />

          <Column header="Fecha" sortable sortField="op_date" style="width: 120px">
            <template #body="{ data: row }">
              <span class="text-sm text-gray-600">{{ formatDate(row.op_date) }}</span>
              <div v-if="!filters.account_id" class="text-xs text-gray-400">{{ row.account_name }}</div>
              <div class="text-xs text-gray-400 font-mono">#{{ row.id }}</div>
            </template>
          </Column>

          <Column header="Movimiento" sortable sortField="description" style="min-width: 280px">
            <template #body="{ data: row }">
              <span class="text-sm text-gray-800">{{ row.description }}</span>
              <div v-if="row.payer && payerText(row.payer) !== ''" class="text-xs text-gray-500">
                <i class="pi pi-user" style="font-size: 0.65rem"></i> {{ payerText(row.payer) }}
              </div>
              <div v-if="row.reference" class="text-xs text-gray-400 font-mono">op. {{ row.reference }}</div>
            </template>
          </Column>

          <Column header="Importe" sortable sortField="amount" style="min-width: 130px">
            <template #body="{ data: row }">
              <span class="text-sm font-semibold block text-right tabular-nums" :class="row.amount >= 0 ? 'text-green-700' : 'text-gray-800'">
                {{ row.amount >= 0 ? '+' : '−' }} {{ money(Math.abs(row.amount), row.currency) }}
              </span>
              <span v-if="row.itf !== 0" class="text-xs text-gray-400 block text-right">
                {{ row.bank === 'Culqi' ? 'comisión' : 'ITF' }} {{ plain(Math.abs(row.itf)) }}
              </span>
            </template>
          </Column>

          <Column header="A qué corresponde" sortable sortField="status" style="min-width: 280px">
            <template #body="{ data: row }">
              <template v-if="row.links.length > 0">
                <div v-for="link in row.links" :key="link.id" class="text-sm text-gray-700">
                  {{ link.text }}
                  <span v-if="row.links.length > 1" class="text-xs text-gray-400">· {{ money(link.amount, row.currency) }}</span>
                  <RouterLink
                    v-if="linkRef(link)"
                    :to="linkRef(link)!.to"
                    class="block text-xs text-primary hover:underline"
                    @click.stop
                  >{{ linkRef(link)!.label }} <i class="pi pi-external-link" style="font-size: 0.65rem"></i></RouterLink>
                </div>
                <div v-if="row.remaining > 0" class="text-xs text-orange-600">falta conciliar {{ money(row.remaining, row.currency) }}</div>
              </template>
              <span v-else class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700">
                Por conciliar
              </span>
            </template>
          </Column>

          <Column header="" style="width: 170px">
            <template #body="{ data: row }">
              <Button
                v-if="row.manual && row.links.length === 0 && authStore.canWriteFinance"
                v-tooltip.top="'Borrar (anotado a mano)'"
                icon="pi pi-trash"
                size="small"
                text
                severity="danger"
                :loading="deletingId === row.id"
                @click="removeCashMovement(row)"
              />
              <Button
                v-if="authStore.canWrite('reconcile') || row.links.length > 0"
                :label="row.remaining > 0 ? 'Conciliar' : 'Ver'"
                :icon="row.remaining > 0 ? 'pi pi-link' : 'pi pi-eye'"
                size="small"
                :outlined="row.remaining > 0"
                :text="row.remaining === 0"
                @click="openReconcile(row)"
              />
            </template>
          </Column>
        </DataTable>

        <div v-if="meta.total_pages > 1" class="flex items-center justify-between px-5 py-3 border-t border-gray-100">
          <span class="text-sm text-gray-500">Página {{ meta.current_page }} de {{ meta.total_pages }}</span>
          <div class="flex gap-1">
            <Button icon="pi pi-chevron-left" text rounded size="small" :disabled="meta.current_page <= 1" @click="goToPage(meta.current_page - 1)" />
            <Button icon="pi pi-chevron-right" text rounded size="small" :disabled="meta.current_page >= meta.total_pages" @click="goToPage(meta.current_page + 1)" />
          </div>
        </div>
      </div>
    </template>

    <!-- Conciliar -->
    <Dialog :draggable="false" v-model:visible="reconcileVisible" modal header="A qué corresponde este movimiento" :style="{ width: '44rem' }">
      <div v-if="current" class="space-y-4">
        <div class="bg-gray-50 rounded-lg p-3 text-sm">
          <div class="flex items-start justify-between gap-4">
            <div>
              <div class="text-gray-800 font-medium">{{ current.description }}</div>
              <div class="text-xs text-gray-500 mt-0.5">
                <span class="font-mono">#{{ current.id }}</span> · {{ current.account_name }} · {{ formatDate(current.op_date) }}
                <template v-if="current.reference"> · op. {{ current.reference }}</template>
              </div>
              <div v-if="current.payer && payerText(current.payer) !== ''" class="text-xs text-gray-600 mt-0.5">
                Pagó: {{ payerText(current.payer) }}<template v-if="current.payer.note"> · «{{ current.payer.note }}»</template>
              </div>
            </div>
            <div class="text-right whitespace-nowrap">
              <div class="text-lg font-bold tabular-nums" :class="current.amount >= 0 ? 'text-green-700' : 'text-gray-900'">
                {{ current.amount >= 0 ? '+' : '−' }} {{ money(Math.abs(current.amount), current.currency) }}
              </div>
              <div v-if="current.remaining > 0 && current.links.length > 0" class="text-xs text-orange-600">
                falta {{ money(current.remaining, current.currency) }}
              </div>
            </div>
          </div>
        </div>

        <!-- Un resto de céntimos tras lo principal: redondeo (7599 a favor, 6599 en contra) -->
        <div
          v-if="current.remaining > 0 && current.remaining <= 1 && current.links.length > 0 && authStore.canWriteFinance"
          class="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm"
        >
          <span class="text-amber-800">
            Falta {{ money(current.remaining, current.currency) }}: si es un redondeo, ciérralo
            ({{ current.amount >= 0 ? 'a favor' : 'en contra' }}).
          </span>
          <Button label="Cerrar como redondeo" size="small" severity="secondary" outlined :loading="saving" @click="closeAsRounding" />
        </div>

        <!-- Lo ya conciliado -->
        <div v-if="current.links.length > 0" class="overflow-x-auto">
          <table class="w-full text-sm">
            <tbody>
              <tr v-for="link in current.links" :key="link.id" class="border-t border-gray-100 first:border-0">
                <td class="py-1.5 text-gray-700">
                  {{ link.text }}
                  <RouterLink
                    v-if="linkRef(link)"
                    :to="linkRef(link)!.to"
                    class="block text-xs text-primary hover:underline"
                    @click="reconcileVisible = false"
                  >{{ linkRef(link)!.label }} <i class="pi pi-external-link" style="font-size: 0.65rem"></i></RouterLink>
                  <div v-if="link.note" class="text-xs text-gray-400">{{ link.note }}</div>
                </td>
                <td class="py-1.5 text-right tabular-nums text-gray-800 whitespace-nowrap">{{ money(link.amount, current.currency) }}</td>
                <td class="py-1.5 text-right w-8">
                  <Button
                    v-if="authStore.canWriteFinance || (authStore.canWrite('reconcile') && link.kind === 'cobro')"
                    icon="pi pi-undo"
                    text
                    rounded
                    size="small"
                    severity="danger"
                    :loading="undoingId === link.id"
                    v-tooltip.top="link.kind === 'otro' ? 'Deshacer' : 'Deshacer: también quita el cobro o pago que se registró'"
                    @click="undo(link.id)"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Marcado "Préstamo" sin decir qué cuota: se puede enlazar con ella -->
        <LoanInstallmentPicker
          v-if="authStore.canWriteFinance && plainLoanMark(current)"
          :key="'loan' + current.id"
          :movement-id="current.id"
          :currency="current.currency"
          title="¿Qué cuota pagó?"
          @linked="onInstallmentLinked"
        />

        <!-- Marcado "Impuestos (SUNAT)": qué tributos pagó -->
        <template v-if="authStore.canWriteFinance && taxLinks.length">
          <div v-if="!retagTaxes" class="flex items-center justify-between gap-3 text-sm">
            <span v-if="taxLinks.some(l => !l.tax)" class="text-amber-700">No dice qué tributo se pagó.</span>
            <span v-else class="text-gray-500">Tributos indicados.</span>
            <Button :label="taxLinks.some(l => !l.tax) ? 'Indicar tributos' : 'Cambiar tributos'" size="small" text @click="retagTaxes = true" />
          </div>
          <SunatTaxSplit
            v-else
            :key="'tax-retag' + current.id"
            :movement-id="current.id"
            :currency="current.currency"
            :op-date="current.op_date"
            :available="taxRetagAvailable"
            :tax-labels="taxLabels"
            :existing="taxLinks"
            title="Qué se pagó a SUNAT"
            save-label="Guardar tributos"
            @saved="onTaxesSaved"
          />
        </template>

        <template v-if="current.remaining > 0 && authStore.canWrite('reconcile')">
          <SelectButton v-model="mode" :options="modeOptions" optionLabel="label" optionValue="value" :allowEmpty="false" />

          <!-- Cobro de un comprobante -->
          <template v-if="mode === 'cobro'">
            <p v-if="loadingSuggestions" class="text-sm text-gray-400"><i class="pi pi-spin pi-spinner mr-2"></i>Buscando comprobantes…</p>
            <template v-else>
              <div v-if="payerContext && payerContext.email" class="rounded-lg border border-gray-200 px-3 py-2 text-sm">
                <template v-if="payerContext.stores.length > 0">
                  <span class="text-gray-600">Por quien pagó, es de:</span>
                  <span v-for="(store, index) in payerContext.stores" :key="store.id">
                    {{ index > 0 ? ',' : '' }}
                    <RouterLink :to="`/stores/${store.id}`" target="_blank" class="text-primary hover:underline">{{ store.name }} (#{{ store.id }})</RouterLink>
                    <span class="text-xs text-gray-400"> {{ store.via }}</span>
                  </span>
                  <p v-if="!invoiceOptions.some(i => i.payer_match)" class="text-xs text-amber-700 mt-1">
                    No tiene comprobantes abiertos: si es su renovación, emítele el comprobante del plan desde su tienda y vuelve aquí.
                  </p>
                </template>
                <span v-else class="text-gray-500">
                  Ninguna tienda ni cliente tiene el correo {{ payerContext.email }}<template v-if="payerContext.documents.length"> ni el documento {{ payerContext.documents.join(', ') }}</template>.
                </span>
              </div>
              <span class="p-input-icon-left w-full">
                <i class="pi pi-search" />
                <InputText v-model="invoiceSearch" placeholder="Buscar otro comprobante por número, RUC o cliente" class="w-full" @keyup.enter="searchInvoices" />
              </span>
              <p v-if="invoiceOptions.length === 0" class="text-sm text-gray-500">
                No encontré un comprobante sin cobrar que calce. Búscalo arriba, o marca el movimiento como "No es un cobro".
              </p>
              <div v-else class="max-h-64 overflow-y-auto border border-gray-100 rounded-lg divide-y divide-gray-100">
                <label
                  v-for="invoice in invoiceOptions"
                  :key="invoice.id"
                  class="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-gray-50"
                  :class="{ 'bg-primary-50': pickedInvoice === invoice.id }"
                >
                  <RadioButton v-model="pickedInvoice" :value="invoice.id" @change="onPickInvoice(invoice)" />
                  <div class="flex-1 min-w-0">
                    <div class="text-sm text-gray-800">
                      <span class="font-medium">{{ invoice.number }}</span> · {{ invoice.customer_name }}
                    </div>
                    <div class="text-xs text-gray-500">
                      {{ formatDate(invoice.issue_date) }}
                      <span v-if="invoice.number_match" class="text-green-700"> · el número está en la glosa</span>
                      <span v-else-if="invoice.name_match" class="text-green-700"> · el nombre está en la glosa</span>
                      <span v-if="invoice.same_amount" class="text-green-700"> · mismo importe</span>
                      <span v-else-if="invoice.net_of_detraction" class="text-amber-700"> · calza con el neto de detracción</span>
                      <span v-if="invoice.document_match" class="text-green-700"> · mismo RUC</span>
                      <span v-if="invoice.payer_match" class="text-green-700"> · de quien pagó</span>
                      <span v-if="invoice.detraction_match && !invoice.usd_detraction" class="text-green-700"> · el importe es su detracción</span>
                      <span v-if="invoice.confirms_payment" class="text-green-700">
                        · confirma el cobro anotado el {{ formatDate(invoice.confirms_payment.paid_at) }}{{ invoice.confirms_payment.method ? ` (${invoice.confirms_payment.method})` : '' }}
                      </span>
                    </div>
                    <div v-if="invoice.foreign_detraction && !invoice.usd_detraction" class="text-xs text-gray-700">
                      Factura en dólares: el depósito se aplica como su detracción, al tipo de cambio implícito.
                    </div>
                    <div v-if="invoice.usd_detraction" class="text-xs">
                      <span class="text-gray-700">
                        Detracción de factura en dólares: se abonan {{ money(invoice.usd_detraction.usd, 'USD') }}
                        (TC {{ invoice.usd_detraction.implied_rate.toFixed(3) }}; la factura, a {{ invoice.usd_detraction.invoice_rate.toFixed(3) }})
                      </span>
                      <span v-if="invoice.usd_detraction.rate_match" class="text-green-700"> · calza con el TC oficial de su fecha</span>
                    </div>
                    <div v-if="invoice.pen_for_usd" class="text-xs text-gray-700">
                      Factura en dólares: el depósito sale a TC {{ invoice.pen_for_usd.implied_rate.toFixed(3) }}
                      (oficial {{ invoice.pen_for_usd.official_rate.toFixed(3) }})
                      <span v-if="Math.abs(invoice.pen_for_usd.deviation) <= 0.01" class="text-green-700"> · calza con el TC oficial</span>
                    </div>
                    <div v-else-if="invoice.foreign_pen" class="text-xs text-gray-700">Factura en dólares: se cobra en soles.</div>
                  </div>
                  <div class="text-sm tabular-nums text-gray-800 whitespace-nowrap">{{ money(invoice.open_amount, invoice.currency) }}</div>
                </label>
              </div>

              <!-- Un depósito que cubre varias facturas del mismo cliente -->
              <div v-if="pickedCustomer && !customerOpen">
                <Button
                  :label="`Repartir entre lo pendiente de ${pickedCustomer.name}`"
                  icon="pi pi-sitemap"
                  text
                  size="small"
                  :loading="loadingCustomer"
                  @click="loadCustomer"
                />
              </div>
              <div v-if="customerOpen" class="border border-primary/30 bg-primary/5 rounded-lg p-3 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <div class="text-sm font-medium text-gray-800">Pendiente de {{ customerOpen.customer_name }}</div>
                  <Button label="Volver a una sola" text size="small" severity="secondary" @click="customerOpen = null" />
                </div>
                <p class="text-xs text-gray-500">
                  El depósito se aplica de la factura más antigua a la más nueva. Desmarca las que ya se cobraron por otro
                  lado o las que este pago no cubre.
                </p>
                <label class="flex items-start gap-2 text-sm text-gray-700 cursor-pointer">
                  <Checkbox v-model="customerRetention" binary class="mt-0.5" />
                  <span>
                    Neto de retención 3 %
                    <span class="block text-xs text-gray-500">
                      Aplica el 97 % a cada factura. El 3 % queda con saldo hasta registrar el comprobante de retención en Impuestos.
                    </span>
                  </span>
                </label>
                <div class="max-h-64 overflow-y-auto bg-white border border-gray-100 rounded-lg divide-y divide-gray-100">
                  <label v-for="invoice in customerOpen.invoices" :key="invoice.id" class="flex items-center gap-3 px-3 py-2 cursor-pointer">
                    <Checkbox v-model="customerChosen" :value="invoice.id" />
                    <div class="flex-1 min-w-0">
                      <div class="text-sm text-gray-800">
                        <span class="font-medium">{{ invoice.number }}</span>
                        <span class="text-xs text-gray-500"> · {{ formatDate(invoice.issue_date) }}</span>
                        <span v-if="invoice.unconfirmed" class="text-xs text-amber-600"> · sin confirmar</span>
                      </div>
                      <div class="text-xs text-gray-500">saldo {{ money(invoice.open_amount, current.currency) }}</div>
                    </div>
                    <div class="text-right whitespace-nowrap">
                      <div v-if="customerPlan[invoice.id]" class="text-sm tabular-nums font-medium text-gray-900">
                        {{ money(customerPlan[invoice.id] ?? 0, current.currency) }}
                      </div>
                      <div v-else class="text-sm text-gray-300">-</div>
                      <div v-if="customerPlan[invoice.id] && (customerPlan[invoice.id] ?? 0) < invoice.open_amount" class="text-xs text-amber-600">
                        quedan {{ money(invoice.open_amount - (customerPlan[invoice.id] ?? 0), current.currency) }}
                        <template v-if="customerRetention && (customerPlan[invoice.id] ?? 0) === invoice.net_of_retention"> de retención</template>
                      </div>
                    </div>
                  </label>
                </div>
                <div class="flex flex-wrap justify-between gap-x-6 gap-y-1 text-xs text-gray-600">
                  <span>Se aplican <strong>{{ money(customerSummary.applied, current.currency) }}</strong> a {{ customerSummary.count }} comprobantes</span>
                  <span v-if="customerSummary.unapplied > 0" class="text-amber-700">
                    Sobran {{ money(customerSummary.unapplied, current.currency) }} del depósito
                  </span>
                  <span v-if="customerSummary.debt > 0">El cliente queda debiendo {{ money(customerSummary.debt, current.currency) }}</span>
                </div>
              </div>
            </template>
          </template>

          <!-- Pago de uno o varios gastos ya registrados -->
          <template v-else-if="mode === 'pago'">
            <div class="flex gap-2">
              <InputText
                v-model="expenseSearch"
                placeholder="Buscar gasto por proveedor, descripción o número"
                class="flex-1"
                @keydown.enter.prevent="searchExpenses"
              />
              <Button icon="pi pi-search" outlined :loading="loadingSuggestions" @click="searchExpenses" />
            </div>
            <p v-if="loadingSuggestions" class="text-sm text-gray-400"><i class="pi pi-spin pi-spinner mr-2"></i>Buscando gastos…</p>
            <template v-else>
              <p v-if="expenseRows.length === 0" class="text-sm text-gray-500">
                No hay un gasto por pagar que calce por importe o por nombre. Búscalo arriba o, si no está registrado, usa "Gasto nuevo".
              </p>
              <div v-else class="max-h-72 overflow-y-auto border border-gray-100 rounded-lg divide-y divide-gray-100">
                <div
                  v-for="expense in expenseRows"
                  :key="expense.id"
                  class="flex items-center gap-3 px-3 py-2 hover:bg-gray-50"
                  :class="{ 'bg-primary-50': isExpensePicked(expense) }"
                >
                  <Checkbox :modelValue="isExpensePicked(expense)" binary @update:modelValue="toggleExpense(expense, $event)" />
                  <div class="flex-1 min-w-0 cursor-pointer" @click="toggleExpense(expense, !isExpensePicked(expense))">
                    <div class="text-sm text-gray-800">
                      <span class="font-medium">{{ expense.payee_name }}</span> · {{ expense.category_name }}
                    </div>
                    <div class="text-xs text-gray-500 truncate">
                      {{ formatDate(expense.issue_date) }} · {{ expense.document_number || formatMonthYear(expense.period) }}
                      <span v-if="expense.description"> · {{ expense.description }}</span>
                      <span v-if="expense.same_amount" class="text-green-700"> · mismo importe</span>
                      <span v-if="expense.unconfirmed_payment" class="text-green-700"> · confirma el pago anotado el {{ formatDate(expense.unconfirmed_payment) }}</span>
                      <span v-if="expense.name_match" class="text-green-700"> · el nombre está en la glosa</span>
                      <span v-if="expense.usd_for_pen" class="text-gray-700"> · en soles: se paga al tipo de cambio</span>
                    </div>
                  </div>
                  <div class="text-right whitespace-nowrap">
                    <InputNumber
                      v-if="expensePlan[expense.id] !== undefined"
                      v-model="expensePlan[expense.id]"
                      :minFractionDigits="2"
                      :maxFractionDigits="2"
                      :min="0"
                      :max="expense.open_amount"
                      inputClass="w-28 text-right text-sm"
                    />
                    <div class="text-xs tabular-nums text-gray-500">{{ expense.unconfirmed_payment ? 'pago' : 'saldo' }} {{ money(expense.open_amount, expense.currency) }}</div>
                  </div>
                </div>
              </div>
              <!-- Salida en dólares que paga un gasto en soles -->
              <div v-if="usdPenExpense?.usd_for_pen" class="space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
                <p class="text-sm text-gray-700">
                  {{ usdPenExpense.payee_name }}: gasto en soles ({{ money(usdPenExpense.open_amount, 'PEN') }} por pagar) pagado
                  desde la cuenta en dólares. Al gasto se le abonan los soles que indiques con los dólares que indiques; contra el
                  TC oficial ({{ usdPenExpense.usd_for_pen.official_rate.toFixed(3) }}), la diferencia va a diferencia de cambio.
                </p>
                <p v-if="usdPenExpense.usd_for_pen.glosa_soles" class="text-xs text-green-700">
                  La glosa dice {{ money(usdPenExpense.usd_for_pen.glosa_soles, 'PEN') }}
                  (TC {{ (usdPenExpense.usd_for_pen.glosa_soles / current.remaining).toFixed(3) }}).
                </p>
                <div class="flex flex-wrap items-end gap-3">
                  <div class="w-44">
                    <label class="block text-sm font-medium text-gray-600 mb-1">Dólares que se aplican</label>
                    <InputNumber v-model="usdPenUsd" :minFractionDigits="2" :maxFractionDigits="2" :min="0" :max="current.remaining" prefix="US$ " class="w-full" />
                  </div>
                  <div class="w-44">
                    <label class="block text-sm font-medium text-gray-600 mb-1">Soles que se abonan</label>
                    <InputNumber v-model="usdPenSoles" :minFractionDigits="2" :maxFractionDigits="2" :min="0" :max="usdPenExpense.open_amount" prefix="S/ " class="w-full" />
                  </div>
                  <p v-if="usdPenSoles && usdPenUsd" class="text-xs text-gray-500 pb-2">
                    TC {{ (usdPenSoles / usdPenUsd).toFixed(3) }} ·
                    quedan {{ money(Math.max(usdPenExpense.open_amount - usdPenSoles, 0), 'PEN') }} por pagar
                    <template v-if="current.remaining - usdPenUsd > 0.004">
                      · sobran {{ money(current.remaining - usdPenUsd, 'USD') }} del movimiento para otro gasto
                    </template>
                  </p>
                </div>
              </div>
              <div v-if="expenseSummary.count > 0" class="flex flex-wrap justify-between gap-x-6 gap-y-1 text-xs text-gray-600">
                <span>Se aplican <strong>{{ money(expenseSummary.applied, current.currency) }}</strong> a {{ expenseSummary.count }} {{ expenseSummary.count === 1 ? 'gasto' : 'gastos' }}</span>
                <span v-if="expenseSummary.left > 0.004" class="text-amber-700">
                  Faltan {{ money(expenseSummary.left, current.currency) }} del movimiento (queda abierto para otra parte)
                </span>
                <span v-else-if="expenseSummary.left < -0.004" class="text-red-600">
                  Te pasas por {{ money(-expenseSummary.left, current.currency) }}
                </span>
                <span v-else class="text-green-700">Cuadra con el movimiento</span>
              </div>
            </template>
          </template>

          <!-- Devolución de un gasto ya pagado -->
          <template v-else-if="mode === 'reembolso'">
            <p class="text-xs text-gray-500">
              El gasto baja a lo que costó de verdad (lo pagado menos lo devuelto) y esta entrada queda conciliada contra él.
            </p>
            <div class="flex gap-2">
              <InputText
                v-model="refundSearch"
                placeholder="Buscar el gasto por proveedor, descripción o número"
                class="flex-1"
                @keydown.enter.prevent="searchRefunds"
              />
              <Button icon="pi pi-search" outlined :loading="loadingRefunds" @click="searchRefunds" />
            </div>
            <p v-if="loadingRefunds" class="text-sm text-gray-400"><i class="pi pi-spin pi-spinner mr-2"></i>Buscando gastos…</p>
            <template v-else>
              <p v-if="refundOptions.length === 0" class="text-sm text-gray-500">
                No hay un gasto pagado en {{ current.currency === 'USD' ? 'dólares' : 'soles' }} que se parezca a la glosa. Búscalo arriba.
              </p>
              <div v-else class="max-h-72 overflow-y-auto border border-gray-100 rounded-lg divide-y divide-gray-100">
                <label
                  v-for="expense in refundOptions"
                  :key="expense.id"
                  class="flex items-center gap-3 px-3 py-2 hover:bg-gray-50 cursor-pointer"
                  :class="{ 'bg-primary-50': refundPicked === expense.id }"
                >
                  <RadioButton v-model="refundPicked" :value="expense.id" />
                  <div class="flex-1 min-w-0">
                    <div class="text-sm text-gray-800">
                      <span class="font-medium">{{ expense.payee_name }}</span> · {{ expense.category_name }}
                    </div>
                    <div class="text-xs text-gray-500 truncate">
                      {{ formatDate(expense.issue_date) }} · {{ expense.document_number || formatMonthYear(expense.period) }}
                      <span v-if="expense.description"> · {{ expense.description }}</span>
                      <span v-if="!expense.fits" class="text-orange-600"> · se pagó menos de lo que entra</span>
                    </div>
                  </div>
                  <div class="text-right whitespace-nowrap text-sm tabular-nums">
                    <div>{{ money(expense.paid_amount, expense.currency) }}</div>
                    <div class="text-xs text-gray-400">pagado</div>
                  </div>
                </label>
              </div>
              <div v-if="pickedRefund" class="flex flex-wrap items-end gap-3">
                <div>
                  <label class="block text-xs text-gray-500 mb-1">Devuelto</label>
                  <InputNumber v-model="partAmount" :minFractionDigits="2" :maxFractionDigits="2" :min="0" inputClass="w-32 text-right" />
                </div>
                <p class="text-xs text-gray-600 pb-2">
                  El gasto queda en
                  <b>{{ money(Math.max(pickedRefund.total - (partAmount ?? 0), 0), pickedRefund.currency) }}</b>
                  (era {{ money(pickedRefund.total, pickedRefund.currency) }}).
                </p>
              </div>
            </template>
          </template>

          <!-- Gasto que no estaba registrado -->
          <template v-else-if="mode === 'gasto'">
            <p class="text-xs text-gray-500">
              Crea el gasto por {{ money(current.remaining, current.currency) }} con la fecha del movimiento y lo deja pagado.
            </p>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-sm font-medium text-gray-600 mb-1">A quién se pagó *</label>
                <Dropdown v-model="newExpense.payee_id" :options="payees" optionLabel="name" optionValue="id" filter placeholder="Proveedor o persona" class="w-full" @change="onPayee" />
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-600 mb-1">Categoría *</label>
                <Dropdown v-model="newExpense.category_id" :options="categoryOptions" optionLabel="label" optionValue="value" filter placeholder="En qué se gastó" class="w-full" />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-sm font-medium text-gray-600 mb-1">Corresponde al mes</label>
                <InputText v-model="newExpense.period" type="month" class="w-full" />
                <p class="text-xs text-gray-400 mt-1">Vacío: el mes del movimiento.</p>
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-600 mb-1">Descripción</label>
                <InputText v-model="newExpense.description" maxlength="255" class="w-full" :placeholder="current.description" />
              </div>
            </div>
          </template>

          <!-- No es ingreso ni gasto -->
          <template v-else>
            <div>
              <label class="block text-sm font-medium text-gray-600 mb-1">Qué es *</label>
              <Dropdown v-model="other.label" :options="otherOptions" optionLabel="label" optionValue="value" placeholder="Elige" class="w-full" />
            </div>
            <!-- Efectivo que pasó por una casa de cambio: varios retiros y depósitos, en las dos monedas -->
            <div v-if="other.label === 'transferencia' && cashLegs.some(l => l.currency !== current?.currency)" class="rounded-lg border border-gray-200 p-3 space-y-2">
              <div class="text-sm font-medium text-gray-700">¿Fue un cambio en casa de cambio?</div>
              <p class="text-xs text-gray-500">
                Marca el retiro y el depósito. Pasan por las cajas y la diferencia con el TC oficial va a diferencia de cambio.
              </p>
              <label v-for="leg in cashLegs" :key="leg.id" class="flex items-start gap-2 text-sm cursor-pointer">
                <Checkbox v-model="cashChosen" :value="leg.id" class="mt-0.5" />
                <span>
                  <span class="font-medium text-gray-800">{{ leg.account_name }}</span>
                  · {{ formatDate(leg.op_date) }} · {{ leg.description }}
                  · <span class="tabular-nums">{{ leg.amount < 0 ? '−' : '+' }} {{ money(Math.abs(leg.amount), leg.currency) }}</span>
                </span>
              </label>
              <div v-if="cashRateWarning" class="rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800 space-y-1">
                <div>{{ cashRateWarning }}</div>
                <label class="flex items-center gap-2 cursor-pointer">
                  <Checkbox v-model="cashRateConfirmed" binary />
                  <span>El tipo de cambio es real: registrar igual</span>
                </label>
              </div>
              <div class="flex items-center justify-between gap-3">
                <span v-if="cashPlan" class="text-xs text-gray-600">
                  Entregaste {{ money(cashPlan.paid, cashPlan.from) }}, recibiste {{ money(cashPlan.received, cashPlan.to) }}
                  · TC <span class="font-semibold tabular-nums">{{ cashPlan.rate.toFixed(4) }}</span>
                </span>
                <span v-else class="text-xs text-gray-400">Marca efectivo que sale en una moneda y entra en la otra.</span>
                <Button label="Registrar el cambio" size="small" :disabled="!cashPlan || (!!cashRateWarning && !cashRateConfirmed)" :loading="saving" @click="submitCashLegs" />
              </div>
            </div>
            <LoanInstallmentPicker
              v-if="other.label === 'prestamo' && current.amount < 0"
              :key="'loan-new' + current.id"
              :movement-id="current.id"
              :currency="current.currency"
              title="La cuota que se pagó (o concilia sin cuota con el botón de abajo)"
              @linked="onInstallmentLinked"
            />
            <SunatTaxSplit
              v-if="other.label === 'impuestos'"
              :key="'tax-new' + current.id + '-' + current.remaining"
              :movement-id="current.id"
              :currency="current.currency"
              :op-date="current.op_date"
              :available="current.remaining"
              :tax-labels="taxLabels"
              :note="other.note"
              title="Qué se pagó a SUNAT"
              save-label="Conciliar"
              @saved="onTaxesSaved"
            />
            <div v-if="other.label === 'transferencia'" class="rounded-lg border border-gray-200 p-3 space-y-2">
              <div class="text-sm font-medium text-gray-700">El otro lado, en la otra cuenta</div>
              <div v-if="transferLoading" class="text-sm text-gray-400">Buscando…</div>
              <template v-else>
                <label v-for="c in transferCandidates" :key="c.id" class="flex items-start gap-2 text-sm cursor-pointer">
                  <RadioButton v-model="other.counterpart" :value="c.id" class="mt-0.5" />
                  <span>
                    <span class="font-medium text-gray-800">{{ c.account_name }}</span>
                    · {{ formatDate(c.op_date) }} · {{ c.description }}
                    · <span class="tabular-nums">{{ money(Math.abs(c.amount), c.currency ?? current?.currency ?? 'PEN') }}</span>
                    <span v-if="c.fee > 0" class="text-xs text-gray-500"> (comisión del banco {{ money(c.fee, current?.currency ?? 'PEN') }})</span>
                    <span v-if="c.fx" class="text-xs text-gray-500">
                      (cambio de moneda: TC {{ c.fx.rate.toFixed(4) }}; oficial {{ c.fx.official.toFixed(3) }}, la diferencia va a diferencia de cambio)
                    </span>
                  </span>
                </label>
                <label v-for="cash in cashFor(current)" :key="'cash' + cash.id" class="flex items-start gap-2 text-sm cursor-pointer">
                  <RadioButton v-model="other.counterpart" :value="-cash.id" class="mt-0.5" />
                  <span>
                    <span class="font-medium text-gray-800">{{ current && current.amount < 0 ? 'Fue a' : 'Salió de' }} {{ cash.name }}</span>
                    <span class="text-xs text-gray-500"> (en efectivo: se anota en la caja y quedan conciliados los dos)</span>
                  </span>
                </label>
                <label class="flex items-center gap-2 text-sm cursor-pointer text-gray-600">
                  <RadioButton v-model="other.counterpart" :value="null" />
                  Marcar solo este lado (el otro no está importado)
                </label>
                <p class="text-xs text-gray-500">
                  Se concilian los dos movimientos; si el que sale es mayor, la diferencia queda como comisión del banco
                  (llega facturada por el SIRE). Deshacer un lado deshace los dos.
                </p>
              </template>
            </div>
            <!-- De qué socio es y qué es: arma su cuenta corriente (Contabilidad → Socios) -->
            <div v-if="other.label === 'socios' && partners.length" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-sm font-medium text-gray-600 mb-1">Socio</label>
                <Dropdown v-model="other.partnerId" :options="partners" optionLabel="name" optionValue="id" placeholder="Elige" class="w-full" showClear />
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-600 mb-1">Qué es</label>
                <Dropdown v-model="other.partnerKind" :options="partnerKindOptions" optionLabel="label" optionValue="value" placeholder="Elige" class="w-full" showClear />
              </div>
              <p class="sm:col-span-2 text-xs text-gray-500">
                Préstamo: la empresa se lo debe al socio. Gasto personal o adelanto: el socio se lo debe a la empresa. Capital: no se devuelve.
              </p>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-600 mb-1">Nota</label>
              <InputText v-model="other.note" maxlength="255" class="w-full" placeholder="Opcional" />
            </div>
          </template>

          <!-- Depósito en soles que paga una factura en dólares -->
          <div v-if="mode === 'cobro' && !customerOpen && pickedPenUsd" class="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
            <p class="text-sm text-gray-700">
              Factura en dólares cobrada en soles: el movimiento se concilia completo
              ({{ money(current?.remaining ?? 0, 'PEN') }}) y a la factura se le abonan los dólares que indiques.
              Lo que no calce con el tipo de cambio de la factura va a diferencia de cambio.
            </p>
            <template v-if="pickedPenUsd.fit">
              <p class="text-xs text-gray-600">
                TC del depósito {{ pickedPenUsd.fit.implied_rate.toFixed(3) }} · oficial del día {{ pickedPenUsd.fit.official_rate.toFixed(3) }}
                <span v-if="Math.abs(pickedPenUsd.fit.deviation) > 0.01" class="text-amber-700">
                  · entraron {{ money(Math.abs(pickedPenUsd.fit.fx_difference), 'PEN') }}
                  {{ pickedPenUsd.fit.fx_difference < 0 ? 'menos' : 'más' }} de lo que vale el saldo al TC oficial
                  ({{ (pickedPenUsd.fit.deviation * 100).toFixed(1) }} %)
                </span>
              </p>
              <div v-if="pickedPenUsd.fit.shortfall_usd > 0.004" class="space-y-2">
                <label class="flex items-start gap-2 text-sm cursor-pointer">
                  <RadioButton v-model="penUsdChoice" value="full" @change="usdAmount = pickedPenUsd.fit.open_usd" />
                  <span>
                    <b>Cerrar la factura</b>: abonar {{ money(pickedPenUsd.fit.open_usd, 'USD') }}. La diferencia es pérdida por tipo de cambio.
                  </span>
                </label>
                <label class="flex items-start gap-2 text-sm cursor-pointer">
                  <RadioButton v-model="penUsdChoice" value="official" @change="usdAmount = pickedPenUsd.fit.usd_at_official" />
                  <span>
                    <b>Cobro parcial</b>: abonar {{ money(pickedPenUsd.fit.usd_at_official, 'USD') }} (al TC oficial) y dejar
                    {{ money(pickedPenUsd.fit.shortfall_usd, 'USD') }} por cobrar al cliente.
                  </span>
                </label>
              </div>
            </template>
            <div class="w-48">
              <label class="block text-sm font-medium text-gray-600 mb-1">Dólares que se abonan</label>
              <InputNumber v-model="usdAmount" :minFractionDigits="2" :maxFractionDigits="2" :min="0" prefix="US$ " class="w-full" @input="penUsdChoice = null" />
            </div>
          </div>

          <!-- Importe de esta parte: solo cuando se cruza con un comprobante o un gasto -->
          <div v-if="mode === 'cobro' && !customerOpen && !pickedUsdDetraction && !pickedPenUsd" class="flex items-end gap-3">
            <div class="w-48">
              <label class="block text-sm font-medium text-gray-600 mb-1">Importe a aplicar</label>
              <InputNumber v-model="partAmount" :minFractionDigits="2" :maxFractionDigits="2" :min="0" class="w-full" />
            </div>
            <p class="text-xs text-gray-500 pb-2">
              Si el movimiento cubre varios comprobantes, aplica una parte a cada uno: el diálogo queda abierto mientras
              falte conciliar.
            </p>
          </div>
        </template>
      </div>
      <template #footer>
        <Button label="Cerrar" text severity="secondary" @click="reconcileVisible = false" />
        <Button
          v-if="current && current.remaining > 0 && authStore.canWrite('reconcile') && !(mode === 'otro' && other.label === 'impuestos')"
          :label="mode === 'cobro' && customerOpen ? 'Aplicar el reparto' : 'Conciliar'"
          icon="pi pi-check"
          :loading="saving"
          @click="submitReconcile"
        />
      </template>
    </Dialog>

    <!-- Reporte de detracciones de SUNAT: se monta al abrir para empezar limpio -->
    <DetractionReportDialog v-if="detractionsVisible" v-model:visible="detractionsVisible" @applied="reload" />
    <BankInflowsDialog v-if="inflowsVisible" v-model:visible="inflowsVisible" :initial-from="inflowsRange?.[0]" :initial-to="inflowsRange?.[1]" @show-movement="showMovement" />

    <!-- Importar -->
    <Dialog :draggable="false" v-model:visible="importVisible" modal header="Importar movimientos del banco" :style="{ width: '36rem' }">
      <div class="space-y-4">
        <p class="text-sm text-gray-500">
          Sube el archivo tal como se descarga: el Excel de movimientos de BBVA, de BCP o de la cuenta de detracciones
          del Banco de la Nación, el CSV de movimientos de Culqi, o el PDF del estado de cuenta. Primero ves qué
          entraría; lo que ya se importó no se repite, aunque después llegue el mismo movimiento en el estado de cuenta.
        </p>
        <input type="file" accept=".xls,.xlsx,.csv,.pdf,.md" class="block w-full text-sm text-gray-600" @change="onFile" />

        <div v-if="isPdf">
          <label class="block text-sm font-medium text-gray-600 mb-1">Clave del PDF</label>
          <div class="flex gap-2">
            <InputText v-model="pdfPassword" type="password" autocomplete="off" class="flex-1" placeholder="La que pide el banco para abrirlo" @keyup.enter="refreshPreview" />
            <Button label="Leer" severity="secondary" outlined :loading="importLoading" @click="refreshPreview" />
          </div>
          <p class="text-xs text-gray-500 mt-1">Solo se usa para leer este archivo; no se guarda.</p>
        </div>

        <p v-if="importLoading" class="text-sm text-gray-400"><i class="pi pi-spin pi-spinner mr-2"></i>Leyendo el archivo…</p>

        <div v-if="(preview?.currencies?.length ?? 0) > 1">
          <label class="block text-sm font-medium text-gray-600 mb-1">Moneda a cargar</label>
          <SelectButton
            :modelValue="preview!.currency"
            :options="[{ label: 'Soles', value: 'PEN' }, { label: 'Dólares', value: 'USD' }]"
            optionLabel="label"
            optionValue="value"
            :allowEmpty="false"
            @update:modelValue="chooseImportCurrency"
          />
          <p class="text-xs text-gray-500 mt-1">El archivo trae las dos monedas: cada una va a su cuenta. Carga una y después la otra.</p>
        </div>

        <div v-if="preview?.needs_account">
          <label class="block text-sm font-medium text-gray-600 mb-1">¿De qué cuenta es? *</label>
          <Dropdown
            v-model="importAccountId"
            :options="accountsFor(preview.currency)"
            optionLabel="name"
            optionValue="id"
            placeholder="Elige la cuenta"
            class="w-full"
            @change="refreshPreview"
          />
          <p class="text-xs text-gray-500 mt-1">
            El archivo de {{ preview.bank }} no dice de qué cuenta es. Si no está en la lista, créala antes con "Nueva cuenta".
          </p>
        </div>

        <div v-if="preview" class="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
          <div class="flex justify-between">
            <span class="text-gray-500">Cuenta</span>
            <span class="text-gray-800">
              {{ preview.account_name ?? (preview.will_create_account ? `${preview.bank} ${preview.account_number} (se crea)` : 'por elegir') }}
            </span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-500">Período</span>
            <span class="text-gray-800">{{ preview.from ? formatDate(preview.from) : '-' }} al {{ preview.to ? formatDate(preview.to) : '-' }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-500">Movimientos nuevos</span>
            <span class="font-semibold text-gray-900 tabular-nums">{{ preview.created }} de {{ preview.read }}</span>
          </div>
          <p v-for="w in preview.warnings ?? []" :key="w" class="text-xs text-amber-700">{{ w }}</p>
          <div v-if="preview.duplicates > 0" class="flex justify-between">
            <span class="text-gray-500">Ya importados (se saltan)</span>
            <span class="tabular-nums text-gray-800">{{ preview.duplicates }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-500">Entra / sale</span>
            <span class="tabular-nums text-gray-800">
              {{ money(preview.inflow, preview.currency) }} / {{ money(-preview.outflow, preview.currency) }}
            </span>
          </div>
          <div v-if="preview.balance !== null" class="flex justify-between">
            <span class="text-gray-500">Saldo que informa el banco</span>
            <span class="tabular-nums text-gray-800">{{ money(preview.balance, preview.currency) }}</span>
          </div>
        </div>
      </div>
      <template #footer>
        <Button label="Cancelar" text severity="secondary" @click="importVisible = false" />
        <Button
          label="Importar"
          icon="pi pi-check"
          :loading="saving"
          :disabled="!preview || preview.created === 0 || (preview.needs_account && !importAccountId)"
          @click="submitImport"
        />
      </template>
    </Dialog>

    <!-- Cuenta -->
    <Dialog :draggable="false" v-model:visible="accountVisible" modal :header="editingAccount ? 'Editar cuenta' : 'Nueva cuenta'" :style="{ width: '28rem' }">
      <div class="space-y-4">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1">Banco *</label>
            <Dropdown v-model="accountForm.bank" :options="BANKS" editable placeholder="BCP, BBVA…" class="w-full" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1">Moneda</label>
            <SelectButton v-model="accountForm.currency" :options="currencyOptions" optionLabel="label" optionValue="value" :allowEmpty="false" />
          </div>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-600 mb-1">Nombre *</label>
          <InputText v-model="accountForm.name" maxlength="80" placeholder="BCP soles" class="w-full" />
          <p class="text-xs text-gray-400 mt-1">Es lo que queda como "medio" en cada cobro o pago que se concilie con esta cuenta.</p>
        </div>
        <p v-if="accountForm.bank === 'Caja'" class="text-xs text-gray-500">
          Una caja de efectivo no tiene estado de cuenta: sus movimientos se anotan a mano, y los retiros y depósitos del
          banco se concilian contra ella. Va a la cuenta contable {{ accountForm.currency === 'USD' ? '1012' : '1011' }}.
        </p>
        <template v-else>
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1">Número de cuenta</label>
            <InputText v-model="accountForm.number" maxlength="40" class="w-full" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1">CCI</label>
            <InputText v-model="accountForm.cci" maxlength="40" class="w-full" />
          </div>
        </template>
      </div>
      <template #footer>
        <Button label="Cancelar" text severity="secondary" @click="accountVisible = false" />
        <Button label="Guardar" icon="pi pi-check" :loading="saving" @click="submitAccount" />
      </template>
    </Dialog>

    <!-- Caja: anotar un movimiento -->
    <Dialog :draggable="false" v-model:visible="cashVisible" modal :header="`Anotar en ${cashAccount?.name ?? 'la caja'}`" :style="{ width: '30rem' }">
      <div class="space-y-4">
        <SelectButton v-model="cashForm.direction" :options="cashDirections" optionLabel="label" optionValue="value" :allowEmpty="false" />
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1">Fecha *</label>
            <InputText v-model="cashForm.date" type="date" class="w-full" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1">Importe ({{ cashAccount?.currency === 'USD' ? 'US$' : 'S/' }}) *</label>
            <InputNumber v-model="cashForm.amount" :minFractionDigits="2" :maxFractionDigits="2" :min="0" class="w-full" />
          </div>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-600 mb-1">Qué fue *</label>
          <InputText v-model="cashForm.description" maxlength="255" class="w-full" placeholder="Taxi a reunión con cliente, saldo inicial, aporte del socio…" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-600 mb-1">N.º de comprobante u operación</label>
          <InputText v-model="cashForm.reference" maxlength="60" class="w-full" placeholder="Opcional" />
        </div>
        <p class="text-xs text-gray-500">
          Queda por conciliar, como cualquier movimiento: después dices a qué corresponde (un gasto, un cobro…). Los
          retiros y depósitos del banco no se anotan aquí: se concilian desde el movimiento del banco, eligiendo la caja.
        </p>
      </div>
      <template #footer>
        <Button label="Cancelar" text severity="secondary" @click="cashVisible = false" />
        <Button label="Anotar" icon="pi pi-check" :loading="saving" @click="submitCashMovement" />
      </template>
    </Dialog>

    <!-- Caja: cambio de moneda -->
    <Dialog :draggable="false" v-model:visible="exchangeVisible" modal header="Cambio de moneda en efectivo" :style="{ width: '32rem' }">
      <div class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-600 mb-1">Fecha *</label>
          <InputText v-model="exchangeForm.date" type="date" class="w-full" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1">Entregaste, de</label>
            <Dropdown v-model="exchangeForm.from_account_id" :options="cashAccounts" optionLabel="name" optionValue="id" class="w-full" @change="syncExchangeTarget" />
            <InputNumber v-model="exchangeForm.from_amount" :minFractionDigits="2" :maxFractionDigits="2" :min="0" class="w-full mt-2" :placeholder="exchangeFrom?.currency === 'USD' ? 'US$' : 'S/'" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1">Recibiste, en</label>
            <Dropdown v-model="exchangeForm.to_account_id" :options="exchangeTargets" optionLabel="name" optionValue="id" class="w-full" />
            <InputNumber v-model="exchangeForm.to_amount" :minFractionDigits="2" :maxFractionDigits="2" :min="0" class="w-full mt-2" :placeholder="exchangeTo?.currency === 'USD' ? 'US$' : 'S/'" />
          </div>
        </div>
        <p v-if="exchangeRate" class="text-sm text-gray-600">Tipo de cambio: <span class="font-semibold tabular-nums">{{ exchangeRate.toFixed(4) }}</span></p>
        <div>
          <label class="block text-sm font-medium text-gray-600 mb-1">Nota</label>
          <InputText v-model="exchangeForm.note" maxlength="120" class="w-full" placeholder="Casa de cambio, quién lo hizo… (opcional)" />
        </div>
        <p class="text-xs text-gray-500">
          Se anotan los dos lados ya conciliados. La diferencia con el tipo de cambio oficial del día va al diario como
          diferencia de cambio.
        </p>
      </div>
      <template #footer>
        <Button label="Cancelar" text severity="secondary" @click="exchangeVisible = false" />
        <Button label="Registrar el cambio" icon="pi pi-check" :loading="saving" @click="submitExchange" />
      </template>
    </Dialog>

    <!-- Caja: arqueo -->
    <Dialog :draggable="false" v-model:visible="countVisible" modal :header="`Arqueo de ${cashAccount?.name ?? 'la caja'}`" :style="{ width: '28rem' }">
      <div class="space-y-4">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1">Fecha</label>
            <InputText v-model="countForm.date" type="date" class="w-full" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1">Contado ({{ cashAccount?.currency === 'USD' ? 'US$' : 'S/' }})</label>
            <InputNumber v-model="countForm.counted" :minFractionDigits="2" :maxFractionDigits="2" :min="0" class="w-full" />
          </div>
        </div>
        <div v-if="countResult" class="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
          <div class="flex justify-between"><span class="text-gray-500">Según lo anotado</span><span class="tabular-nums">{{ money(countResult.system, cashAccount?.currency) }}</span></div>
          <div class="flex justify-between"><span class="text-gray-500">Contado</span><span class="tabular-nums">{{ money(countResult.counted, cashAccount?.currency) }}</span></div>
          <div class="flex justify-between font-semibold">
            <span>Diferencia</span>
            <span class="tabular-nums" :class="countResult.difference === 0 ? 'text-green-600' : 'text-orange-600'">{{ money(countResult.difference, cashAccount?.currency) }}</span>
          </div>
          <p v-if="countResult.movement" class="text-xs text-orange-700 pt-1">
            La diferencia quedó anotada como un movimiento por conciliar: explícala (un gasto sin anotar, un faltante).
          </p>
          <p v-else class="text-xs text-green-700 pt-1">La caja cuadra.</p>
        </div>
      </div>
      <template #footer>
        <Button label="Cerrar" text severity="secondary" @click="countVisible = false" />
        <Button v-if="!countResult" label="Comparar" icon="pi pi-check" :loading="saving" @click="submitCount" />
      </template>
    </Dialog>
    <!-- Deshacer lo último -->
    <div
      v-if="lastUndo"
      class="fixed bottom-4 left-1/2 -translate-x-1/2 z-[1200] flex items-center gap-3 rounded-lg bg-gray-900 text-white shadow-lg px-4 py-2 text-sm max-w-[calc(100vw-2rem)]"
    >
      <span class="truncate">{{ lastUndo.label }}</span>
      <button type="button" class="font-semibold text-primary hover:underline whitespace-nowrap disabled:opacity-50" :disabled="undoing" @click="undoLast">
        <i class="pi pi-undo text-xs mr-1"></i>Deshacer
      </button>
      <button type="button" class="text-gray-400 hover:text-white" aria-label="Cerrar" @click="lastUndo = null"><i class="pi pi-times text-xs"></i></button>
    </div>
  </div>
</template>

<script setup lang="ts">
import SectionTabs from '@/components/layout/SectionTabs.vue'
import DetractionReportDialog from '@/components/accounting/DetractionReportDialog.vue'
import BankInflowsDialog from '@/components/accounting/BankInflowsDialog.vue'
import BankMonthScorecard from '@/components/accounting/BankMonthScorecard.vue'
import LoanInstallmentPicker from '@/components/accounting/LoanInstallmentPicker.vue'
import SunatTaxSplit from '@/components/accounting/SunatTaxSplit.vue'
import { ACCOUNTING_TABS } from '@/config/sections.config'
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { RouterLink, useRoute, type RouteLocationRaw } from 'vue-router'
import DataTable, { type DataTableSortEvent } from 'primevue/datatable'
import Column from 'primevue/column'
import InputText from 'primevue/inputtext'
import InputNumber from 'primevue/inputnumber'
import Dropdown from 'primevue/dropdown'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import RadioButton from 'primevue/radiobutton'
import Checkbox from 'primevue/checkbox'
import SelectButton from 'primevue/selectbutton'
import { useToast } from 'primevue/usetoast'
import { useAuthStore } from '@/stores/auth.store'
import { useFormatters } from '@/composables/useFormatters'
import {
  getBankAccounts, saveBankAccount, importBankFile, getBankMovements, getBankSuggestions, reconcileBankMovement,
  markBankMovements, unlinkBankMovement, autoReconcileBanks, getExpenseCategories, getPayees, accountingErrorMessage,
  searchBankExpenses, getRefundCandidates,
  getCustomerOpenInvoices, getTransferCandidates, type TransferCandidate,
  createCashMovement, deleteCashMovement, cashExchange, cashCount,
  getCashExchangeCandidates, cashExchangeFromBank, undoBankAction, type CashExchangeLeg
} from '@/api/accounting.api'
import { getLedgerInvoices } from '@/api/ledger.api'
import type {
  BankAccount, BankImportResult, BankMovement, BankMovementFilters, BankMovementLink, BankMovementSummary, ExpenseCategory,
  CustomerOpenInvoices, ExpenseSuggestion, RefundCandidate, InvoiceSuggestion, Payee, ReconcileInput, CashCountResult, BankPayer, BankPayerContext,
  Partner, PartnerKind, SunatTax
} from '@/types/accounting.types'

const toast = useToast()
const route = useRoute()
const authStore = useAuthStore()
const { formatDate, formatNumber, formatMonthYear } = useFormatters()

const BANKS = ['BBVA', 'BCP', 'Interbank', 'Scotiabank', 'Banco de la Nación', 'Culqi', 'Mercado Pago', 'Caja']
const currencyOptions = [
  { label: 'S/', value: 'PEN' },
  { label: 'US$', value: 'USD' }
]

const accounts = ref<BankAccount[]>([])
const otherLabels = ref<Record<string, string>>({})
const movements = ref<BankMovement[]>([])
const summary = ref<BankMovementSummary>({ movements: 0, pending: 0, inflow: 0, outflow: 0, itf: 0 })
const meta = ref({ current_page: 1, per_page: 50, total: 0, total_pages: 1 })
const loading = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)
const selected = ref<BankMovement[]>([])

function plain(amount: number): string {
  return amount.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function money(amount: number, currency = 'PEN'): string {
  return `${currency === 'USD' ? 'US$' : 'S/'} ${plain(amount)}`
}

const mixedCurrencies = computed(() => new Set(accounts.value.map(a => a.currency)).size > 1)
const otherOptions = computed(() => Object.entries(otherLabels.value).map(([value, label]) => ({ label, value })))

// --- Filtros ---
const searchQuery = ref('')
const monthFilter = ref('')
const dayFilter = ref('')
const directionFilter = ref('all')
const filters = reactive<BankMovementFilters>({ account_id: null, period: '', status: 'pending', direction: '', search: '', page: 1 })

const statusOptions = [
  { label: 'Por conciliar', value: 'pending' },
  { label: 'Conciliados', value: 'done' },
  { label: 'Sin pareja', value: 'unpaired' },
  { label: 'Todos', value: 'all' }
]
const directionOptions = [
  { label: 'Entra y sale', value: 'all' },
  { label: 'Solo ingresos', value: 'in' },
  { label: 'Solo salidas', value: 'out' }
]

// Cada carga lleva su número: una respuesta lenta no pisa a la más reciente.
let loadSeq = 0

async function load() {
  const seq = ++loadSeq
  loading.value = true
  error.value = null
  filters.period = dayFilter.value || monthFilter.value
  filters.direction = directionFilter.value === 'all' ? '' : (directionFilter.value as 'in' | 'out')
  try {
    const res = await getBankMovements(filters)
    if (seq !== loadSeq) return
    movements.value = res.data ?? []
    summary.value = res.summary
    meta.value = res.meta
    selected.value = []
  } catch (e) {
    if (seq === loadSeq) error.value = accountingErrorMessage(e)
  } finally {
    if (seq === loadSeq) loading.value = false
  }
}

async function loadAccounts() {
  try {
    const res = await getBankAccounts()
    accounts.value = res.data
    otherLabels.value = res.meta.other_labels
    partners.value = res.meta.partners ?? []
    partnerKinds.value = res.meta.partner_kinds ?? {}
    taxLabels.value = res.meta.tax_labels ?? {}
  } catch (e) {
    error.value = accountingErrorMessage(e)
  }
}

function reload() {
  filters.page = 1
  load()
}

/** El orden lo hace el servidor: la tabla es paginada. Sin columna vuelve a lo más reciente primero. */
function onSort(event: DataTableSortEvent) {
  const field = typeof event.sortField === 'string' ? event.sortField : ''
  filters.sort = field ? (field as BankMovementFilters['sort']) : undefined
  filters.dir = field ? (event.sortOrder === 1 ? 'asc' : 'desc') : undefined
  reload()
}

// Día y mes se excluyen: elegir uno limpia el otro.
function pickMonth() {
  dayFilter.value = ''
  reload()
}

function pickDay() {
  monthFilter.value = ''
  reload()
}

function goToPage(page: number) {
  filters.page = page
  load()
}

function applySearch() {
  filters.search = searchQuery.value
  reload()
}

/** Desde "Ingresos y egresos": la lista muestra solo ese movimiento, conciliado o no. */
function showMovement(id: number) {
  searchQuery.value = `#${id}`
  filters.search = searchQuery.value
  filters.status = 'all'
  filters.account_id = null
  monthFilter.value = ''
  dayFilter.value = ''
  directionFilter.value = 'all'
  reload()
}

function setAccount(id: number) {
  filters.account_id = filters.account_id === id ? null : id
  reload()
}

async function refreshAll() {
  await Promise.all([loadAccounts(), load()])
}

// --- Conciliación automática ---
const autoRunning = ref(false)

async function runAuto() {
  autoRunning.value = true
  try {
    const res = await autoReconcileBanks()
    toast.add({
      severity: res.data.charges + res.data.transfers + res.data.expenses > 0 ? 'success' : 'info',
      summary: res.message,
      detail: res.data.charges_skipped + res.data.expenses_ambiguous > 0
        ? `Para revisar a mano: ${res.data.charges_skipped} cobros de Culqi (sin venta de plan con ese código, o con importe distinto) y ${res.data.expenses_ambiguous} consumos (calzan con más de un proveedor o les falta categoría)`
        : undefined,
      life: 9000
    })
    refreshAll()
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo conciliar', detail: accountingErrorMessage(e), life: 7000 })
  } finally {
    autoRunning.value = false
  }
}

// --- Deshacer la última acción ---
const lastUndo = ref<{ batch: string; label: string } | null>(null)
const undoing = ref(false)
let undoTimer: ReturnType<typeof setTimeout> | undefined

/** Ofrece deshacer durante un minuto lo que acaba de hacer una acción. */
function offerUndo(batch: string | undefined, label: string) {
  if (!batch) return
  lastUndo.value = { batch, label }
  clearTimeout(undoTimer)
  undoTimer = setTimeout(() => { lastUndo.value = null }, 60_000)
}

async function undoLast() {
  if (!lastUndo.value) return
  undoing.value = true
  try {
    const res = await undoBankAction(lastUndo.value.batch)
    toast.add({ severity: 'success', summary: res.message, life: 3000 })
    lastUndo.value = null
    reconcileVisible.value = false
    await Promise.all([loadAccounts(), load()])
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo deshacer', detail: accountingErrorMessage(e), life: 7000 })
  } finally {
    undoing.value = false
  }
}

// --- Varios a la vez ---
const bulkLabel = ref<string | null>(null)

async function submitBulk() {
  if (!bulkLabel.value) return
  saving.value = true
  try {
    const res = await markBankMovements(selected.value.map(m => m.id), bulkLabel.value)
    toast.add({ severity: 'success', summary: res.message, life: 3000 })
    offerUndo(res.undo, res.message)
    bulkLabel.value = null
    refreshAll()
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo marcar', detail: accountingErrorMessage(e), life: 6000 })
  } finally {
    saving.value = false
  }
}

// --- Conciliar ---
type Mode = 'cobro' | 'pago' | 'gasto' | 'reembolso' | 'otro'

const reconcileVisible = ref(false)
const current = ref<BankMovement | null>(null)
const mode = ref<Mode>('cobro')
const loadingSuggestions = ref(false)
const invoiceOptions = ref<InvoiceSuggestion[]>([])
const payerContext = ref<BankPayerContext | null>(null)

/** Nombre, correo y documento de quien pagó, lo que haya. */
function payerText(payer: BankPayer): string {
  return [payer.name, payer.email, payer.document].filter(Boolean).join(' · ')
}
const expenseOptions = ref<ExpenseSuggestion[]>([])
const pickedInvoice = ref<number | null>(null)
// Gasto → importe que se le aplica. Varios gastos pueden salir de un solo pago.
const expensePlan = ref<Record<number, number>>({})
const pickedExpenseRows = ref<Record<number, ExpenseSuggestion>>({})
const expenseSearch = ref('')
// Los marcados se quedan visibles aunque una búsqueda nueva no los traiga.
const expenseRows = computed(() => {
  const shown = new Set(expenseOptions.value.map(e => e.id))
  const kept = Object.values(pickedExpenseRows.value).filter(e => !shown.has(e.id))
  return [...kept, ...expenseOptions.value]
})
const expenseSummary = computed(() => {
  const amounts = Object.values(expensePlan.value).map(v => Number(v) || 0)
  const applied = Math.round(amounts.reduce((a, b) => a + b, 0) * 100) / 100
  return { count: amounts.length, applied, left: Math.round(((current.value?.remaining ?? 0) - applied) * 100) / 100 }
})
// Gasto en soles pagado desde la cuenta en dólares: va solo, con su importe en soles.
const usdPenExpense = ref<ExpenseSuggestion | null>(null)
const usdPenSoles = ref<number | null>(null)
const usdPenUsd = ref<number | null>(null)
function isExpensePicked(expense: ExpenseSuggestion): boolean {
  return expensePlan.value[expense.id] !== undefined || usdPenExpense.value?.id === expense.id
}
function toggleExpense(expense: ExpenseSuggestion, on: boolean) {
  if (expense.usd_for_pen) {
    usdPenExpense.value = on ? expense : null
    usdPenSoles.value = on ? expense.usd_for_pen.suggested_soles : null
    usdPenUsd.value = on ? expense.usd_for_pen.usd_part : null
    if (on) {
      expensePlan.value = {}
      pickedExpenseRows.value = { [expense.id]: expense }
    } else {
      pickedExpenseRows.value = {}
    }
    return
  }
  if (on && usdPenExpense.value) {
    usdPenExpense.value = null
    usdPenSoles.value = null
    pickedExpenseRows.value = {}
  }
  const plan = { ...expensePlan.value }
  const rows = { ...pickedExpenseRows.value }
  if (on) {
    const left = (current.value?.remaining ?? 0) - Object.values(plan).reduce((a, b) => a + (Number(b) || 0), 0)
    plan[expense.id] = Math.round(Math.max(Math.min(expense.open_amount, left), 0) * 100) / 100 || expense.open_amount
    rows[expense.id] = expense
  } else {
    delete plan[expense.id]
    delete rows[expense.id]
  }
  expensePlan.value = plan
  pickedExpenseRows.value = rows
}
const partAmount = ref<number | null>(null)
// Depósito en soles que paga la detracción de una factura en dólares: va completo, sin importe.
const pickedUsdDetraction = computed(() => invoiceOptions.value.find(i => i.id === pickedInvoice.value)?.usd_detraction ?? null)
// Depósito en soles (fuera de la cuenta de detracciones) que paga una factura en dólares.
const pickedPenUsd = computed(() => {
  const picked = invoiceOptions.value.find(i => i.id === pickedInvoice.value)
  if (!picked || (!picked.pen_for_usd && !picked.foreign_pen)) return null
  return { invoice: picked, fit: picked.pen_for_usd ?? null }
})
const usdAmount = ref<number | null>(null)
const penUsdChoice = ref<'full' | 'official' | null>('full')
const invoiceSearch = ref('')
const undoingId = ref<number | null>(null)
const payees = ref<Payee[]>([])
const categories = ref<ExpenseCategory[]>([])
const newExpense = reactive({ payee_id: null as number | null, category_id: null as number | null, period: '', description: '' })
const other = reactive({
  label: null as string | null, note: '', counterpart: null as number | null,
  partnerId: null as number | null, partnerKind: null as PartnerKind | null
})
const partners = ref<Partner[]>([])
const taxLabels = ref<Partial<Record<SunatTax, string>>>({})
// Un cargo ya marcado «Impuestos (SUNAT)»: para decir (o cambiar) qué tributos pagó.
const retagTaxes = ref(false)
const taxLinks = computed(() => current.value?.links.filter(l => l.label === 'impuestos') ?? [])
const taxRetagAvailable = computed(() => (current.value?.remaining ?? 0) + taxLinks.value.reduce((t, l) => t + l.amount, 0))
const partnerKinds = ref<Partial<Record<PartnerKind, string>>>({})
const partnerKindOptions = computed(() => Object.entries(partnerKinds.value).map(([value, label]) => ({ label, value })))

// Transferencia entre cuentas propias: el otro lado, para conciliar los dos a la vez.
const transferCandidates = ref<TransferCandidate[]>([])

// --- Cambio en casa de cambio con retiros y depósitos del banco ---
const cashLegs = ref<CashExchangeLeg[]>([])
const cashChosen = ref<number[]>([])
const cashRateWarning = ref('')
const cashRateConfirmed = ref(false)

watch(cashChosen, () => {
  cashRateWarning.value = ''
  cashRateConfirmed.value = false
})

/** Lo mismo que calculará el servidor: lo neto de cada moneda. */
const cashPlan = computed(() => {
  const legs = cashLegs.value.filter(l => cashChosen.value.includes(l.id))
  const net = (currency: string) => Math.round(legs.filter(l => l.currency === currency).reduce((sum, l) => sum + l.amount, 0) * 100) / 100
  const pen = net('PEN')
  const usd = net('USD')
  if (pen * usd >= 0) return null
  return { from: pen < 0 ? 'PEN' : 'USD', to: pen < 0 ? 'USD' : 'PEN', paid: Math.abs(pen < 0 ? pen : usd), received: Math.abs(pen < 0 ? usd : pen), rate: Math.abs(pen / usd) }
})

async function submitCashLegs() {
  saving.value = true
  try {
    const res = await cashExchangeFromBank(cashChosen.value, cashRateConfirmed.value)
    toast.add({ severity: 'success', summary: 'Cambio registrado', life: 4000 })
    offerUndo(res.undo, `Cambio de moneda con ${cashChosen.value.map(id => `#${id}`).join(', ')}`)
    reconcileVisible.value = false
    await Promise.all([loadAccounts(), load()])
  } catch (e) {
    const message = accountingErrorMessage(e)
    if (message.includes('se aleja')) cashRateWarning.value = message
    else toast.add({ severity: 'error', summary: 'No se pudo registrar', detail: message, life: 7000 })
  } finally {
    saving.value = false
  }
}
const transferLoading = ref(false)
watch(() => other.label, async (label) => {
  transferCandidates.value = []
  other.counterpart = null
  if (label !== 'transferencia' || !current.value) return
  transferLoading.value = true
  try {
    transferCandidates.value = await getTransferCandidates(current.value.id)
    cashLegs.value = CASH_HINT.test(current.value.description) ? await getCashExchangeCandidates(current.value.id) : []
    cashChosen.value = current.value ? [current.value.id] : []
    if (transferCandidates.value.length === 1) other.counterpart = transferCandidates.value[0].id
    // Un retiro de cajero o un depósito en ventanilla, sin otro lado importado: va a la caja.
    const cash = cashFor(current.value)
    if (transferCandidates.value.length === 0 && cash.length === 1 && CASH_HINT.test(current.value.description)) {
      other.counterpart = -cash[0].id
    }
  } catch {
    transferCandidates.value = []
  } finally {
    transferLoading.value = false
  }
})
let changed = false

// Quien solo concilia (ventas) cruza ingresos con comprobantes; lo demás es de contabilidad.
const modeOptions = computed(() =>
  current.value && current.value.amount >= 0
    ? [
        { label: 'Cobro de un comprobante', value: 'cobro' },
        ...(authStore.canWriteFinance
          ? [{ label: 'Reembolso de un gasto', value: 'reembolso' }, { label: 'No es un cobro', value: 'otro' }]
          : [])
      ]
    : [
        { label: 'Pago de un gasto', value: 'pago' },
        { label: 'Gasto nuevo', value: 'gasto' },
        { label: 'No es un gasto', value: 'otro' }
      ]
)

const categoryOptions = computed(() =>
  categories.value.filter(c => c.is_active).map(c => ({ label: `${c.group_name} · ${c.name}`, value: c.id }))
)

// --- Reparto entre lo pendiente de un cliente ---
const customerOpen = ref<CustomerOpenInvoices | null>(null)
const customerChosen = ref<number[]>([])
const customerRetention = ref(false)
const loadingCustomer = ref(false)

const pickedCustomer = computed(() => {
  const invoice = invoiceOptions.value.find(i => i.id === pickedInvoice.value)
  return invoice?.customer_document ? { document: invoice.customer_document, name: invoice.customer_name } : null
})

/** Lo mismo que hará el servidor: de la más antigua a la más nueva, en céntimos. */
const customerPlan = computed<Record<number, number>>(() => {
  const plan: Record<number, number> = {}
  let cents = Math.round((current.value?.remaining ?? 0) * 100)
  for (const invoice of customerOpen.value?.invoices ?? []) {
    if (cents <= 0) break
    if (!customerChosen.value.includes(invoice.id)) continue
    const apply = Math.min(cents, Math.round((customerRetention.value ? invoice.net_of_retention : invoice.open_amount) * 100))
    if (apply <= 0) continue
    plan[invoice.id] = apply / 100
    cents -= apply
  }
  return plan
})

const customerSummary = computed(() => {
  const applied = Object.values(customerPlan.value).reduce((sum, amount) => sum + amount, 0)
  const open = (customerOpen.value?.invoices ?? []).reduce((sum, invoice) => sum + invoice.open_amount, 0)
  return {
    applied,
    count: Object.keys(customerPlan.value).length,
    unapplied: Math.max(0, Math.round(((current.value?.remaining ?? 0) - applied) * 100) / 100),
    debt: Math.max(0, Math.round((open - applied) * 100) / 100)
  }
})

async function loadCustomer() {
  if (!current.value || !pickedCustomer.value) return
  loadingCustomer.value = true
  try {
    const open = await getCustomerOpenInvoices(current.value.id, pickedCustomer.value.document)
    customerOpen.value = open
    // El agente retiene en pagos de más de S/ 700; los menores llegan completos.
    customerRetention.value = open.retention_agent && current.value.currency === 'PEN' && current.value.remaining > 700
    // Lo sin confirmar no entra solo: puede que ya esté cobrado. Lo pendiente o cobrado en parte, sí.
    const sure = open.invoices.filter(invoice => !invoice.unconfirmed).map(invoice => invoice.id)
    customerChosen.value = sure.length > 0 ? sure : (pickedInvoice.value ? [pickedInvoice.value] : [])
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo cargar lo pendiente del cliente', detail: accountingErrorMessage(e), life: 6000 })
  } finally {
    loadingCustomer.value = false
  }
}

function resetChoice() {
  customerOpen.value = null
  customerChosen.value = []
  pickedInvoice.value = null
  expensePlan.value = {}
  pickedExpenseRows.value = {}
  usdPenExpense.value = null
  usdPenSoles.value = null
  usdPenUsd.value = null
  expenseSearch.value = ''
  partAmount.value = current.value?.remaining ?? null
  newExpense.payee_id = null
  newExpense.category_id = null
  newExpense.period = ''
  newExpense.description = ''
  other.label = null
  other.note = ''
  other.counterpart = null
  other.partnerId = null
  other.partnerKind = null
  refundPicked.value = null
}

// --- Reembolso de un gasto ya pagado ---
const refundOptions = ref<RefundCandidate[]>([])
const refundSearch = ref('')
const refundPicked = ref<number | null>(null)
const loadingRefunds = ref(false)

async function searchRefunds() {
  if (!current.value) return
  loadingRefunds.value = true
  try {
    refundOptions.value = await getRefundCandidates(current.value.id, refundSearch.value.trim())
    const fitting = refundOptions.value.filter(e => e.fits)
    if (fitting.length === 1 && refundPicked.value === null) refundPicked.value = fitting[0].id
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudieron buscar los gastos', detail: accountingErrorMessage(e), life: 6000 })
  } finally {
    loadingRefunds.value = false
  }
}

const pickedRefund = computed(() => refundOptions.value.find(e => e.id === refundPicked.value) ?? null)

// La primera vez que se elige, se buscan los gastos que se parecen a la glosa.
watch(mode, value => {
  if (value === 'reembolso' && refundOptions.value.length === 0 && !loadingRefunds.value) searchRefunds()
})

async function loadSuggestions() {
  if (!current.value || current.value.remaining <= 0) return
  loadingSuggestions.value = true
  try {
    const res = await getBankSuggestions(current.value.id)
    invoiceOptions.value = res.invoices
    expenseOptions.value = res.expenses
    payerContext.value = res.payer ?? null
    // Una sola candidata segura se deja elegida: es un clic menos.
    const sure = res.invoices.filter(
      i => i.number_match || (i.name_match && (i.same_amount || i.net_of_detraction)) || (i.document_match && i.detraction_match)
        || (i.payer_match && i.same_amount)
    )
    if (sure.length === 1) {
      pickedInvoice.value = sure[0].id
      onPickInvoice(sure[0])
    }
    const sureExpense = res.expenses.filter(e => e.same_amount && e.name_match)
    if (sureExpense.length === 1) {
      toggleExpense(sureExpense[0], true)
    }
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudieron cargar las sugerencias', detail: accountingErrorMessage(e), life: 6000 })
  } finally {
    loadingSuggestions.value = false
  }
}

async function openReconcile(row: BankMovement) {
  current.value = row
  retagTaxes.value = false
  mode.value = row.amount >= 0 ? 'cobro' : 'pago'
  refundOptions.value = []
  refundSearch.value = ''
  invoiceOptions.value = []
  payerContext.value = null
  expenseOptions.value = []
  invoiceSearch.value = ''
  changed = false
  resetChoice()
  reconcileVisible.value = true
  loadSuggestions()

  if (row.amount < 0 && payees.value.length === 0) {
    try {
      const [people, cats] = await Promise.all([getPayees(), getExpenseCategories()])
      payees.value = people
      categories.value = cats
    } catch {
      // Sin listas, "Gasto nuevo" no se puede completar; los otros modos sí.
    }
  }
}

// El abono no puede superar ni lo que falta del movimiento ni el saldo del comprobante.
function onPickInvoice(invoice: InvoiceSuggestion) {
  partAmount.value = Math.min(current.value?.remaining ?? 0, invoice.open_amount)
  usdAmount.value = invoice.open_amount
  penUsdChoice.value = 'full'
}

// Buscar a mano gastos que las sugerencias no trajeron (p. ej. lo que se le reembolsa a alguien).
async function searchExpenses() {
  if (!current.value) return
  loadingSuggestions.value = true
  try {
    expenseOptions.value = await searchBankExpenses(current.value.id, expenseSearch.value.trim())
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo buscar', detail: accountingErrorMessage(e), life: 6000 })
  } finally {
    loadingSuggestions.value = false
  }
}

function onPayee() {
  const payee = payees.value.find(p => p.id === newExpense.payee_id)
  if (payee?.default_category_id) newExpense.category_id = payee.default_category_id
}

// Buscar a mano un comprobante que las sugerencias no trajeron.
async function searchInvoices() {
  if (!invoiceSearch.value.trim() || !current.value) return
  loadingSuggestions.value = true
  try {
    const res = await getLedgerInvoices({ payment: 'all', period: '', origin: '', search: invoiceSearch.value.trim(), page: 1 })
    // En la cuenta de detracciones (soles) entra también la detracción de facturas en dólares;
    // en las demás cuentas en soles, el cobro en soles de una factura en dólares.
    const bnSoles = current.value.bank === 'Banco de la Nación' && current.value.currency === 'PEN'
    const penAccount = current.value.currency === 'PEN'
    invoiceOptions.value = res.data
      .filter(i => i.payment_status !== null && (i.currency === current.value!.currency || (penAccount && i.currency === 'USD')))
      .map(i => ({
        id: i.id,
        number: i.number,
        issue_date: i.issue_date,
        customer_name: i.customer_name,
        customer_document: i.customer_document,
        total: i.total,
        // Un cobrado sin abonos detallados admite que el banco lo confirme.
        open_amount: i.balance > 0 ? i.balance : Math.max(i.total - i.credited - (i.paid_amount ?? 0), 0),
        currency: i.currency,
        same_amount: false,
        net_of_detraction: false,
        name_match: false,
        number_match: false,
        foreign_detraction: bnSoles && i.currency !== current.value!.currency,
        foreign_pen: !bnSoles && i.currency !== current.value!.currency
      }))
      .filter(i => i.open_amount > 0)
    pickedInvoice.value = null
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo buscar', detail: accountingErrorMessage(e), life: 6000 })
  } finally {
    loadingSuggestions.value = false
  }
}

function warn(detail: string) {
  toast.add({ severity: 'warn', summary: 'Falta un dato', detail, life: 5000 })
}

async function submitReconcile() {
  if (!current.value) return
  let payload: ReconcileInput

  if (mode.value === 'cobro' && customerOpen.value) {
    const ids = Object.keys(customerPlan.value).map(Number)
    if (ids.length === 0) return warn('Marca al menos un comprobante con saldo')
    payload = { kind: 'cliente', customer_document: customerOpen.value.customer_document, invoice_ids: ids, retention: customerRetention.value }
  } else if (mode.value === 'cobro') {
    if (!pickedInvoice.value) return warn('Elige el comprobante que se cobró')
    const picked = invoiceOptions.value.find(i => i.id === pickedInvoice.value)
    if (pickedUsdDetraction.value || picked?.foreign_detraction) {
      payload = { kind: 'detraccion_usd', invoice_id: pickedInvoice.value }
    } else if (pickedPenUsd.value) {
      if (!usdAmount.value || usdAmount.value <= 0) return warn('Indica cuántos dólares se abonan a la factura')
      payload = { kind: 'cobro_soles_usd', invoice_id: pickedInvoice.value, usd_amount: usdAmount.value }
    } else {
      if (!partAmount.value || partAmount.value <= 0) return warn('Indica el importe a aplicar')
      payload = { kind: 'cobro', invoice_id: pickedInvoice.value, amount: partAmount.value }
    }
  } else if (mode.value === 'pago' && usdPenExpense.value) {
    if (!usdPenSoles.value || usdPenSoles.value <= 0) return warn('Indica cuántos soles se abonan al gasto')
    if (!usdPenUsd.value || usdPenUsd.value <= 0) return warn('Indica cuántos dólares del movimiento se aplican')
    payload = { kind: 'pago_usd_soles', expense_id: usdPenExpense.value.id, soles_amount: usdPenSoles.value, usd_amount: usdPenUsd.value }
  } else if (mode.value === 'pago') {
    const items = Object.entries(expensePlan.value).map(([id, amount]) => ({ expense_id: Number(id), amount: Number(amount) || 0 }))
    if (items.length === 0) return warn('Marca el gasto o los gastos que se pagaron')
    if (items.some(i => i.amount <= 0)) return warn('Cada gasto marcado necesita un importe')
    if (expenseSummary.value.left < -0.004) return warn('Los gastos marcados suman más que el movimiento')
    payload = { kind: 'pagos', items }
  } else if (mode.value === 'reembolso') {
    if (!pickedRefund.value) return warn('Elige el gasto que se devolvió')
    if (!partAmount.value || partAmount.value <= 0) return warn('Indica cuánto se devolvió')
    if (partAmount.value > pickedRefund.value.paid_amount + 0.004) return warn('El reembolso supera lo pagado del gasto')
    payload = { kind: 'reembolso', expense_id: pickedRefund.value.id, amount: partAmount.value }
  } else if (mode.value === 'gasto') {
    if (!newExpense.payee_id || !newExpense.category_id) return warn('Indica a quién se pagó y la categoría')
    payload = {
      kind: 'gasto',
      payee_id: newExpense.payee_id,
      category_id: newExpense.category_id,
      period: newExpense.period || undefined,
      description: newExpense.description.trim() || undefined
    }
  } else {
    if (!other.label) return warn('Indica qué es el movimiento')
    if (other.label === 'socios' && (other.partnerId === null) !== (other.partnerKind === null)) {
      return warn('Indica el socio y qué es, o deja los dos vacíos para asignarlo después')
    }
    // Un número negativo es una caja: el otro lado se anota en ella.
    payload = other.label === 'transferencia' && other.counterpart && other.counterpart < 0
      ? { kind: 'caja', cash_account_id: -other.counterpart }
      : other.label === 'transferencia' && other.counterpart
        ? { kind: 'transferencia', counterpart_id: other.counterpart }
        : {
            kind: 'otro',
            label: other.label,
            note: other.note.trim() || undefined,
            ...(other.label === 'socios' && other.partnerId !== null && other.partnerKind !== null
              ? { partner_id: other.partnerId, partner_kind: other.partnerKind }
              : {})
          }
  }

  saving.value = true
  try {
    const res = await reconcileBankMovement(current.value.id, payload)
    current.value = res.data
    changed = true
    toast.add({ severity: 'success', summary: res.message, life: 3000 })
    offerUndo(res.undo, `#${res.data.id}: ${res.message}`)

    // Con resto por conciliar el diálogo sigue abierto para la siguiente parte.
    if (res.data.remaining <= 0) {
      reconcileVisible.value = false
    } else {
      resetChoice()
      loadSuggestions()
    }
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo conciliar', detail: accountingErrorMessage(e), life: 7000 })
  } finally {
    saving.value = false
  }
}

/** Un débito marcado "Préstamo" sin cuota, y nada más: se puede decir qué cuota pagó. */
function plainLoanMark(movement: BankMovement): boolean {
  return movement.amount < 0 && movement.links.length > 0
    && movement.links.every((l) => l.label === 'prestamo' && !l.loan_installment_id && !l.counterpart_movement_id)
}

function onInstallmentLinked(res: { message: string; data: BankMovement; undo?: string }) {
  current.value = res.data
  changed = true
  toast.add({ severity: 'success', summary: 'Cuota pagada', detail: res.message, life: 3000 })
  offerUndo(res.undo, `#${res.data.id}: cuota de préstamo`)
  if (res.data.remaining <= 0) reconcileVisible.value = false
}

function onTaxesSaved(res: { message: string; data: BankMovement; undo?: string }) {
  current.value = res.data
  changed = true
  retagTaxes.value = false
  toast.add({ severity: 'success', summary: 'Tributos guardados', detail: res.message, life: 3000 })
  offerUndo(res.undo, `#${res.data.id}: impuestos (SUNAT)`)
  if (res.data.remaining <= 0) reconcileVisible.value = false
  else resetChoice()
}

// El resto de céntimos de un movimiento ya cruzado con lo principal.
async function closeAsRounding() {
  if (!current.value) return
  saving.value = true
  try {
    const res = await reconcileBankMovement(current.value.id, { kind: 'otro', label: 'redondeo' })
    current.value = res.data
    changed = true
    offerUndo(res.undo, `#${res.data.id}: redondeo`)
    toast.add({ severity: 'success', summary: 'Cerrado como redondeo', life: 3000 })
    if (res.data.remaining <= 0) reconcileVisible.value = false
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo cerrar', detail: accountingErrorMessage(e), life: 6000 })
  } finally {
    saving.value = false
  }
}

async function undo(linkId: number) {
  undoingId.value = linkId
  try {
    const res = await unlinkBankMovement(linkId)
    current.value = res.data
    changed = true
    mode.value = res.data.amount >= 0 ? 'cobro' : 'pago'
    resetChoice()
    loadSuggestions()
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo deshacer', detail: accountingErrorMessage(e), life: 6000 })
  } finally {
    undoingId.value = null
  }
}

// También al cerrar con la X o con Escape: si hubo cambios, todo se recarga.
watch(reconcileVisible, visible => {
  if (!visible && changed) {
    changed = false
    refreshAll()
  }
})

const detractionsVisible = ref(false)
const inflowsVisible = ref(false)
const inflowsRange = ref<[string, string] | null>(null)
/** Sin rango abre en "este año"; desde el scorecard, en el mes que se está viendo. */
function openInflows(from?: string, to?: string) {
  inflowsRange.value = from && to ? [from, to] : null
  inflowsVisible.value = true
}

// --- Importar ---
const importVisible = ref(false)
const importLoading = ref(false)
const importFile = ref<File | null>(null)
const importAccountId = ref<number | null>(null)
const importCurrency = ref<string | null>(null)
const pdfPassword = ref('')
const isPdf = computed(() => importFile.value?.name.toLowerCase().endsWith('.pdf') ?? false)
const preview = ref<BankImportResult | null>(null)

function accountsFor(currency: string): BankAccount[] {
  return accounts.value.filter(a => a.is_active && a.currency === currency)
}

function openImport() {
  importFile.value = null
  importAccountId.value = null
  importCurrency.value = null
  preview.value = null
  pdfPassword.value = ''
  importVisible.value = true
}

async function refreshPreview() {
  if (!importFile.value) return
  importLoading.value = true
  try {
    preview.value = (await importBankFile(importFile.value, importAccountId.value, false, pdfPassword.value, importCurrency.value)).data
    // Con una sola cuenta posible no hay nada que elegir.
    if (preview.value.needs_account && !importAccountId.value) {
      const options = accountsFor(preview.value.currency).filter(a => a.bank === preview.value!.bank)
      if (options.length === 1) {
        importAccountId.value = options[0].id
        preview.value = (await importBankFile(importFile.value, importAccountId.value, false, pdfPassword.value, importCurrency.value)).data
      }
    }
  } catch (e) {
    preview.value = null
    toast.add({ severity: 'error', summary: 'No se pudo leer el archivo', detail: accountingErrorMessage(e), life: 7000 })
  } finally {
    importLoading.value = false
  }
}

/** Cada moneda va a su cuenta: la elegida antes ya no sirve. */
function chooseImportCurrency(currency: string) {
  importCurrency.value = currency
  importAccountId.value = null
  refreshPreview()
}

function onFile(event: Event) {
  importFile.value = (event.target as HTMLInputElement).files?.[0] ?? null
  importAccountId.value = null
  importCurrency.value = null
  preview.value = null
  pdfPassword.value = ''
  // Un PDF con clave no se puede leer hasta que la escriban.
  if (!isPdf.value) refreshPreview()
}

async function submitImport() {
  if (!importFile.value) return
  saving.value = true
  try {
    const res = await importBankFile(importFile.value, importAccountId.value, true, pdfPassword.value, importCurrency.value)
    toast.add({
      severity: 'success',
      summary: res.message,
      detail: [
        res.data.auto_marked
          ? `${res.data.auto_marked} entraron ya conciliados (abonos al banco). Usa "Conciliar automáticamente" para cruzar los cobros.`
          : '',
        res.data.payers_filled ? `A ${res.data.payers_filled} ya cargados se les completó quién pagó.` : ''
      ].filter(Boolean).join(' ') || undefined,
      life: 8000
    })
    importVisible.value = false
    filters.account_id = res.data.account_id
    filters.status = 'pending'
    refreshAll()
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo importar', detail: accountingErrorMessage(e), life: 7000 })
  } finally {
    saving.value = false
  }
}

// --- Cuenta ---
const accountVisible = ref(false)
const editingAccount = ref<BankAccount | null>(null)
const accountForm = reactive({ bank: '', name: '', number: '', cci: '', currency: 'PEN' as 'PEN' | 'USD' })

function openAccount(account: BankAccount | null) {
  editingAccount.value = account
  accountForm.bank = account?.bank ?? ''
  accountForm.name = account?.name ?? ''
  accountForm.number = account?.number ?? ''
  accountForm.cci = account?.cci ?? ''
  accountForm.currency = account?.currency ?? 'PEN'
  accountVisible.value = true
}

async function submitAccount() {
  if (!accountForm.bank.trim() || !accountForm.name.trim()) return warn('Indica el banco y un nombre para la cuenta')
  saving.value = true
  try {
    accounts.value = await saveBankAccount(editingAccount.value?.id ?? null, {
      bank: accountForm.bank.trim(),
      name: accountForm.name.trim(),
      number: accountForm.number.trim() || undefined,
      cci: accountForm.cci.trim() || undefined,
      currency: accountForm.currency
    })
    accountVisible.value = false
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo guardar', detail: accountingErrorMessage(e), life: 6000 })
  } finally {
    saving.value = false
  }
}

// --- Cajas de efectivo ---
const CASH_HINT = /RET\.?CJ|RETIRO|CAJERO|DEPOS|EFECTIVO|VENTANILLA|VUELTO/i
const cashAccounts = computed(() => accounts.value.filter(a => a.is_cash && a.is_active))
/** Las cajas a las que pudo ir (o de las que pudo salir) un movimiento del banco. */
function cashFor(movement: BankMovement | null): BankAccount[] {
  if (!movement || movement.bank === 'Caja') return []
  return cashAccounts.value.filter(a => a.currency === movement.currency)
}
function today(): string {
  return toIsoDate(new Date())
}
function toIsoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const cashAccount = ref<BankAccount | null>(null)
const cashVisible = ref(false)
const cashDirections = [
  { label: 'Entra a la caja', value: 'in' },
  { label: 'Sale de la caja', value: 'out' }
]
const cashForm = reactive({ direction: 'out' as 'in' | 'out', date: '', amount: null as number | null, description: '', reference: '' })

function openCashMovement(account: BankAccount) {
  cashAccount.value = account
  Object.assign(cashForm, { direction: 'out', date: today(), amount: null, description: '', reference: '' })
  cashVisible.value = true
}

async function submitCashMovement() {
  if (!cashAccount.value) return
  if (!cashForm.date || !cashForm.amount || cashForm.amount <= 0) return warn('Indica la fecha y el importe')
  if (!cashForm.description.trim()) return warn('Indica qué fue el movimiento')
  saving.value = true
  try {
    await createCashMovement(cashAccount.value.id, {
      date: cashForm.date,
      amount: cashForm.direction === 'in' ? cashForm.amount : -cashForm.amount,
      description: cashForm.description.trim(),
      reference: cashForm.reference.trim() || undefined
    })
    cashVisible.value = false
    toast.add({ severity: 'success', summary: 'Anotado en la caja', life: 3000 })
    filters.account_id = cashAccount.value.id
    filters.status = 'pending'
    refreshAll()
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo anotar', detail: accountingErrorMessage(e), life: 7000 })
  } finally {
    saving.value = false
  }
}

const deletingId = ref<number | null>(null)
async function removeCashMovement(row: BankMovement) {
  deletingId.value = row.id
  try {
    await deleteCashMovement(row.id)
    toast.add({ severity: 'success', summary: 'Movimiento borrado', life: 3000 })
    refreshAll()
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo borrar', detail: accountingErrorMessage(e), life: 6000 })
  } finally {
    deletingId.value = null
  }
}

const exchangeVisible = ref(false)
const exchangeForm = reactive({
  date: '', from_account_id: null as number | null, from_amount: null as number | null,
  to_account_id: null as number | null, to_amount: null as number | null, note: ''
})
const exchangeFrom = computed(() => cashAccounts.value.find(a => a.id === exchangeForm.from_account_id) ?? null)
const exchangeTo = computed(() => cashAccounts.value.find(a => a.id === exchangeForm.to_account_id) ?? null)
const exchangeTargets = computed(() => cashAccounts.value.filter(a => a.currency !== exchangeFrom.value?.currency))
const exchangeRate = computed(() => {
  const { from_amount: paid, to_amount: got } = exchangeForm
  if (!paid || !got || !exchangeFrom.value) return null
  return exchangeFrom.value.currency === 'PEN' ? paid / got : got / paid
})
function syncExchangeTarget() {
  if (!exchangeTargets.value.some(a => a.id === exchangeForm.to_account_id)) {
    exchangeForm.to_account_id = exchangeTargets.value[0]?.id ?? null
  }
}
function openExchange(account: BankAccount) {
  Object.assign(exchangeForm, { date: today(), from_account_id: account.id, from_amount: null, to_account_id: null, to_amount: null, note: '' })
  syncExchangeTarget()
  exchangeVisible.value = true
}
async function submitExchange() {
  const f = exchangeForm
  if (!f.date || !f.from_account_id || !f.to_account_id || !f.from_amount || !f.to_amount) return warn('Indica las dos cajas y los dos importes')
  saving.value = true
  try {
    const res = await cashExchange({
      date: f.date, from_account_id: f.from_account_id, from_amount: f.from_amount,
      to_account_id: f.to_account_id, to_amount: f.to_amount, note: f.note.trim() || undefined
    })
    offerUndo(res.undo, 'Cambio de moneda entre cajas')
    exchangeVisible.value = false
    toast.add({ severity: 'success', summary: 'Cambio registrado y conciliado', life: 4000 })
    refreshAll()
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo registrar', detail: accountingErrorMessage(e), life: 8000 })
  } finally {
    saving.value = false
  }
}

const countVisible = ref(false)
const countForm = reactive({ date: '', counted: null as number | null })
const countResult = ref<CashCountResult | null>(null)
function openCount(account: BankAccount) {
  cashAccount.value = account
  countForm.date = today()
  countForm.counted = null
  countResult.value = null
  countVisible.value = true
}
async function submitCount() {
  if (!cashAccount.value || !countForm.date || countForm.counted === null) return warn('Indica la fecha y lo que contaste')
  saving.value = true
  try {
    countResult.value = await cashCount(cashAccount.value.id, countForm.date, countForm.counted)
    if (countResult.value.movement) refreshAll()
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo hacer el arqueo', detail: accountingErrorMessage(e), life: 7000 })
  } finally {
    saving.value = false
  }
}

/** Lo que se abre desde un enlace: un movimiento por "#ID". */
function searchFromRoute(): boolean {
  const search = typeof route.query.search === 'string' ? route.query.search : ''
  if (!search) return false
  searchQuery.value = search
  filters.search = search
  reconcileVisible.value = false
  return true
}

/** Nombre y enlace de lo conciliado: el otro movimiento, la factura cobrada o el gasto pagado. */
function linkRef(link: BankMovementLink): { label: string; to: RouteLocationRaw } | null {
  if (link.counterpart_movement_id) {
    return {
      label: `#${link.counterpart_movement_id} · ${link.counterpart_account ?? ''} · ${formatDate(link.counterpart_date ?? '')}`,
      to: { name: 'AccountingBanks', query: { search: `#${link.counterpart_movement_id}` } }
    }
  }
  const date = link.doc_date ? ` · ${formatDate(link.doc_date)}` : ''
  if (link.kind === 'cobro' && link.doc_number) {
    return { label: `${link.doc_number}${date}`, to: { name: 'BillingInvoices', query: { search: link.doc_number } } }
  }
  const expenseSearch = link.doc_number ?? link.payee_name
  if (link.kind === 'pago' && expenseSearch) {
    return { label: `${link.doc_number ?? 'Sin comprobante'}${date}`, to: { name: 'AccountingExpenses', query: { search: expenseSearch } } }
  }
  return null
}

watch(() => route.query.search, () => { if (searchFromRoute()) reload() })

onMounted(() => {
  searchFromRoute()
  refreshAll()
})
</script>
