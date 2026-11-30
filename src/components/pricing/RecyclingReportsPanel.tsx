import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Download,
  Lock,
  MinusCircle,
  Package,
  PlusCircle,
  Printer,
  RotateCcw,
  Share2,
  Shirt,
  TrendingUp,
  Truck,
  Wallet,
  X
} from "lucide-react";
import { formatBrl, formatWeightKgDetailed, roundCurrencyBrl, roundWeightKg } from "../../utils/scrapHardwareHelper";
import {
  buildCashBalanceReceiptPayload,
  buildCycleClosureReceiptPayload,
  buildCycleClosureWhatsAppText,
  buildDailyReportReceiptPayload,
  buildDailyReportWhatsAppText,
  buildDetailedShiftAuditPayload,
  buildDetailedShiftAuditWhatsAppText,
  computeCashCycleHealth,
  computeRecyclingPeriodReport,
  formatDateKeyToPtBr,
  getDefaultCycleStartIso,
  RecyclingCashAdjustment,
  RecyclingCashCycleClosure,
  ReportBottleCatalogItem,
  ReportPaymentReceipt,
  ReportPeriodFilter,
  ReportPurchaseTicket,
  ReportScrapMaterialItem,
  ReportScrapSaleRecord,
  ReportSectorFilter,
  ReportTruckShipment,
  ScrapBuyerProfile,
  toLocalDateKey
} from "../../utils/scrapReportsHelper";
import { ThermalCanvasReceiptPayload } from "../../utils/thermalPrinterHelper";
import { ScrapBuyersCompareCard } from "./ScrapBuyersCompareCard";

interface RecyclingReportsPanelProps {
  purchaseHistory: ReportPurchaseTicket[];
  scrapSalesHistory: ReportScrapSaleRecord[];
  paymentHistory: ReportPaymentReceipt[];
  truckShipments: ReportTruckShipment[];
  catalog: ReportBottleCatalogItem[];
  otherScrapMaterials: ReportScrapMaterialItem[];
  collaborators: { id: string; isFounder?: boolean; balancePending: number }[];
  scrapBuyers: ScrapBuyerProfile[];
  cashCycleOpeningFloat: number;
  cashCycleStartedAtIso: string;
  cashCycleClosings: RecyclingCashCycleClosure[];
  cashAdjustments: RecyclingCashAdjustment[];
  sellPricePerKg: number;
  storeName: string;
  storeCnpj?: string;
  isGeneratingFunPrint: boolean;
  onSaveScrapBuyers: (nextBuyers: ScrapBuyerProfile[]) => void;
  onUpdateOpeningFloat: (nextFloat: number) => void;
  onAddCashAdjustment: (adj: {
    kind: "suprimento" | "sangria_fiado";
    amount: number;
    description: string;
    paymentMethod: "dinheiro" | "pix";
  }) => void;
  onRemoveCashAdjustment: (adjId: string) => void;
  onCloseCashCycle: (closure: RecyclingCashCycleClosure, nextOpeningFloat: number) => void;
  onOpenCarrocinhaBatchSaleModal: (buyerId?: string) => void;
  onOpenSingleScrapSaleModal: (materialId: string) => void;
  onOpenGlassDispatchModal: () => void;
  onPrintReport57mm: (payload: ThermalCanvasReceiptPayload) => void;
  onDownloadReportPng: (payload: ThermalCanvasReceiptPayload, dateTag: string) => void;
  onShareFunPrint57mm: (payload: ThermalCanvasReceiptPayload, dateTag: string) => void;
  onShareReportWhatsApp: (text: string) => void;
  onFixTicketAsPaid?: (ticketId: string, method: "dinheiro" | "pix") => void;
  onOpenZeroYardModal?: () => void;
  onRestartBiCycleKeepStock?: () => void;
}

export const RecyclingReportsPanel: React.FC<RecyclingReportsPanelProps> = ({
  purchaseHistory,
  scrapSalesHistory,
  paymentHistory,
  truckShipments,
  catalog,
  otherScrapMaterials,
  collaborators,
  scrapBuyers,
  cashCycleOpeningFloat,
  cashCycleStartedAtIso,
  cashCycleClosings,
  cashAdjustments,
  sellPricePerKg,
  storeName,
  storeCnpj,
  isGeneratingFunPrint,
  onSaveScrapBuyers,
  onUpdateOpeningFloat,
  onAddCashAdjustment,
  onRemoveCashAdjustment,
  onCloseCashCycle,
  onOpenCarrocinhaBatchSaleModal,
  onOpenSingleScrapSaleModal,
  onOpenGlassDispatchModal,
  onPrintReport57mm,
  onDownloadReportPng,
  onShareFunPrint57mm,
  onShareReportWhatsApp,
  onFixTicketAsPaid,
  onOpenZeroYardModal,
  onRestartBiCycleKeepStock
}) => {
  const [period, setPeriod] = useState<ReportPeriodFilter>("hoje");
  const [customDateKey, setCustomDateKey] = useState<string>(() => toLocalDateKey(new Date()));
  const [sectorFilter, setSectorFilter] = useState<ReportSectorFilter>("todos");
  const [onlyCurrentCycleScope, setOnlyCurrentCycleScope] = useState<boolean>(() => {
    const startMs = Date.parse(cashCycleStartedAtIso);
    const defaultDayMs = Date.parse(getDefaultCycleStartIso());
    return (
      cashCycleClosings.length > 0 ||
      (Number.isFinite(startMs) && Number.isFinite(defaultDayMs) && startMs > defaultDayMs + 60000)
    );
  });
  const [showRestartBiConfirm, setShowRestartBiConfirm] = useState<boolean>(false);
  const [timelineKindFilter, setTimelineKindFilter] = useState<
    "todos" | "entradas" | "vendas" | "acertos"
  >("todos");
  const [openingDraft, setOpeningDraft] = useState<string>(() =>
    cashCycleOpeningFloat > 0 ? String(cashCycleOpeningFloat).replace(".", ",") : "0,00"
  );
  const [showCloseCycleConfirm, setShowCloseCycleConfirm] = useState<boolean>(false);
  const [nextFloatAfterCloseInput, setNextFloatAfterCloseInput] = useState<string>("");
  const [closureNotesInput, setClosureNotesInput] = useState<string>("");
  const [showClosedCyclesList, setShowClosedCyclesList] = useState<boolean>(false);
  const [adjKindDraft, setAdjKindDraft] = useState<"suprimento" | "sangria_fiado" | null>(null);
  const [adjAmountInput, setAdjAmountInput] = useState<string>("");
  const [adjDescInput, setAdjDescInput] = useState<string>("");
  const [adjMethod, setAdjMethod] = useState<"dinheiro" | "pix">("dinheiro");
  const [showCashGuide, setShowCashGuide] = useState<boolean>(false);
  const [reinvestGoalDraft, setReinvestGoalDraft] = useState<string>("20,00");
  const [showDrawerCounter, setShowDrawerCounter] = useState<boolean>(false);
  const [expandedAuditCollabKey, setExpandedAuditCollabKey] = useState<string | null>(null);
  const [expandAllAuditCollabs, setExpandAllAuditCollabs] = useState<boolean>(true);
  const [drawerDenomCounts, setDrawerDenomCounts] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem("pdv_dw_cash_drawer_counts_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch {}
    return {};
  });

  const CASH_DENOMINATIONS: { key: string; label: string; value: number; isCoin?: boolean }[] = [
    { key: "100", label: "R$ 100", value: 100 },
    { key: "50", label: "R$ 50", value: 50 },
    { key: "20", label: "R$ 20", value: 20 },
    { key: "10", label: "R$ 10", value: 10 },
    { key: "5", label: "R$ 5", value: 5 },
    { key: "2", label: "R$ 2", value: 2 },
    { key: "1", label: "R$ 1,00", value: 1, isCoin: true },
    { key: "0.50", label: "50 cent", value: 0.5, isCoin: true },
    { key: "0.25", label: "25 cent", value: 0.25, isCoin: true },
    { key: "0.10", label: "10 cent", value: 0.1, isCoin: true },
    { key: "0.05", label: "5 cent", value: 0.05, isCoin: true }
  ];

  const updateDenomCount = (key: string, nextQty: number) => {
    const cleanQty = Math.max(0, Math.round(nextQty));
    setDrawerDenomCounts((prev) => {
      const next = { ...prev, [key]: cleanQty };
      try {
        localStorage.setItem("pdv_dw_cash_drawer_counts_v1", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const resetDenomCounts = () => {
    setDrawerDenomCounts({});
    try {
      localStorage.removeItem("pdv_dw_cash_drawer_counts_v1");
    } catch {}
  };

  const countedPhysicalDrawerTotal = useMemo(() => {
    let sum = 0;
    CASH_DENOMINATIONS.forEach((d) => {
      const qty = Math.max(0, Number(drawerDenomCounts[d.key]) || 0);
      sum += qty * d.value;
    });
    return roundCurrencyBrl(sum);
  }, [drawerDenomCounts]);

  const report = useMemo(
    () =>
      computeRecyclingPeriodReport({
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
        minTimestampIso: onlyCurrentCycleScope ? cashCycleStartedAtIso : undefined
      }),
    [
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
      onlyCurrentCycleScope,
      cashCycleStartedAtIso
    ]
  );

  const filteredTimeline = useMemo(() => {
    if (timelineKindFilter === "todos") return report.timeline;
    if (timelineKindFilter === "entradas") {
      return report.timeline.filter(
        (ev) => ev.kind === "entrada_compra" || ev.kind === "entrada_propria"
      );
    }
    if (timelineKindFilter === "vendas") {
      return report.timeline.filter((ev) => ev.kind === "venda_baixa");
    }
    return report.timeline.filter((ev) => ev.kind === "acerto_caderninho");
  }, [report.timeline, timelineKindFilter]);

  const handleBuildPayload = (): ThermalCanvasReceiptPayload =>
    buildDailyReportReceiptPayload({
      report,
      cashHealth,
      storeName,
      storeCnpj
    });

  const handleBuildCashBalancePayload = (): ThermalCanvasReceiptPayload =>
    buildCashBalanceReceiptPayload({
      cashHealth,
      reinvestGoal: roundCurrencyBrl(parseFloat(reinvestGoalDraft.replace(",", ".")) || 0),
      storeName,
      storeCnpj
    });

  const dateTagForFile =
    period === "data_especifica"
      ? customDateKey
      : period === "hoje"
      ? report.todayKey
      : period;

  const cashHealth = useMemo(
    () =>
      computeCashCycleHealth({
        openingFloat: cashCycleOpeningFloat,
        cycleStartedAtIso: cashCycleStartedAtIso,
        purchaseHistory,
        paymentHistory,
        scrapSalesHistory,
        truckShipments,
        collaborators,
        otherScrapMaterials,
        catalog,
        sellPricePerKg,
        cashAdjustments
      }),
    [
      cashCycleOpeningFloat,
      cashCycleStartedAtIso,
      purchaseHistory,
      paymentHistory,
      scrapSalesHistory,
      truckShipments,
      collaborators,
      otherScrapMaterials,
      catalog,
      sellPricePerKg,
      cashAdjustments
    ]
  );

  const cycleStartLabel = useMemo(() => {
    const ms = Date.parse(cashHealth.cycleStartedAtIso);
    return Number.isFinite(ms) ? new Date(ms).toLocaleString("pt-BR") : "Início do dia";
  }, [cashHealth.cycleStartedAtIso]);

  const handleOpenCloseCycleDrawer = () => {
    const suggestedNext = Math.max(0, roundCurrencyBrl(cashHealth.cashFreeAfterDebt));
    setNextFloatAfterCloseInput(suggestedNext.toFixed(2).replace(".", ","));
    setClosureNotesInput("");
    setShowCloseCycleConfirm(true);
  };

  const handleSubmitCashAdjustment = () => {
    if (!adjKindDraft) return;
    const val = Math.max(0, roundCurrencyBrl(parseFloat(adjAmountInput.replace(",", ".")) || 0));
    if (val <= 0) return;
    const desc =
      adjDescInput.trim() ||
      (adjKindDraft === "sangria_fiado"
        ? "Sangria / Fiado de boca pago na volta"
        : "Suprimento de troco colocado no caixa");
    onAddCashAdjustment({
      kind: adjKindDraft,
      amount: val,
      description: desc,
      paymentMethod: adjMethod
    });
    setAdjKindDraft(null);
    setAdjAmountInput("");
    setAdjDescInput("");
  };

  const handleConfirmCloseCycle = () => {
    const nextFloat = Math.max(
      0,
      roundCurrencyBrl(parseFloat(nextFloatAfterCloseInput.replace(",", ".")) || 0)
    );
    const now = new Date();
    const closure: RecyclingCashCycleClosure = {
      id: `cycle_close_${now.getTime()}`,
      closedAtIso: now.toISOString(),
      closedAtLabel: now.toLocaleString("pt-BR"),
      cycleStartedAtIso: cashHealth.cycleStartedAtIso,
      openingFloat: cashHealth.openingFloat,
      suprimentosTotal: cashHealth.suprimentosTotal,
      sangriasFiadoTotal: cashHealth.sangriasFiadoTotal,
      resaleCashReturned: cashHealth.resaleCashReturned,
      cashPaidOut: cashHealth.cashPaidOut,
      collabSpentTotal: cashHealth.collabSpentTotal,
      pendingDebtReserved: cashHealth.livePendingCaderninhoDebt,
      cashInDrawerBeforeDebt: cashHealth.cashInDrawerBeforeDebt,
      cashFreeAfterDebt: cashHealth.cashFreeAfterDebt,
      realNetProfit: cashHealth.realNetProfit,
      boughtKg: cashHealth.boughtKg,
      boughtLiters: cashHealth.boughtLiters,
      soldKg: cashHealth.soldKg,
      soldLiters: cashHealth.soldLiters,
      notes: closureNotesInput.trim() || undefined
    };
    onCloseCashCycle(closure, nextFloat);
    setOpeningDraft(nextFloat.toFixed(2).replace(".", ","));
    setShowCloseCycleConfirm(false);
    setShowClosedCyclesList(true);
  };

  return (
    <div className="space-y-5 text-left">
      {/* CABEÇALHO DO PAINEL DE RELATÓRIOS & BAIXA DIÁRIA DA CARROCINHA */}
      <div className="bg-slate-900 border border-emerald-500/35 rounded-3xl p-4 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-300 flex-wrap">
              <span>Relatórios &amp; Fechamento Diário</span>
              <span aria-hidden="true">·</span>
              <span className="text-cyan-300">{report.periodLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-400">Carrocinha Ambulante &amp; Pátio</span>
            </div>
            <h3 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>Entradas, Gastos, Baixas do Dia &amp; Lucros</span>
            </h3>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Acompanhe quanto entrou em kg e quantidades, o que você gastou pagando colaboradores, suas{" "}
              <strong className="text-amber-300">Coletas Próprias (100% lucro)</strong>, quanto tem hoje no estoque e dê{" "}
              <strong className="text-cyan-300">baixa das vendas diárias da carrocinha</strong> em um clique.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenCarrocinhaBatchSaleModal()}
              className="min-h-[48px] px-4 py-2.5 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 active:scale-[0.98] text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-cyan-500/20 flex items-center gap-2 cursor-pointer touch-manipulation whitespace-nowrap shrink-0"
            >
              <Truck className="w-4 h-4 shrink-0" />
              <span>Despachar Pátio (Bags / Re-pesagem)</span>
            </button>

            <button
              type="button"
              onClick={() => onPrintReport57mm(handleBuildPayload())}
              className="min-h-[44px] px-3.5 py-2 bg-slate-950 hover:bg-slate-800 text-white font-bold text-xs rounded-xl border border-white/15 flex items-center gap-1.5 cursor-pointer touch-manipulation whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4 text-emerald-400" />
              <span>Imprimir 57mm</span>
            </button>

            <button
              type="button"
              onClick={() => onDownloadReportPng(handleBuildPayload(), `relatorio_${dateTagForFile}`)}
              disabled={isGeneratingFunPrint}
              className="min-h-[44px] px-3.5 py-2 bg-slate-950 hover:bg-slate-800 text-cyan-300 font-bold text-xs rounded-xl border border-cyan-500/35 flex items-center gap-1.5 cursor-pointer touch-manipulation whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>🖼️ Foto Galeria (.JPG)</span>
            </button>

            <button
              type="button"
              onClick={() => onShareFunPrint57mm(handleBuildPayload(), `relatorio_${dateTagForFile}`)}
              disabled={isGeneratingFunPrint}
              className="min-h-[44px] px-3.5 py-2 bg-pink-500 hover:bg-pink-400 text-white font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer touch-manipulation whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <span>🐱 Fun Print</span>
            </button>

            <button
              type="button"
              onClick={() => onShareReportWhatsApp(buildDailyReportWhatsAppText(report))}
              className="min-h-[44px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer touch-manipulation whitespace-nowrap shrink-0"
            >
              <Share2 className="w-4 h-4" />
              <span>WhatsApp</span>
            </button>

            {onRestartBiCycleKeepStock && (
              <button
                type="button"
                onClick={() => setShowRestartBiConfirm((v) => !v)}
                className="min-h-[44px] px-3.5 py-2 bg-emerald-950/80 hover:bg-emerald-500 text-emerald-200 hover:text-slate-950 font-black text-xs rounded-xl border border-emerald-400/50 flex items-center gap-1.5 cursor-pointer touch-manipulation whitespace-nowrap shrink-0 transition-colors"
                title="Zera apenas as contas de BI, Auditoria e Caixa do ciclo atual para recomeçar limpo, guardando as datas antigas no Histórico e mantendo 100% do seu Estoque intacto!"
              >
                <RotateCcw className="w-4 h-4" />
                <span>🌱 Novo Ciclo BI (Manter Estoque)</span>
              </button>
            )}

            {onOpenZeroYardModal && (
              <button
                type="button"
                onClick={onOpenZeroYardModal}
                className="min-h-[44px] px-3.5 py-2 bg-rose-950/70 hover:bg-rose-600 text-rose-200 hover:text-white font-black text-xs rounded-xl border border-rose-500/45 flex items-center gap-1.5 cursor-pointer touch-manipulation whitespace-nowrap shrink-0 transition-colors"
                title="Opções de limpeza de ciclo ou pátio físico"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Zerar Ciclo / Pátio</span>
              </button>
            )}
          </div>
        </div>

        {/* CONFIRMAÇÃO SEGURA DE NOVO CICLO BI & AUDITORIA (O RECOMEÇO SEM APAGAR ESTOQUE) */}
        {showRestartBiConfirm && onRestartBiCycleKeepStock && (
          <div className="p-4 bg-emerald-950/50 border-2 border-emerald-400/55 rounded-2xl space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h4 className="text-sm font-black text-emerald-300">
                  🌱 Novo Ciclo de BI &amp; Auditoria — O Recomeço Seguro
                </h4>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Use quando estiver aprendendo o app ou após lançamentos errados sem sangria/suprimento: o ciclo atual fica{" "}
                  <strong className="text-white">guardado com data no Histórico de Ciclos Passados</strong> e todas as contas de BI, Auditoria e Caixa recomeçam em{" "}
                  <strong className="text-emerald-300">R$ 0,00</strong> a partir de agora.{" "}
                  <strong className="text-amber-300">100% do seu Estoque de Vidros, Ferro Velho, preços e colaboradores permanecem intactos!</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRestartBiConfirm(false)}
                className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRestartBiConfirm(false)}
                className="min-h-[42px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-xs rounded-xl border border-white/10 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onRestartBiCycleKeepStock();
                  setOpeningDraft("0,00");
                  setOnlyCurrentCycleScope(true);
                  setPeriod("hoje");
                  setShowRestartBiConfirm(false);
                  setShowClosedCyclesList(true);
                }}
                className="min-h-[44px] px-5 py-2 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs uppercase rounded-xl shadow-lg cursor-pointer"
              >
                Confirmar Novo Ciclo (Manter 100% do Estoque) ✅
              </button>
            </div>
          </div>
        )}

        {/* CONTROLES DE PERÍODO E SETOR */}
        <div className="space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-xl border border-white/10 overflow-x-auto">
              {(
                [
                  { id: "hoje", label: "Hoje" },
                  { id: "ontem", label: "Ontem" },
                  { id: "7dias", label: "7 Dias" },
                  { id: "mes", label: "Este Mês" },
                  { id: "tudo", label: "Tudo (Acumulado)" }
                ] as { id: ReportPeriodFilter; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPeriod(item.id)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-black whitespace-nowrap shrink-0 transition-colors cursor-pointer touch-manipulation ${
                    period === item.id
                      ? "bg-emerald-500 text-slate-950 shadow-sm"
                      : "text-slate-300 hover:text-white hover:bg-slate-900"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <label className="flex items-center gap-2 bg-slate-950 border border-white/15 rounded-xl px-3 min-h-[44px] text-xs text-slate-300">
                <Calendar className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="font-bold whitespace-nowrap">Dia:</span>
                <input
                  type="date"
                  value={customDateKey}
                  onChange={(e) => {
                    if (e.target.value) {
                      setCustomDateKey(e.target.value);
                      setPeriod("data_especifica");
                    }
                  }}
                  className="bg-transparent text-white font-mono font-bold outline-none cursor-pointer"
                />
              </label>

              <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-xl border border-white/10">
                {(
                  [
                    { id: "todos", label: "Geral" },
                    { id: "ferro_velho", label: "♻️ Ferro Velho" },
                    { id: "vidros", label: "🍾 Vidros" }
                  ] as { id: ReportSectorFilter; label: string }[]
                ).map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSectorFilter(sec.id)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap shrink-0 transition-colors cursor-pointer touch-manipulation ${
                      sectorFilter === sec.id
                        ? "bg-cyan-400 text-slate-950"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-xl border border-white/10 w-fit">
              <button
                type="button"
                onClick={() => setOnlyCurrentCycleScope(true)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap cursor-pointer transition-colors ${
                  onlyCurrentCycleScope
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                🌱 Ciclo Atual ({cycleStartLabel})
              </button>
              <button
                type="button"
                onClick={() => setOnlyCurrentCycleScope(false)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap cursor-pointer transition-colors ${
                  !onlyCurrentCycleScope
                    ? "bg-purple-500 text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                📜 Histórico Completo (Todas as Datas)
              </button>
            </div>

            {report.activeDateKeys.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap text-xs">
                <span className="text-[11px] font-bold text-slate-400 mr-1">Dias com movimento:</span>
                {report.activeDateKeys.slice(0, 6).map((dk) => {
                  const isSelected =
                    (period === "data_especifica" && customDateKey === dk) ||
                    (period === "hoje" && dk === report.todayKey);
                  return (
                    <button
                      key={dk}
                      type="button"
                      onClick={() => {
                        setCustomDateKey(dk);
                        setPeriod("data_especifica");
                      }}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg font-mono font-bold text-[11px] border cursor-pointer touch-manipulation transition-colors ${
                        isSelected
                          ? "bg-amber-400 text-slate-950 border-amber-300"
                          : "bg-slate-950 text-slate-300 border-white/10 hover:border-amber-400/50"
                      }`}
                    >
                      {dk === report.todayKey ? `Hoje (${formatDateKeyToPtBr(dk)})` : formatDateKeyToPtBr(dk)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* RAIO-X FINANCEIRO DO CAIXA & FECHAMENTO DE CICLO (PRA NÃO QUEBRAR NEM CONFUNDIR COM BRECHÓ) */}
      <div
        className={`rounded-3xl p-4 sm:p-5 border-2 shadow-xl space-y-4 ${
          cashHealth.healthStatus === "risco_caixa" || cashHealth.healthStatus === "prejuizo"
            ? "bg-gradient-to-br from-rose-950/35 via-slate-900 to-slate-950 border-rose-500/45"
            : cashHealth.healthStatus === "aguardando_revenda"
            ? "bg-gradient-to-br from-amber-950/30 via-slate-900 to-slate-950 border-amber-400/45"
            : "bg-gradient-to-br from-emerald-950/35 via-slate-900 to-cyan-950/20 border-emerald-500/45"
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap text-[11px] font-black">
              <span className="text-emerald-300">Raio-X do Caixa (Ferro Velho)</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-400">Ciclo aberto desde {cycleStartLabel}</span>
            </div>
            <h4 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              {cashHealth.healthStatus === "risco_caixa" || cashHealth.healthStatus === "prejuizo" ? (
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              )}
              <span>{cashHealth.headline}</span>
            </h4>
            <p className="text-xs text-slate-200 leading-relaxed max-w-3xl">
              {cashHealth.plainExplanation}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAdjKindDraft(adjKindDraft === "suprimento" ? null : "suprimento");
                setAdjDescInput("Troco colocado do bolso (Suprimento)");
              }}
              className={`min-h-[44px] px-3 py-2 font-black text-xs rounded-xl border flex items-center gap-1.5 cursor-pointer touch-manipulation ${
                adjKindDraft === "suprimento"
                  ? "bg-emerald-500 text-slate-950 border-emerald-400"
                  : "bg-slate-950 hover:bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
              }`}
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span>+ Suprimento</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAdjKindDraft(adjKindDraft === "sangria_fiado" ? null : "sangria_fiado");
                setAdjDescInput("Fiado de boca pago na volta");
              }}
              className={`min-h-[44px] px-3 py-2 font-black text-xs rounded-xl border flex items-center gap-1.5 cursor-pointer touch-manipulation ${
                adjKindDraft === "sangria_fiado"
                  ? "bg-rose-500 text-white border-rose-400"
                  : "bg-slate-950 hover:bg-rose-500/15 text-rose-300 border-rose-500/40"
              }`}
            >
              <MinusCircle className="w-4 h-4 shrink-0" />
              <span>− Sangria / Fiado</span>
            </button>
            <button
              type="button"
              onClick={handleOpenCloseCycleDrawer}
              className="min-h-[46px] px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase rounded-xl shadow-lg flex items-center gap-2 cursor-pointer touch-manipulation"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>Fechar Caixa &amp; Recomeçar</span>
            </button>
            {cashCycleClosings.length > 0 && (
              <button
                type="button"
                onClick={() => setShowClosedCyclesList((v) => !v)}
                className="min-h-[44px] px-3 py-2 bg-slate-950 hover:bg-slate-800 text-slate-200 font-bold text-xs rounded-xl border border-white/15 cursor-pointer"
              >
                {showClosedCyclesList ? "Ocultar Fechados" : `Fechamentos (${cashCycleClosings.length})`}
              </button>
            )}
          </div>
        </div>

        {/* FORMULÁRIO RÁPIDO DE SUPRIMENTO (+) OU SANGRIA / FIADO DE BOCA (−) */}
        {adjKindDraft && (
          <div
            className={`p-3.5 bg-slate-950 rounded-2xl border-2 space-y-2.5 text-xs ${
              adjKindDraft === "suprimento" ? "border-emerald-400/60" : "border-rose-400/60"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <strong
                className={`text-sm font-black ${
                  adjKindDraft === "suprimento" ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {adjKindDraft === "suprimento"
                  ? "➕ Suprimento: Colocar Dinheiro no Caixa (Troco / Reforço)"
                  : "➖ Sangria / Pagar Fiado de Boca (Tirar Dinheiro do Caixa)"}
              </strong>
              <button
                type="button"
                onClick={() => setAdjKindDraft(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(adjKindDraft === "sangria_fiado"
                ? [
                    "Gasto Pessoal (Casa / Lanche)",
                    "Cigarro / Bebida",
                    "Ajuda / Marido",
                    "Fiado de boca pago"
                  ]
                : [
                    "Voltar dinheiro pro caixa (Suprimento)",
                    "Reforço de troco colocado do bolso",
                    "Devolução de dinheiro"
                  ]
              ).map((presetLabel) => (
                <button
                  key={presetLabel}
                  type="button"
                  onClick={() => setAdjDescInput(presetLabel)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    adjDescInput === presetLabel
                      ? "bg-cyan-400 text-slate-950 border-cyan-300"
                      : "bg-slate-900 text-slate-300 border-white/10 hover:border-cyan-400/40"
                  }`}
                >
                  {presetLabel}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <div className="sm:col-span-3 flex items-center gap-1.5 bg-slate-900 border border-white/15 rounded-xl px-2.5 min-h-[42px]">
                <span className="font-mono font-bold text-slate-400">R$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={adjAmountInput}
                  onChange={(e) => setAdjAmountInput(e.target.value)}
                  placeholder="Ex: 6,00"
                  className="w-full bg-transparent font-mono font-black text-white text-sm outline-none"
                />
              </div>
              <input
                type="text"
                value={adjDescInput}
                onChange={(e) => setAdjDescInput(e.target.value)}
                placeholder="Motivo (ex: Paguei R$ 6 do fiado de boca)"
                className="sm:col-span-5 min-h-[42px] bg-slate-900 border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
              />
              <div className="sm:col-span-2 flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-white/10">
                {(["dinheiro", "pix"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setAdjMethod(m)}
                    className={`flex-1 min-h-[34px] rounded-lg text-[11px] font-black uppercase cursor-pointer ${
                      adjMethod === m ? "bg-cyan-400 text-slate-950" : "text-slate-300"
                    }`}
                  >
                    {m === "dinheiro" ? "Dinheiro" : "Pix"}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleSubmitCashAdjustment}
                className={`sm:col-span-2 min-h-[42px] px-3 font-black text-xs uppercase rounded-xl cursor-pointer ${
                  adjKindDraft === "suprimento"
                    ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                    : "bg-rose-500 hover:bg-rose-400 text-white"
                }`}
              >
                Lançar
              </button>
            </div>
          </div>
        )}

        {/* AVISO DE SEPARAÇÃO BRECHÓ vs FERRO VELHO + INPUT DA ABERTURA DE CAIXA */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
          <div className="lg:col-span-5 p-3 bg-slate-950 rounded-2xl border border-cyan-500/30 space-y-2">
            <label className="text-[11px] font-black uppercase text-cyan-300 block">
              💵 Com Quanto Abri o Caixa do Ferro Velho Hoje? (R$)
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="text"
                inputMode="decimal"
                value={openingDraft}
                onChange={(e) => {
                  setOpeningDraft(e.target.value);
                  const val = Math.max(0, roundCurrencyBrl(parseFloat(e.target.value.replace(",", ".")) || 0));
                  onUpdateOpeningFloat(val);
                }}
                placeholder="Ex: 26,00"
                className="w-28 min-h-[42px] bg-slate-900 border border-cyan-500/45 rounded-xl px-2.5 text-center font-mono font-black text-white text-base outline-none"
              />
              <div className="flex items-center gap-1 flex-wrap">
                {[0, 20, 26, 50, 100].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setOpeningDraft(preset.toFixed(2).replace(".", ","));
                      onUpdateOpeningFloat(preset);
                    }}
                    className={`min-h-[34px] px-2.5 rounded-lg font-mono font-bold text-[11px] border cursor-pointer ${
                      Math.abs(cashCycleOpeningFloat - preset) < 0.01
                        ? "bg-cyan-400 text-slate-950 border-cyan-300"
                        : "bg-slate-900 text-slate-300 border-white/10 hover:border-cyan-400/40"
                    }`}
                  >
                    R$ {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 p-3 bg-slate-950/90 rounded-2xl border border-purple-500/30 flex items-start gap-2.5 text-xs">
            <Shirt className="w-5 h-5 text-purple-300 shrink-0 mt-0.5" />
            <div className="space-y-0.5 text-slate-300 leading-relaxed">
              <strong className="text-purple-200 block">
                Brechó (Roupas / Calças) 100% Separado do Ferro Velho
              </strong>
              <span>
                Compras e vendas de roupas (ex: calças de brechó) ficam apenas na aba{" "}
                <strong className="text-white">Brechó</strong> do PDV. Este caixa acima contabiliza{" "}
                <strong className="text-emerald-300">somente Reciclagem e Vidros</strong> para nunca misturar suas contas.
              </span>
            </div>
          </div>
        </div>

        {/* EQUAÇÃO DO CAIXA EM 4 BLOCOS VISUAIS (LUCRO REAL VS RETIRADAS PESSOAIS VS CAPITAL) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 tabular-nums">
          <div className="p-3 bg-slate-950 rounded-2xl border border-emerald-500/40 space-y-0.5">
            <span className="text-[10.5px] font-bold text-emerald-300 block">
              1. Lucro REAL da Reciclagem
            </span>
            <strong
              className={`text-lg font-mono font-black block ${
                cashHealth.realNetProfit >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {cashHealth.realNetProfit >= 0 ? "+" : ""}R$ {formatBrl(cashHealth.realNetProfit)}
            </strong>
            <span className="text-[10.5px] text-slate-300 block leading-snug">
              Voltou R$ {formatBrl(cashHealth.resaleCashReturned)} − Compras R$ {formatBrl(cashHealth.collabSpentTotal)}
            </span>
          </div>

          <div className="p-3 bg-slate-950 rounded-2xl border border-amber-500/35 space-y-0.5">
            <span className="text-[10.5px] font-bold text-amber-300 block">
              2. (−) Retiradas / Gastos Pessoais
            </span>
            <strong className="text-lg font-mono font-black text-amber-300 block">
              −R$ {formatBrl(cashHealth.sangriasFiadoTotal)}
            </strong>
            <span
              className={`text-[10.5px] font-bold block leading-snug ${
                cashHealth.profitAfterWithdrawals >= 0 ? "text-emerald-300" : "text-rose-300"
              }`}
            >
              {cashHealth.profitAfterWithdrawals >= 0
                ? `Sobra do lucro: +R$ ${formatBrl(cashHealth.profitAfterWithdrawals)}`
                : `Mordeu R$ ${formatBrl(Math.abs(cashHealth.profitAfterWithdrawals))} do capital!`}
            </span>
          </div>

          <div className="p-3 bg-slate-950 rounded-2xl border border-rose-500/35 space-y-0.5">
            <span className="text-[10.5px] font-bold text-rose-300 block">
              3. (−) Reserva Caderninho (Não é seu)
            </span>
            <strong className="text-lg font-mono font-black text-rose-300 block">
              −R$ {formatBrl(cashHealth.livePendingCaderninhoDebt)}
            </strong>
            <span className="text-[10.5px] text-slate-400 block leading-snug">
              Dinheiro do colaborador · Separe antes
            </span>
          </div>

          <div className="p-3 bg-slate-950 rounded-2xl border border-cyan-500/45 space-y-0.5">
            <span className="text-[10.5px] font-bold text-cyan-300 block">
              4. (=) Dinheiro Livre na Gaveta
            </span>
            <strong
              className={`text-lg font-mono font-black block ${
                cashHealth.cashFreeAfterDebt >= 0 ? "text-cyan-300" : "text-rose-400"
              }`}
            >
              R$ {formatBrl(cashHealth.cashFreeAfterDebt)} livres
            </strong>
            <span className="text-[10.5px] text-slate-400 block leading-snug">
              Abriu R$ {formatBrl(cashHealth.openingFloat)}
              {cashHealth.suprimentosTotal > 0 ? ` + Sup R$ ${formatBrl(cashHealth.suprimentosTotal)}` : ""}
              {` · Pronto p/ girar`}
            </span>
          </div>
        </div>

        {/* PLANEJADOR: QUANTO VOLTAR PRO CAIXA AMANHÃ VS GASTO DIÁRIO */}
        {(() => {
          const targetNextFloat = Math.max(
            0,
            roundCurrencyBrl(parseFloat(reinvestGoalDraft.replace(",", ".")) || 0)
          );
          const availableForPersonalToday = Number(
            (cashHealth.cashFreeAfterDebt - targetNextFloat).toFixed(2)
          );
          return (
            <div className="p-3.5 bg-slate-950 rounded-2xl border border-cyan-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <strong className="text-cyan-300 font-black block">
                  🔁 Planejar Volta pro Caixa (Para Continuar Comprando Amanhã):
                </strong>
                <span className="text-[11px] text-slate-300 block">
                  Escolha quanto dos seus <strong className="text-white">R$ {formatBrl(cashHealth.cashFreeAfterDebt)}</strong> livres vai voltar para abrir o caixa e gerar mais lucro:
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-slate-900 border border-cyan-500/40 rounded-xl px-2.5 min-h-[38px]">
                  <span className="font-mono text-slate-400 text-[11px]">R$</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={reinvestGoalDraft}
                    onChange={(e) => setReinvestGoalDraft(e.target.value)}
                    className="w-20 bg-transparent font-mono font-black text-white text-xs text-center outline-none"
                  />
                </div>
                {[20, 26, 35, 50].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setReinvestGoalDraft(val.toFixed(2).replace(".", ","))}
                    className={`min-h-[34px] px-2.5 rounded-lg font-mono font-bold text-[11px] border cursor-pointer ${
                      Math.abs(targetNextFloat - val) < 0.01
                        ? "bg-cyan-400 text-slate-950 border-cyan-300"
                        : "bg-slate-900 text-slate-300 border-white/10 hover:border-cyan-400/40"
                    }`}
                  >
                    R$ {val}
                  </button>
                ))}
                <div
                  className={`px-3 py-1.5 rounded-xl font-mono font-black text-[11px] border tabular-nums ${
                    availableForPersonalToday >= 0
                      ? "bg-emerald-950/40 text-emerald-300 border-emerald-500/40"
                      : "bg-rose-950/40 text-rose-300 border-rose-500/40"
                  }`}
                >
                  {availableForPersonalToday >= 0
                    ? `Sobra p/ você hoje: R$ ${formatBrl(availableForPersonalToday)}`
                    : `Faltam R$ ${formatBrl(Math.abs(availableForPersonalToday))} p/ completar R$ ${formatBrl(targetNextFloat)}`}
                </div>
              </div>
            </div>
          );
        })()}

        {/* CONFERÊNCIA DE CÉDULAS E MOEDAS NA GAVETA (CONTAGEM FÍSICA DO CAIXA) */}
        <div className="bg-slate-950/90 rounded-2xl border border-cyan-500/30 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowDrawerCounter((v) => !v)}
            className="w-full px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-black text-cyan-200 hover:bg-slate-900/80 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>💵 Conferir Cédulas &amp; Moedas na Gaveta (Bater Troco Físico)</span>
            </span>
            <div className="flex items-center gap-2 tabular-nums">
              {countedPhysicalDrawerTotal > 0 && (
                <span className="font-mono text-emerald-300">
                  Contado: R$ {formatBrl(countedPhysicalDrawerTotal)}
                </span>
              )}
              {showDrawerCounter ? (
                <ChevronUp className="w-4 h-4 text-cyan-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-cyan-400 shrink-0" />
              )}
            </div>
          </button>

          {showDrawerCounter && (() => {
            const expectedDrawer = roundCurrencyBrl(cashHealth.expectedPhysicalDrawerCash);
            const diffDrawer = Number((countedPhysicalDrawerTotal - expectedDrawer).toFixed(2));
            const isMatched = Math.abs(diffDrawer) <= 0.05;
            return (
              <div className="px-3.5 pb-3.5 pt-2.5 border-t border-white/10 space-y-3 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-300">
                    Conte as notas e moedas que sobraram na gaveta (ex: 1 nota de 10 + 1 de 2 + 1 moeda 50c + 2 de 10c + 1 de 5c = R$ 12,75) para conferir se bate com o sistema.
                  </span>
                  <button
                    type="button"
                    onClick={resetDenomCounts}
                    className="min-h-[34px] px-2.5 bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-[11px] rounded-lg border border-white/10 cursor-pointer shrink-0"
                  >
                    Zerar Contagem
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 tabular-nums">
                  {CASH_DENOMINATIONS.map((denom) => {
                    const qty = Math.max(0, Number(drawerDenomCounts[denom.key]) || 0);
                    const sub = roundCurrencyBrl(qty * denom.value);
                    return (
                      <div
                        key={denom.key}
                        className={`p-2 rounded-xl border space-y-1.5 ${
                          qty > 0
                            ? "bg-cyan-950/30 border-cyan-400/50"
                            : "bg-slate-900 border-white/10"
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <strong className={denom.isCoin ? "text-amber-300" : "text-emerald-300"}>
                            {denom.label}
                          </strong>
                          <span className="font-mono text-slate-400">
                            {sub > 0 ? `R$ ${formatBrl(sub)}` : "—"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateDenomCount(denom.key, qty - 1)}
                            className="w-8 h-8 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-200 font-black cursor-pointer"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            value={qty === 0 ? "" : qty}
                            placeholder="0"
                            onChange={(e) => updateDenomCount(denom.key, parseInt(e.target.value || "0", 10) || 0)}
                            className="w-full h-8 bg-slate-950 border border-white/15 rounded-lg text-center font-mono font-black text-white text-xs outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => updateDenomCount(denom.key, qty + 1)}
                            className="w-8 h-8 rounded-lg bg-slate-950 hover:bg-cyan-500 hover:text-slate-950 text-cyan-300 font-black cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 tabular-nums">
                  <div className="p-2.5 bg-slate-900 rounded-xl border border-white/10">
                    <span className="text-[10.5px] text-slate-400 block">Contado na Gaveta (Notas/Moedas)</span>
                    <strong className="font-mono font-black text-base text-white">
                      R$ {formatBrl(countedPhysicalDrawerTotal)}
                    </strong>
                  </div>
                  <div className="p-2.5 bg-slate-900 rounded-xl border border-white/10">
                    <span className="text-[10.5px] text-slate-400 block">
                      Esperado em Dinheiro Físico
                      {cashHealth.pixPaidImmediate > 0 ? ` (Pix sai fora: R$ ${formatBrl(cashHealth.pixPaidImmediate)})` : ""}
                    </span>
                    <strong className="font-mono font-black text-base text-cyan-300">
                      R$ {formatBrl(expectedDrawer)}
                    </strong>
                  </div>
                  <div
                    className={`p-2.5 rounded-xl border ${
                      isMatched
                        ? "bg-emerald-950/35 border-emerald-500/45"
                        : diffDrawer > 0
                        ? "bg-amber-950/35 border-amber-400/45"
                        : "bg-rose-950/35 border-rose-500/45"
                    }`}
                  >
                    <span className="text-[10.5px] text-slate-300 block">Diferença da Gaveta</span>
                    <strong
                      className={`font-mono font-black text-base ${
                        isMatched ? "text-emerald-300" : diffDrawer > 0 ? "text-amber-300" : "text-rose-300"
                      }`}
                    >
                      {isMatched
                        ? "✅ Gaveta Batida!"
                        : diffDrawer > 0
                        ? `Sobra +R$ ${formatBrl(diffDrawer)}`
                        : `Falta −R$ ${formatBrl(Math.abs(diffDrawer))}`}
                    </strong>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* BARRA DE IMPRESSÃO / PNG / FUN PRINT DO BALANÇO DO CAIXA DO DIA */}
        <div className="p-3 bg-slate-950/90 rounded-2xl border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="text-xs">
            <strong className="text-emerald-300 font-black block">
              🧾 Balanço do Caixa do Dia (Abertura, Lucro Real, Retiradas e Sobra)
            </strong>
            <span className="text-[11px] text-slate-400">
              Salve a foto (.JPG) para aparecer na sua Galeria ou envie direto para a mini impressora Fun Print / iBleem.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onShareFunPrint57mm(handleBuildCashBalancePayload(), `balanco_caixa_${report.todayKey}`)}
              disabled={isGeneratingFunPrint}
              className="min-h-[40px] px-3 py-1.5 bg-pink-500 hover:bg-pink-400 text-white font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <span>🐱 Fun Print (Balanço)</span>
            </button>
            <button
              type="button"
              onClick={() => onDownloadReportPng(handleBuildCashBalancePayload(), `balanco_caixa_${report.todayKey}`)}
              disabled={isGeneratingFunPrint}
              className="min-h-[40px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-cyan-300 font-black text-xs rounded-xl border border-cyan-500/40 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>🖼️ Foto Galeria (.JPG)</span>
            </button>
            <button
              type="button"
              onClick={() => onPrintReport57mm(handleBuildCashBalancePayload())}
              className="min-h-[40px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl border border-white/15 flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-400" />
              <span>57mm</span>
            </button>
          </div>
        </div>

        {/* LISTA RÁPIDA DE SUPRIMENTOS E SANGRIAS/FIADOS LANÇADOS NESTE CICLO */}
        {cashHealth.cycleAdjustments.length > 0 && (
          <div className="p-3 bg-slate-950 rounded-2xl border border-white/10 space-y-2 text-xs">
            <span className="text-[11px] font-black text-slate-300 block">
              Movimentos Manuais do Caixa Neste Ciclo ({cashHealth.cycleAdjustments.length})
            </span>
            <div className="flex flex-wrap gap-2">
              {cashHealth.cycleAdjustments.map((adj) => (
                <div
                  key={adj.id}
                  className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-2 tabular-nums ${
                    adj.kind === "suprimento"
                      ? "bg-emerald-950/35 border-emerald-500/35 text-emerald-200"
                      : "bg-rose-950/35 border-rose-500/35 text-rose-200"
                  }`}
                >
                  <span className="font-mono font-black">
                    {adj.kind === "suprimento" ? "+" : "−"}R$ {formatBrl(adj.amount)}
                  </span>
                  <span className="text-[11px] text-slate-200">{adj.description}</span>
                  <span className="text-[10px] text-slate-400">
                    ({adj.paymentMethod === "pix" ? "Pix" : "Dinheiro"})
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveCashAdjustment(adj.id)}
                    className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                    title="Desfazer lançamento"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* GUIA SIMPLES PARA INICIANTES (EXPLICANDO ABERTURA, SUPRIMENTO, SANGRIA E FECHAMENTO) */}
        <div className="bg-slate-950/85 rounded-2xl border border-cyan-500/25 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowCashGuide((v) => !v)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-black text-cyan-200 hover:bg-slate-900/80 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>📖 Guia Simples: Lucro Real, Retiradas Pessoais, Suprimento e Abertura (Toque para ler)</span>
            </span>
            {showCashGuide ? (
              <ChevronUp className="w-4 h-4 text-cyan-400 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-cyan-400 shrink-0" />
            )}
          </button>

          {showCashGuide && (
            <div className="px-4 pb-4 pt-2 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-200 leading-relaxed">
              <div className="p-3 bg-slate-900 rounded-xl border border-white/10 space-y-1">
                <strong className="text-emerald-300 block">1. Lucro REAL vs Dinheiro que Volta</strong>
                <p className="text-slate-300">
                  Ex: Abriu com <strong>R$ 26</strong> + deve <strong>R$ 6</strong> no caderninho (= R$ 32 pagos pelo material). Voltou <strong>R$ 47,35</strong> → seu <strong>Lucro Real = R$ 15,35</strong>! Os R$ 26 são só o seu dinheiro de compra voltando.
                </p>
              </div>
              <div className="p-3 bg-slate-900 rounded-xl border border-white/10 space-y-1">
                <strong className="text-rose-300 block">2. Sangria = Gastos Pessoais (Sai do SEU Lucro)</strong>
                <p className="text-slate-300">
                  Gastos diários como <strong>cerveja, cigarro, lanche, fiado pessoal</strong> são <strong>Sangria</strong>. Se tirar R$ 6 dos R$ 15,35 de lucro, ainda sobram <strong>R$ 9,35 de lucro</strong> (+ R$ 26 do caixa = R$ 35,35 na mão).
                </p>
              </div>
              <div className="p-3 bg-slate-900 rounded-xl border border-white/10 space-y-1">
                <strong className="text-cyan-300 block">3. Voltar R$ 20,00 pro Caixa: é Abertura ou Suprimento?</strong>
                <p className="text-slate-300">
                  Ao fechar hoje e separar <strong>R$ 20,00</strong> para comprar amanhã, você coloca R$ 20 na <strong>Abertura do próximo dia</strong>. Já o botão <strong>+ Suprimento</strong> você usa no <strong>meio do dia</strong>, se o troco acabar e você precisar pôr mais dinheiro para pagar alguém!
                </p>
              </div>
              <div className="p-3 bg-slate-900 rounded-xl border border-white/10 space-y-1">
                <strong className="text-amber-300 block">4. Regra de Ouro para Não Quebrar o Caixa</strong>
                <p className="text-slate-300">
                  Nunca gaste mais do que o seu <strong>Lucro Real</strong> em despesas pessoais. Sempre deixe primeiro a reserva do <strong>Caderninho</strong> + o valor que vai voltar pro <strong>Caixa de Compras</strong>!
                </p>
              </div>
            </div>
          )}
        </div>

        {/* CONFIRMAÇÃO INLINE PARA FECHAR CAIXA & RECOMEÇAR NOVO CICLO */}
        {showCloseCycleConfirm && (
          <div className="p-4 bg-slate-950 border-2 border-amber-400/60 rounded-2xl space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h5 className="text-sm font-black text-amber-300 flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4" />
                  <span>Fechar Caixa Deste Ciclo e Recomeçar Limpo</span>
                </h5>
                <p className="text-xs text-slate-300 mt-0.5">
                  Salva este fechamento no histórico abaixo e zera apenas a contagem do ciclo atual. Seus relatórios da Semana, Mês e dívidas do Caderninho continuam intactos!
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[11px] font-bold text-cyan-300 block mb-1">
                  Com quanto vai abrir o próximo ciclo? (R$)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={nextFloatAfterCloseInput}
                  onChange={(e) => setNextFloatAfterCloseInput(e.target.value)}
                  className="w-full min-h-[42px] bg-slate-900 border border-cyan-500/40 rounded-xl px-3 font-mono font-black text-white text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">
                  Observação do fechamento (opcional)
                </label>
                <input
                  type="text"
                  value={closureNotesInput}
                  onChange={(e) => setClosureNotesInput(e.target.value)}
                  placeholder="Ex: Revenda carrocinha da tarde + pátio limpo"
                  className="w-full min-h-[42px] bg-slate-900 border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCloseCycleConfirm(false)}
                className="min-h-[40px] px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmCloseCycle}
                className="min-h-[42px] px-4 bg-gradient-to-r from-amber-400 to-emerald-400 hover:from-amber-300 hover:to-emerald-300 text-slate-950 font-black text-xs uppercase rounded-xl cursor-pointer"
              >
                Confirmar Fechamento &amp; Recomeçar
              </button>
            </div>
          </div>
        )}

        {/* HISTÓRICO DE CICLOS FECHADOS ANTERIORES */}
        {showClosedCyclesList && cashCycleClosings.length > 0 && (
          <div className="p-3.5 bg-slate-950 rounded-2xl border border-white/10 space-y-2.5">
            <h5 className="text-xs font-black uppercase text-amber-300">
              Ciclos de Caixa Fechados ({cashCycleClosings.length})
            </h5>
            <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
              {cashCycleClosings.map((cl) => (
                <div
                  key={cl.id}
                  className="p-3 bg-slate-900 rounded-xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs tabular-nums"
                >
                  <div className="space-y-0.5">
                    <div className="font-black text-white">
                      Fechado em {cl.closedAtLabel}
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Abriu R$ {formatBrl(cl.openingFloat)}
                      {(cl.suprimentosTotal || 0) > 0 ? ` · Sup +R$ ${formatBrl(cl.suprimentosTotal || 0)}` : ""}
                      {` · Voltou R$ ${formatBrl(cl.resaleCashReturned)} · Saiu R$ ${formatBrl(cl.cashPaidOut)}`}
                      {(cl.sangriasFiadoTotal || 0) > 0 ? ` · Sangria −R$ ${formatBrl(cl.sangriasFiadoTotal || 0)}` : ""}
                      {` · Reserva Caderninho R$ ${formatBrl(cl.pendingDebtReserved)}`}
                    </div>
                    {cl.notes && <div className="text-[10.5px] text-slate-400">Obs: {cl.notes}</div>}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <div className="text-right font-mono mr-1">
                      <span className="block font-black text-emerald-300">
                        Livre: R$ {formatBrl(cl.cashFreeAfterDebt)}
                      </span>
                      <span className={`block text-[11px] font-bold ${cl.realNetProfit >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        Lucro: {cl.realNetProfit >= 0 ? "+" : ""}R$ {formatBrl(cl.realNetProfit)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onShareFunPrint57mm(
                          buildCycleClosureReceiptPayload({ closure: cl, storeName, storeCnpj }),
                          `fechamento_${cl.id.slice(-6)}`
                        )
                      }
                      disabled={isGeneratingFunPrint}
                      className="min-h-[34px] px-2.5 bg-pink-500 hover:bg-pink-400 text-white font-black text-[11px] rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      🐱 Fun Print
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onDownloadReportPng(
                          buildCycleClosureReceiptPayload({ closure: cl, storeName, storeCnpj }),
                          `fechamento_${cl.id.slice(-6)}`
                        )
                      }
                      disabled={isGeneratingFunPrint}
                      className="min-h-[34px] px-2.5 bg-slate-950 hover:bg-slate-800 text-cyan-300 font-black text-[11px] rounded-lg border border-cyan-500/35 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3 h-3" />
                      <span>Foto JPG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onShareReportWhatsApp(buildCycleClosureWhatsAppText(cl))}
                      className="min-h-[34px] px-2.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-[11px] rounded-lg flex items-center gap-1 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Whats</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 6 CARDS PRINCIPAIS (ENTRADAS, GASTOS, REVENDAS, ESTOQUE DO DIA, COLETAS 100%, LUCROS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {/* 1. ENTRADAS ACUMULADAS NO PERÍODO */}
        <div className="bg-slate-900 border border-white/10 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400 font-bold">
            <span>Entradas Acumuladas</span>
            <Package className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-mono font-black text-white tabular-nums">
            {formatWeightKgDetailed(report.totalEnteredKg)} kg
            {report.enteredLiters > 0 && (
              <span className="text-base text-amber-300 ml-2">+{formatWeightKgDetailed(report.enteredLiters)} L óleo</span>
            )}
          </div>
          <div className="text-[11.5px] text-slate-300 tabular-nums">
            {report.entriesCount} lançamentos · {report.enteredGlassUnits.toLocaleString("pt-BR")} garrafas
            {report.enteredScrapUnits > 0 ? ` · ${report.enteredScrapUnits} un ferro velho` : ""}
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums pt-1 border-t border-white/10">
            Colaboradores: {formatWeightKgDetailed(report.collabEnteredKg)} kg · Própria: {formatWeightKgDetailed(report.ownEnteredKg)} kg
          </div>
        </div>

        {/* 2. TOTAL DE GASTOS PAGANDO */}
        <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-amber-300 font-bold">
            <span>Total de Gastos Pagando</span>
            <Wallet className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-mono font-black text-amber-300 tabular-nums">
            R$ {formatBrl(report.collabSpentTotal)}
          </div>
          <div className="text-[11.5px] text-slate-300 tabular-nums">
            Pago na hora: R$ {formatBrl(report.collabPaidImmediate)} · Caderninho: R$ {formatBrl(report.collabAddedCaderninho)}
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums pt-1 border-t border-white/10">
            Saída real em dinheiro/Pix (c/ acertos): <strong className="text-white">R$ {formatBrl(report.totalCashPaidOut)}</strong>
          </div>
        </div>

        {/* 3. QUANTO ENTROU NO DIA E REVENDI */}
        <div className="bg-slate-900 border border-cyan-500/35 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-cyan-300 font-bold">
            <span>Entrou em Vendas / Revendas</span>
            <Truck className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-mono font-black text-cyan-300 tabular-nums">
            R$ {formatBrl(report.soldTotalRevenue)}
          </div>
          <div className="text-[11.5px] text-slate-300 tabular-nums">
            Baixado/Vendido: <strong>{formatWeightKgDetailed(report.soldTotalKg)} kg</strong>
            {report.soldLiters > 0 ? ` + ${formatWeightKgDetailed(report.soldLiters)} L óleo` : ""} · {report.salesCount} vendas/cargas
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums pt-1 border-t border-white/10">
            Carrocinha/Ferro: R$ {formatBrl(report.soldScrapRevenue)} · Vidros: R$ {formatBrl(report.soldGlassRevenue)}
          </div>
        </div>

        {/* 4. QUANTO TEM NO DIA (ESTOQUE ATUAL / SOBRA HOJE) */}
        <div className="bg-slate-900 border border-white/10 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-300 font-bold">
            <span>Tem Hoje no Estoque (Sobra)</span>
            <Package className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-mono font-black text-white tabular-nums">
            {formatWeightKgDetailed(report.currentTotalStockKg)} kg
            {report.currentStockLiters > 0 && (
              <span className="text-base text-amber-300 ml-2">+{formatWeightKgDetailed(report.currentStockLiters)} L óleo</span>
            )}
          </div>
          <div className="text-[11.5px] text-slate-300 tabular-nums">
            Ferro Velho: {formatWeightKgDetailed(report.currentScrapStockKg)} kg · Vidros: {report.currentGlassStockUnits.toLocaleString("pt-BR")} un ({formatWeightKgDetailed(report.currentGlassStockKg)} kg)
          </div>
          <div className="text-[11px] text-emerald-300 tabular-nums pt-1 border-t border-white/10">
            Previsto se vender tudo hoje: <strong>R$ {formatBrl(report.currentTotalStockResaleValue)}</strong>
          </div>
        </div>

        {/* 5. COLETAS PRÓPRIAS (100% LUCRO) */}
        <div className="bg-slate-900 border border-amber-400/40 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-amber-300 font-bold">
            <span>Coletas Próprias (100% Lucro)</span>
            <Crown className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-mono font-black text-amber-300 tabular-nums">
            R$ {formatBrl(report.own100PercentValue)}
          </div>
          <div className="text-[11.5px] text-slate-300 tabular-nums">
            {formatWeightKgDetailed(report.ownEnteredKg)} kg
            {report.ownEnteredLiters > 0 ? ` + ${formatWeightKgDetailed(report.ownEnteredLiters)} L óleo` : ""} · {report.ownEntriesCount} coletas · R$ 0,00 pago a terceiros
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums pt-1 border-t border-white/10">
            {report.ownGlassUnits > 0 ? `${report.ownGlassUnits} garrafas próprias · ` : ""}100% de revenda para você
          </div>
        </div>

        {/* 6. TOTAL DE LUCROS */}
        <div className="bg-slate-900 border border-emerald-500/45 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-emerald-300 font-bold">
            <span>Total de Lucros</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div
            className={`text-2xl font-mono font-black tabular-nums ${
              report.soldTotalProfit >= 0 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {report.soldTotalProfit >= 0 ? "+" : ""}R$ {formatBrl(report.soldTotalProfit)}
          </div>
          <div className="text-[11.5px] text-slate-300 tabular-nums">
            Lucro real já vendido/baixado · Estoque restante previsto:{" "}
            <strong className="text-emerald-300">R$ {formatBrl(report.currentScrapExpectedProfit)}</strong>
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums pt-1 border-t border-white/10">
            Vendas − Compras no período:{" "}
            <strong className={report.netPeriodBalance >= 0 ? "text-emerald-300" : "text-amber-300"}>
              {report.netPeriodBalance >= 0 ? "+" : ""}R$ {formatBrl(report.netPeriodBalance)}
            </strong>
          </div>
        </div>
      </div>

      {/* COMPARADOR DE FERROS VELHOS, PREVISÃO ANTES DE REVENDER & DESEMPENHO REAL POR COMPRADOR */}
      <ScrapBuyersCompareCard
        materials={otherScrapMaterials}
        buyers={scrapBuyers}
        buyerRows={report.buyerRows}
        periodLabel={report.periodLabel}
        storeName={storeName}
        storeCnpj={storeCnpj}
        roundingLossTotal={report.roundingLossTotal}
        isGeneratingFunPrint={isGeneratingFunPrint}
        onSaveBuyers={onSaveScrapBuyers}
        onOpenBatchSaleForBuyer={(buyerId) => onOpenCarrocinhaBatchSaleModal(buyerId)}
        onPrintProof57mm={onPrintReport57mm}
        onDownloadProofPng={onDownloadReportPng}
        onShareProofFunPrint={onShareFunPrint57mm}
        onShareProofWhatsApp={onShareReportWhatsApp}
      />

      {/* COMPARATIVO: COMPRAS DE COLABORADORES VS COLETAS PRÓPRIAS (100% LUCRO) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="bg-slate-900 border border-white/10 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-white">Compras de Colaboradores</h4>
            <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
              {report.collabEntriesCount} recibos
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
            <div className="p-2.5 bg-slate-950 rounded-xl border border-white/5">
              <span className="text-slate-400 block text-[11px]">Peso Comprado</span>
              <strong className="text-sm font-mono text-white">
                {formatWeightKgDetailed(report.collabEnteredKg)} kg
                {report.collabEnteredLiters > 0 ? ` · ${formatWeightKgDetailed(report.collabEnteredLiters)} L` : ""}
              </strong>
            </div>
            <div className="p-2.5 bg-slate-950 rounded-xl border border-white/5">
              <span className="text-slate-400 block text-[11px]">Quantidades</span>
              <strong className="text-sm font-mono text-white">
                {report.collabGlassUnits} garrafas · {report.collabScrapUnits} un
              </strong>
            </div>
            <div className="p-2.5 bg-slate-950 rounded-xl border border-white/5">
              <span className="text-slate-400 block text-[11px]">Pago na Hora</span>
              <strong className="text-sm font-mono text-amber-300">R$ {formatBrl(report.collabPaidImmediate)}</strong>
            </div>
            <div className="p-2.5 bg-slate-950 rounded-xl border border-white/5">
              <span className="text-slate-400 block text-[11px]">Acertos Caderninho</span>
              <strong className="text-sm font-mono text-cyan-300">
                R$ {formatBrl(report.caderninhoSettlementsPaid)} ({report.caderninhoSettlementsCount}x)
              </strong>
            </div>
          </div>
        </div>

        <div className="bg-slate-900 border border-amber-400/35 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-amber-300">Coletas Próprias (100% Seu)</h4>
            <span className="text-xs font-mono font-bold text-amber-200 tabular-nums">
              {report.ownEntriesCount} coletas
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
            <div className="p-2.5 bg-slate-950 rounded-xl border border-white/5">
              <span className="text-slate-400 block text-[11px]">Peso Coletado Próprio</span>
              <strong className="text-sm font-mono text-white">
                {formatWeightKgDetailed(report.ownEnteredKg)} kg
                {report.ownEnteredLiters > 0 ? ` · ${formatWeightKgDetailed(report.ownEnteredLiters)} L` : ""}
              </strong>
            </div>
            <div className="p-2.5 bg-slate-950 rounded-xl border border-white/5">
              <span className="text-slate-400 block text-[11px]">Quantidades Próprias</span>
              <strong className="text-sm font-mono text-white">
                {report.ownGlassUnits} garrafas · {report.ownScrapUnits} un
              </strong>
            </div>
            <div className="p-2.5 bg-slate-950 rounded-xl border border-white/5">
              <span className="text-slate-400 block text-[11px]">Gasto com Terceiros</span>
              <strong className="text-sm font-mono text-emerald-300">R$ 0,00</strong>
            </div>
            <div className="p-2.5 bg-slate-950 rounded-xl border border-white/5">
              <span className="text-slate-400 block text-[11px]">Lucro 100% Revenda</span>
              <strong className="text-sm font-mono text-amber-300">R$ {formatBrl(report.own100PercentValue)}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* RESUMO DE DESPACHOS DO PÁTIO (RE-PESAGEM EM BAGS — NÃO CONTA COMO NOVA COMPRA) */}
      {(report.soldScrapKg > 0 || report.dispatchedOwnKg > 0 || report.dispatchedBagTareKg > 0) && (
        <div className="bg-slate-900 border border-cyan-500/35 rounded-2xl p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-black text-cyan-300 flex items-center gap-2">
              <Truck className="w-4 h-4 shrink-0" />
              <span>Despachos do Pátio (Re-pesagem nas Bags — Saída p/ Centro de Reciclagem)</span>
            </h4>
            <span className="text-[11px] font-bold text-emerald-300">
              Não gera nova compra no caixa · Apenas entrada e baixa do pátio
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
            <div className="p-2.5 bg-slate-950 rounded-xl border border-white/5">
              <span className="text-slate-400 block text-[11px]">Líquido Despachado</span>
              <strong className="text-sm font-mono text-white">
                {formatWeightKgDetailed(report.soldScrapKg)} kg
              </strong>
              {report.dispatchedBagTareKg > 0 && (
                <span className="text-[10px] text-amber-300 block">
                  Bruto {formatWeightKgDetailed(report.dispatchedGrossKg)} − Tara {formatWeightKgDetailed(report.dispatchedBagTareKg)}
                </span>
              )}
            </div>
            <div className="p-2.5 bg-slate-950 rounded-xl border border-white/5">
              <span className="text-slate-400 block text-[11px]">Parte Comprada</span>
              <strong className="text-sm font-mono text-amber-300">
                {formatWeightKgDetailed(report.dispatchedBoughtKg)} kg
              </strong>
              <span className="text-[10px] text-slate-400 block">
                Custo R$ {formatBrl(report.soldScrapCost)}
              </span>
            </div>
            <div className="p-2.5 bg-slate-950 rounded-xl border border-amber-500/25">
              <span className="text-amber-300 block text-[11px]">👑 Coleta Própria (100%)</span>
              <strong className="text-sm font-mono text-emerald-300">
                {formatWeightKgDetailed(report.dispatchedOwnKg)} kg
              </strong>
              <span className="text-[10px] text-emerald-300 block">
                +R$ {formatBrl(report.dispatchedOwnRevenue)} (Lucro 100%)
              </span>
            </div>
            <div className="p-2.5 bg-slate-950 rounded-xl border border-emerald-500/25">
              <span className="text-slate-400 block text-[11px]">Lucro nos Despachos</span>
              <strong className={`text-sm font-mono ${report.soldScrapProfit >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {report.soldScrapProfit >= 0 ? "+" : ""}R$ {formatBrl(report.soldScrapProfit)}
              </strong>
              <span className="text-[10px] text-cyan-300 block">
                Recebido: R$ {formatBrl(report.soldScrapRevenue)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* SEPARAÇÃO LIMPA P/ FECHAMENTO: APENAS COMPRAS PAGAS C/ CAIXA × COLETAS PRÓPRIAS (100%) × TUDO P/ REVENDA */}
      <div className="bg-slate-900 border border-cyan-500/35 rounded-3xl p-4 sm:p-5 space-y-3.5">
        <div className="border-b border-white/10 pb-3">
          <h4 className="text-base font-black text-white">
            Separação Limpa para Fechamento — Compras do Caixa × Coletas Próprias × Revenda no Ferro Velho
          </h4>
          <p className="text-xs text-slate-300 mt-0.5">
            Veja separado quanto custou apenas o que você pagou com o caixa, o efeito dos arredondamentos (Lucro Bruto vs Líquido Real), suas coletas próprias 100% lucro e o total previsto ao revender tudo junto.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 tabular-nums text-xs">
          {/* BLOCO 1: APENAS COMPRAS PAGAS */}
          <div className="p-3.5 bg-slate-950 rounded-2xl border border-amber-500/35 space-y-2">
            <div className="flex items-center justify-between">
              <strong className="text-amber-300 font-black">1. Apenas Compras (Pagas c/ Caixa)</strong>
              <span className="font-mono text-[11px] text-slate-400">{report.paidPurchasesOnly.count} cupons</span>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">Peso Comprado:</span>
                <strong className="font-mono text-white">
                  {formatWeightKgDetailed(report.paidPurchasesOnly.weightKg)} kg
                  {report.paidPurchasesOnly.liters > 0 ? ` + ${formatWeightKgDetailed(report.paidPurchasesOnly.liters)} L` : ""}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Valor Exato da Balança:</span>
                <strong className="font-mono text-slate-200">R$ {formatBrl(report.paidPurchasesOnly.exactSubtotal)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Arredondamentos (+Pago):</span>
                <strong className="font-mono text-rose-300">
                  {report.paidPurchasesOnly.roundingLoss > 0 ? `−R$ ${formatBrl(report.paidPurchasesOnly.roundingLoss)}` : "R$ 0,00"}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Pago (Dinheiro + Pix):</span>
                <strong className="font-mono text-amber-300">
                  R$ {formatBrl(report.paidPurchasesOnly.paidImmediate)}
                  {report.paidPurchasesOnly.caderninhoAdded > 0 ? ` (+R$ ${formatBrl(report.paidPurchasesOnly.caderninhoAdded)} cad.)` : ""}
                </strong>
              </div>
              <div className="flex justify-between pt-1 border-t border-white/10">
                <span className="text-slate-300">Previsto no Ferro Velho:</span>
                <strong className="font-mono text-cyan-300">R$ {formatBrl(report.paidPurchasesOnly.projectedResaleValue)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Lucro Bruto (s/ arredondar):</span>
                <strong className="font-mono text-emerald-300">
                  {report.paidPurchasesOnly.projectedGrossProfitBeforeRounding >= 0 ? "+" : ""}R$ {formatBrl(report.paidPurchasesOnly.projectedGrossProfitBeforeRounding)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-emerald-200 font-bold">Lucro Líquido Real (Compras):</span>
                <strong className={`font-mono font-black ${report.paidPurchasesOnly.projectedRealNetProfitAfterRounding >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {report.paidPurchasesOnly.projectedRealNetProfitAfterRounding >= 0 ? "+" : ""}R$ {formatBrl(report.paidPurchasesOnly.projectedRealNetProfitAfterRounding)}
                </strong>
              </div>
            </div>
          </div>

          {/* BLOCO 2: APENAS COLETAS PRÓPRIAS */}
          <div className="p-3.5 bg-slate-950 rounded-2xl border border-amber-400/40 space-y-2">
            <div className="flex items-center justify-between">
              <strong className="text-amber-300 font-black">2. Coletas Próprias / Doações</strong>
              <span className="font-mono text-[11px] text-slate-400">{report.ownDonationsOnly.count} lançamentos</span>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">Peso Próprio / Doado:</span>
                <strong className="font-mono text-white">
                  {formatWeightKgDetailed(report.ownDonationsOnly.weightKg)} kg
                  {report.ownDonationsOnly.liters > 0 ? ` + ${formatWeightKgDetailed(report.ownDonationsOnly.liters)} L` : ""}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Custo Pago do Caixa:</span>
                <strong className="font-mono text-emerald-300">R$ 0,00</strong>
              </div>
              <div className="flex justify-between pt-1 border-t border-white/10">
                <span className="text-amber-200 font-bold">Previsto no Ferro Velho (100% Lucro):</span>
                <strong className="font-mono font-black text-amber-300">
                  +R$ {formatBrl(report.ownDonationsOnly.projectedResaleValue)}
                </strong>
              </div>
              <p className="text-[11px] text-slate-400 pt-1 leading-relaxed">
                Esses materiais aumentam o volume do pátio e viram lucro limpo na hora da revenda sem tirar dinheiro do seu giro.
              </p>
            </div>
          </div>

          {/* BLOCO 3: PÁTIO COMPLETO JUNTO P/ REVENDER */}
          <div className="p-3.5 bg-slate-950 rounded-2xl border border-emerald-500/45 space-y-2">
            <div className="flex items-center justify-between">
              <strong className="text-emerald-300 font-black">3. Tudo Junto p/ Revender (Pátio)</strong>
              <span className="font-mono text-[11px] text-emerald-300">Compras + Própria</span>
            </div>
            {(() => {
              const combinedWeight = roundWeightKg(report.paidPurchasesOnly.weightKg + report.ownDonationsOnly.weightKg);
              const combinedLiters = roundWeightKg(report.paidPurchasesOnly.liters + report.ownDonationsOnly.liters);
              const combinedResale = roundCurrencyBrl(
                report.paidPurchasesOnly.projectedResaleValue + report.ownDonationsOnly.projectedResaleValue
              );
              const combinedNetProfit = roundCurrencyBrl(
                report.paidPurchasesOnly.projectedRealNetProfitAfterRounding + report.ownDonationsOnly.projectedResaleValue
              );
              return (
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Peso Total Acumulado:</span>
                    <strong className="font-mono text-white">
                      {formatWeightKgDetailed(combinedWeight)} kg
                      {combinedLiters > 0 ? ` + ${formatWeightKgDetailed(combinedLiters)} L` : ""}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Total Gasto c/ Compras:</span>
                    <strong className="font-mono text-amber-300">R$ {formatBrl(report.paidPurchasesOnly.totalPaidOut)}</strong>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-white/10">
                    <span className="text-cyan-200 font-bold">Total Previsto no Ferro Velho:</span>
                    <strong className="font-mono font-black text-cyan-300 text-sm">
                      R$ {formatBrl(combinedResale)}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-emerald-200 font-bold">Lucro Líquido Real Combinado:</span>
                    <strong className={`font-mono font-black text-sm ${combinedNetProfit >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {combinedNetProfit >= 0 ? "+" : ""}R$ {formatBrl(combinedNetProfit)}
                    </strong>
                  </div>
                  <p className="text-[10.5px] text-slate-400 pt-1">
                    Se o estoque já foi baixado hoje, confira também o card "Tem Hoje no Estoque" acima.
                  </p>
                </div>
              );
            })()}
          </div>
        </div>
      </div>

      {/* CONFERÊNCIA POR COLABORADOR, CUPONS & VARREDURA AUTOMÁTICA DE ERROS */}
      <div className="bg-slate-900 border border-white/10 rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h4 className="text-base font-black text-white">
              Auditoria Detalhada das Compras, Cupons &amp; Varredura de Erros ({report.collaboratorAuditRows.length}) — {report.periodLabel}
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Veja item por item de cada cupom (peso, preço/kg, exato da balança, acréscimo/arredondamento, Dinheiro vs Pix) e imprima a auditoria completa para conferir com seu caixa.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                onShareFunPrint57mm(
                  buildDetailedShiftAuditPayload({ report, cashHealth, storeName, storeCnpj }),
                  `auditoria_${dateTagForFile}`
                )
              }
              disabled={isGeneratingFunPrint}
              className="min-h-[38px] px-3 py-1.5 bg-pink-500 hover:bg-pink-400 text-white font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <span>🐱 Fun Print (Auditoria)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onDownloadReportPng(
                  buildDetailedShiftAuditPayload({ report, cashHealth, storeName, storeCnpj }),
                  `auditoria_${dateTagForFile}`
                )
              }
              disabled={isGeneratingFunPrint}
              className="min-h-[38px] px-3 py-1.5 bg-slate-950 hover:bg-slate-800 text-cyan-300 font-black text-xs rounded-xl border border-cyan-500/40 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>🖼️ Foto (.JPG)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onPrintReport57mm(
                  buildDetailedShiftAuditPayload({ report, cashHealth, storeName, storeCnpj })
                )
              }
              className="min-h-[38px] px-3 py-1.5 bg-slate-950 hover:bg-slate-800 text-white font-bold text-xs rounded-xl border border-white/15 flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-400" />
              <span>57mm</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onShareReportWhatsApp(
                  buildDetailedShiftAuditWhatsAppText({ report, cashHealth })
                )
              }
              className="min-h-[38px] px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </button>
            {report.collaboratorAuditRows.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setExpandAllAuditCollabs((v) => !v);
                  setExpandedAuditCollabKey(null);
                }}
                className="min-h-[38px] px-2.5 py-1.5 bg-slate-950 hover:bg-slate-800 text-slate-300 font-bold text-[11px] rounded-xl border border-white/10 cursor-pointer"
              >
                {expandAllAuditCollabs ? "Recolher Tudo" : "Abrir Todos Cupons"}
              </button>
            )}
          </div>
        </div>

        {/* RESUMO CONSOLIDADO DE AUDITORIA: INVESTIMENTOS, DINHEIRO, PIX, ARREDONDADO, BRUTO & LÍQUIDO */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 tabular-nums text-xs">
          <div className="p-3 bg-slate-950 rounded-2xl border border-white/10 space-y-0.5">
            <span className="text-[10.5px] text-slate-400 block">1. Total Comprado</span>
            <strong className="font-mono font-black text-sm text-white block">
              {formatWeightKgDetailed(report.paidPurchasesOnly.weightKg)} kg
              {report.paidPurchasesOnly.liters > 0 ? ` + ${formatWeightKgDetailed(report.paidPurchasesOnly.liters)} L` : ""}
            </strong>
            <span className="text-[10.5px] text-slate-400 block">
              {report.paidPurchasesOnly.count} cupons pagando
              {report.ownDonationsOnly.weightKg > 0 ? ` · +${formatWeightKgDetailed(report.ownDonationsOnly.weightKg)} kg própria` : ""}
            </span>
          </div>

          <div className="p-3 bg-slate-950 rounded-2xl border border-emerald-500/35 space-y-0.5">
            <span className="text-[10.5px] text-emerald-300 block">2. Dinheiro vs Pix</span>
            <strong className="font-mono font-black text-sm text-emerald-300 block">
              Din: R$ {formatBrl(report.paidPurchasesOnly.paidCashImmediate)}
            </strong>
            <span className="text-[10.5px] text-cyan-300 font-mono block">
              Pix: R$ {formatBrl(report.paidPurchasesOnly.paidPixImmediate)}
              {report.paidPurchasesOnly.caderninhoAdded > 0
                ? ` · Cad: R$ ${formatBrl(report.paidPurchasesOnly.caderninhoAdded)}`
                : ""}
            </span>
          </div>

          <div className="p-3 bg-slate-950 rounded-2xl border border-amber-500/35 space-y-0.5">
            <span className="text-[10.5px] text-amber-300 block">3. Investimento &amp; Balança</span>
            <strong className="font-mono font-black text-sm text-amber-300 block">
              Pago: R$ {formatBrl(report.paidPurchasesOnly.totalPaidOut)}
            </strong>
            <span className="text-[10.5px] text-slate-300 font-mono block">
              Era p/ dar (Exato): R$ {formatBrl(report.paidPurchasesOnly.exactSubtotal)}
            </span>
          </div>

          <div className="p-3 bg-slate-950 rounded-2xl border border-rose-500/35 space-y-0.5">
            <span className="text-[10.5px] text-rose-300 block">4. Arredondado (Perda)</span>
            <strong className="font-mono font-black text-sm text-rose-300 block">
              {report.paidPurchasesOnly.roundingLoss > 0 ? `+R$ ${formatBrl(report.paidPurchasesOnly.roundingLoss)}` : "R$ 0,00"}
            </strong>
            <span className="text-[10.5px] text-slate-400 block">
              Acréscimo dado no troco
            </span>
          </div>

          <div className="p-3 bg-slate-950 rounded-2xl border border-cyan-500/40 space-y-0.5 col-span-2 lg:col-span-1">
            <span className="text-[10.5px] text-cyan-300 block">5. Bruto vs Líquido Real</span>
            <strong
              className={`font-mono font-black text-sm block ${
                report.paidPurchasesOnly.projectedRealNetProfitAfterRounding >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              Líq: {report.paidPurchasesOnly.projectedRealNetProfitAfterRounding >= 0 ? "+" : ""}R$ {formatBrl(report.paidPurchasesOnly.projectedRealNetProfitAfterRounding)}
            </strong>
            <span className="text-[10.5px] text-slate-300 font-mono block">
              Bruto (s/ arred): {report.paidPurchasesOnly.projectedGrossProfitBeforeRounding >= 0 ? "+" : ""}R$ {formatBrl(report.paidPurchasesOnly.projectedGrossProfitBeforeRounding)}
            </span>
          </div>
        </div>

        {/* VARREDURA AUTOMÁTICA DE ERROS / ALERTAS DO TURNO */}
        {report.auditAlerts.length > 0 && (
          <div className="space-y-2">
            <span className="text-[11px] font-black uppercase text-amber-300 block">
              Varredura Automática do Turno ({report.auditAlerts.length} apontamento{report.auditAlerts.length > 1 ? "s" : ""})
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {report.auditAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`p-3 rounded-2xl border text-xs space-y-1 ${
                    alert.severity === "error"
                      ? "bg-rose-950/35 border-rose-500/45 text-rose-100"
                      : alert.severity === "warning"
                      ? "bg-amber-950/30 border-amber-400/45 text-amber-100"
                      : "bg-cyan-950/30 border-cyan-500/40 text-cyan-100"
                  }`}
                >
                  <div className="font-black flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{alert.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-200 leading-relaxed">{alert.detail}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TABELA / LISTA DETALHADA POR COLABORADOR */}
        {report.collaboratorAuditRows.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            Nenhum cupom de entrada ou coleta própria lançado em <strong>{report.periodLabel}</strong>.
          </div>
        ) : (
          <div className="space-y-2.5 tabular-nums">
            {report.collaboratorAuditRows.map((c) => {
              const isExpanded = expandAllAuditCollabs || expandedAuditCollabKey === c.key;
              return (
                <div
                  key={c.key}
                  className="bg-slate-950 rounded-2xl border border-white/10 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (expandAllAuditCollabs) {
                        setExpandAllAuditCollabs(false);
                        setExpandedAuditCollabKey(null);
                      } else {
                        setExpandedAuditCollabKey(isExpanded ? null : c.key);
                      }
                    }}
                    className="w-full p-3.5 text-left flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 hover:bg-slate-900/70 cursor-pointer"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className="text-sm font-black text-white">{c.name}</strong>
                        {c.isFounder && (
                          <span className="text-[10.5px] font-black text-amber-300">
                            · Coleta Própria (100%)
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400">
                          · {c.ticketsCount} cupom{c.ticketsCount > 1 ? "s" : ""} ·{" "}
                          {formatWeightKgDetailed(c.weightKg)} kg
                          {c.liters > 0 ? ` + ${formatWeightKgDetailed(c.liters)} L` : ""}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Era p/ dar (Exato balança): R$ {formatBrl(c.exactSubtotal)}
                        {c.roundingLoss > 0 ? ` · Acréscimo/Arredondado: +R$ ${formatBrl(c.roundingLoss)}` : ""}
                        {c.discountSaved > 0 ? ` · Desconto: −R$ ${formatBrl(c.discountSaved)}` : ""}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0 font-mono text-xs">
                      {!c.isFounder ? (
                        <>
                          {c.paidCash > 0 && (
                            <span className="text-emerald-300 font-bold">
                              Dinheiro: R$ {formatBrl(c.paidCash)}
                            </span>
                          )}
                          {c.paidPix > 0 && (
                            <span className="text-cyan-300 font-bold">
                              Pix: R$ {formatBrl(c.paidPix)}
                            </span>
                          )}
                          {c.addedCaderninho > 0 && (
                            <span className="text-rose-300 font-black">
                              Caderninho: R$ {formatBrl(c.addedCaderninho)}
                            </span>
                          )}
                          <span className="text-white font-black text-sm">
                            Total: R$ {formatBrl(c.couponTotal)}
                          </span>
                        </>
                      ) : (
                        <span className="text-amber-300 font-black">R$ 0,00 pago (Própria)</span>
                      )}
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-white/10 space-y-2.5 bg-slate-900/40 text-xs">
                      {c.tickets.map((tk, tkIdx) => (
                        <div
                          key={tk.id}
                          className="p-3 bg-slate-950 rounded-xl border border-white/10 space-y-2"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 border-b border-white/5 pb-1.5">
                            <div className="font-bold text-white">
                              Cupom #{tkIdx + 1} · {tk.timestamp} · Peso Total:{" "}
                              <span className="font-mono text-cyan-300">
                                {formatWeightKgDetailed(tk.weightKg)} kg
                                {tk.liters > 0 ? ` + ${formatWeightKgDetailed(tk.liters)} L` : ""}
                              </span>
                            </div>
                            <span className="font-mono font-black text-emerald-300">
                              {c.isFounder ? "Coleta Própria (100%)" : `Pago: R$ ${formatBrl(tk.couponTotal)} (${tk.methodLabel})`}
                            </span>
                          </div>

                          {/* ITENS DETALHADOS DO CUPOM */}
                          {tk.detailedItems.length > 0 && (
                            <div className="space-y-1 pl-2 border-l border-cyan-500/35">
                              {tk.detailedItems.map((di, dIdx) => (
                                <div
                                  key={`${tk.id}_item_${dIdx}`}
                                  className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-mono"
                                >
                                  <span className="text-slate-200 font-sans font-semibold">
                                    {formatWeightKgDetailed(di.weightKg)} {di.unitLabel} {di.name}
                                    {di.unitPrice > 0 ? ` × R$ ${formatBrl(di.unitPrice)}/${di.unitLabel}` : ""}
                                  </span>
                                  <strong className="text-white">R$ {formatBrl(di.exactCost)}</strong>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* FECHAMENTO DO CUPOM: EXATO BALANÇA + ACRÉSCIMO/ARREDONDADO */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1.5 border-t border-white/5 text-[11px] font-mono">
                            <div className="text-slate-300 flex flex-wrap items-center gap-2">
                              <span>
                                Era pra dar (Exato): <strong className="text-white">R$ {formatBrl(tk.subtotal)}</strong>
                              </span>
                              {tk.roundingLoss > 0 && (
                                <span className="text-rose-300 font-bold">
                                  + Acréscimo (Arredondado): +R$ {formatBrl(tk.roundingLoss)}
                                </span>
                              )}
                              {tk.discountSaved > 0 && (
                                <span className="text-emerald-300 font-bold">
                                  − Desconto: −R$ {formatBrl(tk.discountSaved)}
                                </span>
                              )}
                              {!c.isFounder && (
                                <span className="text-emerald-300 font-black">
                                  = R$ {formatBrl(tk.couponTotal)} ({tk.methodLabel})
                                </span>
                              )}
                            </div>

                            {!c.isFounder && tk.remainingCaderninho > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 shrink-0 font-sans">
                                <span className="text-[11px] font-mono font-black text-rose-300 mr-1">
                                  Caderninho: R$ {formatBrl(tk.remainingCaderninho)}
                                </span>
                                {onFixTicketAsPaid && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => onFixTicketAsPaid(tk.id, "dinheiro")}
                                      className="min-h-[34px] px-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] rounded-lg cursor-pointer"
                                    >
                                      Corrigir: Pago Dinheiro
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onFixTicketAsPaid(tk.id, "pix")}
                                      className="min-h-[34px] px-2.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-[11px] rounded-lg cursor-pointer"
                                    >
                                      Corrigir: Pago Pix
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* TABELA POR MATERIAL: ENTROU × DEU BAIXA × TEM HOJE × GASTO × VENDA × LUCRO */}
      <div className="bg-slate-900 border border-white/10 rounded-3xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <h4 className="text-base font-black text-white">
              Resumo por Material — Entradas, Baixas do Dia &amp; Estoque Atual
            </h4>
            <p className="text-xs text-slate-400">
              Veja exatamente o que entrou no período, quanto já deu baixa vendendo e o que ainda tem hoje na carrocinha/pátio.
            </p>
          </div>
          {report.currentTotalStockKg > 0 && (
            <button
              type="button"
              onClick={() => onOpenCarrocinhaBatchSaleModal()}
              className="min-h-[42px] px-3.5 py-2 bg-cyan-500/15 hover:bg-cyan-500 hover:text-slate-950 text-cyan-300 font-black text-xs rounded-xl border border-cyan-500/35 cursor-pointer touch-manipulation whitespace-nowrap shrink-0"
            >
              Dar Baixa do Estoque Hoje
            </button>
          )}
        </div>

        {report.materialRows.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Nenhuma movimentação ou estoque encontrado para <strong>{report.periodLabel}</strong>. Quando você lançar compras, coletas próprias ou baixas da carrocinha, o relatório aparece aqui na hora.
          </div>
        ) : (
          <>
            {/* Versão Mobile (Cards compactos com toque fácil) */}
            <div className="space-y-2.5 md:hidden">
              {report.materialRows.map((row) => (
                <div
                  key={row.id}
                  className="p-3.5 bg-slate-950 rounded-2xl border border-white/10 space-y-2 text-xs tabular-nums"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-black text-white text-sm flex items-center gap-1.5 min-w-0">
                      <span>{row.emoji}</span>
                      <span className="truncate">{row.name}</span>
                    </div>
                    {row.remainingStockKg > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          row.sector === "vidros"
                            ? onOpenGlassDispatchModal()
                            : onOpenSingleScrapSaleModal(row.id.replace(/^fv:/, ""))
                        }
                        className="min-h-[36px] px-2.5 bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 font-black text-[11px] rounded-lg border border-emerald-500/35 cursor-pointer shrink-0"
                      >
                        Baixar
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-400 block">Entrou</span>
                      <strong className="font-mono text-white">
                        {formatWeightKgDetailed(row.enteredKg)} {row.unitType || "kg"}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Vendeu/Baixa</span>
                      <strong className="font-mono text-cyan-300">
                        {formatWeightKgDetailed(row.soldKg)} {row.unitType || "kg"}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Tem Hoje</span>
                      <strong className="font-mono text-emerald-300">
                        {formatWeightKgDetailed(row.remainingStockKg)} {row.unitType || "kg"}
                      </strong>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-white/5 text-[11px]">
                    <span className="text-amber-300">Gasto: R$ {formatBrl(row.spentBuying)}</span>
                    <span className="text-cyan-300">Venda: R$ {formatBrl(row.soldRevenue)}</span>
                    <span className={row.soldProfit >= 0 ? "text-emerald-400 font-black" : "text-rose-400 font-black"}>
                      Lucro: R$ {formatBrl(row.soldProfit)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Versão Tablet / Desktop (Tabela limpa com números alinhados) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] text-slate-400 font-bold">
                    <th className="py-2.5 pr-3">Material</th>
                    <th className="py-2.5 px-2 text-right">Entrou (kg / L / un)</th>
                    <th className="py-2.5 px-2 text-right">Baixa / Vendeu</th>
                    <th className="py-2.5 px-2 text-right">Tem Hoje</th>
                    <th className="py-2.5 px-2 text-right">Gasto Pagando</th>
                    <th className="py-2.5 px-2 text-right">Entrou Revenda</th>
                    <th className="py-2.5 px-2 text-right">Lucro Vendas</th>
                    <th className="py-2.5 pl-2 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {report.materialRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-950/60">
                      <td className="py-2.5 pr-3 font-bold text-white">
                        <span className="mr-1.5">{row.emoji}</span>
                        <span>{row.name}</span>
                        {row.ownKg > 0 && (
                          <span className="block text-[10px] font-normal text-amber-300">
                            Inclui {formatWeightKgDetailed(row.ownKg)} {row.unitType || "kg"} coleta própria (R$ {formatBrl(row.own100Value)})
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-white">
                        {formatWeightKgDetailed(row.enteredKg)} {row.unitType || "kg"}
                        {row.enteredUnits > 0 && (
                          <span className="block text-[10px] text-slate-400">{row.enteredUnits} un</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-cyan-300">
                        {formatWeightKgDetailed(row.soldKg)} {row.unitType || "kg"}
                        {row.soldUnits > 0 && (
                          <span className="block text-[10px] text-slate-400">{row.soldUnits} un</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-300">
                        {formatWeightKgDetailed(row.remainingStockKg)} {row.unitType || "kg"}
                        {row.remainingStockUnits > 0 && (
                          <span className="block text-[10px] text-slate-400">{row.remainingStockUnits} un</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-amber-300">
                        R$ {formatBrl(row.spentBuying)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-cyan-300 font-bold">
                        R$ {formatBrl(row.soldRevenue)}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono font-black ${
                          row.soldProfit >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {row.soldProfit >= 0 ? "+" : ""}R$ {formatBrl(row.soldProfit)}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        {row.remainingStockKg > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              row.sector === "vidros"
                                ? onOpenGlassDispatchModal()
                                : onOpenSingleScrapSaleModal(row.id.replace(/^fv:/, ""))
                            }
                            className="min-h-[34px] px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 font-black text-[11px] rounded-lg border border-emerald-500/35 cursor-pointer"
                          >
                            Vender / Baixar
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500">Zerado</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* HISTÓRICO DETALHADO DAS MOVIMENTAÇÕES DO PERÍODO */}
      <div className="bg-slate-900 border border-white/10 rounded-3xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-white/10 pb-3">
          <div>
            <h4 className="text-base font-black text-white">
              Movimentações ({filteredTimeline.length}) — {report.periodLabel}
            </h4>
            <p className="text-xs text-slate-400">
              Confira cada entrada, coleta própria, baixa da carrocinha e pagamento no caderninho.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-xl border border-white/10 overflow-x-auto">
            {(
              [
                { id: "todos", label: "Tudo" },
                { id: "entradas", label: "Entradas" },
                { id: "vendas", label: "Vendas / Baixas" },
                { id: "acertos", label: "Acertos" }
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTimelineKindFilter(f.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  timelineKindFilter === f.id
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredTimeline.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            Nenhum registro deste tipo em <strong>{report.periodLabel}</strong>.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {filteredTimeline.slice(0, 60).map((ev) => (
              <div
                key={ev.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="font-bold text-white truncate">{ev.title}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {ev.timestamp} · {ev.subtitle}
                  </div>
                </div>
                <div className="flex items-center gap-3 sm:text-right shrink-0 tabular-nums font-mono">
                  {(ev.weightKg > 0 || (ev.liters || 0) > 0) && (
                    <span className="text-slate-300 font-bold">
                      {ev.weightKg > 0 ? `${formatWeightKgDetailed(ev.weightKg)} kg` : ""}
                      {ev.weightKg > 0 && (ev.liters || 0) > 0 ? " + " : ""}
                      {(ev.liters || 0) > 0 ? `${formatWeightKgDetailed(ev.liters || 0)} L` : ""}
                      {ev.units > 0 ? ` (${ev.units} un)` : ""}
                    </span>
                  )}
                  <span
                    className={`font-black text-sm ${
                      ev.kind === "venda_baixa"
                        ? "text-cyan-300"
                        : ev.kind === "entrada_propria"
                        ? "text-amber-300"
                        : "text-amber-200"
                    }`}
                  >
                    {ev.kind === "venda_baixa" ? "+" : ev.kind === "entrada_propria" ? "100% " : "-"}R${" "}
                    {formatBrl(ev.amount)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
