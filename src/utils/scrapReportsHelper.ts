import {
  formatBrl,
  formatWeightKgDetailed,
  getTicketEffectiveMonetaryValue,
  resolveScrapMaterialUnit,
  roundCurrencyBrl,
  roundWeightKg,
  ScrapUnitType,
  splitTicketKgAndLiters
} from "./scrapHardwareHelper";
import { ThermalCanvasReceiptPayload } from "./thermalPrinterHelper";

export type ReportPeriodFilter = "hoje" | "ontem" | "7dias" | "mes" | "tudo" | "data_especifica";
export type ReportSectorFilter = "todos" | "ferro_velho" | "vidros";

export interface ReportBottleCatalogItem {
  id: string;
  name: string;
  emoji: string;
  unitWeightGrams: number;
  stockUnits: number;
  buyPricePerUnit: number;
}

export interface ReportScrapMaterialItem {
  id: string;
  name: string;
  emoji: string;
  unitType?: ScrapUnitType;
  stockKg: number;
  stockUnits?: number;
  buyPricePerKg: number;
  sellPricePerKg?: number;
}

export interface ReportPurchaseTicket {
  id: string;
  timestamp: string;
  collectorName: string;
  collaboratorId?: string;
  isFounder: boolean;
  isScrapPurchase?: boolean;
  isCancelled?: boolean;
  items: {
    name: string;
    quantity: number;
    totalWeightKg: number;
    costPaid: number;
    sellPricePerKg?: number;
    materialId?: string;
    unitLabel?: ScrapUnitType;
  }[];
  totalBottles: number;
  totalWeightKg: number;
  totalLiters?: number;
  subtotalAmount?: number;
  bonusAmount?: number;
  discountAmount?: number;
  totalPaid: number;
  paidNowAmount?: number;
  paidNowMethodLabel?: string;
  remainingToPay?: number;
  expectedPlantRevenue: number;
  netProfit: number;
  paymentStatus: string;
}

export interface ReportScrapSaleRecord {
  id: string;
  timestamp: string;
  materialId: string;
  materialName: string;
  emoji: string;
  unitType?: ScrapUnitType;
  weightKg: number;
  units: number;
  buyPricePerKgAtSale: number;
  estimatedBuyCost: number;
  sellPricePerKgActual: number;
  revenueReceived: number;
  profitAmount: number;
  buyerName: string;
  paymentMethod: string;
  originType?: "misto" | "compra" | "coleta_propria";
  batchId?: string;
  grossWeightKg?: number;
  bagTareKg?: number;
  bagsCount?: number;
  boughtWeightKg?: number;
  ownWeightKg?: number;
  ownRevenueAmount?: number;
  isYardDispatch?: boolean;
  isCancelled?: boolean;
}

export interface ReportPaymentReceipt {
  id: string;
  timestamp: string;
  collaboratorId: string;
  collaboratorName: string;
  amountPaid: number;
  methodLabel: string;
  notes: string;
  sector?: "vidros" | "ferro_velho" | "geral";
  isCancelled?: boolean;
}

export interface ReportTruckShipment {
  id: string;
  timestamp: string;
  buyerName: string;
  totalBottles: number;
  totalWeightKg: number;
  totalWeightTon: number;
  grossRevenueReceived: number;
  summaryText: string;
}

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getOffsetDateKey(daysAgo: number, baseDate: Date = new Date()): string {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  d.setDate(d.getDate() - daysAgo);
  return toLocalDateKey(d);
}

export function formatDateKeyToPtBr(dateKey: string): string {
  const match = String(dateKey || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateKey;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function parsePtBrDateKey(timestamp?: string, fallbackId?: string): string {
  const raw = String(timestamp || "").trim();
  // Tenta extrair DD/MM/YYYY de timestamps pt-BR ("22/11/2026, 15:02:10" ou "22/11/2026")
  const brMatch = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (brMatch) {
    const day = brMatch[1].padStart(2, "0");
    const month = brMatch[2].padStart(2, "0");
    const year = brMatch[3];
    return `${year}-${month}-${day}`;
  }
  // Tenta formato ISO (YYYY-MM-DD)
  const isoMatch = raw.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }
  // Fallback via epoch embutido no ID (ex: ticket_scrap_1763..., scrap_sale_1763..., pay_1763...)
  if (fallbackId) {
    const epochMatch = String(fallbackId).match(/(\d{13})/);
    if (epochMatch) {
      const ms = Number(epochMatch[1]);
      if (Number.isFinite(ms) && ms > 1577836800000) {
        return toLocalDateKey(new Date(ms));
      }
    }
  }
  return toLocalDateKey(new Date());
}

export function matchesReportPeriod(
  dateKey: string,
  period: ReportPeriodFilter,
  customDateKey: string,
  now: Date = new Date()
): boolean {
  if (period === "tudo") return true;
  const todayKey = toLocalDateKey(now);
  if (period === "hoje") return dateKey === todayKey;
  if (period === "ontem") return dateKey === getOffsetDateKey(1, now);
  if (period === "data_especifica") {
    return customDateKey ? dateKey === customDateKey : dateKey === todayKey;
  }
  if (period === "7dias") {
    const minKey = getOffsetDateKey(6, now);
    return dateKey >= minKey && dateKey <= todayKey;
  }
  if (period === "mes") {
    return dateKey.slice(0, 7) === todayKey.slice(0, 7);
  }
  return true;
}

export interface ScrapBuyerProfile {
  id: string;
  name: string;
  notes?: string;
  openHours?: string;
  payTiming?: "na_hora" | "fim_do_dia" | "prazo";
  lastUpdatedAt?: string;
  pricesByMaterialId: Record<string, number>;
}

export interface RecyclingCashAdjustment {
  id: string;
  timestamp: string;
  kind: "suprimento" | "sangria_fiado";
  amount: number;
  description: string;
  paymentMethod?: "dinheiro" | "pix";
  syncedPdvEventId?: string;
}

export interface ReportBuyerRow {
  key: string;
  buyerName: string;
  salesCount: number;
  soldKg: number;
  soldLiters: number;
  soldUnits: number;
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  marginPct: number;
  lastSaleTimestamp: string;
}

export interface RecyclingCashCycleClosure {
  id: string;
  closedAtIso: string;
  closedAtLabel: string;
  cycleStartedAtIso: string;
  openingFloat: number;
  suprimentosTotal?: number;
  sangriasFiadoTotal?: number;
  resaleCashReturned: number;
  cashPaidOut: number;
  collabSpentTotal: number;
  pendingDebtReserved: number;
  cashInDrawerBeforeDebt: number;
  cashFreeAfterDebt: number;
  realNetProfit: number;
  boughtKg: number;
  boughtLiters: number;
  soldKg: number;
  soldLiters: number;
  notes?: string;
}

export interface CashCycleHealthSummary {
  cycleStartedAtIso: string;
  openingFloat: number;
  suprimentosTotal: number;
  sangriasFiadoTotal: number;
  cycleAdjustments: RecyclingCashAdjustment[];
  purchasesCount: number;
  boughtKg: number;
  boughtLiters: number;
  collabSpentTotal: number;
  collabPaidImmediate: number;
  collabCaderninhoAdded: number;
  caderninhoSettlementsPaid: number;
  cashPaidOut: number;
  cashPaidImmediatePhysical: number;
  pixPaidImmediate: number;
  resaleCashOnlyReturned: number;
  resalePixCardReturned: number;
  expectedPhysicalDrawerCash: number;
  livePendingCaderninhoDebt: number;
  cycleUnpaidDebtEstimate: number;
  salesCount: number;
  soldKg: number;
  soldLiters: number;
  resaleCashReturned: number;
  own100Value: number;
  cashInDrawerBeforeDebt: number;
  cashFreeAfterDebt: number;
  realNetProfit: number;
  roundingLossTotal: number;
  grossProfitBeforeRounding: number;
  profitAfterWithdrawals: number;
  yardStockResaleValue: number;
  yardStockCostValue: number;
  healthStatus: "aguardando_revenda" | "risco_caixa" | "prejuizo" | "lucro_com_reserva" | "lucro_limpo";
  headline: string;
  plainExplanation: string;
}

export interface MaterialReportRow {
  id: string;
  name: string;
  emoji: string;
  unitType: ScrapUnitType;
  sector: "ferro_velho" | "vidros";
  enteredKg: number;
  enteredUnits: number;
  ownKg: number;
  own100Value: number;
  collabKg: number;
  spentBuying: number;
  soldKg: number;
  soldUnits: number;
  soldRevenue: number;
  soldCost: number;
  soldProfit: number;
  remainingStockKg: number;
  remainingStockUnits: number;
  remainingResaleValue: number;
}

export interface ReportTimelineItem {
  id: string;
  dateKey: string;
  timestamp: string;
  kind: "entrada_compra" | "entrada_propria" | "venda_baixa" | "acerto_caderninho";
  sector: "ferro_velho" | "vidros" | "geral";
  title: string;
  subtitle: string;
  weightKg: number;
  liters?: number;
  units: number;
  amount: number;
  profitAmount?: number;
  isOwn100?: boolean;
}

export interface ComputedRecyclingReport {
  period: ReportPeriodFilter;
  periodLabel: string;
  sectorFilter: ReportSectorFilter;
  todayKey: string;
  activeDateKeys: string[];
  // Entradas Acumuladas
  totalEnteredKg: number;
  enteredLiters: number;
  enteredGlassKg: number;
  enteredGlassUnits: number;
  enteredScrapKg: number;
  enteredScrapUnits: number;
  entriesCount: number;
  // Compras de Colaboradores (Gastos)
  collabEntriesCount: number;
  collabEnteredKg: number;
  collabEnteredLiters: number;
  collabGlassUnits: number;
  collabScrapUnits: number;
  collabSpentTotal: number;
  collabPaidImmediate: number;
  collabAddedCaderninho: number;
  roundingLossTotal: number;
  discountSavedTotal: number;
  exactCollabSpentBeforeRounding: number;
  caderninhoSettlementsCount: number;
  caderninhoSettlementsPaid: number;
  totalCashPaidOut: number; // Pago na hora + acertos pagos do caderninho
  // Coletas Próprias (100% Lucro)
  ownEntriesCount: number;
  ownEnteredKg: number;
  ownEnteredLiters: number;
  ownGlassUnits: number;
  ownScrapUnits: number;
  own100PercentValue: number;
  // Vendas / Baixas / Revendas
  salesCount: number;
  soldScrapKg: number;
  soldLiters: number;
  soldScrapUnits: number;
  soldScrapRevenue: number;
  soldScrapCost: number;
  soldScrapProfit: number;
  dispatchedGrossKg: number;
  dispatchedBagTareKg: number;
  dispatchedBoughtKg: number;
  dispatchedOwnKg: number;
  dispatchedOwnRevenue: number;
  soldGlassKg: number;
  soldGlassUnits: number;
  soldGlassRevenue: number;
  soldTotalKg: number;
  soldTotalUnits: number;
  soldTotalRevenue: number;
  soldTotalProfit: number;
  grossProfitBeforeRounding: number;
  realProfitAfterRounding: number;
  // Estoque Atual Hoje (O que tem no dia agora)
  currentScrapStockKg: number;
  currentStockLiters: number;
  currentScrapStockUnits: number;
  currentScrapBuyCost: number;
  currentScrapResaleValue: number;
  currentScrapExpectedProfit: number;
  currentGlassStockKg: number;
  currentGlassStockUnits: number;
  currentGlassUsinaValue: number;
  currentTotalStockKg: number;
  currentTotalStockResaleValue: number;
  // Balanço Líquido Consolidado
  netPeriodBalance: number; // Entrou em Vendas - Total Gasto Comprando (ou Pago Out)
  cashFlowBalance: number; // Entrou em Vendas - Dinheiro que saiu pagando (na hora + acertos)
  totalCombinedProfit: number; // Lucro nas vendas + Coletas Próprias 100% não vendidas/ou já somadas claramente
  paidPurchasesOnly: {
    count: number;
    weightKg: number;
    liters: number;
    exactSubtotal: number;
    roundingLoss: number;
    discountSaved: number;
    totalPaidOut: number;
    paidImmediate: number;
    paidCashImmediate: number;
    paidPixImmediate: number;
    caderninhoAdded: number;
    projectedResaleValue: number;
    projectedGrossProfitBeforeRounding: number;
    projectedRealNetProfitAfterRounding: number;
  };
  ownDonationsOnly: {
    count: number;
    weightKg: number;
    liters: number;
    projectedResaleValue: number;
  };
  collaboratorAuditRows: CollaboratorAuditRow[];
  auditAlerts: ShiftAuditAlert[];
  materialRows: MaterialReportRow[];
  buyerRows: ReportBuyerRow[];
  timeline: ReportTimelineItem[];
}

export interface CollaboratorAuditTicketItem {
  name: string;
  weightKg: number;
  unitLabel: string;
  unitPrice: number;
  exactCost: number;
}

export interface CollaboratorAuditTicketLine {
  id: string;
  timestamp: string;
  weightKg: number;
  liters: number;
  subtotal: number;
  roundingLoss: number;
  discountSaved: number;
  couponTotal: number;
  paidNow: number;
  remainingCaderninho: number;
  paymentStatus: string;
  methodLabel: string;
  itemsSummary: string;
  detailedItems: CollaboratorAuditTicketItem[];
}

export interface CollaboratorAuditRow {
  key: string;
  collaboratorId?: string;
  name: string;
  isFounder: boolean;
  ticketsCount: number;
  weightKg: number;
  liters: number;
  exactSubtotal: number;
  roundingLoss: number;
  discountSaved: number;
  couponTotal: number;
  paidCash: number;
  paidPix: number;
  paidTotalNow: number;
  addedCaderninho: number;
  tickets: CollaboratorAuditTicketLine[];
}

export interface ShiftAuditAlert {
  id: string;
  severity: "warning" | "info" | "error";
  kind: "rounding" | "caderninho_mismatch" | "duplicate_suspect" | "missing_sell_price";
  title: string;
  detail: string;
  collaboratorId?: string;
  ticketId?: string;
  expectedBalance?: number;
}

export function computeRecyclingPeriodReport({
  purchaseHistory,
  scrapSalesHistory,
  paymentHistory,
  truckShipments,
  catalog,
  otherScrapMaterials,
  period,
  customDateKey,
  sectorFilter,
  sellPricePerKg,
  minTimestampIso,
  now = new Date()
}: {
  purchaseHistory: ReportPurchaseTicket[];
  scrapSalesHistory: ReportScrapSaleRecord[];
  paymentHistory: ReportPaymentReceipt[];
  truckShipments: ReportTruckShipment[];
  catalog: ReportBottleCatalogItem[];
  otherScrapMaterials: ReportScrapMaterialItem[];
  period: ReportPeriodFilter;
  customDateKey: string;
  sectorFilter: ReportSectorFilter;
  sellPricePerKg: number;
  minTimestampIso?: string;
  now?: Date;
}): ComputedRecyclingReport {
  const todayKey = toLocalDateKey(now);
  const yesterdayKey = getOffsetDateKey(1, now);
  const parsedMinMs = minTimestampIso ? Date.parse(minTimestampIso) : NaN;
  const hasMinTimestampFilter = Number.isFinite(parsedMinMs) && parsedMinMs > 0;

  let periodLabel = "Hoje";
  if (period === "hoje") periodLabel = `Hoje (${formatDateKeyToPtBr(todayKey)})`;
  else if (period === "ontem") periodLabel = `Ontem (${formatDateKeyToPtBr(yesterdayKey)})`;
  else if (period === "7dias") periodLabel = "Últimos 7 Dias";
  else if (period === "mes") periodLabel = `Mês Atual (${todayKey.slice(5, 7)}/${todayKey.slice(0, 4)})`;
  else if (period === "tudo") periodLabel = "Acumulado Geral (Todo o Período)";
  else if (period === "data_especifica") {
    periodLabel = `Dia ${formatDateKeyToPtBr(customDateKey || todayKey)}`;
  }

  if (hasMinTimestampFilter) {
    const startDt = new Date(parsedMinMs);
    const startDateBr = startDt.toLocaleDateString("pt-BR");
    const startTimeBr = startDt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    periodLabel = `${periodLabel} · Novo Ciclo (Desde ${startDateBr} ${startTimeBr})`;
  }

  const activeDateSet = new Set<string>();
  const activePurchasesAll = purchaseHistory.filter((t) => !t.isCancelled);
  const activeSalesAll = scrapSalesHistory.filter((s) => !s.isCancelled);
  const activePaymentsAll = paymentHistory.filter((p) => !p.isCancelled);

  activePurchasesAll.forEach((t) => activeDateSet.add(parsePtBrDateKey(t.timestamp, t.id)));
  activeSalesAll.forEach((s) => activeDateSet.add(parsePtBrDateKey(s.timestamp, s.id)));
  activePaymentsAll.forEach((p) => activeDateSet.add(parsePtBrDateKey(p.timestamp, p.id)));
  truckShipments.forEach((sh) => activeDateSet.add(parsePtBrDateKey(sh.timestamp, sh.id)));

  const activeDateKeys = Array.from(activeDateSet).sort((a, b) => (a < b ? 1 : -1));

  const matchesSectorTicket = (isScrap?: boolean) => {
    if (sectorFilter === "todos") return true;
    return sectorFilter === "ferro_velho" ? Boolean(isScrap) : !isScrap;
  };

  const passesMinCycleStart = (timestamp?: string, fallbackId?: string) => {
    if (!hasMinTimestampFilter) return true;
    return parseRecordTimestampMs(timestamp, fallbackId) >= parsedMinMs;
  };

  const filteredPurchases = activePurchasesAll.filter((t) => {
    if (!matchesSectorTicket(t.isScrapPurchase)) return false;
    if (!passesMinCycleStart(t.timestamp, t.id)) return false;
    const dk = parsePtBrDateKey(t.timestamp, t.id);
    return matchesReportPeriod(dk, period, customDateKey, now);
  });

  const filteredScrapSales =
    sectorFilter === "vidros"
      ? []
      : activeSalesAll.filter((s) => {
          if (!passesMinCycleStart(s.timestamp, s.id)) return false;
          const dk = parsePtBrDateKey(s.timestamp, s.id);
          return matchesReportPeriod(dk, period, customDateKey, now);
        });

  const filteredShipments =
    sectorFilter === "ferro_velho"
      ? []
      : truckShipments.filter((sh) => {
          if (!passesMinCycleStart(sh.timestamp, sh.id)) return false;
          const dk = parsePtBrDateKey(sh.timestamp, sh.id);
          return matchesReportPeriod(dk, period, customDateKey, now);
        });

  const filteredPayments = activePaymentsAll.filter((p) => {
    if (sectorFilter !== "todos" && p.sector && p.sector !== "geral" && p.sector !== sectorFilter) {
      return false;
    }
    if (!passesMinCycleStart(p.timestamp, p.id)) return false;
    const dk = parsePtBrDateKey(p.timestamp, p.id);
    return matchesReportPeriod(dk, period, customDateKey, now);
  });

  // Inicializa mapa de materiais para consolidar entradas, baixas e estoque atual
  const rowMap = new Map<string, MaterialReportRow>();

  const ensureScrapRow = (matId: string, name: string, emoji: string, unitHint?: ScrapUnitType): MaterialReportRow => {
    const key = `fv:${matId}`;
    const existing = rowMap.get(key);
    if (existing) return existing;
    const matObj = otherScrapMaterials.find((m) => m.id === matId);
    const resolvedUnit = resolveScrapMaterialUnit({
      unitType: matObj?.unitType || unitHint,
      id: matObj?.id || matId,
      name: matObj?.name || name
    });
    const remKg = roundWeightKg(Number(matObj?.stockKg) || 0);
    const remUn = Math.max(0, Math.round(Number(matObj?.stockUnits) || 0));
    const sellP = Math.max(0, Number(matObj?.sellPricePerKg) || 0);
    const row: MaterialReportRow = {
      id: key,
      name: matObj?.name || name,
      emoji: matObj?.emoji || emoji || "♻️",
      unitType: resolvedUnit,
      sector: "ferro_velho",
      enteredKg: 0,
      enteredUnits: 0,
      ownKg: 0,
      own100Value: 0,
      collabKg: 0,
      spentBuying: 0,
      soldKg: 0,
      soldUnits: 0,
      soldRevenue: 0,
      soldCost: 0,
      soldProfit: 0,
      remainingStockKg: remKg,
      remainingStockUnits: remUn,
      remainingResaleValue: roundCurrencyBrl(remKg * sellP)
    };
    rowMap.set(key, row);
    return row;
  };

  if (sectorFilter !== "vidros") {
    otherScrapMaterials.forEach((m) => {
      ensureScrapRow(m.id, m.name, m.emoji, m.unitType);
    });
  }

  let totalEnteredKg = 0;
  let enteredLiters = 0;
  let enteredGlassKg = 0;
  let enteredGlassUnits = 0;
  let enteredScrapKg = 0;
  let enteredScrapUnits = 0;

  let collabEntriesCount = 0;
  let collabEnteredKg = 0;
  let collabEnteredLiters = 0;
  let collabGlassUnits = 0;
  let collabScrapUnits = 0;
  let collabSpentTotal = 0;
  let collabPaidImmediate = 0;
  let collabAddedCaderninho = 0;
  let roundingLossTotal = 0;
  let discountSavedTotal = 0;
  let paidCashImmediate = 0;
  let paidPixImmediate = 0;
  let paidPurchasesProjectedResale = 0;
  let paidPurchasesExactSubtotal = 0;

  let ownEntriesCount = 0;
  let ownEnteredKg = 0;
  let ownEnteredLiters = 0;
  let ownGlassUnits = 0;
  let ownScrapUnits = 0;
  let own100PercentValue = 0;
  let ownProjectedResaleValue = 0;

  const collabAuditMap = new Map<string, CollaboratorAuditRow>();
  const ensureCollabAudit = (
    name: string,
    collaboratorId: string | undefined,
    isFounder: boolean
  ): CollaboratorAuditRow => {
    const cleanName = (name || "").trim() || (isFounder ? "Coleta Própria (Empresa)" : "Reciclador Avulso (Sem Nome)");
    const key = collaboratorId ? `id:${collaboratorId}` : `name:${cleanName.toLowerCase()}`;
    const existing = collabAuditMap.get(key);
    if (existing) return existing;
    const created: CollaboratorAuditRow = {
      key,
      collaboratorId,
      name: cleanName,
      isFounder,
      ticketsCount: 0,
      weightKg: 0,
      liters: 0,
      exactSubtotal: 0,
      roundingLoss: 0,
      discountSaved: 0,
      couponTotal: 0,
      paidCash: 0,
      paidPix: 0,
      paidTotalNow: 0,
      addedCaderninho: 0,
      tickets: []
    };
    collabAuditMap.set(key, created);
    return created;
  };

  const timeline: ReportTimelineItem[] = [];

  // Processar Entradas (Compras + Coletas Próprias)
  filteredPurchases.forEach((tk) => {
    const dk = parsePtBrDateKey(tk.timestamp, tk.id);
    const isScrap = Boolean(tk.isScrapPurchase);
    const split = isScrap
      ? splitTicketKgAndLiters(tk.items || [], Number(tk.totalWeightKg) || 0)
      : { kgTotal: roundWeightKg(Number(tk.totalWeightKg) || 0), litersTotal: 0 };
    const tkKg = split.kgTotal;
    const tkLiters = split.litersTotal;
    const tkUnits = Math.max(0, Math.round(Number(tk.totalBottles) || 0));
    const effectiveVal = getTicketEffectiveMonetaryValue(tk);

    totalEnteredKg = roundWeightKg(totalEnteredKg + tkKg);
    enteredLiters = roundWeightKg(enteredLiters + tkLiters);
    if (isScrap) {
      enteredScrapKg = roundWeightKg(enteredScrapKg + tkKg);
      enteredScrapUnits += tkUnits;
    } else {
      enteredGlassKg = roundWeightKg(enteredGlassKg + tkKg);
      enteredGlassUnits += tkUnits;
    }

    // Calcula valor estimado de revenda dos itens desse cupom com base na tabela atual
    let ticketEstimatedResale = 0;
    if (isScrap) {
      (tk.items || []).forEach((it) => {
        const matchedMat =
          (it.materialId && otherScrapMaterials.find((m) => m.id === it.materialId)) ||
          otherScrapMaterials.find((m) => it.name.toLowerCase().includes(m.name.toLowerCase()));
        const matSellP = Math.max(0, Number(matchedMat?.sellPricePerKg) || Number(it.sellPricePerKg) || 0);
        const itemKg = Math.max(0, Number(it.totalWeightKg) || 0);
        if (matSellP > 0 && itemKg > 0) {
          ticketEstimatedResale = roundCurrencyBrl(ticketEstimatedResale + itemKg * matSellP);
        } else if (tk.isFounder) {
          ticketEstimatedResale = roundCurrencyBrl(ticketEstimatedResale + Math.max(0, Number(it.costPaid) || 0));
        }
      });
    } else {
      ticketEstimatedResale = roundCurrencyBrl(tkKg * Math.max(0, sellPricePerKg || 0));
    }

    const detailedItems: CollaboratorAuditTicketItem[] = (tk.items || []).map((it) => {
      const cleanItemName = it.name.replace(/\s*\(R\$\s*[\d.,]+\/(?:kg|L)\)/gi, "").trim();
      const itemW = roundWeightKg(Number(it.totalWeightKg) || 0);
      const itemCost = roundCurrencyBrl(Number(it.costPaid) || 0);
      const unitLbl = it.unitLabel || "kg";
      const unitP =
        itemW > 0 && itemCost > 0
          ? Number((itemCost / itemW).toFixed(2))
          : 0;
      return {
        name: cleanItemName,
        weightKg: itemW,
        unitLabel: unitLbl,
        unitPrice: unitP,
        exactCost: itemCost
      };
    });

    const itemsSummaryText = detailedItems.map((d) => d.name).join(" + ");

    if (tk.isFounder) {
      ownEntriesCount += 1;
      ownEnteredKg = roundWeightKg(ownEnteredKg + tkKg);
      ownEnteredLiters = roundWeightKg(ownEnteredLiters + tkLiters);
      if (isScrap) ownScrapUnits += tkUnits;
      else ownGlassUnits += tkUnits;
      own100PercentValue = roundCurrencyBrl(own100PercentValue + effectiveVal);
      ownProjectedResaleValue = roundCurrencyBrl(
        ownProjectedResaleValue + (ticketEstimatedResale > 0 ? ticketEstimatedResale : effectiveVal)
      );

      const cRow = ensureCollabAudit(tk.collectorName, tk.collaboratorId, true);
      cRow.ticketsCount += 1;
      cRow.weightKg = roundWeightKg(cRow.weightKg + tkKg);
      cRow.liters = roundWeightKg(cRow.liters + tkLiters);
      cRow.exactSubtotal = roundCurrencyBrl(cRow.exactSubtotal + effectiveVal);
      cRow.couponTotal = roundCurrencyBrl(cRow.couponTotal + effectiveVal);
      cRow.tickets.push({
        id: tk.id,
        timestamp: tk.timestamp,
        weightKg: tkKg,
        liters: tkLiters,
        subtotal: effectiveVal,
        roundingLoss: 0,
        discountSaved: 0,
        couponTotal: effectiveVal,
        paidNow: 0,
        remainingCaderninho: 0,
        paymentStatus: tk.paymentStatus,
        methodLabel: "Coleta Própria (100%)",
        itemsSummary: itemsSummaryText,
        detailedItems
      });

      timeline.push({
        id: tk.id,
        dateKey: dk,
        timestamp: tk.timestamp,
        kind: "entrada_propria",
        sector: isScrap ? "ferro_velho" : "vidros",
        title: `👑 Coleta Própria (100%): ${tk.collectorName}`,
        subtitle: itemsSummaryText,
        weightKg: tkKg,
        liters: tkLiters,
        units: tkUnits,
        amount: effectiveVal,
        profitAmount: effectiveVal,
        isOwn100: true
      });
    } else {
      collabEntriesCount += 1;
      collabEnteredKg = roundWeightKg(collabEnteredKg + tkKg);
      collabEnteredLiters = roundWeightKg(collabEnteredLiters + tkLiters);
      if (isScrap) collabScrapUnits += tkUnits;
      else collabGlassUnits += tkUnits;
      const paidVal = roundCurrencyBrl(Number(tk.totalPaid) || 0);
      const paidNowVal =
        typeof tk.paidNowAmount === "number" && Number.isFinite(tk.paidNowAmount)
          ? Math.min(paidVal, Math.max(0, roundCurrencyBrl(tk.paidNowAmount)))
          : tk.paymentStatus === "pago_na_hora"
          ? paidVal
          : 0;
      const caderninhoVal =
        tk.paymentStatus === "so_estoque" ? 0 : Math.max(0, roundCurrencyBrl(paidVal - paidNowVal));
      const discVal = Math.max(0, roundCurrencyBrl(Number(tk.discountAmount) || 0));
      const itemsExactSum = roundCurrencyBrl(
        detailedItems.reduce((s, d) => s + d.exactCost, 0)
      );
      const tkExactSub =
        typeof tk.subtotalAmount === "number" && tk.subtotalAmount > 0
          ? roundCurrencyBrl(tk.subtotalAmount)
          : itemsExactSum > 0
          ? itemsExactSum
          : Math.max(0, roundCurrencyBrl(paidVal - Math.max(0, roundCurrencyBrl(Number(tk.bonusAmount) || 0)) + discVal));
      const explicitBonus = Math.max(0, roundCurrencyBrl(Number(tk.bonusAmount) || 0));
      const bonusVal =
        explicitBonus > 0
          ? explicitBonus
          : Math.max(0, roundCurrencyBrl(paidVal + discVal - tkExactSub));
      const rawMethod = String(tk.paidNowMethodLabel || "").toLowerCase();
      const splitCashMatch = rawMethod.match(/dinheiro\s*r\$\s*([\d.,]+)/i);
      const splitPixMatch = rawMethod.match(/pix\s*r\$\s*([\d.,]+)/i);
      let ticketCashNow = 0;
      let ticketPixNow = 0;
      if (splitCashMatch && splitPixMatch) {
        const parsedCash = roundCurrencyBrl(parseFloat(splitCashMatch[1].replace(/\./g, "").replace(",", ".")) || 0);
        const parsedPix = roundCurrencyBrl(parseFloat(splitPixMatch[1].replace(/\./g, "").replace(",", ".")) || 0);
        ticketCashNow = Math.min(paidNowVal, parsedCash);
        ticketPixNow = Math.min(roundCurrencyBrl(paidNowVal - ticketCashNow), parsedPix);
      } else if (rawMethod.includes("pix")) {
        ticketPixNow = paidNowVal;
      } else {
        ticketCashNow = paidNowVal;
      }

      roundingLossTotal = roundCurrencyBrl(roundingLossTotal + bonusVal);
      discountSavedTotal = roundCurrencyBrl(discountSavedTotal + discVal);
      collabSpentTotal = roundCurrencyBrl(collabSpentTotal + paidVal);
      collabPaidImmediate = roundCurrencyBrl(collabPaidImmediate + paidNowVal);
      collabAddedCaderninho = roundCurrencyBrl(collabAddedCaderninho + caderninhoVal);
      paidPurchasesExactSubtotal = roundCurrencyBrl(paidPurchasesExactSubtotal + tkExactSub);
      paidPurchasesProjectedResale = roundCurrencyBrl(paidPurchasesProjectedResale + ticketEstimatedResale);
      paidPixImmediate = roundCurrencyBrl(paidPixImmediate + ticketPixNow);
      paidCashImmediate = roundCurrencyBrl(paidCashImmediate + ticketCashNow);

      const cRow = ensureCollabAudit(tk.collectorName, tk.collaboratorId, false);
      cRow.ticketsCount += 1;
      cRow.weightKg = roundWeightKg(cRow.weightKg + tkKg);
      cRow.liters = roundWeightKg(cRow.liters + tkLiters);
      cRow.exactSubtotal = roundCurrencyBrl(cRow.exactSubtotal + tkExactSub);
      cRow.roundingLoss = roundCurrencyBrl(cRow.roundingLoss + bonusVal);
      cRow.discountSaved = roundCurrencyBrl(cRow.discountSaved + discVal);
      cRow.couponTotal = roundCurrencyBrl(cRow.couponTotal + paidVal);
      cRow.paidPix = roundCurrencyBrl(cRow.paidPix + ticketPixNow);
      cRow.paidCash = roundCurrencyBrl(cRow.paidCash + ticketCashNow);
      cRow.paidTotalNow = roundCurrencyBrl(cRow.paidTotalNow + paidNowVal);
      cRow.addedCaderninho = roundCurrencyBrl(cRow.addedCaderninho + caderninhoVal);
      cRow.tickets.push({
        id: tk.id,
        timestamp: tk.timestamp,
        weightKg: tkKg,
        liters: tkLiters,
        subtotal: tkExactSub,
        roundingLoss: bonusVal,
        discountSaved: discVal,
        couponTotal: paidVal,
        paidNow: paidNowVal,
        remainingCaderninho: caderninhoVal,
        paymentStatus: tk.paymentStatus,
        methodLabel:
          paidNowVal > 0 && caderninhoVal > 0
            ? `${tk.paidNowMethodLabel || "Dinheiro"} + Caderninho`
            : paidNowVal > 0
            ? tk.paidNowMethodLabel || "Dinheiro"
            : tk.paymentStatus === "so_estoque"
            ? "Só Estoque"
            : "Caderninho",
        itemsSummary: itemsSummaryText,
        detailedItems
      });

      timeline.push({
        id: tk.id,
        dateKey: dk,
        timestamp: tk.timestamp,
        kind: "entrada_compra",
        sector: isScrap ? "ferro_velho" : "vidros",
        title: `👤 Compra: ${tk.collectorName}`,
        subtitle: `${
          paidNowVal > 0 && caderninhoVal > 0
            ? `Entrada R$ ${paidNowVal.toFixed(2).replace(".", ",")} + Resta R$ ${caderninhoVal.toFixed(2).replace(".", ",")}`
            : tk.paymentStatus === "pago_na_hora"
            ? `Pago na hora (${tk.paidNowMethodLabel || "Dinheiro"})`
            : "Caderninho"
        } · ${itemsSummaryText}`,
        weightKg: tkKg,
        liters: tkLiters,
        units: tkUnits,
        amount: paidVal
      });
    }

    // Atualizar breakdown por material
    if (isScrap) {
      tk.items.forEach((it) => {
        const matchedMat =
          (it.materialId && otherScrapMaterials.find((m) => m.id === it.materialId)) ||
          otherScrapMaterials.find((m) => it.name.toLowerCase().includes(m.name.toLowerCase()));
        const matId = matchedMat?.id || it.materialId || `outro_${it.name.slice(0, 20)}`;
        const cleanName =
          matchedMat?.name || it.name.replace(/\s*\(R\$\s*[\d.,]+\/(?:kg|L)\)/gi, "").trim();
        const itemUnit = resolveScrapMaterialUnit({
          unitType: matchedMat?.unitType || it.unitLabel,
          id: matId,
          name: cleanName
        });
        const row = ensureScrapRow(matId, cleanName, matchedMat?.emoji || "♻️", itemUnit);
        const itemKg = roundWeightKg(Number(it.totalWeightKg) || 0);
        const itemUnits = Math.max(0, Math.round(Number(it.quantity) || 0));
        const itemCost = roundCurrencyBrl(Number(it.costPaid) || 0);

        row.enteredKg = roundWeightKg(row.enteredKg + itemKg);
        row.enteredUnits += itemUnits;
        if (tk.isFounder) {
          row.ownKg = roundWeightKg(row.ownKg + itemKg);
          row.own100Value = roundCurrencyBrl(row.own100Value + itemCost);
        } else {
          row.collabKg = roundWeightKg(row.collabKg + itemKg);
          row.spentBuying = roundCurrencyBrl(row.spentBuying + itemCost);
        }
      });
    } else if (sectorFilter !== "ferro_velho") {
      const glassRowId = "vidros:geral";
      let gRow = rowMap.get(glassRowId);
      if (!gRow) {
        const stockGlassUnits = catalog.reduce((s, b) => s + Math.max(0, Math.round(b.stockUnits || 0)), 0);
        const stockGlassKg = roundWeightKg(
          catalog.reduce((s, b) => s + ((Math.max(0, b.stockUnits || 0) * (b.unitWeightGrams || 0)) / 1000), 0)
        );
        gRow = {
          id: glassRowId,
          name: "Vidros / Garrafas (Pátio Usina)",
          emoji: "🍾",
          unitType: "kg",
          sector: "vidros",
          enteredKg: 0,
          enteredUnits: 0,
          ownKg: 0,
          own100Value: 0,
          collabKg: 0,
          spentBuying: 0,
          soldKg: 0,
          soldUnits: 0,
          soldRevenue: 0,
          soldCost: 0,
          soldProfit: 0,
          remainingStockKg: stockGlassKg,
          remainingStockUnits: stockGlassUnits,
          remainingResaleValue: roundCurrencyBrl(stockGlassKg * sellPricePerKg)
        };
        rowMap.set(glassRowId, gRow);
      }
      gRow.enteredKg = roundWeightKg(gRow.enteredKg + tkKg);
      gRow.enteredUnits += tkUnits;
      if (tk.isFounder) {
        gRow.ownKg = roundWeightKg(gRow.ownKg + tkKg);
        gRow.own100Value = roundCurrencyBrl(gRow.own100Value + effectiveVal);
      } else {
        gRow.collabKg = roundWeightKg(gRow.collabKg + tkKg);
        gRow.spentBuying = roundCurrencyBrl(gRow.spentBuying + roundCurrencyBrl(Number(tk.totalPaid) || 0));
      }
    }
  });

  // Garante que a linha de Vidros apareça se houver estoque ou carga despachada no período
  if (sectorFilter !== "ferro_velho") {
    const stockGlassUnits = catalog.reduce((s, b) => s + Math.max(0, Math.round(b.stockUnits || 0)), 0);
    const stockGlassKg = roundWeightKg(
      catalog.reduce((s, b) => s + ((Math.max(0, b.stockUnits || 0) * (b.unitWeightGrams || 0)) / 1000), 0)
    );
    if ((stockGlassUnits > 0 || filteredShipments.length > 0) && !rowMap.has("vidros:geral")) {
      rowMap.set("vidros:geral", {
        id: "vidros:geral",
        name: "Vidros / Garrafas (Pátio Usina)",
        emoji: "🍾",
        unitType: "kg",
        sector: "vidros",
        enteredKg: 0,
        enteredUnits: 0,
        ownKg: 0,
        own100Value: 0,
        collabKg: 0,
        spentBuying: 0,
        soldKg: 0,
        soldUnits: 0,
        soldRevenue: 0,
        soldCost: 0,
        soldProfit: 0,
        remainingStockKg: stockGlassKg,
        remainingStockUnits: stockGlassUnits,
        remainingResaleValue: roundCurrencyBrl(stockGlassKg * sellPricePerKg)
      });
    }
  }

  // Processar Baixas / Despachos do Pátio & Carrocinha (Saída — NÃO é compra)
  let soldScrapKg = 0;
  let soldLiters = 0;
  let soldScrapUnits = 0;
  let soldScrapRevenue = 0;
  let soldScrapCost = 0;
  let soldScrapProfit = 0;
  let dispatchedGrossKg = 0;
  let dispatchedBagTareKg = 0;
  let dispatchedBoughtKg = 0;
  let dispatchedOwnKg = 0;
  let dispatchedOwnRevenue = 0;

  filteredScrapSales.forEach((sale) => {
    const dk = parsePtBrDateKey(sale.timestamp, sale.id);
    const w = roundWeightKg(Number(sale.weightKg) || 0);
    const u = Math.max(0, Math.round(Number(sale.units) || 0));
    const rev = roundCurrencyBrl(Number(sale.revenueReceived) || 0);
    const isOwn = sale.originType === "coleta_propria";
    const cost = isOwn ? 0 : roundCurrencyBrl(Number(sale.estimatedBuyCost) || 0);
    const profit = isOwn ? rev : Number((rev - cost).toFixed(2));
    const saleUnit = resolveScrapMaterialUnit({
      unitType: sale.unitType,
      id: sale.materialId,
      name: sale.materialName
    });

    const grossW = roundWeightKg(Number(sale.grossWeightKg) || w);
    const tareW = roundWeightKg(Number(sale.bagTareKg) || 0);
    const boughtW =
      typeof sale.boughtWeightKg === "number" && Number.isFinite(sale.boughtWeightKg)
        ? roundWeightKg(sale.boughtWeightKg)
        : isOwn
        ? 0
        : w;
    const ownW =
      typeof sale.ownWeightKg === "number" && Number.isFinite(sale.ownWeightKg)
        ? roundWeightKg(sale.ownWeightKg)
        : isOwn
        ? w
        : 0;
    const ownRev =
      typeof sale.ownRevenueAmount === "number" && Number.isFinite(sale.ownRevenueAmount)
        ? roundCurrencyBrl(sale.ownRevenueAmount)
        : isOwn
        ? rev
        : 0;

    if (saleUnit === "L") {
      soldLiters = roundWeightKg(soldLiters + w);
    } else {
      soldScrapKg = roundWeightKg(soldScrapKg + w);
      dispatchedGrossKg = roundWeightKg(dispatchedGrossKg + grossW);
      dispatchedBagTareKg = roundWeightKg(dispatchedBagTareKg + tareW);
      dispatchedBoughtKg = roundWeightKg(dispatchedBoughtKg + boughtW);
      dispatchedOwnKg = roundWeightKg(dispatchedOwnKg + ownW);
      dispatchedOwnRevenue = roundCurrencyBrl(dispatchedOwnRevenue + ownRev);
    }
    soldScrapUnits += u;
    soldScrapRevenue = roundCurrencyBrl(soldScrapRevenue + rev);
    soldScrapCost = roundCurrencyBrl(soldScrapCost + cost);
    soldScrapProfit = Number((soldScrapProfit + profit).toFixed(2));

    const row = ensureScrapRow(sale.materialId, sale.materialName, sale.emoji, saleUnit);
    row.soldKg = roundWeightKg(row.soldKg + w);
    row.soldUnits += u;
    row.soldRevenue = roundCurrencyBrl(row.soldRevenue + rev);
    row.soldCost = roundCurrencyBrl(row.soldCost + cost);
    row.soldProfit = Number((row.soldProfit + profit).toFixed(2));

    const bagInfo =
      tareW > 0
        ? `Bruto ${formatWeightKgDetailed(grossW)}${saleUnit} − Tara Bag ${formatWeightKgDetailed(tareW)}${saleUnit} = Líq ${formatWeightKgDetailed(w)}${saleUnit}`
        : `Líq ${formatWeightKgDetailed(w)}${saleUnit}`;
    const originSummary =
      boughtW > 0 && ownW > 0
        ? `Compra ${formatWeightKgDetailed(boughtW)}${saleUnit} + 👑 Coleta Própria (100%) ${formatWeightKgDetailed(ownW)}${saleUnit} (+R$ ${formatBrl(ownRev)})`
        : ownW > 0
        ? `👑 100% Coleta Própria (Lucro 100%: +R$ ${formatBrl(ownRev)})`
        : `Destino: ${sale.buyerName || "Revenda"}`;

    timeline.push({
      id: sale.id,
      dateKey: dk,
      timestamp: sale.timestamp,
      kind: "venda_baixa",
      sector: "ferro_velho",
      title: `${sale.isYardDispatch || sale.batchId ? "🚚 Despacho Pátio (Não é compra):" : "🚚 Venda/Baixa:"} ${sale.emoji} ${sale.materialName}`,
      subtitle: `${bagInfo} · ${originSummary}`,
      weightKg: saleUnit === "L" ? 0 : w,
      liters: saleUnit === "L" ? w : 0,
      units: u,
      amount: rev,
      profitAmount: profit,
      isOwn100: isOwn || (ownW > 0 && boughtW === 0)
    });
  });

  // Processar Cargas Despachadas de Vidros
  let soldGlassKg = 0;
  let soldGlassUnits = 0;
  let soldGlassRevenue = 0;

  filteredShipments.forEach((sh) => {
    const dk = parsePtBrDateKey(sh.timestamp, sh.id);
    const w = roundWeightKg(Number(sh.totalWeightKg) || 0);
    const u = Math.max(0, Math.round(Number(sh.totalBottles) || 0));
    const rev = roundCurrencyBrl(Number(sh.grossRevenueReceived) || 0);

    soldGlassKg = roundWeightKg(soldGlassKg + w);
    soldGlassUnits += u;
    soldGlassRevenue = roundCurrencyBrl(soldGlassRevenue + rev);

    const gRow = rowMap.get("vidros:geral");
    if (gRow) {
      gRow.soldKg = roundWeightKg(gRow.soldKg + w);
      gRow.soldUnits += u;
      gRow.soldRevenue = roundCurrencyBrl(gRow.soldRevenue + rev);
      gRow.soldProfit = Number((gRow.soldRevenue - gRow.spentBuying).toFixed(2));
    }

    timeline.push({
      id: sh.id,
      dateKey: dk,
      timestamp: sh.timestamp,
      kind: "venda_baixa",
      sector: "vidros",
      title: `🚛 Carga Usina Vidros (${sh.totalWeightTon.toFixed(2)}t)`,
      subtitle: `${sh.buyerName} · ${u} garrafas`,
      weightKg: w,
      units: u,
      amount: rev
    });
  });

  // Processar Acertos Pagos no Caderninho
  let caderninhoSettlementsCount = 0;
  let caderninhoSettlementsPaid = 0;
  filteredPayments.forEach((pay) => {
    const dk = parsePtBrDateKey(pay.timestamp, pay.id);
    const amt = roundCurrencyBrl(Number(pay.amountPaid) || 0);
    caderninhoSettlementsCount += 1;
    caderninhoSettlementsPaid = roundCurrencyBrl(caderninhoSettlementsPaid + amt);
    timeline.push({
      id: pay.id,
      dateKey: dk,
      timestamp: pay.timestamp,
      kind: "acerto_caderninho",
      sector: pay.sector || "geral",
      title: `🤝 Acerto Caderninho: ${pay.collaboratorName}`,
      subtitle: pay.methodLabel || "Acerto realizado",
      weightKg: 0,
      units: 0,
      amount: amt
    });
  });

  // Estoque Atual Vivo Hoje (O que sobrou / tem disponível no dia)
  let currentScrapStockKg = 0;
  let currentStockLiters = 0;
  let currentScrapStockUnits = 0;
  let currentScrapBuyCost = 0;
  let currentScrapResaleValue = 0;

  if (sectorFilter !== "vidros") {
    otherScrapMaterials.forEach((m) => {
      const qty = roundWeightKg(Number(m.stockKg) || 0);
      const un = Math.max(0, Math.round(Number(m.stockUnits) || 0));
      const buyP = Math.max(0, Number(m.buyPricePerKg) || 0);
      const sellP = Math.max(0, Number(m.sellPricePerKg) || 0);
      if (resolveScrapMaterialUnit(m) === "L") {
        currentStockLiters = roundWeightKg(currentStockLiters + qty);
      } else {
        currentScrapStockKg = roundWeightKg(currentScrapStockKg + qty);
      }
      currentScrapStockUnits += un;
      currentScrapBuyCost = roundCurrencyBrl(currentScrapBuyCost + qty * buyP);
      currentScrapResaleValue = roundCurrencyBrl(currentScrapResaleValue + qty * sellP);
    });
  }

  const currentScrapExpectedProfit = Number((currentScrapResaleValue - currentScrapBuyCost).toFixed(2));

  let currentGlassStockKg = 0;
  let currentGlassStockUnits = 0;
  let currentGlassUsinaValue = 0;

  if (sectorFilter !== "ferro_velho") {
    catalog.forEach((b) => {
      const un = Math.max(0, Math.round(Number(b.stockUnits) || 0));
      const kg = (un * Math.max(0, Number(b.unitWeightGrams) || 0)) / 1000;
      currentGlassStockUnits += un;
      currentGlassStockKg = roundWeightKg(currentGlassStockKg + kg);
    });
    currentGlassUsinaValue = roundCurrencyBrl(currentGlassStockKg * sellPricePerKg);
  }

  const currentTotalStockKg = roundWeightKg(currentScrapStockKg + currentGlassStockKg);
  const currentTotalStockResaleValue = roundCurrencyBrl(currentScrapResaleValue + currentGlassUsinaValue);

  const soldTotalKg = roundWeightKg(soldScrapKg + soldGlassKg);
  const soldTotalUnits = soldScrapUnits + soldGlassUnits;
  const soldTotalRevenue = roundCurrencyBrl(soldScrapRevenue + soldGlassRevenue);

  // Lucro nas vendas de vidros dentro do período = receita das cargas - compras de vidro do período (se aplicável)
  const glassCostInPeriod =
    sectorFilter === "ferro_velho"
      ? 0
      : roundCurrencyBrl(
          filteredPurchases
            .filter((t) => !t.isScrapPurchase && !t.isFounder)
            .reduce((s, t) => s + roundCurrencyBrl(Number(t.totalPaid) || 0), 0)
        );
  const soldGlassProfit = soldGlassRevenue > 0 ? Number((soldGlassRevenue - glassCostInPeriod).toFixed(2)) : 0;
  const soldTotalProfit = Number((soldScrapProfit + soldGlassProfit).toFixed(2));
  const exactCollabSpentBeforeRounding = Math.max(0, roundCurrencyBrl(collabSpentTotal - roundingLossTotal + discountSavedTotal));
  const grossProfitBeforeRounding = Number((soldTotalProfit + roundingLossTotal).toFixed(2));
  const realProfitAfterRounding = Number((soldTotalProfit - roundingLossTotal).toFixed(2));

  const totalCashPaidOut = roundCurrencyBrl(collabPaidImmediate + caderninhoSettlementsPaid);
  const netPeriodBalance = Number((soldTotalRevenue - collabSpentTotal).toFixed(2));
  const cashFlowBalance = Number((soldTotalRevenue - totalCashPaidOut).toFixed(2));

  // Lucro total combinado: Lucro realizado nas baixas + valor 100% das coletas próprias ainda sem baixa separada (ou total do período)
  const totalCombinedProfit = Number((soldScrapProfit + soldGlassProfit + own100PercentValue).toFixed(2));

  // Filtra linhas de material que têm alguma atividade ou estoque atual
  const materialRows = Array.from(rowMap.values())
    .filter(
      (r) =>
        r.enteredKg > 0 ||
        r.enteredUnits > 0 ||
        r.soldKg > 0 ||
        r.soldUnits > 0 ||
        r.remainingStockKg > 0 ||
        r.remainingStockUnits > 0
    )
    .sort((a, b) => {
      const scoreA = a.soldRevenue + a.spentBuying + a.own100Value + a.remainingResaleValue + a.remainingStockKg;
      const scoreB = b.soldRevenue + b.spentBuying + b.own100Value + b.remainingResaleValue + b.remainingStockKg;
      return scoreB - scoreA;
    });

  // Ordenar timeline mais recente primeiro
  timeline.sort((a, b) => {
    if (a.dateKey !== b.dateKey) return a.dateKey < b.dateKey ? 1 : -1;
    return b.timestamp.localeCompare(a.timestamp);
  });

  // Agregar desempenho por Ferro Velho / Comprador
  const buyerMap = new Map<string, ReportBuyerRow>();
  const ensureBuyerRow = (rawName: string): ReportBuyerRow => {
    const cleanName = (rawName || "").trim() || "Carrocinha / Revenda do Dia";
    const key = cleanName.toLowerCase();
    const existing = buyerMap.get(key);
    if (existing) return existing;
    const created: ReportBuyerRow = {
      key,
      buyerName: cleanName,
      salesCount: 0,
      soldKg: 0,
      soldLiters: 0,
      soldUnits: 0,
      totalRevenue: 0,
      totalCost: 0,
      totalProfit: 0,
      marginPct: 0,
      lastSaleTimestamp: ""
    };
    buyerMap.set(key, created);
    return created;
  };

  filteredScrapSales.forEach((sale) => {
    const bRow = ensureBuyerRow(sale.buyerName);
    const w = roundWeightKg(Number(sale.weightKg) || 0);
    const u = Math.max(0, Math.round(Number(sale.units) || 0));
    const rev = roundCurrencyBrl(Number(sale.revenueReceived) || 0);
    const isOwn = sale.originType === "coleta_propria";
    const cost = isOwn ? 0 : roundCurrencyBrl(Number(sale.estimatedBuyCost) || 0);
    const profit = isOwn ? rev : Number((rev - cost).toFixed(2));
    const saleUnit = resolveScrapMaterialUnit({
      unitType: sale.unitType,
      id: sale.materialId,
      name: sale.materialName
    });

    bRow.salesCount += 1;
    if (saleUnit === "L") {
      bRow.soldLiters = roundWeightKg(bRow.soldLiters + w);
    } else {
      bRow.soldKg = roundWeightKg(bRow.soldKg + w);
    }
    bRow.soldUnits += u;
    bRow.totalRevenue = roundCurrencyBrl(bRow.totalRevenue + rev);
    bRow.totalCost = roundCurrencyBrl(bRow.totalCost + cost);
    bRow.totalProfit = Number((bRow.totalProfit + profit).toFixed(2));
    if (!bRow.lastSaleTimestamp) bRow.lastSaleTimestamp = sale.timestamp;
  });

  filteredShipments.forEach((sh) => {
    const bRow = ensureBuyerRow(sh.buyerName || "Usina de Vidros");
    const w = roundWeightKg(Number(sh.totalWeightKg) || 0);
    const u = Math.max(0, Math.round(Number(sh.totalBottles) || 0));
    const rev = roundCurrencyBrl(Number(sh.grossRevenueReceived) || 0);

    bRow.salesCount += 1;
    bRow.soldKg = roundWeightKg(bRow.soldKg + w);
    bRow.soldUnits += u;
    bRow.totalRevenue = roundCurrencyBrl(bRow.totalRevenue + rev);
    bRow.totalProfit = Number((bRow.totalRevenue - bRow.totalCost).toFixed(2));
    if (!bRow.lastSaleTimestamp) bRow.lastSaleTimestamp = sh.timestamp;
  });

  const buyerRows = Array.from(buyerMap.values())
    .map((b) => ({
      ...b,
      marginPct: b.totalRevenue > 0 ? Number(((b.totalProfit / b.totalRevenue) * 100).toFixed(1)) : 0
    }))
    .sort((a, b) => b.totalRevenue - a.totalRevenue);

  const collaboratorAuditRows = Array.from(collabAuditMap.values()).sort((a, b) => {
    if (a.isFounder !== b.isFounder) return a.isFounder ? 1 : -1;
    return b.couponTotal - a.couponTotal;
  });

  // Varredura automática de erros, arredondamentos e duplicidades no período
  const auditAlerts: ShiftAuditAlert[] = [];
  collaboratorAuditRows.forEach((c) => {
    if (!c.isFounder && c.roundingLoss > 0) {
      auditAlerts.push({
        id: `alert_round_${c.key}`,
        severity: "info",
        kind: "rounding",
        title: `Arredondamento em ${c.name}: +R$ ${formatBrl(c.roundingLoss)}`,
        detail: `Na balança deu R$ ${formatBrl(c.exactSubtotal)} e foi pago R$ ${formatBrl(c.couponTotal)}. Diferença de R$ ${formatBrl(c.roundingLoss)} já descontada do seu Lucro Líquido.`
      });
    }
    if (!c.isFounder && c.addedCaderninho > 0) {
      auditAlerts.push({
        id: `alert_cad_${c.key}`,
        severity: "warning",
        kind: "caderninho_mismatch",
        title: `${c.name} tem R$ ${formatBrl(c.addedCaderninho)} marcado no Caderninho`,
        detail: `Se você já pagou tudo na hora (ex: Dinheiro ou Pix), toque em "Marcar Pago" no cupom abaixo para zerar o Caderninho e abater do caixa.`
      });
    }
    for (let i = 0; i < c.tickets.length; i += 1) {
      for (let j = i + 1; j < c.tickets.length; j += 1) {
        const t1 = c.tickets[i];
        const t2 = c.tickets[j];
        if (
          Math.abs(t1.weightKg - t2.weightKg) < 0.002 &&
          Math.abs(t1.couponTotal - t2.couponTotal) < 0.02 &&
          Math.abs(parseRecordTimestampMs(t1.timestamp, t1.id) - parseRecordTimestampMs(t2.timestamp, t2.id)) <= 180000
        ) {
          auditAlerts.push({
            id: `alert_dup_${t1.id}_${t2.id}`,
            severity: "error",
            kind: "duplicate_suspect",
            title: `Possível cupom duplicado: ${c.name} (${formatWeightKgDetailed(t1.weightKg)} kg · R$ ${formatBrl(t1.couponTotal)})`,
            detail: `Dois lançamentos iguais às ${t1.timestamp} e ${t2.timestamp}. Confira seus cupons impressos para não pagar 2x.`
          });
        }
      }
    }
  });

  if (sectorFilter !== "vidros") {
    const missingSellMats = otherScrapMaterials.filter(
      (m) => (Number(m.stockKg) || 0) > 0 && (Number(m.sellPricePerKg) || 0) <= 0
    );
    if (missingSellMats.length > 0) {
      auditAlerts.push({
        id: "alert_missing_sell_price",
        severity: "warning",
        kind: "missing_sell_price",
        title: `${missingSellMats.length} material(is) no pátio sem preço de revenda configurado`,
        detail: `Falta preço de revenda em: ${missingSellMats.map((m) => m.name).join(", ")}. Preencha na tabela de revenda para o cálculo de lucro ficar 100% exato.`
      });
    }
  }

  if (dispatchedOwnKg > 0 || dispatchedBagTareKg > 0) {
    auditAlerts.push({
      id: "alert_yard_dispatch_audit",
      severity: "info",
      kind: "rounding",
      title: `Despacho do Pátio (Bags): ${formatWeightKgDetailed(soldScrapKg)} kg líquidos — NÃO somado como compra`,
      detail: `Re-pesagem Bruto ${formatWeightKgDetailed(dispatchedGrossKg)} kg − Tara Bags ${formatWeightKgDetailed(dispatchedBagTareKg)} kg = ${formatWeightKgDetailed(soldScrapKg)} kg líquidos (${formatWeightKgDetailed(dispatchedBoughtKg)} kg comprados + ${formatWeightKgDetailed(dispatchedOwnKg)} kg Coleta Própria 100% Lucro: +R$ ${formatBrl(dispatchedOwnRevenue)}).`
    });
  }

  const paidPurchasesProjectedGrossProfit = Number(
    (paidPurchasesProjectedResale - paidPurchasesExactSubtotal).toFixed(2)
  );
  const paidPurchasesProjectedRealNet = Number(
    (paidPurchasesProjectedResale - collabSpentTotal).toFixed(2)
  );

  return {
    period,
    periodLabel,
    sectorFilter,
    todayKey,
    activeDateKeys,
    totalEnteredKg,
    enteredLiters,
    enteredGlassKg,
    enteredGlassUnits,
    enteredScrapKg,
    enteredScrapUnits,
    entriesCount: collabEntriesCount + ownEntriesCount,
    collabEntriesCount,
    collabEnteredKg,
    collabEnteredLiters,
    collabGlassUnits,
    collabScrapUnits,
    collabSpentTotal,
    collabPaidImmediate,
    collabAddedCaderninho,
    roundingLossTotal,
    discountSavedTotal,
    exactCollabSpentBeforeRounding,
    caderninhoSettlementsCount,
    caderninhoSettlementsPaid,
    totalCashPaidOut,
    ownEntriesCount,
    ownEnteredKg,
    ownEnteredLiters,
    ownGlassUnits,
    ownScrapUnits,
    own100PercentValue,
    salesCount: filteredScrapSales.length + filteredShipments.length,
    soldScrapKg,
    soldLiters,
    soldScrapUnits,
    soldScrapRevenue,
    soldScrapCost,
    soldScrapProfit,
    dispatchedGrossKg,
    dispatchedBagTareKg,
    dispatchedBoughtKg,
    dispatchedOwnKg,
    dispatchedOwnRevenue,
    soldGlassKg,
    soldGlassUnits,
    soldGlassRevenue,
    soldTotalKg,
    soldTotalUnits,
    soldTotalRevenue,
    soldTotalProfit,
    grossProfitBeforeRounding,
    realProfitAfterRounding,
    currentScrapStockKg,
    currentStockLiters,
    currentScrapStockUnits,
    currentScrapBuyCost,
    currentScrapResaleValue,
    currentScrapExpectedProfit,
    currentGlassStockKg,
    currentGlassStockUnits,
    currentGlassUsinaValue,
    currentTotalStockKg,
    currentTotalStockResaleValue,
    netPeriodBalance,
    cashFlowBalance,
    totalCombinedProfit,
    paidPurchasesOnly: {
      count: collabEntriesCount,
      weightKg: collabEnteredKg,
      liters: collabEnteredLiters,
      exactSubtotal: paidPurchasesExactSubtotal,
      roundingLoss: roundingLossTotal,
      discountSaved: discountSavedTotal,
      totalPaidOut: collabSpentTotal,
      paidImmediate: collabPaidImmediate,
      paidCashImmediate,
      paidPixImmediate,
      caderninhoAdded: collabAddedCaderninho,
      projectedResaleValue: paidPurchasesProjectedResale,
      projectedGrossProfitBeforeRounding: paidPurchasesProjectedGrossProfit,
      projectedRealNetProfitAfterRounding: paidPurchasesProjectedRealNet
    },
    ownDonationsOnly: {
      count: ownEntriesCount,
      weightKg: ownEnteredKg,
      liters: ownEnteredLiters,
      projectedResaleValue: ownProjectedResaleValue > 0 ? ownProjectedResaleValue : own100PercentValue
    },
    collaboratorAuditRows,
    auditAlerts,
    materialRows,
    buyerRows,
    timeline
  };
}

export function buildDailyReportWhatsAppText(report: ComputedRecyclingReport): string {
  const sectorTitle =
    report.sectorFilter === "ferro_velho"
      ? "Ferro Velho & Carrocinha"
      : report.sectorFilter === "vidros"
      ? "Pátio de Vidros"
      : "Geral (Vidros + Ferro Velho)";

  const lines: string[] = [
    `📊 *RELATÓRIO DE RECICLAGEM — ${report.periodLabel.toUpperCase()}*`,
    `Setor: *${sectorTitle}*`,
    ``,
    `📥 *ENTRADAS NO PERÍODO:*`,
    `• Peso Acumulado Entrada: *${formatWeightKgDetailed(report.totalEnteredKg)} kg* (${report.entriesCount} lançamentos)`,
    ...(report.enteredLiters > 0 ? [`• Óleo Acumulado Entrada: *${formatWeightKgDetailed(report.enteredLiters)} L*`] : []),
    ...(report.enteredGlassUnits > 0 ? [`• Garrafas Vidro: *${report.enteredGlassUnits} un* (${formatWeightKgDetailed(report.enteredGlassKg)} kg)`] : []),
    ...(report.enteredScrapUnits > 0 ? [`• Unidades Ferro Velho: *${report.enteredScrapUnits} un*`] : []),
    ``,
    `💸 *GASTOS PAGANDO COLABORADORES:*`,
    `• Total Comprado: *R$ ${formatBrl(report.collabSpentTotal)}* (${formatWeightKgDetailed(report.collabEnteredKg)} kg${report.collabEnteredLiters > 0 ? ` + ${formatWeightKgDetailed(report.collabEnteredLiters)} L` : ""})`,
    `• Pago na Hora: R$ ${formatBrl(report.collabPaidImmediate)} | Caderninho: R$ ${formatBrl(report.collabAddedCaderninho)}`,
    ...(report.caderninhoSettlementsPaid > 0
      ? [`• Acertos Pagos do Caderninho: *R$ ${formatBrl(report.caderninhoSettlementsPaid)}* (${report.caderninhoSettlementsCount}x)`]
      : []),
    ``,
    `👑 *COLETAS PRÓPRIAS (100% LUCRO):*`,
    `• Peso Próprio: *${formatWeightKgDetailed(report.ownEnteredKg)} kg*${report.ownEnteredLiters > 0 ? ` + *${formatWeightKgDetailed(report.ownEnteredLiters)} L*` : ""} (${report.ownEntriesCount} coletas)`,
    `• Valor 100% Lucro: *R$ ${formatBrl(report.own100PercentValue)}*`,
    ``,
    `🚚 *VENDAS / BAIXAS DO DIA (CARROCINHA & CARGAS):*`,
    `• Total Baixado/Vendido: *${formatWeightKgDetailed(report.soldTotalKg)} kg*${report.soldLiters > 0 ? ` + *${formatWeightKgDetailed(report.soldLiters)} L*` : ""} (${report.salesCount} vendas)`,
    `• Entrou em Dinheiro/Pix: *R$ ${formatBrl(report.soldTotalRevenue)}*`,
    `• Lucro das Vendas/Baixas: *R$ ${formatBrl(report.soldTotalProfit)}*`,
    ``,
    `📦 *SOBRA HOJE NO ESTOQUE (TEM NO DIA):*`,
    `• Estoque Atual: *${formatWeightKgDetailed(report.currentTotalStockKg)} kg*${report.currentStockLiters > 0 ? ` + *${formatWeightKgDetailed(report.currentStockLiters)} L óleo*` : ""}${report.currentGlassStockUnits > 0 ? ` (${report.currentGlassStockUnits} garrafas)` : ""}`,
    `• Valor Estimado de Revenda: *R$ ${formatBrl(report.currentTotalStockResaleValue)}*`
  ];

  if (report.materialRows.length > 0) {
    lines.push(``, `📋 *POR MATERIAL:*`);
    report.materialRows.slice(0, 12).forEach((r) => {
      const u = r.unitType || "kg";
      lines.push(
        `• ${r.emoji} ${r.name}: Entrou ${formatWeightKgDetailed(r.enteredKg)} ${u} | Baixa ${formatWeightKgDetailed(r.soldKg)} ${u} | Tem ${formatWeightKgDetailed(r.remainingStockKg)} ${u} | Venda R$ ${formatBrl(r.soldRevenue)}`
      );
    });
  }

  if (report.buyerRows.length > 0) {
    lines.push(``, `🏭 *POR FERRO VELHO / COMPRADOR:*`);
    report.buyerRows.forEach((b) => {
      lines.push(
        `• ${b.buyerName} (${b.salesCount}x): ${formatWeightKgDetailed(b.soldKg)} kg${b.soldLiters > 0 ? ` + ${formatWeightKgDetailed(b.soldLiters)} L` : ""} | Recebido R$ ${formatBrl(b.totalRevenue)} | Lucro ${b.totalProfit >= 0 ? "+" : ""}R$ ${formatBrl(b.totalProfit)}`
      );
    });
  }

  return lines.join("\n");
}

export function parseRecordTimestampMs(timestamp?: string, fallbackId?: string): number {
  const raw = String(timestamp || "").trim();
  // Tenta extrair epoch de 13 dígitos embutido no ID primeiro para precisão exata de minuto/segundo
  if (fallbackId) {
    const epochMatch = String(fallbackId).match(/(\d{13})/);
    if (epochMatch) {
      const ms = Number(epochMatch[1]);
      if (Number.isFinite(ms) && ms > 1577836800000) return ms;
    }
  }
  const brMatch = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[, ]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (brMatch) {
    const day = Number(brMatch[1]);
    const month = Number(brMatch[2]) - 1;
    const year = Number(brMatch[3]);
    const hh = Number(brMatch[4] || 0);
    const mm = Number(brMatch[5] || 0);
    const ss = Number(brMatch[6] || 0);
    const dt = new Date(year, month, day, hh, mm, ss);
    if (!Number.isNaN(dt.getTime())) return dt.getTime();
  }
  const isoMs = Date.parse(raw);
  if (Number.isFinite(isoMs)) return isoMs;
  return Date.now();
}

export function getDefaultCycleStartIso(now: Date = new Date()): string {
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  return startOfDay.toISOString();
}

export function computeCashCycleHealth({
  openingFloat,
  cycleStartedAtIso,
  purchaseHistory,
  paymentHistory,
  scrapSalesHistory,
  truckShipments,
  collaborators,
  otherScrapMaterials,
  catalog,
  sellPricePerKg,
  cashAdjustments = []
}: {
  openingFloat: number;
  cycleStartedAtIso: string;
  purchaseHistory: ReportPurchaseTicket[];
  paymentHistory: ReportPaymentReceipt[];
  scrapSalesHistory: ReportScrapSaleRecord[];
  truckShipments: ReportTruckShipment[];
  collaborators: { id: string; isFounder?: boolean; balancePending: number }[];
  otherScrapMaterials: ReportScrapMaterialItem[];
  catalog: ReportBottleCatalogItem[];
  sellPricePerKg: number;
  cashAdjustments?: RecyclingCashAdjustment[];
}): CashCycleHealthSummary {
  const safeOpening = Math.max(0, roundCurrencyBrl(Number(openingFloat) || 0));
  const parsedCycleStart = Date.parse(cycleStartedAtIso);
  const cycleStartMs = Number.isFinite(parsedCycleStart)
    ? parsedCycleStart
    : Date.parse(getDefaultCycleStartIso());

  const activePurchases = (purchaseHistory || []).filter(
    (t) => !t.isCancelled && parseRecordTimestampMs(t.timestamp, t.id) >= cycleStartMs
  );
  const activePayments = (paymentHistory || []).filter(
    (p) => !p.isCancelled && parseRecordTimestampMs(p.timestamp, p.id) >= cycleStartMs
  );
  const activeSales = (scrapSalesHistory || []).filter(
    (s) => !s.isCancelled && parseRecordTimestampMs(s.timestamp, s.id) >= cycleStartMs
  );
  const activeShipments = (truckShipments || []).filter(
    (sh) => parseRecordTimestampMs(sh.timestamp, sh.id) >= cycleStartMs
  );
  const cycleAdjustments = (cashAdjustments || []).filter(
    (adj) => parseRecordTimestampMs(adj.timestamp, adj.id) >= cycleStartMs
  );

  let suprimentosTotal = 0;
  let suprimentosCash = 0;
  let sangriasFiadoTotal = 0;
  let sangriasCash = 0;
  cycleAdjustments.forEach((adj) => {
    const amt = Math.max(0, roundCurrencyBrl(Number(adj.amount) || 0));
    const isCashAdj = (adj.paymentMethod || "dinheiro") === "dinheiro";
    if (adj.kind === "suprimento") {
      suprimentosTotal = roundCurrencyBrl(suprimentosTotal + amt);
      if (isCashAdj) suprimentosCash = roundCurrencyBrl(suprimentosCash + amt);
    } else {
      sangriasFiadoTotal = roundCurrencyBrl(sangriasFiadoTotal + amt);
      if (isCashAdj) sangriasCash = roundCurrencyBrl(sangriasCash + amt);
    }
  });

  let boughtKg = 0;
  let boughtLiters = 0;
  let collabSpentTotal = 0;
  let collabPaidImmediate = 0;
  let cashPaidImmediatePhysical = 0;
  let pixPaidImmediate = 0;
  let collabCaderninhoAdded = 0;
  let roundingLossTotal = 0;
  let own100Value = 0;

  activePurchases.forEach((t) => {
    const split = t.isScrapPurchase
      ? splitTicketKgAndLiters(t.items || [], Number(t.totalWeightKg) || 0)
      : { kgTotal: roundWeightKg(Number(t.totalWeightKg) || 0), litersTotal: 0 };
    boughtKg = roundWeightKg(boughtKg + split.kgTotal);
    boughtLiters = roundWeightKg(boughtLiters + split.litersTotal);

    if (t.isFounder) {
      own100Value = roundCurrencyBrl(own100Value + roundCurrencyBrl(Number(t.expectedPlantRevenue) || Number(t.totalPaid) || 0));
      return;
    }

    const totalVal = getTicketEffectiveMonetaryValue(t);
    let paidNow = 0;
    if (t.paymentStatus === "pago_na_hora") {
      paidNow = totalVal;
    } else if (t.paymentStatus === "parcial") {
      paidNow = Math.min(totalVal, Math.max(0, roundCurrencyBrl(Number(t.paidNowAmount) || 0)));
    } else if (t.paymentStatus === "so_estoque") {
      paidNow = 0;
    }
    const addedDebt = t.paymentStatus === "so_estoque" ? 0 : Math.max(0, roundCurrencyBrl(totalVal - paidNow));
    const isPixNow = String(t.paidNowMethodLabel || "").toLowerCase().includes("pix");

    if (t.paymentStatus !== "so_estoque") {
      collabSpentTotal = roundCurrencyBrl(collabSpentTotal + totalVal);
      roundingLossTotal = roundCurrencyBrl(roundingLossTotal + Math.max(0, roundCurrencyBrl(Number(t.bonusAmount) || 0)));
    }
    collabPaidImmediate = roundCurrencyBrl(collabPaidImmediate + paidNow);
    if (isPixNow) pixPaidImmediate = roundCurrencyBrl(pixPaidImmediate + paidNow);
    else cashPaidImmediatePhysical = roundCurrencyBrl(cashPaidImmediatePhysical + paidNow);
    collabCaderninhoAdded = roundCurrencyBrl(collabCaderninhoAdded + addedDebt);
  });

  const caderninhoSettlementsPaid = roundCurrencyBrl(
    activePayments.reduce((s, p) => s + Math.max(0, roundCurrencyBrl(Number(p.amountPaid) || 0)), 0)
  );
  const caderninhoCashSettlements = roundCurrencyBrl(
    activePayments.reduce((s, p) => {
      const m = String(p.methodLabel || "").toLowerCase();
      if (m.includes("pix") && !m.includes("dinheiro")) return s;
      return s + Math.max(0, roundCurrencyBrl(Number(p.amountPaid) || 0));
    }, 0)
  );
  const cashPaidOut = roundCurrencyBrl(collabPaidImmediate + caderninhoSettlementsPaid);

  const livePendingCaderninhoDebt = roundCurrencyBrl(
    (collaborators || [])
      .filter((c) => !c.isFounder)
      .reduce((s, c) => s + Math.max(0, roundCurrencyBrl(Number(c.balancePending) || 0)), 0)
  );
  const cycleUnpaidDebtEstimate = Math.max(
    0,
    roundCurrencyBrl(collabCaderninhoAdded - caderninhoSettlementsPaid)
  );

  let soldKg = 0;
  let soldLiters = 0;
  let resaleCashReturned = 0;
  let resaleCashOnlyReturned = 0;
  let resalePixCardReturned = 0;

  activeSales.forEach((s) => {
    const w = roundWeightKg(Number(s.weightKg) || 0);
    const unit = resolveScrapMaterialUnit({
      unitType: s.unitType,
      id: s.materialId,
      name: s.materialName
    });
    if (unit === "L") soldLiters = roundWeightKg(soldLiters + w);
    else soldKg = roundWeightKg(soldKg + w);
    const rev = Math.max(0, roundCurrencyBrl(Number(s.revenueReceived) || 0));
    resaleCashReturned = roundCurrencyBrl(resaleCashReturned + rev);
    if ((s.paymentMethod || "dinheiro") === "dinheiro") {
      resaleCashOnlyReturned = roundCurrencyBrl(resaleCashOnlyReturned + rev);
    } else {
      resalePixCardReturned = roundCurrencyBrl(resalePixCardReturned + rev);
    }
  });

  activeShipments.forEach((sh) => {
    soldKg = roundWeightKg(soldKg + (Number(sh.totalWeightKg) || 0));
    const rev = Math.max(0, roundCurrencyBrl(Number(sh.grossRevenueReceived) || 0));
    resaleCashReturned = roundCurrencyBrl(resaleCashReturned + rev);
    resaleCashOnlyReturned = roundCurrencyBrl(resaleCashOnlyReturned + rev);
  });

  const expectedPhysicalDrawerCash = roundCurrencyBrl(
    safeOpening +
      suprimentosCash +
      resaleCashOnlyReturned -
      cashPaidImmediatePhysical -
      caderninhoCashSettlements -
      sangriasCash
  );
  const cashInDrawerBeforeDebt = roundCurrencyBrl(
    safeOpening + suprimentosTotal + resaleCashReturned - cashPaidOut - sangriasFiadoTotal
  );
  const cashFreeAfterDebt = roundCurrencyBrl(cashInDrawerBeforeDebt - livePendingCaderninhoDebt);
  // Lucro operacional REAL da reciclagem = Retorno das revendas - Tudo o que custou comprar (pago + caderninho)
  const realNetProfit = Number((resaleCashReturned - collabSpentTotal).toFixed(2));
  const grossProfitBeforeRounding = Number((realNetProfit + roundingLossTotal).toFixed(2));
  // Quanto sobra DO LUCRO após suas retiradas pessoais / sangrias diárias
  const profitAfterWithdrawals = Number((realNetProfit - sangriasFiadoTotal).toFixed(2));

  let yardStockResaleValue = 0;
  let yardStockCostValue = 0;
  (otherScrapMaterials || []).forEach((m) => {
    const qty = roundWeightKg(Number(m.stockKg) || 0);
    if (qty <= 0) return;
    yardStockCostValue = roundCurrencyBrl(yardStockCostValue + qty * Math.max(0, Number(m.buyPricePerKg) || 0));
    yardStockResaleValue = roundCurrencyBrl(yardStockResaleValue + qty * Math.max(0, Number(m.sellPricePerKg) || 0));
  });
  (catalog || []).forEach((b) => {
    const un = Math.max(0, Math.round(Number(b.stockUnits) || 0));
    if (un <= 0) return;
    const kg = (un * Math.max(0, Number(b.unitWeightGrams) || 0)) / 1000;
    yardStockResaleValue = roundCurrencyBrl(yardStockResaleValue + kg * Math.max(0, sellPricePerKg || 0));
  });

  let healthStatus: CashCycleHealthSummary["healthStatus"] = "lucro_limpo";
  let headline = "Caixa Saudável & Lucrativo!";
  let plainExplanation = "";

  const sangriaNote =
    sangriasFiadoTotal > 0 ? ` e R$ ${formatBrl(sangriasFiadoTotal)} em retiradas/sangrias` : "";
  const suprimentoNote =
    suprimentosTotal > 0 ? ` (+R$ ${formatBrl(suprimentosTotal)} de suprimento)` : "";

  if (resaleCashReturned <= 0 && (cashPaidOut > 0 || livePendingCaderninhoDebt > 0 || sangriasFiadoTotal > 0)) {
    healthStatus = "aguardando_revenda";
    headline = "Aguardando retorno da carrocinha / revenda";
    plainExplanation = `Você já pagou R$ ${formatBrl(cashPaidOut)} no portão${sangriaNote}${
      livePendingCaderninhoDebt > 0 ? ` e deve R$ ${formatBrl(livePendingCaderninhoDebt)} no Caderninho` : ""
    }. Assim que lançar o retorno da revenda, o app mostra seu Lucro Real e quanto sobra para girar o caixa.`;
  } else if (cashFreeAfterDebt < 0) {
    healthStatus = "risco_caixa";
    headline = "Alerta: Faltou dinheiro no caixa após separar dívidas e retiradas!";
    plainExplanation = `Com R$ ${formatBrl(resaleCashReturned)} de retorno${suprimentoNote}, descontando R$ ${formatBrl(cashPaidOut)} no portão${sangriaNote} e R$ ${formatBrl(livePendingCaderninhoDebt)} do Caderninho, faltam R$ ${formatBrl(Math.abs(cashFreeAfterDebt))} para fechar o caixa.${
      yardStockResaleValue > 0 ? ` Você ainda tem R$ ${formatBrl(yardStockResaleValue)} em material no pátio.` : ""
    }`;
  } else if (realNetProfit < 0 && activePurchases.length > 0) {
    healthStatus = "prejuizo";
    headline = "Atenção: Retorno abaixo do comprado neste ciclo";
    plainExplanation = `Entrou R$ ${formatBrl(resaleCashReturned)}, mas suas compras somam R$ ${formatBrl(collabSpentTotal)}. Confira se ainda falta vender material do pátio (R$ ${formatBrl(yardStockResaleValue)}) ou se o ferro velho abaixou o preço na hora.`;
  } else if (sangriasFiadoTotal > 0 && profitAfterWithdrawals < 0) {
    healthStatus = "lucro_com_reserva";
    headline = `Lucro Real +R$ ${formatBrl(realNetProfit)}, mas retiradas morderam R$ ${formatBrl(Math.abs(profitAfterWithdrawals))} do caixa!`;
    plainExplanation = `Na reciclagem você lucrou +R$ ${formatBrl(realNetProfit)} (Retorno R$ ${formatBrl(resaleCashReturned)} − Compras R$ ${formatBrl(collabSpentTotal)}). Porém, suas retiradas pessoais/sangrias somaram R$ ${formatBrl(sangriasFiadoTotal)}, então usou todo o lucro e mais R$ ${formatBrl(Math.abs(profitAfterWithdrawals))} do capital do caixa. Sobraram R$ ${formatBrl(cashFreeAfterDebt)} livres para voltar a comprar.`;
  } else if (livePendingCaderninhoDebt > 0 || sangriasFiadoTotal > 0) {
    healthStatus = "lucro_com_reserva";
    headline = `Lucro Real +R$ ${formatBrl(realNetProfit)} · Sobram R$ ${formatBrl(cashFreeAfterDebt)} livres no caixa!`;
    plainExplanation = `Retorno R$ ${formatBrl(resaleCashReturned)} − Compras totais R$ ${formatBrl(collabSpentTotal)} = Lucro Real +R$ ${formatBrl(realNetProfit)}.${
      sangriasFiadoTotal > 0
        ? ` Tirando R$ ${formatBrl(sangriasFiadoTotal)} dos seus gastos/sangrias, ainda sobram +R$ ${formatBrl(profitAfterWithdrawals)} de lucro livre.`
        : ""
    } Separando R$ ${formatBrl(livePendingCaderninhoDebt)} do Caderninho, ficam R$ ${formatBrl(cashFreeAfterDebt)} livres na gaveta para girar.`;
  } else {
    healthStatus = "lucro_limpo";
    headline = `Lucro Real +R$ ${formatBrl(realNetProfit)} · R$ ${formatBrl(cashFreeAfterDebt)} livres para girar!`;
    plainExplanation = `Você abriu com R$ ${formatBrl(safeOpening)}${suprimentoNote}, comprou R$ ${formatBrl(collabSpentTotal)} e voltou R$ ${formatBrl(resaleCashReturned)} da revenda. Seu Lucro Real foi +R$ ${formatBrl(realNetProfit)} e você tem R$ ${formatBrl(cashFreeAfterDebt)} livres para continuar comprando amanhã.`;
  }

  return {
    cycleStartedAtIso: new Date(cycleStartMs).toISOString(),
    openingFloat: safeOpening,
    suprimentosTotal,
    sangriasFiadoTotal,
    cycleAdjustments,
    purchasesCount: activePurchases.length,
    boughtKg,
    boughtLiters,
    collabSpentTotal,
    collabPaidImmediate,
    collabCaderninhoAdded,
    caderninhoSettlementsPaid,
    cashPaidOut,
    cashPaidImmediatePhysical,
    pixPaidImmediate,
    resaleCashOnlyReturned,
    resalePixCardReturned,
    expectedPhysicalDrawerCash,
    livePendingCaderninhoDebt,
    cycleUnpaidDebtEstimate,
    salesCount: activeSales.length + activeShipments.length,
    soldKg,
    soldLiters,
    resaleCashReturned,
    own100Value,
    cashInDrawerBeforeDebt,
    cashFreeAfterDebt,
    realNetProfit,
    roundingLossTotal,
    grossProfitBeforeRounding,
    profitAfterWithdrawals,
    yardStockResaleValue,
    yardStockCostValue,
    healthStatus,
    headline,
    plainExplanation
  };
}

export function buildCycleClosureWhatsAppText(c: RecyclingCashCycleClosure): string {
  const profitAfterDraw = Number((c.realNetProfit - (c.sangriasFiadoTotal || 0)).toFixed(2));
  return [
    `🔒 *FECHAMENTO DE CAIXA — FERRO VELHO / RECICLAGEM*`,
    `Fechado em: *${c.closedAtLabel}*`,
    ``,
    `💵 *Abertura (Capital para Comprar):* R$ ${formatBrl(c.openingFloat)}`,
    ...((c.suprimentosTotal || 0) > 0 ? [`➕ *Suprimentos (Reforço):* +R$ ${formatBrl(c.suprimentosTotal || 0)}`] : []),
    `🚚 *Retorno da Revenda:* +R$ ${formatBrl(c.resaleCashReturned)} (${formatWeightKgDetailed(c.soldKg)} kg${c.soldLiters > 0 ? ` + ${formatWeightKgDetailed(c.soldLiters)} L` : ""})`,
    `🛒 *Total Comprado (Pago + Caderninho):* R$ ${formatBrl(c.collabSpentTotal)}`,
    `📈 *LUCRO REAL DA RECICLAGEM:* *${c.realNetProfit >= 0 ? "+" : ""}R$ ${formatBrl(c.realNetProfit)}*`,
    ``,
    `📓 *Reserva do Caderninho (Não é seu):* −R$ ${formatBrl(c.pendingDebtReserved)}`,
    ...((c.sangriasFiadoTotal || 0) > 0
      ? [
          `💸 *Retiradas Pessoais / Sangrias:* −R$ ${formatBrl(c.sangriasFiadoTotal || 0)}`,
          `🧾 *Lucro após retiradas:* ${profitAfterDraw >= 0 ? "+" : ""}R$ ${formatBrl(profitAfterDraw)}`
        ]
      : []),
    ``,
    `✅ *SOBROU LIVRE P/ VOLTAR PRO CAIXA:* *R$ ${formatBrl(c.cashFreeAfterDebt)}*`
  ].join("\n");
}

export function buildDailyReportReceiptPayload({
  report,
  cashHealth,
  storeName,
  storeCnpj
}: {
  report: ComputedRecyclingReport;
  cashHealth?: CashCycleHealthSummary;
  storeName: string;
  storeCnpj?: string;
}): ThermalCanvasReceiptPayload {
  const lines: ThermalCanvasReceiptPayload["lines"] = [
    {
      left: `ENTRADAS (${report.entriesCount}x)`,
      right: `${formatWeightKgDetailed(report.totalEnteredKg)} KG`,
      detail: `Colab: ${formatWeightKgDetailed(report.collabEnteredKg)} kg | Própria: ${formatWeightKgDetailed(report.ownEnteredKg)} kg${report.enteredLiters > 0 ? ` | Óleo: ${formatWeightKgDetailed(report.enteredLiters)} L` : ""}`,
      bold: true
    },
    {
      left: `GASTO COMPRAS`,
      right: `R$ ${formatBrl(report.collabSpentTotal)}`,
      detail: `Na hora: R$ ${formatBrl(report.collabPaidImmediate)} | Cadern: R$ ${formatBrl(report.collabAddedCaderninho)}`,
      bold: true
    },
    ...(report.caderninhoSettlementsPaid > 0
      ? [
          {
            left: `ACERTOS CADERNINHO`,
            right: `R$ ${formatBrl(report.caderninhoSettlementsPaid)}`,
            detail: `${report.caderninhoSettlementsCount} pagamento(s) no período`,
            bold: true
          }
        ]
      : []),
    {
      left: `COLETA PROPRIA 100%`,
      right: `R$ ${formatBrl(report.own100PercentValue)}`,
      detail: `${formatWeightKgDetailed(report.ownEnteredKg)} kg${report.ownEnteredLiters > 0 ? ` + ${formatWeightKgDetailed(report.ownEnteredLiters)} L` : ""} (100% seu)`,
      bold: true
    },
    {
      left: `VENDAS / BAIXAS (${report.salesCount}x)`,
      right: `R$ ${formatBrl(report.soldTotalRevenue)}`,
      detail: `Baixado: ${formatWeightKgDetailed(report.soldTotalKg)} kg${report.soldLiters > 0 ? ` + ${formatWeightKgDetailed(report.soldLiters)} L` : ""}`,
      bold: true
    },
    {
      left: `ESTOQUE HOJE`,
      right: `${formatWeightKgDetailed(report.currentTotalStockKg)} KG`,
      detail: `${report.currentStockLiters > 0 ? `Óleo: ${formatWeightKgDetailed(report.currentStockLiters)} L | ` : ""}Prev. Revenda: R$ ${formatBrl(report.currentTotalStockResaleValue)}`,
      bold: true
    }
  ];

  report.buyerRows.slice(0, 6).forEach((b) => {
    lines.push({
      left: `FV: ${b.buyerName.toUpperCase().slice(0, 18)}`,
      right: `R$ ${formatBrl(b.totalRevenue)}`,
      detail: `${formatWeightKgDetailed(b.soldKg)}kg | Lucro ${b.totalProfit >= 0 ? "+" : ""}R$ ${formatBrl(b.totalProfit)} (${b.marginPct}%)`,
      bold: false
    });
  });

  report.materialRows.slice(0, 10).forEach((r) => {
    const u = r.unitType || "kg";
    lines.push({
      left: `${r.name.toUpperCase().slice(0, 22)}`,
      right: `V: R$ ${formatBrl(r.soldRevenue)}`,
      detail: `Ent ${formatWeightKgDetailed(r.enteredKg)}${u} | Sobra ${formatWeightKgDetailed(r.remainingStockKg)}${u}`,
      bold: false
    });
  });

  const sectorLabel =
    report.sectorFilter === "ferro_velho"
      ? "FERRO VELHO / CARROCINHA"
      : report.sectorFilter === "vidros"
      ? "PATIO DE VIDROS"
      : "GERAL (VIDROS + FERRO VELHO)";

  return {
    title: "FECHAMENTO & RELATORIO",
    subtitle: report.periodLabel.toUpperCase(),
    storeName: storeName || "FERRO VELHO & RECICLAGEM DW",
    storeCnpj,
    dateStr: new Date().toLocaleString("pt-BR"),
    ticketId: `REL-${report.todayKey.replace(/-/g, "")}`,
    collaboratorName: sectorLabel,
    statusLabel: `FECHAMENTO ${report.periodLabel.toUpperCase()}`,
    extraMeta: [
      `ENTRADAS: ${report.entriesCount}x (${formatWeightKgDetailed(report.totalEnteredKg)} kg${report.enteredLiters > 0 ? ` + ${formatWeightKgDetailed(report.enteredLiters)} L` : ""})`,
      `VENDAS/BAIXAS: ${report.salesCount}x (${formatWeightKgDetailed(report.soldTotalKg)} kg${report.soldLiters > 0 ? ` + ${formatWeightKgDetailed(report.soldLiters)} L` : ""})`
    ],
    lines,
    summaryLines: [
      { label: "ENTROU VENDAS:", value: `R$ ${formatBrl(report.soldTotalRevenue)}`, bold: true },
      { label: "GASTO PAGANDO:", value: `R$ ${formatBrl(report.totalCashPaidOut)}`, bold: true },
      { label: "COLETA PROPRIA 100%:", value: `R$ ${formatBrl(report.own100PercentValue)}`, bold: true },
      { label: "LUCRO NAS BAIXAS:", value: `R$ ${formatBrl(report.soldTotalProfit)}`, big: true, bold: true },
      ...(cashHealth
        ? [
            { label: "LUCRO REAL CICLO:", value: `${cashHealth.realNetProfit >= 0 ? "+" : ""}R$ ${formatBrl(cashHealth.realNetProfit)}`, bold: true },
            { label: "LIVRE NA GAVETA:", value: `R$ ${formatBrl(cashHealth.cashFreeAfterDebt)}`, big: true, bold: true }
          ]
        : [])
    ],
    footerNote: "Fechamento diario / acumulado — Carrocinha & Patio",
    copies: 1
  };
}

export function buildCashBalanceReceiptPayload({
  cashHealth,
  reinvestGoal,
  storeName,
  storeCnpj
}: {
  cashHealth: CashCycleHealthSummary;
  reinvestGoal?: number;
  storeName: string;
  storeCnpj?: string;
}): ThermalCanvasReceiptPayload {
  const safeReinvest = Math.max(0, roundCurrencyBrl(reinvestGoal || 0));
  const personalLeft = Number((cashHealth.cashFreeAfterDebt - safeReinvest).toFixed(2));
  const startLabel = Number.isFinite(Date.parse(cashHealth.cycleStartedAtIso))
    ? new Date(cashHealth.cycleStartedAtIso).toLocaleString("pt-BR")
    : "Ciclo Atual";

  const lines: ThermalCanvasReceiptPayload["lines"] = [
    {
      left: "1. ABERTURA DO CAIXA",
      right: `R$ ${formatBrl(cashHealth.openingFloat)}`,
      detail: "Dinheiro inicial colocado para comprar",
      bold: true
    },
    ...(cashHealth.suprimentosTotal > 0
      ? [
          {
            left: "SUPRIMENTOS (+)",
            right: `+R$ ${formatBrl(cashHealth.suprimentosTotal)}`,
            detail: "Reforço colocado no caixa",
            bold: true
          }
        ]
      : []),
    {
      left: "2. RETORNO DA REVENDA",
      right: `+R$ ${formatBrl(cashHealth.resaleCashReturned)}`,
      detail: `Vendido: ${formatWeightKgDetailed(cashHealth.soldKg)} kg${cashHealth.soldLiters > 0 ? ` + ${formatWeightKgDetailed(cashHealth.soldLiters)} L` : ""}`,
      bold: true
    },
    {
      left: "3. COMPRAS RECICLAGEM",
      right: `R$ ${formatBrl(cashHealth.collabSpentTotal)}`,
      detail: `Pago portão: R$ ${formatBrl(cashHealth.cashPaidOut)} | Caderninho: R$ ${formatBrl(cashHealth.collabCaderninhoAdded)}`,
      bold: true
    },
    {
      left: "4. LUCRO REAL CICLO",
      right: `${cashHealth.realNetProfit >= 0 ? "+" : ""}R$ ${formatBrl(cashHealth.realNetProfit)}`,
      detail: `Retorno R$ ${formatBrl(cashHealth.resaleCashReturned)} - Compras R$ ${formatBrl(cashHealth.collabSpentTotal)}`,
      bold: true
    },
    {
      left: "5. RETIRADAS / SANGRIAS",
      right: `-R$ ${formatBrl(cashHealth.sangriasFiadoTotal)}`,
      detail:
        cashHealth.profitAfterWithdrawals >= 0
          ? `Sobra do lucro: +R$ ${formatBrl(cashHealth.profitAfterWithdrawals)}`
          : `Mordeu R$ ${formatBrl(Math.abs(cashHealth.profitAfterWithdrawals))} do capital!`,
      bold: true
    },
    {
      left: "6. RESERVA CADERNINHO",
      right: `-R$ ${formatBrl(cashHealth.livePendingCaderninhoDebt)}`,
      detail: "Dinheiro do colaborador (separe antes)",
      bold: true
    }
  ];

  cashHealth.cycleAdjustments.slice(0, 10).forEach((adj) => {
    lines.push({
      left: `${adj.kind === "suprimento" ? "+" : "-"} ${adj.description.toUpperCase().slice(0, 22)}`,
      right: `R$ ${formatBrl(adj.amount)}`,
      detail: `${adj.timestamp} (${adj.paymentMethod === "pix" ? "Pix" : "Dinheiro"})`,
      bold: false
    });
  });

  if (safeReinvest > 0) {
    lines.push({
      left: "VOLTAR P/ CAIXA AMANHA",
      right: `R$ ${formatBrl(safeReinvest)}`,
      detail:
        personalLeft >= 0
          ? `Sobra livre p/ voce hoje: R$ ${formatBrl(personalLeft)}`
          : `Faltam R$ ${formatBrl(Math.abs(personalLeft))} p/ completar meta`,
      bold: true
    });
  }

  return {
    title: "BALANCO DO CAIXA DO DIA",
    subtitle: "RAIO-X FERRO VELHO & RECICLAGEM",
    storeName: storeName || "FERRO VELHO & RECICLAGEM DW",
    storeCnpj,
    dateStr: new Date().toLocaleString("pt-BR"),
    ticketId: `BAL-${toLocalDateKey(new Date()).replace(/-/g, "")}`,
    collaboratorName: `CICLO DESDE ${startLabel}`,
    statusLabel: "BALANCO DE CAIXA",
    extraMeta: [
      `COMPRADO: ${formatWeightKgDetailed(cashHealth.boughtKg)} kg${cashHealth.boughtLiters > 0 ? ` + ${formatWeightKgDetailed(cashHealth.boughtLiters)} L` : ""}`,
      `ESTOQUE PATIO: R$ ${formatBrl(cashHealth.yardStockResaleValue)}`
    ],
    lines,
    summaryLines: [
      {
        label: "LUCRO REAL RECICLAGEM:",
        value: `${cashHealth.realNetProfit >= 0 ? "+" : ""}R$ ${formatBrl(cashHealth.realNetProfit)}`,
        bold: true
      },
      {
        label: "RETIRADAS / SANGRIAS:",
        value: `-R$ ${formatBrl(cashHealth.sangriasFiadoTotal)}`,
        bold: true
      },
      {
        label: "RESERVA CADERNINHO:",
        value: `-R$ ${formatBrl(cashHealth.livePendingCaderninhoDebt)}`,
        bold: true
      },
      {
        label: "DINHEIRO LIVRE GAVETA:",
        value: `R$ ${formatBrl(cashHealth.cashFreeAfterDebt)}`,
        big: true,
        bold: true
      }
    ],
    footerNote: "Balanco financeiro do caixa — Ferro Velho DW",
    copies: 1
  };
}

export function buildCycleClosureReceiptPayload({
  closure,
  storeName,
  storeCnpj
}: {
  closure: RecyclingCashCycleClosure;
  storeName: string;
  storeCnpj?: string;
}): ThermalCanvasReceiptPayload {
  const profitAfterDraw = Number((closure.realNetProfit - (closure.sangriasFiadoTotal || 0)).toFixed(2));
  const lines: ThermalCanvasReceiptPayload["lines"] = [
    {
      left: "ABERTURA DO CAIXA",
      right: `R$ ${formatBrl(closure.openingFloat)}`,
      bold: true
    },
    ...((closure.suprimentosTotal || 0) > 0
      ? [{ left: "SUPRIMENTOS (+)", right: `+R$ ${formatBrl(closure.suprimentosTotal || 0)}`, bold: true }]
      : []),
    {
      left: "RETORNO DAS REVENDAS",
      right: `+R$ ${formatBrl(closure.resaleCashReturned)}`,
      detail: `${formatWeightKgDetailed(closure.soldKg)} kg${closure.soldLiters > 0 ? ` + ${formatWeightKgDetailed(closure.soldLiters)} L` : ""}`,
      bold: true
    },
    {
      left: "TOTAL COMPRADO",
      right: `R$ ${formatBrl(closure.collabSpentTotal)}`,
      detail: `Pago na hora/acertos: R$ ${formatBrl(closure.cashPaidOut)}`,
      bold: true
    },
    ...((closure.sangriasFiadoTotal || 0) > 0
      ? [
          {
            left: "RETIRADAS / SANGRIAS",
            right: `-R$ ${formatBrl(closure.sangriasFiadoTotal || 0)}`,
            detail: `Lucro após retiradas: ${profitAfterDraw >= 0 ? "+" : ""}R$ ${formatBrl(profitAfterDraw)}`,
            bold: true
          }
        ]
      : []),
    {
      left: "RESERVA CADERNINHO",
      right: `-R$ ${formatBrl(closure.pendingDebtReserved)}`,
      detail: "Saldo pendente separado",
      bold: true
    }
  ];

  return {
    title: "FECHAMENTO DE CAIXA",
    subtitle: "CICLO ENCERRADO — FERRO VELHO",
    storeName: storeName || "FERRO VELHO & RECICLAGEM DW",
    storeCnpj,
    dateStr: closure.closedAtLabel,
    ticketId: closure.id.slice(-8).toUpperCase(),
    collaboratorName: "FECHAMENTO DO DIA",
    statusLabel: "CAIXA FECHADO",
    extraMeta: closure.notes ? [`OBS: ${closure.notes}`] : undefined,
    lines,
    summaryLines: [
      {
        label: "LUCRO REAL CICLO:",
        value: `${closure.realNetProfit >= 0 ? "+" : ""}R$ ${formatBrl(closure.realNetProfit)}`,
        bold: true
      },
      {
        label: "LIVRE P/ RECOMECAR:",
        value: `R$ ${formatBrl(closure.cashFreeAfterDebt)}`,
        big: true,
        bold: true
      }
    ],
    footerNote: "Comprovante de Fechamento de Caixa — Ferro Velho DW",
    copies: 1
  };
}

export interface FerroVelhoPeriodBucket {
  label: string;
  entriesCount: number;
  salesCount: number;
  boughtKg: number;
  boughtLiters: number;
  soldKg: number;
  soldLiters: number;
  exactCompras: number;
  roundingLoss: number;
  investedCompras: number;
  paidImmediate: number;
  caderninhoAdded: number;
  resaleRevenue: number;
  grossProfitBeforeRounding: number;
  realNetProfit: number;
  own100Value: number;
}

export interface FerroVelhoPdvOverview {
  hoje: FerroVelhoPeriodBucket;
  semana: FerroVelhoPeriodBucket;
  mes: FerroVelhoPeriodBucket;
  yard: {
    stockKg: number;
    stockLiters: number;
    glassUnits: number;
    glassKg: number;
    investedPatioCost: number;
    expectedPatioResale: number;
    expectedPatioGrossProfit: number;
  };
  pendingCaderninhoDebt: number;
  cycleHealth: CashCycleHealthSummary;
}

function safeReadLocalJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === "undefined" || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function computeFerroVelhoPdvOverview(now: Date = new Date()): FerroVelhoPdvOverview {
  const purchaseHistory = safeReadLocalJson<ReportPurchaseTicket[]>("pdv_dw_purchase_tickets_v3", []);
  const scrapSalesHistory = safeReadLocalJson<ReportScrapSaleRecord[]>("pdv_dw_scrap_sales_v1", []);
  const paymentHistory = safeReadLocalJson<ReportPaymentReceipt[]>("pdv_dw_collaborator_payments_v3", []);
  const truckShipments = safeReadLocalJson<ReportTruckShipment[]>("pdv_dw_truck_shipments_v3", []);
  const otherScrapMaterials = safeReadLocalJson<ReportScrapMaterialItem[]>("pdv_dw_other_scrap_materials_v1", []);
  const catalog = safeReadLocalJson<ReportBottleCatalogItem[]>("pdv_dw_glass_catalog_v10", []);
  const collaborators = safeReadLocalJson<{ id: string; isFounder?: boolean; balancePending: number }[]>(
    "pdv_dw_collaborators_accounts_v3",
    []
  );
  const cashAdjustments = safeReadLocalJson<RecyclingCashAdjustment[]>("pdv_dw_recycling_cash_adjustments_v1", []);

  let sellPricePerTon = 150;
  try {
    const p = Number(window.localStorage.getItem("pdv_dw_sell_price_per_ton"));
    if (Number.isFinite(p) && p >= 50) sellPricePerTon = p;
  } catch {}
  const sellPricePerKg = Number((sellPricePerTon / 1000).toFixed(4));

  let openingFloat = 0;
  try {
    const f = Number(window.localStorage.getItem("pdv_dw_recycling_opening_float_v1"));
    if (Number.isFinite(f) && f >= 0) openingFloat = f;
  } catch {}

  let cycleStartedAtIso = getDefaultCycleStartIso(now);
  try {
    const s = window.localStorage.getItem("pdv_dw_recycling_cycle_start_v1");
    if (s && s.trim()) cycleStartedAtIso = s;
  } catch {}

  const buildBucket = (period: ReportPeriodFilter, label: string): FerroVelhoPeriodBucket => {
    const rep = computeRecyclingPeriodReport({
      purchaseHistory,
      scrapSalesHistory,
      paymentHistory,
      truckShipments,
      catalog,
      otherScrapMaterials,
      period,
      customDateKey: "",
      sectorFilter: "todos",
      sellPricePerKg,
      now
    });

    // Lucro real realizado nas baixas já descontando o que se perdeu arredondando no período
    const realizedNet = Number((rep.soldTotalProfit - rep.roundingLossTotal).toFixed(2));
    const realizedGrossBeforeRound = Number(rep.soldTotalProfit.toFixed(2));

    return {
      label,
      entriesCount: rep.entriesCount,
      salesCount: rep.salesCount,
      boughtKg: rep.totalEnteredKg,
      boughtLiters: rep.enteredLiters,
      soldKg: rep.soldTotalKg,
      soldLiters: rep.soldLiters,
      exactCompras: rep.exactCollabSpentBeforeRounding,
      roundingLoss: rep.roundingLossTotal,
      investedCompras: rep.collabSpentTotal,
      paidImmediate: rep.collabPaidImmediate,
      caderninhoAdded: rep.collabAddedCaderninho,
      resaleRevenue: rep.soldTotalRevenue,
      grossProfitBeforeRounding: realizedGrossBeforeRound,
      realNetProfit: realizedNet,
      own100Value: rep.own100PercentValue
    };
  };

  const hoje = buildBucket("hoje", "Hoje");
  const semana = buildBucket("7dias", "7 Dias");
  const mes = buildBucket("mes", "Mês");

  let stockKg = 0;
  let stockLiters = 0;
  let investedPatioCost = 0;
  let expectedScrapResale = 0;

  otherScrapMaterials.forEach((m) => {
    const qty = roundWeightKg(Number(m.stockKg) || 0);
    if (qty <= 0) return;
    if (resolveScrapMaterialUnit(m) === "L") stockLiters = roundWeightKg(stockLiters + qty);
    else stockKg = roundWeightKg(stockKg + qty);
    investedPatioCost = roundCurrencyBrl(investedPatioCost + qty * Math.max(0, Number(m.buyPricePerKg) || 0));
    expectedScrapResale = roundCurrencyBrl(expectedScrapResale + qty * Math.max(0, Number(m.sellPricePerKg) || 0));
  });

  let glassUnits = 0;
  let glassKg = 0;
  let glassBuyCost = 0;
  catalog.forEach((b) => {
    const un = Math.max(0, Math.round(Number(b.stockUnits) || 0));
    if (un <= 0) return;
    glassUnits += un;
    const kg = (un * Math.max(0, Number(b.unitWeightGrams) || 0)) / 1000;
    glassKg = roundWeightKg(glassKg + kg);
    glassBuyCost = roundCurrencyBrl(glassBuyCost + un * Math.max(0, Number(b.buyPricePerUnit) || 0));
  });
  const glassResale = roundCurrencyBrl(glassKg * sellPricePerKg);

  const totalPatioCost = roundCurrencyBrl(investedPatioCost + glassBuyCost);
  const expectedPatioResale = roundCurrencyBrl(expectedScrapResale + glassResale);
  const expectedPatioGrossProfit = Number((expectedPatioResale - totalPatioCost).toFixed(2));

  const pendingCaderninhoDebt = roundCurrencyBrl(
    collaborators
      .filter((c) => !c.isFounder)
      .reduce((s, c) => s + Math.max(0, roundCurrencyBrl(Number(c.balancePending) || 0)), 0)
  );

  const cycleHealth = computeCashCycleHealth({
    openingFloat,
    cycleStartedAtIso,
    purchaseHistory,
    paymentHistory,
    scrapSalesHistory,
    truckShipments,
    collaborators,
    otherScrapMaterials,
    catalog,
    sellPricePerKg,
    cashAdjustments
  });

  return {
    hoje,
    semana,
    mes,
    yard: {
      stockKg: roundWeightKg(stockKg + glassKg),
      stockLiters,
      glassUnits,
      glassKg,
      investedPatioCost: totalPatioCost,
      expectedPatioResale,
      expectedPatioGrossProfit
    },
    pendingCaderninhoDebt,
    cycleHealth
  };
}

export interface BagsProofLineInput {
  materialName: string;
  emoji: string;
  unit: string;
  grossKg: number;
  bagsCount: number;
  tareKg: number;
  netKg: number;
  buyPricePerKg: number;
  sellPricePerKg: number;
  buyCostTotal: number;
  expectedReceiveTotal: number;
}

export function buildBagsScaleProofPayload({
  buyerName,
  storeName,
  storeCnpj,
  lines,
  roundingLoss = 0
}: {
  buyerName: string;
  storeName: string;
  storeCnpj?: string;
  lines: BagsProofLineInput[];
  roundingLoss?: number;
}): ThermalCanvasReceiptPayload {
  let totalGross = 0;
  let totalTare = 0;
  let totalNet = 0;
  let totalBuyCost = 0;
  let totalReceive = 0;
  let totalBags = 0;

  const receiptLines: ThermalCanvasReceiptPayload["lines"] = lines.map((ln) => {
    totalGross = roundWeightKg(totalGross + ln.grossKg);
    totalTare = roundWeightKg(totalTare + ln.tareKg);
    totalNet = roundWeightKg(totalNet + ln.netKg);
    totalBuyCost = roundCurrencyBrl(totalBuyCost + ln.buyCostTotal);
    totalReceive = roundCurrencyBrl(totalReceive + ln.expectedReceiveTotal);
    totalBags += ln.bagsCount;

    const lineProfit = Number((ln.expectedReceiveTotal - ln.buyCostTotal).toFixed(2));
    return {
      left: `${ln.materialName.toUpperCase().slice(0, 22)}`,
      right: `R$ ${formatBrl(ln.expectedReceiveTotal)}`,
      detail: `Bruto ${formatWeightKgDetailed(ln.grossKg)}${ln.unit} - Tara ${formatWeightKgDetailed(ln.tareKg)}${ln.unit} (${ln.bagsCount} bag) = LIQ ${formatWeightKgDetailed(ln.netKg)}${ln.unit} x R$ ${formatBrl(ln.sellPricePerKg)} | Pago: R$ ${formatBrl(ln.buyCostTotal)} | Lucro: +R$ ${formatBrl(lineProfit)}`,
      bold: true
    };
  });

  const grossProfit = Number((totalReceive - totalBuyCost).toFixed(2));
  const netProfit = Number((grossProfit - Math.max(0, roundingLoss)).toFixed(2));

  return {
    title: "PROVA DE BALANCA & TARA",
    subtitle: `CONFERENCIA ANTES DE REVENDER (${buyerName.toUpperCase()})`,
    storeName: storeName || "FERRO VELHO & RECICLAGEM DW",
    storeCnpj,
    dateStr: new Date().toLocaleString("pt-BR"),
    ticketId: `BAL-${toLocalDateKey(new Date()).replace(/-/g, "")}`,
    collaboratorName: `DESTINO: ${buyerName.toUpperCase()}`,
    statusLabel: "PROVA DE PESO & TARA",
    extraMeta: [
      `BRUTO MINHA BALANCA: ${formatWeightKgDetailed(totalGross)} KG (${totalBags} BAGS)`,
      `DESCONTO TARA BAGS: -${formatWeightKgDetailed(totalTare)} KG`,
      `PESO LIQUIDO REAL: ${formatWeightKgDetailed(totalNet)} KG`
    ],
    lines: receiptLines,
    summaryLines: [
      { label: "PESO BRUTO BALANCA:", value: `${formatWeightKgDetailed(totalGross)} KG`, bold: false },
      { label: "(-) TARA DAS BAGS:", value: `-${formatWeightKgDetailed(totalTare)} KG`, bold: false },
      { label: "(=) PESO LIQUIDO:", value: `${formatWeightKgDetailed(totalNet)} KG`, bold: true },
      { label: "QUANTO PAGUEI PORTAO:", value: `R$ ${formatBrl(totalBuyCost)}`, bold: false },
      { label: "LUCRO BRUTO PREVISTO:", value: `+R$ ${formatBrl(grossProfit)}`, bold: true },
      ...(roundingLoss > 0
        ? [
            { label: "(-) ARREDONDAMENTOS:", value: `-R$ ${formatBrl(roundingLoss)}`, bold: false },
            { label: "LUCRO LIQUIDO REAL:", value: `+R$ ${formatBrl(netProfit)}`, bold: true }
          ]
        : []),
      { label: "TOTAL A RECEBER LA:", value: `R$ ${formatBrl(totalReceive)}`, big: true, bold: true }
    ],
    footerNote: "Prova de pesagem propria — Nao aceite erros na balanca!",
    copies: 1
  };
}

export function buildDetailedShiftAuditPayload({
  report,
  cashHealth,
  storeName,
  storeCnpj
}: {
  report: ComputedRecyclingReport;
  cashHealth?: CashCycleHealthSummary;
  storeName: string;
  storeCnpj?: string;
}): ThermalCanvasReceiptPayload {
  const lines: ThermalCanvasReceiptPayload["lines"] = [];

  report.collaboratorAuditRows.forEach((c) => {
    lines.push({
      left: `${c.isFounder ? "PROPRIA" : "COLAB"}: ${c.name.toUpperCase().slice(0, 20)}`,
      right: c.isFounder ? "R$ 0,00" : `R$ ${formatBrl(c.couponTotal)}`,
      detail: c.isFounder
        ? `${c.ticketsCount}x coleta(s) | ${formatWeightKgDetailed(c.weightKg)}kg | 100% seu`
        : `${c.ticketsCount}x | ${formatWeightKgDetailed(c.weightKg)}kg | Din R$ ${formatBrl(c.paidCash)} | Pix R$ ${formatBrl(c.paidPix)}${c.addedCaderninho > 0 ? ` | Cad R$ ${formatBrl(c.addedCaderninho)}` : ""}`,
      bold: true
    });

    c.tickets.forEach((tk, idx) => {
      const itemsLine = tk.detailedItems
        .map(
          (di) =>
            `${formatWeightKgDetailed(di.weightKg)}${di.unitLabel} ${di.name.slice(0, 14)}${di.unitPrice > 0 ? ` x R$${formatBrl(di.unitPrice)}` : ""} = R$${formatBrl(di.exactCost)}`
        )
        .join(" | ");
      lines.push({
        left: `  Cupom #${idx + 1} (${formatWeightKgDetailed(tk.weightKg)}kg)`,
        right: c.isFounder ? `Est R$${formatBrl(tk.subtotal)}` : `R$ ${formatBrl(tk.couponTotal)}`,
        detail: `${itemsLine}${!c.isFounder ? ` || Balanca: R$${formatBrl(tk.subtotal)}${tk.roundingLoss > 0 ? ` + Arred: R$${formatBrl(tk.roundingLoss)}` : ""} | ${tk.methodLabel}` : ""}`,
        bold: false
      });
    });
  });

  if (lines.length === 0) {
    lines.push({
      left: "SEM COMPRAS NO PERIODO",
      right: "R$ 0,00",
      detail: "Lance compras ou coletas para gerar a auditoria detalhada",
      bold: false
    });
  }

  const paid = report.paidPurchasesOnly;
  const own = report.ownDonationsOnly;
  const combinedResale = roundCurrencyBrl(paid.projectedResaleValue + own.projectedResaleValue);
  const combinedNetProfit = roundCurrencyBrl(
    paid.projectedRealNetProfitAfterRounding + own.projectedResaleValue
  );

  return {
    title: "AUDITORIA DE COMPRAS & CAIXA",
    subtitle: `DETALHADO POR CUPOM — ${report.periodLabel.toUpperCase()}`,
    storeName: storeName || "FERRO VELHO & RECICLAGEM DW",
    storeCnpj,
    dateStr: new Date().toLocaleString("pt-BR"),
    ticketId: `AUD-${report.todayKey.replace(/-/g, "")}`,
    collaboratorName: `CONFERENCIA TURNO (${report.collaboratorAuditRows.length} PESSOAS)`,
    statusLabel: "AUDITORIA DETALHADA",
    extraMeta: [
      `COMPRAS: ${paid.count} CUPONS (${formatWeightKgDetailed(paid.weightKg)} KG)`,
      `DINHEIRO: R$ ${formatBrl(paid.paidCashImmediate)} | PIX: R$ ${formatBrl(paid.paidPixImmediate)}`,
      ...(paid.caderninhoAdded > 0 ? [`CADERNINHO: R$ ${formatBrl(paid.caderninhoAdded)}`] : []),
      ...(cashHealth
        ? [`ABERTURA CAIXA: R$ ${formatBrl(cashHealth.openingFloat)} | GAVETA ESPERADA: R$ ${formatBrl(cashHealth.expectedPhysicalDrawerCash)}`]
        : [])
    ],
    lines,
    summaryLines: [
      { label: "INVEST. EXATO BALANCA:", value: `R$ ${formatBrl(paid.exactSubtotal)}`, bold: false },
      { label: "(+) ARREDONDADO / ACRES:", value: `+R$ ${formatBrl(paid.roundingLoss)}`, bold: false },
      { label: "(=) TOTAL PAGO DINHEIRO:", value: `R$ ${formatBrl(paid.paidCashImmediate)}`, bold: true },
      { label: "(=) TOTAL PAGO PIX:", value: `R$ ${formatBrl(paid.paidPixImmediate)}`, bold: true },
      ...(paid.caderninhoAdded > 0
        ? [{ label: "FICOU CADERNINHO:", value: `R$ ${formatBrl(paid.caderninhoAdded)}`, bold: false }]
        : []),
      { label: "PREVISTO REVENDA PATIO:", value: `R$ ${formatBrl(combinedResale)}`, bold: true },
      { label: "LUCRO BRUTO (S/ ARRED.):", value: `${paid.projectedGrossProfitBeforeRounding >= 0 ? "+" : ""}R$ ${formatBrl(paid.projectedGrossProfitBeforeRounding)}`, bold: true },
      { label: "LUCRO LIQUIDO REAL:", value: `${combinedNetProfit >= 0 ? "+" : ""}R$ ${formatBrl(combinedNetProfit)}`, big: true, bold: true },
      ...(cashHealth
        ? [
            {
              label: "ESPERADO NA GAVETA:",
              value: `R$ ${formatBrl(cashHealth.expectedPhysicalDrawerCash)}`,
              big: true,
              bold: true
            }
          ]
        : [])
    ],
    footerNote: "Auditoria completa — Conferencia de cupons, arredondamento e caixa",
    copies: 1
  };
}

export function buildDetailedShiftAuditWhatsAppText({
  report,
  cashHealth
}: {
  report: ComputedRecyclingReport;
  cashHealth?: CashCycleHealthSummary;
}): string {
  const paid = report.paidPurchasesOnly;
  const own = report.ownDonationsOnly;
  const combinedResale = roundCurrencyBrl(paid.projectedResaleValue + own.projectedResaleValue);
  const combinedNetProfit = roundCurrencyBrl(
    paid.projectedRealNetProfitAfterRounding + own.projectedResaleValue
  );

  const lines: string[] = [
    `🧾 *AUDITORIA DETALHADA DE COMPRAS & CAIXA*`,
    `Período: *${report.periodLabel}*`,
    ``
  ];

  report.collaboratorAuditRows.forEach((c) => {
    lines.push(
      `👤 *${c.name}* (${c.ticketsCount}x · ${formatWeightKgDetailed(c.weightKg)} kg)`
    );
    c.tickets.forEach((tk, idx) => {
      lines.push(`  • *Cupom #${idx + 1}* (${tk.timestamp}) — Peso: *${formatWeightKgDetailed(tk.weightKg)} kg*`);
      tk.detailedItems.forEach((di) => {
        lines.push(
          `    - ${formatWeightKgDetailed(di.weightKg)} ${di.unitLabel} ${di.name}${di.unitPrice > 0 ? ` × R$ ${formatBrl(di.unitPrice)}/${di.unitLabel}` : ""} = *R$ ${formatBrl(di.exactCost)}*`
        );
      });
      if (c.isFounder) {
        lines.push(`    -> Coleta Própria (100% seu) · Previsto: R$ ${formatBrl(tk.subtotal)}`);
      } else {
        lines.push(
          `    -> Exato balança: R$ ${formatBrl(tk.subtotal)}${tk.roundingLoss > 0 ? ` + Acréscimo/Arredond.: *R$ ${formatBrl(tk.roundingLoss)}*` : ""} = *R$ ${formatBrl(tk.couponTotal)}* (${tk.methodLabel})`
        );
      }
    });
    lines.push(``);
  });

  lines.push(
    `📊 *RESUMO DO TURNO (INVESTIMENTOS, BRUTO & LÍQUIDO):*`,
    `• Peso Comprado (Caixa): *${formatWeightKgDetailed(paid.weightKg)} kg*${own.weightKg > 0 ? ` + Própria *${formatWeightKgDetailed(own.weightKg)} kg*` : ""}`,
    `• Exato da Balança (s/ arredondar): *R$ ${formatBrl(paid.exactSubtotal)}*`,
    `• Perda / Acréscimo Arredondado: *+R$ ${formatBrl(paid.roundingLoss)}*`,
    `• Total Investido nas Compras: *R$ ${formatBrl(paid.totalPaidOut)}*`,
    `  - Pago em Dinheiro: *R$ ${formatBrl(paid.paidCashImmediate)}*`,
    `  - Pago em Pix: *R$ ${formatBrl(paid.paidPixImmediate)}*`,
    ...(paid.caderninhoAdded > 0 ? [`  - Caderninho (A pagar): *R$ ${formatBrl(paid.caderninhoAdded)}*`] : []),
    `• Previsto Revenda no Ferro Velho: *R$ ${formatBrl(combinedResale)}*`,
    `• Lucro BRUTO (compras s/ arredondar): *${paid.projectedGrossProfitBeforeRounding >= 0 ? "+" : ""}R$ ${formatBrl(paid.projectedGrossProfitBeforeRounding)}*`,
    `• Lucro LÍQUIDO REAL (c/ arredondamento + própria): *${combinedNetProfit >= 0 ? "+" : ""}R$ ${formatBrl(combinedNetProfit)}*`
  );

  if (cashHealth) {
    lines.push(
      ``,
      `💵 *CONFERÊNCIA DA GAVETA (CAIXA):*`,
      `• Abriu Caixa com: R$ ${formatBrl(cashHealth.openingFloat)}`,
      ...(cashHealth.suprimentosTotal > 0 ? [`• Suprimentos (+): +R$ ${formatBrl(cashHealth.suprimentosTotal)}`] : []),
      ...(cashHealth.sangriasFiadoTotal > 0 ? [`• Sangrias (−): −R$ ${formatBrl(cashHealth.sangriasFiadoTotal)}`] : []),
      `• Esperado em Dinheiro Físico na Gaveta: *R$ ${formatBrl(cashHealth.expectedPhysicalDrawerCash)}*`
    );
  }

  return lines.join("\n");
}




