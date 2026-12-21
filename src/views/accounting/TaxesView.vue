<template>
  <div class="space-y-6">
    <SectionTabs :tabs="ACCOUNTING_TABS" />

    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Impuestos</h1>
        <p class="text-sm text-gray-500 mt-1 max-w-3xl">
          La liquidación del mes calculada con lo que ya está en el sistema: ventas del libro de comprobantes, compras por
          el mes en que se anotaron en el SIRE, retenciones que nos hicieron y la planilla. Es un control: lo que manda es lo
          declarado en el PDT 621 y el PLAME.
        </p>
      </div>
    </div>

    <!-- Deuda con SUNAT -->
    <div v-if="overview" class="bg-white rounded-xl border border-gray-200 p-5">
      <div class="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h2 class="font-semibold text-gray-900">Deuda con SUNAT</h2>
        <Button v-if="authStore.canWriteFinance" label="Cargar préstamo o fraccionamiento" icon="pi pi-upload" size="small" severity="secondary" outlined @click="openSchedule" />
        <span class="text-sm text-gray-500">
          Total adeudado
          <span class="text-lg font-bold text-gray-900 tabular-nums ml-1">{{ whole(overview.debt.overdue + overview.debt.installments) }}</span>
        </span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
        <div class="rounded-lg border p-3" :class="overview.debt.overdue > 0 ? 'border-amber-200 bg-amber-50' : 'border-gray-200'">
          <div class="text-gray-500">Vencido sin pagar</div>
          <div class="text-xl font-semibold tabular-nums">{{ whole(overview.debt.overdue) }}</div>
          <div class="text-xs text-gray-500 mt-1">
            <span v-if="!overdueMonths.length">Nada vencido en {{ overview.year }}.</span>
            <span v-for="(m, k) in overdueMonths" :key="m.period">
              {{ k ? ' · ' : '' }}<button type="button" class="hover:underline" @click="pick(m.period)">{{ shortMonth(m.period) }} {{ whole(m.balance) }}</button>
            </span>
          </div>
        </div>
        <div class="rounded-lg border p-3" :class="overview.debt.installments_overdue > 0 ? 'border-amber-200 bg-amber-50' : 'border-gray-200'">
          <div class="text-gray-500">Fraccionamientos (capital)</div>
          <div class="text-xl font-semibold tabular-nums">{{ whole(overview.debt.installments) }}</div>
          <div class="text-xs text-gray-500 mt-1">
            {{ overview.debt.loans.length }} vigentes · con intereses {{ whole(overview.debt.installments_remaining) }}
            · cuota mensual {{ whole(monthlyInstallment) }}
          </div>
          <div v-if="overview.debt.installments_overdue_count" class="text-xs text-amber-800 mt-1">
            {{ overview.debt.installments_overdue_count }} {{ overview.debt.installments_overdue_count === 1 ? 'cuota vencida' : 'cuotas vencidas' }}
            sin pagar: {{ whole(overview.debt.installments_overdue) }} más intereses
            ({{ overdueLoans.map(l => `${l.name.replace('Fraccionamiento ', '')}: ${l.overdue_count}`).join(' · ') }})
          </div>
        </div>
        <div class="rounded-lg border border-gray-200 p-3">
          <div class="text-gray-500">Por vencer</div>
          <div class="text-xl font-semibold tabular-nums">{{ whole(overview.debt.upcoming) }}</div>
          <div class="text-xs text-gray-500 mt-1">
            <span v-if="!upcomingMonths.length">Nada por vencer.</span>
            <span v-for="(m, k) in upcomingMonths" :key="m.period">{{ k ? ' · ' : '' }}{{ shortMonth(m.period) }} vence ~{{ formatDate(m.due_date) }}</span>
          </div>
        </div>
      </div>
      <table class="w-full text-sm mt-3">
        <thead>
          <tr class="text-xs text-gray-500 border-b border-gray-200">
            <th class="py-1.5 text-left font-medium">Tributo</th>
            <th class="py-1.5 text-right font-medium">Vencido sin pagar</th>
            <th class="py-1.5 text-right font-medium">Por vencer</th>
            <th class="py-1.5 text-left font-medium pl-4">Meses con saldo</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          <tr v-for="t in TAX_ROWS" :key="t.key">
            <td class="py-1.5 text-gray-700">{{ t.label }}</td>
            <td class="py-1.5 text-right tabular-nums" :class="overview.debt.by_tax[t.key].overdue > 0 ? 'text-amber-800 font-medium' : 'text-gray-400'">
              {{ whole(overview.debt.by_tax[t.key].overdue) }}
            </td>
            <td class="py-1.5 text-right tabular-nums" :class="overview.debt.by_tax[t.key].upcoming > 0 ? '' : 'text-gray-400'">
              {{ whole(overview.debt.by_tax[t.key].upcoming) }}
            </td>
            <td class="py-1.5 pl-4 text-xs text-gray-500">
              <span v-if="!openMonths(t.key).length">—</span>
              <span v-for="(m, k) in openMonths(t.key)" :key="m.period">
                {{ k ? ' · ' : '' }}<button type="button" class="hover:underline" :class="m.taxes[t.key].status === 'pendiente' ? 'text-amber-800' : ''" @click="pick(m.period)">
                  {{ shortMonth(m.period) }} {{ whole(m.taxes[t.key].balance) }}</button>
                <span v-if="m.taxes[t.key].status === 'por_vencer'"> (vence {{ formatDate(m.taxes[t.key].due_date) }}{{ m.taxes[t.key].deferred ? ', IGV Justo' : '' }})</span>
              </span>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="text-xs text-gray-400 mt-2">
        Es el cálculo del sistema frente a lo pagado según las constancias de SUNAT, no la deuda oficial: confírmala en SOL
        (Consulta de deuda tributaria). El saldo de los fraccionamientos sale de sus cronogramas, dando por pagadas las cuotas ya vencidas.
        Cada constancia de pago de una cuota la deja marcada como pagada.
      </p>
    </div>

    <!-- Lo pagado a SUNAT por tributo y mes -->
    <div v-if="overview" class="bg-white rounded-xl border border-gray-200 p-5">
      <h2 class="font-semibold text-gray-900 mb-1">Pagado a SUNAT por tributo · {{ overview.year }}</h2>
      <p class="text-xs text-gray-500 mb-3">
        Por periodo tributario (el mes al que corresponde el pago, no el del cargo). Sale de las boletas importadas y de los cargos sin
        boleta a los que se les indicó el tributo en Bancos. Haz clic en una cifra para ver de qué pagos sale.
      </p>
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="text-xs text-gray-500 border-b border-gray-200">
              <th class="py-1.5 text-left font-medium">Tributo</th>
              <th v-for="m in paidPeriods" :key="m" class="py-1.5 text-right font-medium">
                <button type="button" class="hover:underline" @click="pick(m)">{{ shortMonth(m) }}</button>
              </th>
              <th class="py-1.5 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr v-for="t in PAID_ROWS" :key="t">
              <td class="py-1.5 whitespace-nowrap" :class="t === 'otro' ? 'text-amber-700' : 'text-gray-700'">{{ TAX_LABELS[t] }}</td>
              <td v-for="m in paidPeriods" :key="m" class="py-1.5 text-right tabular-nums" :class="paidCell(m, t) ? '' : 'text-gray-300'">
                <button
                  v-if="paidCell(m, t)"
                  type="button"
                  class="tabular-nums hover:text-primary hover:underline decoration-dotted underline-offset-2"
                  :title="`De dónde sale: ${TAX_LABELS[t]}, ${shortMonth(m)}`"
                  @click="openPaid(t, m)"
                >{{ whole(paidCell(m, t)) }}</button>
                <template v-else>—</template>
              </td>
              <td class="py-1.5 text-right tabular-nums font-medium">
                <button
                  v-if="paidRowTotal(t)"
                  type="button"
                  class="tabular-nums font-medium hover:text-primary hover:underline decoration-dotted underline-offset-2"
                  :title="`De dónde sale: ${TAX_LABELS[t]}, todo ${overview.year}`"
                  @click="openPaid(t, null)"
                >{{ whole(paidRowTotal(t)) }}</button>
                <template v-else>{{ whole(0) }}</template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="overview.untagged.length" class="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <div class="font-medium mb-1">
          {{ overview.untagged.length }} {{ overview.untagged.length === 1 ? 'cargo' : 'cargos' }} a SUNAT sin boleta ni tributo
          ({{ money(overview.untagged.reduce((t, u) => t + u.amount, 0)) }}): no cuentan arriba. Indica qué se pagó desde Bancos.
        </div>
        <span v-for="(u, k) in overview.untagged" :key="u.movement_id">
          {{ k ? ' · ' : '' }}<router-link :to="{ path: '/accounting/banks', query: { search: `#${u.movement_id}` } }" class="hover:underline">
            #{{ u.movement_id }}</router-link> {{ formatDate(u.op_date) }} {{ money(u.amount) }}
        </span>
      </div>
    </div>

    <!-- Liquidación del mes: todo lo de abajo depende del mes elegido -->
    <div ref="monthSection" class="bg-white rounded-xl border border-gray-200 p-4 scroll-mt-4">
      <h2 class="font-semibold text-gray-900 mb-3">Liquidación de {{ periodLabel }}</h2>
      <div class="flex flex-wrap items-center gap-3">
        <InputText v-model="period" type="month" class="w-44" @change="load" />
        <div class="flex flex-wrap gap-1">
          <button
            v-for="month in yearMonths"
            :key="month.period"
            type="button"
            class="px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors"
            :class="month.period === period
              ? 'border-primary bg-primary text-white'
              : month.status === 'pendiente'
                ? 'border-amber-200 text-amber-800 bg-amber-50 hover:bg-amber-100'
                : 'border-gray-200 text-gray-600 hover:bg-gray-50'"
            v-tooltip.top="month.hint"
            @click="pick(month.period, false)"
          >
            {{ month.label }}
            <i v-if="month.icon" :class="month.icon" class="ml-1 text-[10px]"></i>
          </button>
        </div>
      </div>
      <p class="text-xs text-gray-400 mt-2">
        <i class="pi pi-check text-[10px]"></i> pagado ·
        <i class="pi pi-sync text-[10px]"></i> fraccionado ·
        <i class="pi pi-exclamation-circle text-[10px]"></i> vencido con saldo ·
        <i class="pi pi-clock text-[10px]"></i> por vencer. Según el cálculo frente a las constancias importadas. Los bloques de abajo son de este mes.
      </p>
    </div>

    <div v-if="error" class="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">{{ error }}</div>

    <div v-if="settlement" class="grid grid-cols-1 xl:grid-cols-3 gap-4" :class="{ 'opacity-60': loading }">
      <!-- IGV -->
      <div class="bg-white rounded-xl border border-gray-200 p-5 xl:col-span-2">
        <h2 class="font-semibold text-gray-900 mb-3">IGV · PDT 621</h2>
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="text-xs text-gray-500 border-b border-gray-200">
                <th class="py-1.5 text-left font-medium"></th>
                <th class="py-1.5 text-right font-medium">Base</th>
                <th class="py-1.5 text-right font-medium">IGV</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              <tr>
                <td class="py-1.5 text-gray-700">Ventas gravadas <span class="text-xs text-gray-400">({{ s.igv.sales_count }} comprobantes)</span></td>
                <td class="py-1.5 text-right tabular-nums">{{ money(s.igv.sales_base) }}</td>
                <td class="py-1.5 text-right tabular-nums">{{ whole(s.igv.sales_tax) }}</td>
              </tr>
              <tr>
                <td class="py-1.5 text-gray-700">Exportaciones (sin IGV) <span class="text-xs text-gray-400">({{ s.igv.exports_count }})</span></td>
                <td class="py-1.5 text-right tabular-nums">{{ money(s.igv.exports_base) }}</td>
                <td class="py-1.5 text-right text-gray-300">—</td>
              </tr>
              <tr>
                <td class="py-1.5 text-gray-700">
                  (−) Compras anotadas en el SIRE este mes <span class="text-xs text-gray-400">({{ s.igv.purchases_count }})</span>
                  <div v-if="s.igv.purchases_count === 0" class="text-xs text-amber-700">Sin compras: ¿falta importar el SIRE de compras de este mes en Gastos?</div>
                </td>
                <td class="py-1.5 text-right tabular-nums">{{ money(s.igv.purchases_base) }}</td>
                <td class="py-1.5 text-right tabular-nums">−{{ whole(s.igv.purchases_tax) }}</td>
              </tr>
              <tr class="font-medium">
                <td class="py-1.5">IGV del mes</td><td></td>
                <td class="py-1.5 text-right tabular-nums">{{ whole(s.igv.month_tax) }}</td>
              </tr>
              <tr v-if="s.igv.previous_igv_credit">
                <td class="py-1.5 text-gray-700">(−) Saldo a favor del mes anterior</td><td></td>
                <td class="py-1.5 text-right tabular-nums">−{{ whole(s.igv.previous_igv_credit) }}</td>
              </tr>
              <tr>
                <td class="py-1.5 text-gray-700">
                  (−) Retenciones
                  <span class="text-xs text-gray-400">del mes{{ s.igv.previous_retention_credit ? ` y ${whole(s.igv.previous_retention_credit)} no aplicadas antes` : '' }}</span>
                </td><td></td>
                <td class="py-1.5 text-right tabular-nums">−{{ whole(s.igv.retentions + s.igv.previous_retention_credit) }}</td>
              </tr>
              <tr class="font-semibold text-gray-900 border-t-2 border-gray-200">
                <td class="py-2">IGV a pagar</td><td></td>
                <td class="py-2 text-right tabular-nums">{{ whole(s.igv.to_pay) }}</td>
              </tr>
              <tr v-if="s.igv.next_igv_credit || s.igv.next_retention_credit" class="text-xs text-gray-500">
                <td class="py-1" colspan="3">
                  Pasa al mes siguiente: saldo a favor {{ whole(s.igv.next_igv_credit) }} · retenciones no aplicadas {{ whole(s.igv.next_retention_credit) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Renta y planilla -->
      <div class="space-y-4">
        <div class="bg-white rounded-xl border border-gray-200 p-5">
          <h2 class="font-semibold text-gray-900 mb-3">Renta MYPE (RMT)</h2>
          <div class="text-sm space-y-1">
            <div class="flex justify-between"><span class="text-gray-500">Ingresos netos del mes</span><span class="tabular-nums">{{ money(s.renta.income) }}</span></div>
            <div class="flex justify-between"><span class="text-gray-500">Tasa</span><span>{{ (s.renta.rate * 100).toFixed(1) }} %</span></div>
            <div class="flex justify-between"><span class="text-gray-500">Pago a cuenta</span><span class="tabular-nums">{{ whole(s.renta.tax) }}</span></div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-gray-500">
                (−) Saldo a favor de renta
                <span class="block text-xs text-gray-400">
                  {{ s.renta.credit_auto
                    ? `Disponible ${whole(s.renta.credit)}, arrastrado de meses anteriores`
                    : 'Simulación: no se guarda ni cambia el estado de los meses' }}
                </span>
              </span>
              <InputNumber
                v-model="rentaCredit"
                :min="0"
                :useGrouping="false"
                :placeholder="String(whole(s.renta.credit_applied))"
                inputClass="w-24 text-right text-sm"
                v-tooltip.top="'Solo para probar un monto en este mes. El saldo a favor real se carga en acc_tax_credits.'"
                @update:modelValue="load"
              />
            </div>
            <div class="flex justify-between font-semibold border-t border-gray-200 pt-1"><span>Renta a pagar</span><span class="tabular-nums">{{ whole(s.renta.to_pay) }}</span></div>
            <p v-if="s.renta.next_credit" class="text-xs text-gray-500">Pasa al mes siguiente: saldo a favor {{ whole(s.renta.next_credit) }}</p>
            <p class="text-xs text-gray-400">
              Ingresos del año: {{ money(s.renta.income_year_to_date) }} (el 1.5 % aplica sobre 300 UIT: {{ money(s.renta.limit_300_uit) }}).
            </p>
          </div>
        </div>
        <div class="bg-white rounded-xl border border-gray-200 p-5">
          <h2 class="font-semibold text-gray-900 mb-3">Planilla · PLAME</h2>
          <div class="text-sm space-y-1">
            <div class="flex justify-between"><span class="text-gray-500">EsSalud</span><span class="tabular-nums">{{ whole(s.payroll.essalud) }}</span></div>
            <div class="flex justify-between"><span class="text-gray-500">Renta de quinta retenida</span><span class="tabular-nums">{{ whole(s.payroll.fifth) }}</span></div>
            <div v-if="s.payroll.onp" class="flex justify-between"><span class="text-gray-500">ONP retenida</span><span class="tabular-nums">{{ whole(s.payroll.onp) }}</span></div>
            <p v-if="!s.payroll.closed" class="text-xs text-amber-700">La planilla del mes no está cerrada.</p>
          </div>
        </div>
        <div class="bg-gray-50 rounded-xl border border-gray-200 p-4 flex justify-between text-sm font-semibold">
          <span>Total del mes</span><span class="tabular-nums">{{ whole(s.total) }}</span>
        </div>
      </div>
    </div>

    <!-- Pagos a SUNAT del periodo -->
    <div v-if="settlement" class="bg-white rounded-xl border border-gray-200 p-5" :class="{ 'opacity-60': loading }">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 class="font-semibold text-gray-900">Pagado a SUNAT por este periodo</h2>
          <p class="text-xs text-gray-500 max-w-3xl">
            Las boletas con periodo {{ periodLabel }}, de la relación de constancias de pago de SOL. La fecha del cargo en el
            banco no dice el periodo (mayo se pagó en octubre): esto sí.
            <span v-if="sunat.imported_until">Importado hasta el {{ formatDate(sunat.imported_until) }}.</span>
            <span v-else class="text-amber-700">Aún no se importó ninguna relación.</span>
          </p>
        </div>
        <Button
          v-if="authStore.canWrite('accounting')"
          label="Importar constancias SUNAT"
          icon="pi pi-upload"
          size="small"
          outlined
          @click="openImport"
        />
      </div>

      <div v-if="sunat.declarations.length" class="text-xs text-gray-500 mb-2">
        Declarado:
        <span v-for="(d, k) in sunat.declarations" :key="d.id">{{ k ? ' · ' : '' }}{{ formName(d) }} el {{ formatDate(d.paid_at) }}</span>
      </div>

      <div v-if="!sunat.payments.length" class="text-sm text-gray-500">Sin boletas de pago con este periodo.</div>
      <table v-else class="w-full text-sm">
        <tbody class="divide-y divide-gray-100">
          <tr v-for="p in sunat.payments" :key="p.id">
            <td class="py-1.5 text-gray-700 whitespace-nowrap">{{ formatDate(p.paid_at) }}</td>
            <td class="py-1.5 text-gray-500">
              {{ p.bank ?? '—' }}
              <span v-if="p.source === 'banco'" class="text-xs text-gray-400">cargo sin boleta, tributo puesto en Bancos</span>
              <span v-else class="text-xs text-gray-400 font-mono">orden {{ p.order_number }}</span>
            </td>
            <td class="py-1.5">
              <router-link v-if="p.movement" :to="{ path: '/accounting/banks', query: { search: `#${p.movement.id}` } }" class="text-primary hover:underline">
                #{{ p.movement.id }}
              </router-link>
              <span v-if="p.movement" class="text-xs ml-1" :class="p.movement.reconciled ? 'text-gray-400' : 'text-amber-700'">
                {{ p.movement.reconciled ? 'conciliado' : 'por conciliar' }}
              </span>
              <span v-else class="text-xs text-amber-700">sin cargo en el banco (¿falta importar el extracto?)</span>
            </td>
            <td class="py-1.5 pl-3">
              <Dropdown
                v-if="authStore.canWrite('accounting') && p.source !== 'banco'"
                :modelValue="p.tax_inferred ? AUTO : p.tax"
                :options="taxOptions(p)"
                optionLabel="label"
                optionValue="value"
                class="w-48 text-xs"
                inputClass="text-xs py-1"
                @update:modelValue="(v: string) => changeTax(p, v)"
              />
              <span v-else class="text-xs text-gray-500">{{ TAX_LABELS[p.tax ?? 'otro'] }}</span>
            </td>
            <td class="py-1.5 text-right tabular-nums">{{ money(p.amount) }}</td>
          </tr>
          <tr class="font-semibold text-gray-900 border-t-2 border-gray-200">
            <td class="py-2" colspan="4">Pagado</td>
            <td class="py-2 text-right tabular-nums">{{ money(sunat.paid) }}</td>
          </tr>
        </tbody>
      </table>

      <table v-if="sunat.taxes" class="w-full text-sm mt-4">
        <thead>
          <tr class="text-xs text-gray-500 border-b border-gray-200">
            <th class="py-1.5 text-left font-medium">Tributo</th>
            <th class="py-1.5 text-right font-medium">Calculado</th>
            <th class="py-1.5 text-right font-medium">Pagado</th>
            <th class="py-1.5 text-right font-medium">Saldo</th>
            <th class="py-1.5 text-left font-medium pl-4">Vence</th>
            <th class="py-1.5 text-left font-medium">Estado</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          <tr v-for="t in TAX_ROWS" :key="t.key">
            <td class="py-1.5 text-gray-700">
              {{ t.label }}
              <label v-if="t.key === 'igv'" class="ml-2 inline-flex items-center gap-1 text-xs text-gray-500" v-tooltip.top="'Ley 30524: el IGV del mes se paga tres meses después'">
                <Checkbox :modelValue="sunat.igv_deferred" binary :disabled="!authStore.canWrite('accounting')" @update:modelValue="(v: boolean) => changeDeferred(v)" />
                IGV Justo
              </label>
            </td>
            <td class="py-1.5 text-right tabular-nums">{{ whole(sunat.taxes[t.key].due) }}</td>
            <td class="py-1.5 text-right tabular-nums">
              {{ whole(sunat.taxes[t.key].paid) }}
              <span v-if="sunat.taxes[t.key].fractioned" class="block text-xs text-gray-400">+ fraccionado {{ whole(sunat.taxes[t.key].fractioned) }}</span>
            </td>
            <td class="py-1.5 text-right tabular-nums font-medium">{{ whole(sunat.taxes[t.key].balance) }}</td>
            <td class="py-1.5 pl-4 whitespace-nowrap text-gray-600">{{ sunat.taxes[t.key].balance > 0 ? formatDate(sunat.taxes[t.key].due_date) : '—' }}</td>
            <td class="py-1.5"><span class="text-xs rounded px-1.5 py-0.5" :class="STATUS_CLASS[sunat.taxes[t.key].status]">{{ STATUS_LABEL[sunat.taxes[t.key].status] }}</span></td>
          </tr>
        </tbody>
      </table>
      <p class="text-xs text-gray-400 mt-1">
        SUNAT no dice a qué tributo va cada boleta: se deduce por monto (marcadas "auto") y se puede corregir arriba.
        Una boleta pagada tarde trae intereses, por eso puede pasar un poco de lo calculado.
        Si se fraccionó, la deuda pasa a Flujo de caja como préstamo de SUNAT.
        <span v-if="unassignedPaid > 0" class="text-amber-700">Hay {{ whole(unassignedPaid) }} en boletas sin asignar: no restan de ningún tributo.</span>
      </p>

      <div v-if="sunat.installments.length" class="mt-3 text-xs text-gray-500">
        Además, cuotas de fraccionamiento pagadas con periodo {{ periodLabel }} (no cuentan arriba):
        <span v-for="(p, k) in sunat.installments" :key="p.id">{{ k ? ' · ' : '' }}{{ formatDate(p.paid_at) }} {{ money(p.amount) }}</span>
        = {{ money(sunat.installments.reduce((t, p) => t + p.amount, 0)) }}
      </div>
    </div>

    <!-- Retenciones -->
    <div class="bg-white rounded-xl border border-gray-200 p-5">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 class="font-semibold text-gray-900">Retenciones que nos hicieron</h2>
          <p class="text-xs text-gray-500">
            El cliente agente de retención paga el 97 % y entrega el 3 % a SUNAT con un comprobante de retención. Al registrarlo,
            ese 3 % cierra el saldo de cada factura y se descuenta del IGV del mes.
          </p>
        </div>
        <Button v-if="authStore.canWrite('accounting')" label="Registrar retención" icon="pi pi-plus" size="small" @click="openRetention" />
      </div>
      <div v-if="!retentions.length" class="text-sm text-gray-500">Sin retenciones en el período.</div>
      <div v-else class="divide-y divide-gray-100">
        <div v-for="r in retentions" :key="r.id" class="py-2 text-sm">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="font-mono font-medium text-gray-800">{{ r.document_number }}</span>
              · {{ formatDate(r.issue_date) }} · {{ r.agent_name }} <span class="text-xs text-gray-400">{{ r.agent_document }}</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="tabular-nums font-medium">{{ money(r.total_pen) }}</span>
              <Button
                v-if="authStore.canWrite('accounting')"
                v-tooltip.left="'Quitar (también quita los abonos de las facturas)'"
                icon="pi pi-trash"
                text
                rounded
                size="small"
                severity="secondary"
                @click="removeRetention(r)"
              />
            </div>
          </div>
          <div class="text-xs text-gray-500 mt-0.5">
            <span v-for="(i, k) in r.items" :key="k">
              {{ k ? ' · ' : '' }}{{ i.invoice_number }} {{ i.currency === 'USD' ? `US$ ${i.retained.toFixed(2)} (${money(i.retained_pen)})` : money(i.retained) }}
            </span>
          </div>
          <div v-if="r.note" class="text-xs text-gray-400">{{ r.note }}</div>
        </div>
      </div>
    </div>

    <Dialog :draggable="false" v-model:visible="paidVisible" :header="paidTitle" modal :style="{ width: '48rem' }" :breakpoints="{ '768px': '96vw' }">
      <p class="text-sm text-gray-500 mb-3">
        Las boletas de SUNAT y los cargos del banco que suman esta cifra. Cada pago enlaza al movimiento de Bancos con que se pagó.
      </p>
      <div class="overflow-x-auto border border-gray-200 rounded-lg">
        <table class="w-full text-sm">
          <thead class="bg-gray-50 text-gray-500 text-xs uppercase">
            <tr>
              <th v-if="!paidPeriod" class="text-left px-3 py-2">Periodo</th>
              <th class="text-left px-3 py-2">Pagado</th>
              <th class="text-left px-3 py-2">Boleta</th>
              <th class="text-left px-3 py-2">Movimiento</th>
              <th class="text-right px-3 py-2">Importe</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(item, i) in paidList" :key="i" class="border-t border-gray-100 align-top">
              <td v-if="!paidPeriod" class="px-3 py-2 whitespace-nowrap text-gray-600">{{ shortMonth(item.period) }}</td>
              <td class="px-3 py-2 whitespace-nowrap text-gray-600">{{ formatDate(item.paid_at) }}</td>
              <td class="px-3 py-2">
                <span v-if="item.source === 'boleta'" class="tabular-nums text-gray-800">{{ item.order_number }}</span>
                <span v-else class="text-gray-500">Sin boleta (tributo puesto en Bancos)</span>
                <div v-if="item.inferred" class="text-xs text-amber-700">Tributo deducido por monto</div>
              </td>
              <td class="px-3 py-2">
                <router-link
                  v-if="item.movement_id"
                  :to="{ name: 'AccountingBanks', query: { search: `#${item.movement_id}` } }"
                  class="text-primary hover:underline"
                  @click="paidVisible = false"
                >#{{ item.movement_id }}</router-link>
                <span v-else class="text-gray-400">Sin conciliar</span>
                <div v-if="item.movement_id" class="text-xs text-gray-500">
                  {{ item.account_name }}{{ item.movement_date ? ` · ${formatDate(item.movement_date)}` : '' }}
                </div>
              </td>
              <td class="px-3 py-2 text-right tabular-nums whitespace-nowrap">{{ money(item.amount) }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="border-t border-gray-200 font-medium">
              <td :colspan="paidPeriod ? 3 : 4" class="px-3 py-2 text-gray-600">{{ paidList.length }} {{ paidList.length === 1 ? 'pago' : 'pagos' }}</td>
              <td class="px-3 py-2 text-right tabular-nums">{{ money(paidList.reduce((t, p) => t + p.amount, 0)) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Dialog>

    <Dialog :draggable="false" v-model:visible="retentionVisible" header="Registrar comprobante de retención" modal :style="{ width: '36rem' }">
      <div class="space-y-3">
        <div class="rounded-lg border border-dashed border-gray-300 p-3">
          <label class="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
            <i class="pi pi-file-import text-primary"></i>
            <span class="text-primary hover:underline">Cargar desde el XML de SUNAT</span>
            <input type="file" accept=".xml,text/xml,application/xml" class="hidden" @change="loadRetentionXml" />
          </label>
          <p v-if="xmlRetention" class="text-xs text-gray-600 mt-1">
            {{ xmlRetention.agent_name }} <span class="text-gray-400">{{ xmlRetention.agent_document }}</span>
            → {{ xmlRetention.receiver_name }} · {{ xmlRetention.items.length }} facturas · {{ money(xmlRetention.total_pen) }}
          </p>
          <p v-else class="text-xs text-gray-500 mt-1">El XML que manda el cliente con el comprobante (no el <span class="font-mono">R-…</span> de la CDR). Llena todo lo de abajo.</p>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1">Comprobante *</label>
            <InputText v-model="form.document_number" placeholder="R001-9152" class="w-full" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-600 mb-1">Fecha de emisión *</label>
            <InputText v-model="form.issue_date" type="date" class="w-full" />
          </div>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-600 mb-1">Facturas que cubre *</label>
          <p class="text-xs text-gray-500 mb-1">Una por línea: número y, si no es el 3 % exacto, lo retenido. Ej.: <span class="font-mono">F002-6542 8.97</span></p>
          <Textarea v-model="form.lines" rows="5" class="w-full font-mono text-sm" placeholder="F002-6542&#10;FF01-599 3.88" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-600 mb-1">Nota</label>
          <InputText v-model="form.note" maxlength="255" class="w-full" />
        </div>
        <p class="text-xs text-gray-500">El agente (cliente) se toma de las facturas. En facturas en dólares, lo retenido va en dólares y se convierte al TC del día.</p>
      </div>
      <template #footer>
        <Button label="Cancelar" text @click="retentionVisible = false" />
        <Button label="Registrar" icon="pi pi-check" :loading="saving" @click="saveRetention" />
      </template>
    </Dialog>
    <Dialog :draggable="false" v-model:visible="importVisible" header="Importar constancias de pago de SUNAT" modal :style="{ width: '52rem' }">
      <div class="space-y-3">
        <p class="text-sm text-gray-600">
          En SOL: <b>Consultas → Declaraciones y pagos → Relación de constancias</b>, por rango de fechas, y descarga el XLS.
          Cada boleta se empareja con su cargo en BBVA o BN Detracciones; las que ya estaban se saltan.
        </p>
        <input type="file" accept=".xls,.xlsx,application/vnd.ms-excel" class="block w-full text-sm text-gray-600" @change="onImportFile" />
        <div v-if="importPreview" class="space-y-2">
          <p class="text-sm">
            <b>{{ importPreview.new }}</b> nuevas ({{ importPreview.already }} ya estaban) ·
            <b>{{ importPreview.matched }}</b> con su cargo en el banco
            <span v-if="importPreview.rematched_older"> · {{ importPreview.rematched_older }} anteriores encuentran ahora su cargo</span>
          </p>
          <div v-if="importPreview.rows.length" class="max-h-80 overflow-y-auto border border-gray-200 rounded-lg">
            <table class="w-full text-xs">
              <thead class="bg-gray-50 text-gray-500 sticky top-0">
                <tr>
                  <th class="px-2 py-1 text-left font-medium">Fecha</th>
                  <th class="px-2 py-1 text-left font-medium">Periodo</th>
                  <th class="px-2 py-1 text-left font-medium">Qué es</th>
                  <th class="px-2 py-1 text-left font-medium">Banco</th>
                  <th class="px-2 py-1 text-right font-medium">Monto</th>
                  <th class="px-2 py-1 text-left font-medium">Cargo</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100">
                <tr v-for="r in importPreview.rows" :key="r.order_number">
                  <td class="px-2 py-1 whitespace-nowrap">{{ formatDate(r.paid_at) }}</td>
                  <td class="px-2 py-1">{{ r.period.slice(5) }}/{{ r.period.slice(0, 4) }}</td>
                  <td class="px-2 py-1">{{ KIND_LABELS[r.kind] }}</td>
                  <td class="px-2 py-1">{{ r.bank ?? '—' }}</td>
                  <td class="px-2 py-1 text-right tabular-nums">{{ r.amount ? money(r.amount) : '—' }}</td>
                  <td class="px-2 py-1">
                    <span v-if="r.movement_id">#{{ r.movement_id }}</span>
                    <span v-else-if="r.kind !== 'declaracion'" class="text-amber-700">no encontrado</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <template #footer>
        <Button label="Cancelar" text @click="importVisible = false" />
        <Button
          label="Importar"
          icon="pi pi-check"
          :loading="importing"
          :disabled="!importPreview || (!importPreview.new && !importPreview.rematched_older)"
          @click="runImport"
        />
      </template>
    </Dialog>
    <Dialog :draggable="false" v-model:visible="scheduleVisible" header="Cargar préstamo o fraccionamiento" modal :style="{ width: '44rem' }">
      <div class="space-y-3">
        <p class="text-sm text-gray-600">
          <b>Préstamo del banco:</b> el PDF del cronograma de pagos del BCP (o el estado de cuenta de la línea Capital de Trabajo de BBVA)
          con su clave; el número del crédito sale del PDF.
          <b>Fraccionamiento de SUNAT:</b> el cronograma de la resolución en CSV, una cuota por fila con
          <b>número; vencimiento; amortización; interés; total</b> (fechas DD/MM/AAAA).
          Si el número ya está cargado, se reemplazan sus cuotas y las pagadas siguen pagadas.
        </p>
        <input type="file" accept=".csv,text/csv,.pdf,application/pdf" class="block w-full text-sm text-gray-600" @change="onScheduleFile" />
        <div v-if="scheduleIsPdf" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <InputText v-model="schedule.password" type="password" autocomplete="off" placeholder="Clave del PDF (p. ej. el RUC)" class="w-full" @keyup.enter="previewSchedule" />
          <InputText v-model="schedule.name" placeholder="Nombre (opcional)" class="w-full" />
          <Button label="Leer PDF" icon="pi pi-file" size="small" severity="secondary" outlined :loading="scheduleSaving" :disabled="!schedule.file" @click="previewSchedule" />
        </div>
        <div v-else-if="schedule.file" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <InputText v-model="schedule.name" placeholder="Nombre, p. ej. Fraccionamiento IGV 05-2026" class="w-full" />
          <InputText v-model="schedule.number" placeholder="N.º de documento (0230…)" class="w-full" />
          <Button label="Leer CSV" icon="pi pi-file" size="small" severity="secondary" outlined :loading="scheduleSaving" @click="previewSchedule" />
        </div>
        <div v-if="schedulePreview" class="space-y-2 text-sm">
          <p v-if="scheduleIsPdf">
            <b>{{ schedulePreview.name }}</b> · {{ schedulePreview.lender }} n.º {{ schedulePreview.number }}
            <template v-if="schedulePreview.annual_rate !== null"> · TEA {{ schedulePreview.annual_rate }} %</template>
            <template v-if="schedulePreview.disbursed_at"> · desembolsado el {{ formatDate(schedulePreview.disbursed_at) }}</template>
          </p>
          <p>
            <b>{{ schedulePreview.installments.length }}</b> cuotas, del {{ formatDate(schedulePreview.first_due) }} al {{ formatDate(schedulePreview.last_due) }}
            · capital {{ money(schedulePreview.principal) }} · interés {{ money(schedulePreview.interest) }}
            <template v-if="schedulePreview.insurance > 0"> · desgravamen {{ money(schedulePreview.insurance) }}</template>
            · total {{ money(schedulePreview.total) }}
            · <span :class="schedulePreview.created ? 'text-gray-600' : 'text-amber-700'">{{ schedulePreview.created ? 'nuevo' : 'ya existe: se reemplazan sus cuotas' }}</span>
          </p>
          <div class="max-h-60 overflow-y-auto border border-gray-200 rounded-lg">
            <table class="w-full text-xs">
              <thead class="bg-gray-50 text-gray-500 sticky top-0">
                <tr>
                  <th class="px-2 py-1 text-left font-medium">N.º</th>
                  <th class="px-2 py-1 text-left font-medium">Vence</th>
                  <th class="px-2 py-1 text-right font-medium">Amortización</th>
                  <th class="px-2 py-1 text-right font-medium">Interés</th>
                  <th class="px-2 py-1 text-right font-medium">Cuota</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100">
                <tr v-for="i in schedulePreview.installments" :key="i.number">
                  <td class="px-2 py-1">{{ i.number }}</td>
                  <td class="px-2 py-1 whitespace-nowrap">{{ formatDate(i.due_date) }}</td>
                  <td class="px-2 py-1 text-right tabular-nums">{{ money(i.principal) }}</td>
                  <td class="px-2 py-1 text-right tabular-nums">{{ money(i.interest) }}</td>
                  <td class="px-2 py-1 text-right tabular-nums">{{ money(i.total) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <template #footer>
        <Button label="Cancelar" text @click="scheduleVisible = false" />
        <Button label="Cargar" icon="pi pi-check" :loading="scheduleSaving" :disabled="!schedulePreview" @click="saveSchedule" />
      </template>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, nextTick } from 'vue'
import InputText from 'primevue/inputtext'
import InputNumber from 'primevue/inputnumber'
import Textarea from 'primevue/textarea'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Dropdown from 'primevue/dropdown'
import Checkbox from 'primevue/checkbox'
import { useToast } from 'primevue/usetoast'
import SectionTabs from '@/components/layout/SectionTabs.vue'
import { parseSunatRetentionXml, normalizeDocumentNumber, type SunatRetention } from '@/utils/sunat-retention'
import { ACCOUNTING_TABS } from '@/config/sections.config'
import { useAuthStore } from '@/stores/auth.store'
import {
  getTaxSettlement, getTaxRetentions, createTaxRetention, deleteTaxRetention, importTaxPayments, getTaxOverview, accountingErrorMessage,
  importLoanSchedule, setTaxPaymentTax, setTaxPeriod,
  type TaxKind, type TaxAssign, type TaxStatus,
  type TaxSettlement, type TaxRetention, type TaxPayment, type TaxPaymentsImport, type TaxOverview, type TaxPaidItem, type TaxMonth, type LoanScheduleImport
} from '@/api/accounting.api'

const toast = useToast()
const authStore = useAuthStore()

// Por defecto el mes anterior: es el que se declara.
const lastMonth = new Date()
lastMonth.setDate(1)
lastMonth.setMonth(lastMonth.getMonth() - 1)
const period = ref(`${lastMonth.getFullYear()}-${String(lastMonth.getMonth() + 1).padStart(2, '0')}`)
const rentaCredit = ref<number | null>(null)
const settlement = ref<TaxSettlement | null>(null)
const retentions = ref<TaxRetention[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const s = computed(() => settlement.value as TaxSettlement)
const sunat = computed(() => s.value.sunat)
const periodLabel = computed(() => `${period.value.slice(5)}/${period.value.slice(0, 4)}`)

// --- IGV, renta y planilla por separado ---
const TAX_LABELS: Record<TaxAssign, string> = {
  igv: 'IGV',
  renta: 'Renta mensual',
  renta_anual: 'Renta anual',
  quinta: 'Renta de 5ta',
  essalud: 'EsSalud',
  onp: 'ONP',
  multa: 'Multas e intereses',
  otro: 'Sin asignar'
}
const TAX_ROWS: { key: TaxKind; label: string }[] = (['igv', 'renta', 'quinta', 'essalud', 'onp'] as const).map(key => ({ key, label: TAX_LABELS[key] }))
const PAID_ROWS: TaxAssign[] = ['igv', 'renta', 'renta_anual', 'quinta', 'essalud', 'onp', 'multa', 'otro']
const STATUS_LABEL: Record<TaxStatus, string> = { pagado: 'Pagado', fraccionado: 'Fraccionado', pendiente: 'Vencido', por_vencer: 'Por vencer' }
const STATUS_CLASS: Record<TaxStatus, string> = {
  pagado: 'bg-green-50 text-green-800',
  fraccionado: 'bg-gray-100 text-gray-700',
  pendiente: 'bg-amber-50 text-amber-800',
  por_vencer: 'bg-gray-50 text-gray-600'
}
const AUTO = '__auto'
function taxOptions(p: TaxPayment) {
  return [
    { value: AUTO, label: `Auto: ${TAX_LABELS[(p.tax_inferred ? p.tax : null) ?? 'otro']}` },
    ...PAID_ROWS.map(value => ({ value, label: TAX_LABELS[value] }))
  ]
}
const unassignedPaid = computed(() => sunat.value.payments.filter(p => p.tax === 'otro').reduce((t, p) => t + p.amount, 0))
// --- Lo pagado por tributo y mes ---
const paidPeriods = computed(() => Object.keys(overview.value?.paid_by_tax ?? {}).sort())
function paidCell(period: string, tax: TaxAssign): number {
  return overview.value?.paid_by_tax[period]?.[tax] ?? 0
}
function paidRowTotal(tax: TaxAssign): number {
  return paidPeriods.value.reduce((t, m) => t + paidCell(m, tax), 0)
}
// De qué pagos sale una cifra (un mes, o el año si period es null).
const paidVisible = ref(false)
const paidTax = ref<TaxAssign>('igv')
const paidPeriod = ref<string | null>(null)
const paidTitle = computed(() =>
  `${TAX_LABELS[paidTax.value]} · ${paidPeriod.value ? shortMonth(paidPeriod.value) : `todo ${overview.value?.year ?? ''}`}`)
const paidList = computed<(TaxPaidItem & { period: string })[]>(() => {
  const items = overview.value?.paid_items ?? {}
  const periods = paidPeriod.value ? [paidPeriod.value] : paidPeriods.value
  return periods.flatMap(m => (items[m]?.[paidTax.value] ?? []).map(item => ({ ...item, period: m })))
})
function openPaid(tax: TaxAssign, period: string | null) {
  paidTax.value = tax
  paidPeriod.value = period
  paidVisible.value = true
}

function openMonths(tax: TaxKind) {
  // Solo lo vencido o por vencer: un saldo dentro de la tolerancia ya cuenta como pagado.
  return (overview.value?.months ?? []).filter(m => m.taxes?.[tax] && ['pendiente', 'por_vencer'].includes(m.taxes[tax].status))
}

async function changeTax(p: TaxPayment, value: string) {
  try {
    const res = await setTaxPaymentTax(p.id, value === AUTO ? null : value as TaxAssign)
    toast.add({ severity: 'success', summary: res.message, life: 2500 })
    load()
    loadOverview(true)
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo asignar', detail: accountingErrorMessage(e), life: 6000 })
  }
}

async function changeDeferred(value: boolean) {
  try {
    const res = await setTaxPeriod(period.value, value)
    toast.add({ severity: 'success', summary: res.message, life: 2500 })
    load()
    loadOverview(true)
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo guardar', detail: accountingErrorMessage(e), life: 6000 })
  }
}

// --- El año y la deuda ---
const overview = ref<TaxOverview | null>(null)
const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic']
const STATUS_ICON: Record<TaxMonth['status'], string> = {
  pagado: 'pi pi-check',
  fraccionado: 'pi pi-sync',
  pendiente: 'pi pi-exclamation-circle',
  por_vencer: 'pi pi-clock'
}
const year = computed(() => period.value.slice(0, 4))
const yearMonths = computed(() =>
  MONTHS.map((label, index) => {
    const key = `${year.value}-${String(index + 1).padStart(2, '0')}`
    const found = overview.value?.months.find(m => m.period === key)
    let hint = 'Sin datos'
    if (found) {
      hint = found.taxes
        ? TAX_ROWS.map(t => `${TAX_LABELS[t.key]}: ${found.taxes[t.key].balance ? `falta ${whole(found.taxes[t.key].balance)}` : 'al día'}`).join(' · ')
        : `Calculado ${whole(found.total)} · pagado ${whole(found.paid)}`
    }
    return { period: key, label, status: found?.status, icon: found ? STATUS_ICON[found.status] : '', hint }
  })
)
const overdueMonths = computed(() => overview.value?.months.filter(m => m.status === 'pendiente') ?? [])
const upcomingMonths = computed(() => overview.value?.months.filter(m => m.status === 'por_vencer') ?? [])
const overdueLoans = computed(() => (overview.value?.debt.loans ?? []).filter(l => l.overdue_count > 0))
const monthlyInstallment = computed(() => (overview.value?.debt.loans ?? []).reduce((t, l) => t + (l.next?.total ?? 0), 0))

function shortMonth(p: string): string {
  return `${MONTHS[Number(p.slice(5, 7)) - 1]} ${p.slice(2, 4)}`
}

let overviewYear = ''
async function loadOverview(force = false) {
  if (!force && overviewYear === year.value) return
  overviewYear = year.value
  try {
    overview.value = await getTaxOverview(year.value)
  } catch (e) {
    error.value = accountingErrorMessage(e)
  }
}

// Elegir un mes desde las tarjetas del año baja hasta su liquidación: si no, el cambio queda fuera de la vista.
const monthSection = ref<HTMLElement | null>(null)
function pick(p: string, scroll = true) {
  period.value = p
  load()
  if (scroll) nextTick(() => monthSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

const KIND_LABELS: Record<TaxPaymentsImport['rows'][number]['kind'], string> = {
  impuesto: 'Boleta de pago',
  fraccionamiento: 'Cuota de fraccionamiento',
  detraccion: 'Detracción (proveedor)',
  declaracion: 'Declaración'
}
function formName(p: TaxPayment): string {
  return p.form === '0621' ? 'PDT 621' : p.form === '0601' ? 'PLAME' : `${p.form} ${p.description}`
}

function money(value: number): string {
  return `S/ ${value.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
function whole(value: number): string {
  return `S/ ${Math.round(value).toLocaleString('es-PE')}`
}
function formatDate(value: string): string {
  const [y, m, d] = value.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

let seq = 0
async function load() {
  if (!/^\d{4}-\d{2}$/.test(period.value)) return
  const mine = ++seq
  loading.value = true
  error.value = null
  try {
    const [calc, list] = await Promise.all([getTaxSettlement(period.value, rentaCredit.value ?? 0), getTaxRetentions(period.value)])
    if (mine !== seq) return
    settlement.value = calc
    retentions.value = list
    loadOverview()
  } catch (e) {
    error.value = accountingErrorMessage(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}

// --- Retenciones ---
const retentionVisible = ref(false)
const saving = ref(false)
const form = reactive({ document_number: '', issue_date: '', lines: '', note: '' })

const xmlRetention = ref<SunatRetention | null>(null)

function openRetention() {
  Object.assign(form, { document_number: '', issue_date: `${period.value}-01`, lines: '', note: '' })
  xmlRetention.value = null
  retentionVisible.value = true
}

async function loadRetentionXml(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const r = parseSunatRetentionXml(await file.text())
    xmlRetention.value = r
    Object.assign(form, {
      document_number: r.document_number,
      issue_date: r.issue_date,
      lines: r.items.map(i => `${i.invoice_number} ${i.retained.toFixed(2)}`).join('\n'),
      note: `XML del comprobante (${file.name})`
    })
  } catch (e) {
    xmlRetention.value = null
    toast.add({ severity: 'error', summary: 'No se pudo leer el XML', detail: e instanceof Error ? e.message : String(e), life: 6000 })
  }
}

async function saveRetention() {
  // Con el XML, lo retenido en soles viene del comprobante: no se reconvierte al TC del día.
  const fromXml = new Map((xmlRetention.value?.items ?? []).map(i => [i.invoice_number, i]))
  const items = form.lines.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const [invoice, amount] = l.split(/\s+/)
    const retained = amount ? Number(amount.replace(',', '.')) : null
    const xml = fromXml.get(normalizeDocumentNumber(invoice))
    return {
      invoice_number: invoice.toUpperCase(),
      retained,
      retained_pen: xml && retained === xml.retained ? xml.retained_pen : null
    }
  })
  saving.value = true
  try {
    const res = await createTaxRetention({
      document_number: form.document_number.trim().toUpperCase(),
      issue_date: form.issue_date,
      agent_document: xmlRetention.value?.agent_document || undefined,
      agent_name: xmlRetention.value?.agent_name || undefined,
      note: form.note.trim() || undefined,
      items
    })
    toast.add({ severity: 'success', summary: res.message, life: 4000 })
    retentionVisible.value = false
    load()
    loadOverview(true)
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo registrar', detail: accountingErrorMessage(e), life: 7000 })
  } finally {
    saving.value = false
  }
}

async function removeRetention(r: TaxRetention) {
  try {
    const res = await deleteTaxRetention(r.id)
    toast.add({ severity: 'success', summary: res.message, life: 3000 })
    load()
    loadOverview(true)
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo quitar', detail: accountingErrorMessage(e), life: 6000 })
  }
}

// --- Constancias de pago de SUNAT ---
const importVisible = ref(false)
const importing = ref(false)
const importFile = ref<File | null>(null)
const importPreview = ref<TaxPaymentsImport | null>(null)

function openImport() {
  importFile.value = null
  importPreview.value = null
  importVisible.value = true
}

async function onImportFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0] ?? null
  importFile.value = file
  importPreview.value = null
  if (!file) return
  importing.value = true
  try {
    importPreview.value = (await importTaxPayments(file, false)).data
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo leer', detail: accountingErrorMessage(e), life: 7000 })
  } finally {
    importing.value = false
  }
}

async function runImport() {
  if (!importFile.value) return
  importing.value = true
  try {
    const res = await importTaxPayments(importFile.value, true)
    toast.add({ severity: 'success', summary: res.message, life: 5000 })
    importVisible.value = false
    load()
    loadOverview(true)
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo importar', detail: accountingErrorMessage(e), life: 7000 })
  } finally {
    importing.value = false
  }
}

// --- Cronograma de un fraccionamiento ---
const scheduleVisible = ref(false)
const scheduleSaving = ref(false)
const schedule = reactive({ name: '', number: '', password: '', file: null as File | null })
const schedulePreview = ref<LoanScheduleImport | null>(null)
const scheduleIsPdf = computed(() => !!schedule.file && (schedule.file.type === 'application/pdf' || /\.pdf$/i.test(schedule.file.name)))

function openSchedule() {
  schedule.name = ''
  schedule.number = ''
  schedule.password = ''
  schedule.file = null
  schedulePreview.value = null
  scheduleVisible.value = true
}

function onScheduleFile(event: Event) {
  schedule.file = (event.target as HTMLInputElement).files?.[0] ?? null
  schedulePreview.value = null
  // El CSV pide nombre y número; el PDF, su clave: se lee con el botón.
}

async function previewSchedule() {
  if (!schedule.file) return
  schedulePreview.value = null
  scheduleSaving.value = true
  try {
    schedulePreview.value = (await importLoanSchedule(schedule.file, schedule.name, schedule.number, false, schedule.password)).data
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo leer', detail: accountingErrorMessage(e), life: 7000 })
  } finally {
    scheduleSaving.value = false
  }
}

async function saveSchedule() {
  if (!schedule.file) return
  scheduleSaving.value = true
  try {
    const res = await importLoanSchedule(schedule.file, schedule.name, schedule.number, true, schedule.password)
    toast.add({ severity: 'success', summary: res.message, life: 6000 })
    scheduleVisible.value = false
    loadOverview(true)
  } catch (e) {
    toast.add({ severity: 'error', summary: 'No se pudo cargar', detail: accountingErrorMessage(e), life: 7000 })
  } finally {
    scheduleSaving.value = false
  }
}

onMounted(load)
</script>
