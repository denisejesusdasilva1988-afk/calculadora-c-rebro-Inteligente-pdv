import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  Building2,
  Calculator,
  Check,
  Clock,
  Download,
  Edit3,
  Plus,
  Printer,
  Scale,
  Share2,
  ShieldAlert,
  Trash2,
  TrendingUp,
  Truck
} from "lucide-react";
import {
  formatBrl,
  formatWeightKgDetailed,
  resolveScrapMaterialUnit,
  roundCurrencyBrl,
  roundWeightKg
} from "../../utils/scrapHardwareHelper";
import {
  BagsProofLineInput,
  buildBagsScaleProofPayload,
  ReportBuyerRow,
  ReportScrapMaterialItem,
  ScrapBuyerProfile
} from "../../utils/scrapReportsHelper";
import { ThermalCanvasReceiptPayload } from "../../utils/thermalPrinterHelper";

interface ScrapBuyersCompareCardProps {
  materials: ReportScrapMaterialItem[];
  buyers: ScrapBuyerProfile[];
  buyerRows: ReportBuyerRow[];
  periodLabel: string;
  storeName?: string;
  storeCnpj?: string;
  roundingLossTotal?: number;
  isGeneratingFunPrint?: boolean;
  onSaveBuyers: (nextBuyers: ScrapBuyerProfile[]) => void;
  onOpenBatchSaleForBuyer: (buyerId?: string) => void;
  onPrintProof57mm?: (payload: ThermalCanvasReceiptPayload) => void;
  onDownloadProofPng?: (payload: ThermalCanvasReceiptPayload, dateTag: string) => void;
  onShareProofFunPrint?: (payload: ThermalCanvasReceiptPayload, dateTag: string) => void;
  onShareProofWhatsApp?: (text: string) => void;
}

export const ScrapBuyersCompareCard: React.FC<ScrapBuyersCompareCardProps> = ({
  materials,
  buyers,
  buyerRows,
  periodLabel,
  storeName = "FERRO VELHO DW",
  storeCnpj,
  roundingLossTotal = 0,
  isGeneratingFunPrint = false,
  onSaveBuyers,
  onOpenBatchSaleForBuyer,
  onPrintProof57mm,
  onDownloadProofPng,
  onShareProofFunPrint,
  onShareProofWhatsApp
}) => {
  const [simMode, setSimMode] = useState<"patio_atual" | "simulacao_manual">("patio_atual");
  const [simWeightsByMatId, setSimWeightsByMatId] = useState<Record<string, string>>({});
  const [editingBuyerId, setEditingBuyerId] = useState<string | null>(null);
  const [newBuyerName, setNewBuyerName] = useState<string>("");
  const [newBuyerNotes, setNewBuyerNotes] = useState<string>("");
  const [newBuyerOpenHours, setNewBuyerOpenHours] = useState<string>("");
  const [newBuyerPayTiming, setNewBuyerPayTiming] = useState<"na_hora" | "fim_do_dia" | "prazo">("na_hora");
  const [onlyFastPayFilter, setOnlyFastPayFilter] = useState<boolean>(false);
  const [confirmDeleteBuyerId, setConfirmDeleteBuyerId] = useState<string | null>(null);
  const [showAllMaterialsForPrice, setShowAllMaterialsForPrice] = useState<boolean>(false);
  const [showBagsTarePanel, setShowBagsTarePanel] = useState<boolean>(false);
  const [selectedProofBuyerId, setSelectedProofBuyerId] = useState<string>("base");
  const [bagsDraftByMatId, setBagsDraftByMatId] = useState<
    Record<string, { grossStr?: string; bagsCountStr?: string; tareTotalStr?: string }>
  >(() => {
    try {
      const raw = localStorage.getItem("pdv_dw_bags_tare_draft_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch {}
    return {};
  });

  const updateBagDraft = (
    matId: string,
    patch: { grossStr?: string; bagsCountStr?: string; tareTotalStr?: string }
  ) => {
    setBagsDraftByMatId((prev) => {
      const next = {
        ...prev,
        [matId]: {
          ...(prev[matId] || {}),
          ...patch
        }
      };
      try {
        localStorage.setItem("pdv_dw_bags_tare_draft_v1", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const activeEditingBuyer = useMemo(
    () => buyers.find((b) => b.id === editingBuyerId) || null,
    [buyers, editingBuyerId]
  );

  // Materiais ativos no pátio ou relevantes para comparar
  const activeLotMaterials = useMemo(() => {
    if (simMode === "patio_atual") {
      const inStock = materials.filter((m) => (Number(m.stockKg) || 0) > 0);
      return inStock.length > 0 ? inStock : materials.slice(0, 6);
    }
    return materials;
  }, [materials, simMode]);

  // Calcula quantidade e custo base do lote avaliado (Pátio Hoje ou Simulação Manual)
  const batchAssessment = useMemo(() => {
    let totalKg = 0;
    let totalLiters = 0;
    let totalBuyCost = 0;
    let defaultSellRevenue = 0;

    const lines: {
      material: ReportScrapMaterialItem;
      qty: number;
      unit: "kg" | "L";
      buyPrice: number;
      defaultSellPrice: number;
      buyCost: number;
    }[] = [];

    materials.forEach((m) => {
      const unit = resolveScrapMaterialUnit(m);
      const qty =
        simMode === "patio_atual"
          ? roundWeightKg(Number(m.stockKg) || 0)
          : roundWeightKg(parseFloat((simWeightsByMatId[m.id] || "").replace(",", ".")) || 0);

      if (qty <= 0) return;

      const buyP = Math.max(0, Number(m.buyPricePerKg) || 0);
      const sellP = Math.max(0, Number(m.sellPricePerKg) || 0);
      const lineCost = roundCurrencyBrl(qty * buyP);
      const lineDefaultRev = roundCurrencyBrl(qty * sellP);

      if (unit === "L") totalLiters = roundWeightKg(totalLiters + qty);
      else totalKg = roundWeightKg(totalKg + qty);

      totalBuyCost = roundCurrencyBrl(totalBuyCost + lineCost);
      defaultSellRevenue = roundCurrencyBrl(defaultSellRevenue + lineDefaultRev);

      lines.push({
        material: m,
        qty,
        unit,
        buyPrice: buyP,
        defaultSellPrice: sellP,
        buyCost: lineCost
      });
    });

    const defaultExpectedProfit = Number((defaultSellRevenue - totalBuyCost).toFixed(2));
    return {
      totalKg,
      totalLiters,
      totalBuyCost,
      defaultSellRevenue,
      defaultExpectedProfit,
      lines
    };
  }, [materials, simMode, simWeightsByMatId]);

  // Cálculos de Conferência de Bags (Peso Bruto na Minha Balança − Tara das Bags = Peso Líquido Real)
  const bagsAssessment = useMemo(() => {
    const selectedBuyerObj = buyers.find((b) => b.id === selectedProofBuyerId) || null;
    const candidateMats =
      batchAssessment.lines.length > 0
        ? batchAssessment.lines.map((l) => l.material)
        : materials.slice(0, 8);

    let totalGrossKg = 0;
    let totalTareKg = 0;
    let totalNetKg = 0;
    let totalBags = 0;
    let totalBuyCost = 0;
    let totalExpectedReceive = 0;

    const proofLines: BagsProofLineInput[] = candidateMats
      .map((m) => {
        const draft = bagsDraftByMatId[m.id] || {};
        const defaultGross = roundWeightKg(
          simMode === "patio_atual"
            ? Number(m.stockKg) || 0
            : parseFloat((simWeightsByMatId[m.id] || "").replace(",", ".")) || 0
        );
        const grossKg =
          draft.grossStr !== undefined && draft.grossStr !== ""
            ? roundWeightKg(parseFloat(draft.grossStr.replace(",", ".")) || 0)
            : defaultGross;
        const bagsCount = Math.max(0, parseInt(draft.bagsCountStr || (grossKg > 0 ? "1" : "0"), 10) || 0);
        const tareKg = roundWeightKg(parseFloat((draft.tareTotalStr || "").replace(",", ".")) || 0);
        const netKg = Math.max(0, roundWeightKg(grossKg - tareKg));

        if (grossKg <= 0 && tareKg <= 0) return null;

        const unit = resolveScrapMaterialUnit(m);
        const buyP = Math.max(0, Number(m.buyPricePerKg) || 0);
        const customSell = selectedBuyerObj?.pricesByMaterialId?.[m.id];
        const sellP =
          typeof customSell === "number" && customSell > 0
            ? customSell
            : Math.max(0, Number(m.sellPricePerKg) || 0);
        const buyCostTotal = roundCurrencyBrl(netKg * buyP);
        const expectedReceiveTotal = roundCurrencyBrl(netKg * sellP);

        totalGrossKg = roundWeightKg(totalGrossKg + grossKg);
        totalTareKg = roundWeightKg(totalTareKg + tareKg);
        totalNetKg = roundWeightKg(totalNetKg + netKg);
        totalBags += bagsCount;
        totalBuyCost = roundCurrencyBrl(totalBuyCost + buyCostTotal);
        totalExpectedReceive = roundCurrencyBrl(totalExpectedReceive + expectedReceiveTotal);

        return {
          materialName: m.name,
          emoji: m.emoji,
          unit,
          grossKg,
          bagsCount,
          tareKg,
          netKg,
          buyPricePerKg: buyP,
          sellPricePerKg: sellP,
          buyCostTotal,
          expectedReceiveTotal,
          materialId: m.id
        };
      })
      .filter((x): x is BagsProofLineInput & { materialId: string } => Boolean(x));

    const grossProfit = Number((totalExpectedReceive - totalBuyCost).toFixed(2));
    const netProfitAfterRounding = Number((grossProfit - Math.max(0, roundingLossTotal)).toFixed(2));

    return {
      buyerLabel: selectedBuyerObj ? selectedBuyerObj.name : "Tabela Base do Pátio",
      proofLines,
      totalGrossKg,
      totalTareKg,
      totalNetKg,
      totalBags,
      totalBuyCost,
      totalExpectedReceive,
      grossProfit,
      netProfitAfterRounding
    };
  }, [
    buyers,
    selectedProofBuyerId,
    batchAssessment.lines,
    materials,
    bagsDraftByMatId,
    simMode,
    simWeightsByMatId,
    roundingLossTotal
  ]);

  const buildBagsWhatsAppText = () => {
    const header = [
      `⚖️ *PROVA DE BALANÇA & TARA DE BAGS*`,
      `Destino: *${bagsAssessment.buyerLabel}*`,
      `Data: ${new Date().toLocaleString("pt-BR")}`,
      ``
    ];
    const items = bagsAssessment.proofLines.map(
      (ln) =>
        `• ${ln.emoji} *${ln.materialName}*: Bruto ${formatWeightKgDetailed(ln.grossKg)} ${ln.unit} − Tara ${formatWeightKgDetailed(ln.tareKg)} ${ln.unit} (${ln.bagsCount} bag) = *Líquido ${formatWeightKgDetailed(ln.netKg)} ${ln.unit}* × R$ ${formatBrl(ln.sellPricePerKg)} = *R$ ${formatBrl(ln.expectedReceiveTotal)}*`
    );
    const footer = [
      ``,
      `📦 Peso Bruto Total: *${formatWeightKgDetailed(bagsAssessment.totalGrossKg)} kg* (${bagsAssessment.totalBags} bags)`,
      `➖ Desconto Tara Bags: *−${formatWeightKgDetailed(bagsAssessment.totalTareKg)} kg*`,
      `✅ *Peso Líquido Final:* *${formatWeightKgDetailed(bagsAssessment.totalNetKg)} kg*`,
      `💵 *TOTAL A RECEBER LÁ:* *R$ ${formatBrl(bagsAssessment.totalExpectedReceive)}*`,
      `📊 Lucro Bruto Previsto: *+R$ ${formatBrl(bagsAssessment.grossProfit)}*${
        roundingLossTotal > 0 ? ` | Líquido (c/ arred.): *+R$ ${formatBrl(bagsAssessment.netProfitAfterRounding)}*` : ""
      }`
    ];
    return [...header, ...items, ...footer].join("\n");
  };

  // Compara cada Ferro Velho cadastrado para o lote atual
  const buyerComparisons = useMemo(() => {
    return buyers
      .filter((b) => !onlyFastPayFilter || (b.payTiming || "na_hora") === "na_hora")
      .map((buyer) => {
        let revenue = 0;
        let pricedLinesCount = 0;

        batchAssessment.lines.forEach((ln) => {
          const customPrice = buyer.pricesByMaterialId?.[ln.material.id];
          const effectiveSellPrice =
            typeof customPrice === "number" && customPrice > 0
              ? customPrice
              : ln.defaultSellPrice;
          if (typeof customPrice === "number" && customPrice > 0) pricedLinesCount += 1;
          revenue = roundCurrencyBrl(revenue + roundCurrencyBrl(ln.qty * effectiveSellPrice));
        });

        const profit = Number((revenue - batchAssessment.totalBuyCost).toFixed(2));
        const marginPct = revenue > 0 ? Number(((profit / revenue) * 100).toFixed(1)) : 0;
        const drop15Revenue = roundCurrencyBrl(revenue * 0.85);
        const drop15Profit = Number((drop15Revenue - batchAssessment.totalBuyCost).toFixed(2));

        return {
          buyer,
          revenue,
          profit,
          marginPct,
          drop15Revenue,
          drop15Profit,
          pricedLinesCount
        };
      })
      .sort((a, b) => b.revenue - a.revenue);
  }, [buyers, batchAssessment, onlyFastPayFilter]);

  const bestBuyerComparison = buyerComparisons[0] || null;
  const secondBuyerComparison = buyerComparisons[1] || null;

  // Escudo Anti-Prejuízo: verifica materiais onde o preço pago no portão está apertado ou perigoso se a cotação cair
  const riskyPriceAlerts = useMemo(() => {
    const candidates =
      batchAssessment.lines.length > 0
        ? batchAssessment.lines.map((l) => l.material)
        : materials.filter((m) => (Number(m.buyPricePerKg) || 0) > 0 && (Number(m.sellPricePerKg) || 0) > 0);

    return candidates
      .map((m) => {
        const buyP = Math.max(0, Number(m.buyPricePerKg) || 0);
        const baseSell = Math.max(0, Number(m.sellPricePerKg) || 0);
        const buyerPrices = buyers
          .map((b) => Number(b.pricesByMaterialId?.[m.id] || 0))
          .filter((p) => p > 0);
        const allSellPrices = [...buyerPrices, ...(baseSell > 0 ? [baseSell] : [])];
        const minSell = allSellPrices.length > 0 ? Math.min(...allSellPrices) : 0;
        if (buyP <= 0 || minSell <= 0) return null;

        const safeMaxBuy = roundCurrencyBrl(minSell * 0.65);
        const drop15Sell = roundCurrencyBrl(minSell * 0.85);
        if (buyP <= safeMaxBuy) return null;

        return {
          material: m,
          unit: resolveScrapMaterialUnit(m),
          buyPrice: buyP,
          minSellPrice: minSell,
          drop15SellPrice: drop15Sell,
          safeMaxBuy,
          isDirectLossNow: buyP >= minSell,
          isLossOnDrop15: buyP >= drop15Sell
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [batchAssessment.lines, materials, buyers]);

  // Melhor comprador material por material (caso queira dividir a carga)
  const bestPerMaterialSummary = useMemo(() => {
    if (buyers.length === 0 || batchAssessment.lines.length === 0) return [];
    return batchAssessment.lines
      .map((ln) => {
        let bestName = "Tabela Base";
        let bestPrice = ln.defaultSellPrice;
        buyers.forEach((b) => {
          const p = Number(b.pricesByMaterialId?.[ln.material.id] || 0);
          if (p > bestPrice) {
            bestPrice = p;
            bestName = b.name;
          }
        });
        return {
          material: ln.material,
          unit: ln.unit,
          qty: ln.qty,
          bestName,
          bestPrice,
          expectedTotal: roundCurrencyBrl(ln.qty * bestPrice)
        };
      })
      .filter((x) => x.bestPrice > 0);
  }, [buyers, batchAssessment.lines]);

  const handleAddBuyer = () => {
    const cleanName = newBuyerName.trim();
    if (!cleanName) return;
    const defaultPrices: Record<string, number> = {};
    materials.forEach((m) => {
      if ((Number(m.sellPricePerKg) || 0) > 0) {
        defaultPrices[m.id] = Number(m.sellPricePerKg);
      }
    });
    const created: ScrapBuyerProfile = {
      id: `fv_buyer_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: cleanName,
      notes: newBuyerNotes.trim(),
      openHours: newBuyerOpenHours.trim(),
      payTiming: newBuyerPayTiming,
      lastUpdatedAt: new Date().toLocaleDateString("pt-BR"),
      pricesByMaterialId: defaultPrices
    };
    onSaveBuyers([created, ...buyers]);
    setNewBuyerName("");
    setNewBuyerNotes("");
    setNewBuyerOpenHours("");
    setNewBuyerPayTiming("na_hora");
    setEditingBuyerId(created.id);
  };

  const handleUpdateBuyerPrice = (buyerId: string, matId: string, rawVal: string) => {
    const parsed = Math.max(0, roundCurrencyBrl(parseFloat(rawVal.replace(",", ".")) || 0));
    const todayLabel = new Date().toLocaleDateString("pt-BR");
    onSaveBuyers(
      buyers.map((b) => {
        if (b.id !== buyerId) return b;
        return {
          ...b,
          lastUpdatedAt: todayLabel,
          pricesByMaterialId: {
            ...(b.pricesByMaterialId || {}),
            [matId]: parsed
          }
        };
      })
    );
  };

  const handleUpdateBuyerMeta = (
    buyerId: string,
    patch: Partial<Pick<ScrapBuyerProfile, "openHours" | "payTiming" | "notes">>
  ) => {
    const todayLabel = new Date().toLocaleDateString("pt-BR");
    onSaveBuyers(
      buyers.map((b) => (b.id === buyerId ? { ...b, ...patch, lastUpdatedAt: todayLabel } : b))
    );
  };

  const materialsToEditForBuyer = useMemo(() => {
    if (showAllMaterialsForPrice) return materials;
    const priority = materials.filter(
      (m) =>
        (Number(m.stockKg) || 0) > 0 ||
        (Number(m.sellPricePerKg) || 0) > 0 ||
        (Number(m.buyPricePerKg) || 0) > 0
    );
    return priority.length > 0 ? priority : materials.slice(0, 8);
  }, [materials, showAllMaterialsForPrice]);

  return (
    <div className="space-y-4 text-left">
      {/* BLOCO 1: PREVISÃO ANTES DE REVENDER + COMPARADOR MULTI-FERROS-VELHOS */}
      <div className="bg-slate-900 border border-cyan-500/35 rounded-3xl p-4 sm:p-5 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-bold text-cyan-300 flex-wrap">
              <span>Previsão Antes de Revender</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-300">Sem Achismos</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300">Vários Ferros Velhos</span>
            </div>
            <h4 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Calculator className="w-5 h-5 text-cyan-400 shrink-0" />
              <span>Quanto Vou Faturar &amp; Qual Ferro Velho Paga Melhor</span>
            </h4>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Veja antes mesmo de sair na carrocinha quanto você vai receber pelo material do pátio,
              compare preços únicos de cada ferro velho e descubra onde lucra mais.
            </p>
          </div>

          <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-xl border border-white/10 shrink-0 self-start lg:self-center">
            <button
              type="button"
              onClick={() => setSimMode("patio_atual")}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer transition-colors ${
                simMode === "patio_atual"
                  ? "bg-emerald-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              📦 Pátio de Hoje
            </button>
            <button
              type="button"
              onClick={() => setSimMode("simulacao_manual")}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer transition-colors ${
                simMode === "simulacao_manual"
                  ? "bg-cyan-400 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              🧮 Simular Carga
            </button>
          </div>
        </div>

        {/* MODO SIMULAÇÃO MANUAL (DIGITAR PESOS ANTES DE SAIR) */}
        {simMode === "simulacao_manual" && (
          <div className="p-3.5 bg-slate-950 rounded-2xl border border-cyan-500/30 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-black text-cyan-300">
                Digite os kg/L que estão indo na carrocinha para calcular antes de chegar lá:
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const filled: Record<string, string> = {};
                    materials.forEach((m) => {
                      if ((Number(m.stockKg) || 0) > 0) {
                        filled[m.id] = String(roundWeightKg(m.stockKg));
                      }
                    });
                    setSimWeightsByMatId(filled);
                  }}
                  className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 font-black text-[11px] rounded-lg border border-emerald-500/35 cursor-pointer"
                >
                  Copiar Pátio Hoje
                </button>
                <button
                  type="button"
                  onClick={() => setSimWeightsByMatId({})}
                  className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-[11px] rounded-lg border border-white/10 cursor-pointer"
                >
                  Zerar
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[220px] overflow-y-auto pr-1">
              {materials.slice(0, 16).map((m) => {
                const u = resolveScrapMaterialUnit(m);
                return (
                  <label
                    key={m.id}
                    className="p-2 bg-slate-900 rounded-xl border border-white/10 text-xs space-y-1 block"
                  >
                    <span className="font-bold text-white truncate block text-[11px]">
                      {m.emoji} {m.name}
                    </span>
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={simWeightsByMatId[m.id] || ""}
                        onChange={(e) =>
                          setSimWeightsByMatId((prev) => ({ ...prev, [m.id]: e.target.value }))
                        }
                        placeholder="0.00"
                        className="w-full min-h-[34px] bg-slate-950 border border-cyan-500/35 rounded-lg px-2 text-center font-mono font-black text-white text-xs outline-none"
                      />
                      <span className="text-[10.5px] font-bold text-slate-400 shrink-0">{u}</span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* RESUMO PREVISÃO ANTES DE VENDER */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 tabular-nums">
          <div className="p-3 bg-slate-950 rounded-2xl border border-white/10">
            <span className="text-[11px] font-bold text-slate-400 block">Peso / Litro do Lote</span>
            <strong className="text-lg font-mono font-black text-white">
              {formatWeightKgDetailed(batchAssessment.totalKg)} kg
              {batchAssessment.totalLiters > 0
                ? ` + ${formatWeightKgDetailed(batchAssessment.totalLiters)} L`
                : ""}
            </strong>
          </div>
          <div className="p-3 bg-slate-950 rounded-2xl border border-amber-500/30">
            <span className="text-[11px] font-bold text-amber-300 block">Quanto Paguei (Custo)</span>
            <strong className="text-lg font-mono font-black text-amber-300">
              R$ {formatBrl(batchAssessment.totalBuyCost)}
            </strong>
          </div>
          <div className="p-3 bg-slate-950 rounded-2xl border border-cyan-500/35">
            <span className="text-[11px] font-bold text-cyan-300 block">Previsão de Faturar (Base)</span>
            <strong className="text-lg font-mono font-black text-cyan-300">
              R$ {formatBrl(batchAssessment.defaultSellRevenue)}
            </strong>
          </div>
          <div className="p-3 bg-slate-950 rounded-2xl border border-emerald-500/40">
            <span className="text-[11px] font-bold text-emerald-300 block">Lucro Previsto (Antes de Ir)</span>
            <strong
              className={`text-lg font-mono font-black ${
                batchAssessment.defaultExpectedProfit >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {batchAssessment.defaultExpectedProfit >= 0 ? "+" : ""}R${" "}
              {formatBrl(batchAssessment.defaultExpectedProfit)}
            </strong>
          </div>
        </div>

        {/* CONFERÊNCIA DE BAGS (BIG BAGS) & DESCONTO DE TARA + PROVA DA MINHA BALANÇA */}
        <div className="p-3.5 bg-slate-950 rounded-2xl border border-cyan-500/35 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <strong className="text-sm font-black text-cyan-300 flex items-center gap-1.5">
                <Scale className="w-4 h-4 shrink-0" />
                <span>Conferência das Bags (Desconto de Tara) &amp; Prova da Minha Balança</span>
              </strong>
              <span className="text-[11px] text-slate-300 block mt-0.5">
                Pese suas Bags cheias, desconte o peso dos sacos (Tara) e gere a notinha/foto de prova antes de ir no ferro velho para ninguém te passar a perna.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowBagsTarePanel((v) => !v)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl font-black text-xs cursor-pointer whitespace-nowrap shrink-0 border ${
                showBagsTarePanel
                  ? "bg-cyan-400 text-slate-950 border-cyan-300"
                  : "bg-slate-900 hover:bg-slate-800 text-cyan-300 border-cyan-500/40"
              }`}
            >
              {showBagsTarePanel ? "Ocultar Pesagem de Bags" : "⚖️ Pesar Bags & Gerar Prova"}
            </button>
          </div>

          {showBagsTarePanel && (
            <div className="space-y-3 pt-2 border-t border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-300">Ferro Velho de Destino:</span>
                  <select
                    value={selectedProofBuyerId}
                    onChange={(e) => setSelectedProofBuyerId(e.target.value)}
                    className="min-h-[38px] bg-slate-900 border border-white/15 rounded-xl px-2.5 text-xs text-white font-bold outline-none"
                  >
                    <option value="base">Tabela Base do Pátio</option>
                    {buyers.map((b) => (
                      <option key={b.id} value={b.id}>
                        🏭 {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBagsDraftByMatId({});
                    try {
                      localStorage.removeItem("pdv_dw_bags_tare_draft_v1");
                    } catch {}
                  }}
                  className="min-h-[36px] px-2.5 bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px] font-bold rounded-lg border border-white/10 cursor-pointer"
                >
                  Restaurar Pesos do Pátio
                </button>
              </div>

              {bagsAssessment.proofLines.length === 0 ? (
                <div className="p-4 bg-slate-900 rounded-xl text-xs text-slate-400 text-center">
                  Nenhum material com peso para pesar nas Bags. Lance pesos no Pátio ou ative Simular Carga acima.
                </div>
              ) : (
                <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                  {bagsAssessment.proofLines.map((ln) => {
                    const matId = (ln as BagsProofLineInput & { materialId: string }).materialId;
                    const draft = bagsDraftByMatId[matId] || {};
                    return (
                      <div
                        key={matId}
                        className="p-3 bg-slate-900 rounded-xl border border-white/10 space-y-2 text-xs tabular-nums"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-white text-sm">
                            {ln.emoji} {ln.materialName}
                          </span>
                          <span className="font-mono text-[11px] text-slate-300">
                            Pago: R$ {formatBrl(ln.buyPricePerKg)}/{ln.unit} · Revenda:{" "}
                            <strong className="text-cyan-300">R$ {formatBrl(ln.sellPricePerKg)}/{ln.unit}</strong>
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <label className="space-y-0.5 block">
                            <span className="text-[10px] text-slate-400 block">Bruto na Balança ({ln.unit})</span>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={draft.grossStr !== undefined ? draft.grossStr : String(ln.grossKg).replace(".", ",")}
                              onChange={(e) => updateBagDraft(matId, { grossStr: e.target.value })}
                              className="w-full min-h-[38px] bg-slate-950 border border-white/15 rounded-lg px-2 font-mono font-black text-white text-xs outline-none"
                            />
                          </label>

                          <label className="space-y-0.5 block">
                            <span className="text-[10px] text-slate-400 block">Qtd Bags / Sacos</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={draft.bagsCountStr !== undefined ? draft.bagsCountStr : String(ln.bagsCount)}
                              onChange={(e) => updateBagDraft(matId, { bagsCountStr: e.target.value.replace(/\D/g, "") })}
                              className="w-full min-h-[38px] bg-slate-950 border border-white/15 rounded-lg px-2 font-mono font-black text-white text-xs outline-none"
                            />
                          </label>

                          <label className="space-y-0.5 block">
                            <span className="text-[10px] text-amber-300 block">Desconto Tara Bags ({ln.unit})</span>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={draft.tareTotalStr || ""}
                              onChange={(e) => updateBagDraft(matId, { tareTotalStr: e.target.value })}
                              placeholder="Ex: 1,500"
                              className="w-full min-h-[38px] bg-slate-950 border border-amber-500/40 rounded-lg px-2 font-mono font-black text-amber-300 text-xs outline-none"
                            />
                          </label>

                          <div className="p-2 bg-slate-950 rounded-lg border border-emerald-500/30 flex flex-col justify-center">
                            <span className="text-[10px] text-emerald-300">Líquido × R$ Lá</span>
                            <strong className="font-mono font-black text-emerald-300 text-xs">
                              {formatWeightKgDetailed(ln.netKg)} {ln.unit} = R$ {formatBrl(ln.expectedReceiveTotal)}
                            </strong>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1 text-[10.5px]">
                          <span className="text-slate-400 mr-1">Tara rápida:</span>
                          {[0, 0.5, 1, 1.5, 2].map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => updateBagDraft(matId, { tareTotalStr: t === 0 ? "" : String(t).replace(".", ",") })}
                              className="px-2 py-0.5 rounded bg-slate-950 hover:bg-amber-500 hover:text-slate-950 border border-white/10 text-amber-200 font-mono cursor-pointer"
                            >
                              {t === 0 ? "Sem Tara" : `-${t} kg`}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* RESUMO DA PROVA DE BAGS + BOTÕES DE IMPRIMIR / FUN PRINT / GALERIA */}
              {bagsAssessment.proofLines.length > 0 && (
                <div className="p-3 bg-slate-900 rounded-xl border border-emerald-500/35 space-y-2.5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Bruto − Tara ({bagsAssessment.totalBags} bags)</span>
                      <strong className="font-mono text-white">
                        {formatWeightKgDetailed(bagsAssessment.totalGrossKg)} − {formatWeightKgDetailed(bagsAssessment.totalTareKg)} kg
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-cyan-300 block">Peso Líquido Final</span>
                      <strong className="font-mono font-black text-cyan-300">
                        {formatWeightKgDetailed(bagsAssessment.totalNetKg)} kg
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-emerald-300 block">Total a Receber Lá</span>
                      <strong className="font-mono font-black text-emerald-300">
                        R$ {formatBrl(bagsAssessment.totalExpectedReceive)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-amber-300 block">Lucro Previsto (Líq.)</span>
                      <strong className={`font-mono font-black ${bagsAssessment.netProfitAfterRounding >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        {bagsAssessment.netProfitAfterRounding >= 0 ? "+" : ""}R$ {formatBrl(bagsAssessment.netProfitAfterRounding)}
                      </strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {onShareProofFunPrint && (
                      <button
                        type="button"
                        disabled={isGeneratingFunPrint}
                        onClick={() =>
                          onShareProofFunPrint(
                            buildBagsScaleProofPayload({
                              buyerName: bagsAssessment.buyerLabel,
                              storeName,
                              storeCnpj,
                              lines: bagsAssessment.proofLines,
                              roundingLoss: roundingLossTotal
                            }),
                            `prova_bags_${new Date().toISOString().slice(0, 10)}`
                          )
                        }
                        className="min-h-[40px] px-3 py-1.5 bg-pink-500 hover:bg-pink-400 text-white font-black text-xs rounded-xl cursor-pointer disabled:opacity-50"
                      >
                        🐱 Fun Print (Prova)
                      </button>
                    )}
                    {onDownloadProofPng && (
                      <button
                        type="button"
                        disabled={isGeneratingFunPrint}
                        onClick={() =>
                          onDownloadProofPng(
                            buildBagsScaleProofPayload({
                              buyerName: bagsAssessment.buyerLabel,
                              storeName,
                              storeCnpj,
                              lines: bagsAssessment.proofLines,
                              roundingLoss: roundingLossTotal
                            }),
                            `prova_bags_${new Date().toISOString().slice(0, 10)}`
                          )
                        }
                        className="min-h-[40px] px-3 py-1.5 bg-slate-950 hover:bg-slate-800 text-cyan-300 font-black text-xs rounded-xl border border-cyan-500/40 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>🖼️ Salvar Prova (.JPG)</span>
                      </button>
                    )}
                    {onPrintProof57mm && (
                      <button
                        type="button"
                        onClick={() =>
                          onPrintProof57mm(
                            buildBagsScaleProofPayload({
                              buyerName: bagsAssessment.buyerLabel,
                              storeName,
                              storeCnpj,
                              lines: bagsAssessment.proofLines,
                              roundingLoss: roundingLossTotal
                            })
                          )
                        }
                        className="min-h-[40px] px-3 py-1.5 bg-slate-950 hover:bg-slate-800 text-white font-bold text-xs rounded-xl border border-white/15 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Imprimir 57mm</span>
                      </button>
                    )}
                    {onShareProofWhatsApp && (
                      <button
                        type="button"
                        onClick={() => onShareProofWhatsApp(buildBagsWhatsAppText())}
                        className="min-h-[40px] px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>WhatsApp Prova</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ESCUDO ANTI-PREJUÍZO: SIMULAÇÃO DE QUEDA DE PREÇO (-15%) + PREÇO MÁXIMO SEGURO */}
        {(batchAssessment.defaultSellRevenue > 0 || riskyPriceAlerts.length > 0) && (
          <div className="p-3.5 bg-slate-950 rounded-2xl border border-amber-400/35 space-y-2.5 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-black text-amber-300">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Escudo Anti-Prejuízo (Se o Ferro Velho Abaixar o Preço Hoje)</span>
              </div>
              {batchAssessment.defaultSellRevenue > 0 && (() => {
                const drop15Rev = roundCurrencyBrl(batchAssessment.defaultSellRevenue * 0.85);
                const drop15Prof = Number((drop15Rev - batchAssessment.totalBuyCost).toFixed(2));
                return (
                  <span
                    className={`px-2.5 py-1 rounded-lg font-mono font-black text-[11px] tabular-nums ${
                      drop15Prof < 0
                        ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                        : "bg-amber-500/15 text-amber-200 border border-amber-500/30"
                    }`}
                  >
                    Teste Queda −15%: Recebe R$ {formatBrl(drop15Rev)} ·{" "}
                    {drop15Prof >= 0
                      ? `Ainda lucra +R$ ${formatBrl(drop15Prof)}`
                      : `Prejuízo de −R$ ${formatBrl(Math.abs(drop15Prof))}`}
                  </span>
                );
              })()}
            </div>

            {riskyPriceAlerts.length > 0 ? (
              <div className="space-y-1.5">
                <span className="text-[11px] text-slate-300 block">
                  Atenção: como os ferros velhos mudam o preço (ex: PET caiu de R$ 3,50 para R$ 3,00), compre no portão deixando margem de segurança:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {riskyPriceAlerts.map((r) => (
                    <span
                      key={r.material.id}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border tabular-nums ${
                        r.isDirectLossNow || r.isLossOnDrop15
                          ? "bg-rose-950/50 text-rose-200 border-rose-500/45"
                          : "bg-amber-950/40 text-amber-200 border-amber-500/35"
                      }`}
                    >
                      ⚠️ {r.material.emoji} {r.material.name}: paga R$ {formatBrl(r.buyPrice)}/{r.unit} ·{" "}
                      <strong className="text-white">
                        Máximo seguro p/ não perder: R$ {formatBrl(r.safeMaxBuy)}/{r.unit}
                      </strong>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <span className="text-[11px] text-emerald-300 block">
                ✅ Seus preços pagos no portão estão com folga segura mesmo se a tabela dos ferros velhos cair hoje.
              </span>
            )}
          </div>
        )}

        {/* COMPARAÇÃO LADO A LADO DOS FERROS VELHOS CADASTRADOS */}
        <div className="space-y-3 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h5 className="text-sm font-black text-white flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-amber-400" />
                <span>Meus Ferros Velhos Compradores ({buyers.length})</span>
              </h5>
              <span className="text-[11px] text-slate-400 block">
                Cadastre horário de funcionamento, se paga na hora (giro rápido) e o preço de cada material.
              </span>
            </div>

            {buyers.length > 0 && (
              <button
                type="button"
                onClick={() => setOnlyFastPayFilter((v) => !v)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-[11px] font-black border cursor-pointer transition-colors self-start sm:self-center ${
                  onlyFastPayFilter
                    ? "bg-emerald-500 text-slate-950 border-emerald-400"
                    : "bg-slate-950 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/15"
                }`}
              >
                💵 {onlyFastPayFilter ? "Mostrando Só Paga na Hora" : "Só Giro Rápido (Paga na Hora)"}
              </button>
            )}
          </div>

          {/* FORMULÁRIO RÁPIDO PARA ADICIONAR NOVO FERRO VELHO */}
          <div className="p-3 bg-slate-950 rounded-2xl border border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <input
              type="text"
              value={newBuyerName}
              onChange={(e) => setNewBuyerName(e.target.value)}
              placeholder="Nome do Ferro Velho (ex: Ferro Velho do Zé)"
              className="sm:col-span-4 min-h-[42px] bg-slate-900 border border-white/15 rounded-xl px-3 text-xs text-white font-bold outline-none"
            />
            <input
              type="text"
              value={newBuyerOpenHours}
              onChange={(e) => setNewBuyerOpenHours(e.target.value)}
              placeholder="Horário e dias (ex: Seg-Sex 08h-17h · Sáb 08h-12h)"
              className="sm:col-span-3 min-h-[42px] bg-slate-900 border border-white/10 rounded-xl px-3 text-xs text-slate-200 outline-none"
            />
            <select
              value={newBuyerPayTiming}
              onChange={(e) => setNewBuyerPayTiming(e.target.value as "na_hora" | "fim_do_dia" | "prazo")}
              className="sm:col-span-2 min-h-[42px] bg-slate-900 border border-white/15 rounded-xl px-2.5 text-xs text-emerald-300 font-bold outline-none cursor-pointer"
            >
              <option value="na_hora">💵 Paga na Hora</option>
              <option value="fim_do_dia">🌇 Fim do Dia</option>
              <option value="prazo">⏳ A Prazo</option>
            </select>
            <input
              type="text"
              value={newBuyerNotes}
              onChange={(e) => setNewBuyerNotes(e.target.value)}
              placeholder="Obs (ex: Bom no PET)"
              className="sm:col-span-3 min-h-[42px] bg-slate-900 border border-white/10 rounded-xl px-3 text-xs text-slate-200 outline-none"
            />
            <button
              type="button"
              onClick={handleAddBuyer}
              disabled={!newBuyerName.trim()}
              className="sm:col-span-12 min-h-[42px] px-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Cadastrar Ferro Velho</span>
            </button>
          </div>

          {/* RANKING DE QUEM PAGA MELHOR NESTE LOTE */}
          {buyerComparisons.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {buyerComparisons.map((cmp, idx) => {
                const isBest = idx === 0 && cmp.revenue > 0;
                const diffFromSecond =
                  isBest && secondBuyerComparison
                    ? roundCurrencyBrl(cmp.revenue - secondBuyerComparison.revenue)
                    : 0;
                const isEditing = editingBuyerId === cmp.buyer.id;
                const payTiming = cmp.buyer.payTiming || "na_hora";

                return (
                  <div
                    key={cmp.buyer.id}
                    className={`p-3.5 rounded-2xl border space-y-2.5 transition-colors ${
                      isBest
                        ? "bg-emerald-950/35 border-emerald-400/60"
                        : "bg-slate-950 border-white/10"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-black text-white text-sm truncate">
                            {cmp.buyer.name}
                          </span>
                          {isBest && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-400 text-slate-950 font-black text-[10px] inline-flex items-center gap-1">
                              <Award className="w-3 h-3" />
                              PAGA MELHOR
                              {diffFromSecond > 0 ? ` (+R$ ${formatBrl(diffFromSecond)})` : ""}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                          <span
                            className={`px-2 py-0.5 rounded-md font-black ${
                              payTiming === "na_hora"
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35"
                                : payTiming === "fim_do_dia"
                                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/35"
                                : "bg-amber-500/20 text-amber-300 border border-amber-500/35"
                            }`}
                          >
                            {payTiming === "na_hora"
                              ? "💵 Paga na Hora (Giro Rápido)"
                              : payTiming === "fim_do_dia"
                              ? "🌇 Paga Fim do Dia"
                              : "⏳ Paga a Prazo"}
                          </span>
                          {cmp.buyer.openHours && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-900 text-slate-200 border border-white/10 inline-flex items-center gap-1">
                              <Clock className="w-3 h-3 text-cyan-300" />
                              {cmp.buyer.openHours}
                            </span>
                          )}
                          {cmp.buyer.lastUpdatedAt && (
                            <span className="text-slate-400">
                              📅 Preço de {cmp.buyer.lastUpdatedAt}
                            </span>
                          )}
                        </div>
                        {cmp.buyer.notes && (
                          <span className="text-[11px] text-slate-400 block truncate">
                            {cmp.buyer.notes}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingBuyerId(isEditing ? null : cmp.buyer.id)
                          }
                          className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-black border cursor-pointer flex items-center gap-1 ${
                            isEditing
                              ? "bg-cyan-400 text-slate-950 border-cyan-300"
                              : "bg-slate-900 text-cyan-300 border-cyan-500/35 hover:bg-cyan-500/20"
                          }`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{isEditing ? "Fechar Preços" : "Preços"}</span>
                        </button>
                        {confirmDeleteBuyerId === cmp.buyer.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              onSaveBuyers(buyers.filter((b) => b.id !== cmp.buyer.id));
                              if (editingBuyerId === cmp.buyer.id) setEditingBuyerId(null);
                              setConfirmDeleteBuyerId(null);
                            }}
                            className="min-h-[34px] px-2 bg-rose-500 text-white font-black text-[10.5px] rounded-lg cursor-pointer"
                          >
                            Confirmar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBuyerId(cmp.buyer.id)}
                            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg bg-slate-900 text-slate-400 hover:text-rose-400 border border-white/10 cursor-pointer"
                            title="Remover ferro velho"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs tabular-nums pt-1 border-t border-white/10">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Recebe Lá</span>
                        <strong className="font-mono font-black text-cyan-300">
                          R$ {formatBrl(cmp.revenue)}
                        </strong>
                        {cmp.revenue > 0 && (
                          <span className="text-[9.5px] text-slate-400 block">
                            Se cair 15%: R$ {formatBrl(cmp.drop15Revenue)}
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Lucro Previsto</span>
                        <strong
                          className={`font-mono font-black ${
                            cmp.profit >= 0 ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          {cmp.profit >= 0 ? "+" : ""}R$ {formatBrl(cmp.profit)}
                        </strong>
                        {cmp.revenue > 0 && (
                          <span
                            className={`text-[9.5px] block ${
                              cmp.drop15Profit >= 0 ? "text-slate-400" : "text-rose-300 font-bold"
                            }`}
                          >
                            C/ −15%: {cmp.drop15Profit >= 0 ? "+" : ""}R$ {formatBrl(cmp.drop15Profit)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-end justify-end">
                        <button
                          type="button"
                          onClick={() => onOpenBatchSaleForBuyer(cmp.buyer.id)}
                          className="min-h-[34px] px-2.5 bg-emerald-500/20 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 font-black text-[11px] rounded-lg border border-emerald-500/40 cursor-pointer flex items-center gap-1"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Vender Lá</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* EDITOR INLINE DE TABELA DE PREÇOS DO FERRO VELHO SELECIONADO */}
          {activeEditingBuyer && (
            <div className="p-4 bg-slate-950 border-2 border-cyan-400/50 rounded-2xl space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div>
                  <h6 className="text-sm font-black text-cyan-300">
                    Tabela de Preços &amp; Horário: {activeEditingBuyer.name}
                  </h6>
                  <span className="text-[11px] text-slate-400">
                    Atualize os horários, quando ele paga e o preço de hoje em cada material.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAllMaterialsForPrice((v) => !v)}
                    className="min-h-[34px] px-2.5 bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold text-[11px] rounded-lg border border-white/15 cursor-pointer"
                  >
                    {showAllMaterialsForPrice
                      ? "Mostrar Principais"
                      : `Ver Todos (${materials.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingBuyerId(null)}
                    className="min-h-[34px] px-3 bg-emerald-500 text-slate-950 font-black text-xs rounded-lg flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Pronto</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <input
                  type="text"
                  value={activeEditingBuyer.openHours || ""}
                  onChange={(e) =>
                    handleUpdateBuyerMeta(activeEditingBuyer.id, { openHours: e.target.value })
                  }
                  placeholder="Horário/Dias (ex: Seg-Sex 08h-17h)"
                  className="min-h-[38px] bg-slate-900 border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
                />
                <select
                  value={activeEditingBuyer.payTiming || "na_hora"}
                  onChange={(e) =>
                    handleUpdateBuyerMeta(activeEditingBuyer.id, {
                      payTiming: e.target.value as "na_hora" | "fim_do_dia" | "prazo"
                    })
                  }
                  className="min-h-[38px] bg-slate-900 border border-white/15 rounded-xl px-3 text-xs text-emerald-300 font-bold outline-none cursor-pointer"
                >
                  <option value="na_hora">💵 Paga na Hora (Giro Rápido)</option>
                  <option value="fim_do_dia">🌇 Paga no Fim do Dia</option>
                  <option value="prazo">⏳ Paga a Prazo / Depois</option>
                </select>
                <input
                  type="text"
                  value={activeEditingBuyer.notes || ""}
                  onChange={(e) =>
                    handleUpdateBuyerMeta(activeEditingBuyer.id, { notes: e.target.value })
                  }
                  placeholder="Observação / Bairro"
                  className="min-h-[38px] bg-slate-900 border border-white/15 rounded-xl px-3 text-xs text-slate-200 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[280px] overflow-y-auto pr-1">
                {materialsToEditForBuyer.map((m) => {
                  const u = resolveScrapMaterialUnit(m);
                  const currentVal = activeEditingBuyer.pricesByMaterialId?.[m.id];
                  const effectiveSell =
                    typeof currentVal === "number" && currentVal > 0
                      ? currentVal
                      : Number(m.sellPricePerKg) || 0;
                  const buyP = Number(m.buyPricePerKg) || 0;
                  const isTightOrLoss = effectiveSell > 0 && buyP > effectiveSell * 0.65;
                  return (
                    <div
                      key={m.id}
                      className={`p-2.5 bg-slate-900 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                        isTightOrLoss ? "border-amber-400/50" : "border-white/10"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          {m.emoji} {m.name}
                        </div>
                        <span className="text-[10px] text-slate-400 block">
                          Compra: R$ {formatBrl(buyP)}/{u}
                          {isTightOrLoss && (
                            <span className="text-amber-300 font-bold ml-1">
                              · Máx seg: R$ {formatBrl(effectiveSell * 0.65)}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[10.5px] text-slate-400 font-mono">R$</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={
                            typeof currentVal === "number" && currentVal > 0
                              ? String(currentVal).replace(".", ",")
                              : ""
                          }
                          onChange={(e) =>
                            handleUpdateBuyerPrice(activeEditingBuyer.id, m.id, e.target.value)
                          }
                          placeholder={
                            (m.sellPricePerKg || 0) > 0
                              ? formatBrl(m.sellPricePerKg || 0)
                              : "0,00"
                          }
                          className="w-20 min-h-[36px] bg-slate-950 border border-cyan-500/40 rounded-lg px-2 text-center font-mono font-black text-cyan-300 text-xs outline-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* DICA DE DIVISÃO POR MATERIAL (SE HOUVER MAIS DE 1 FERRO VELHO E ITENS NO LOTE) */}
          {buyers.length >= 2 && bestPerMaterialSummary.length > 0 && (
            <div className="p-3 bg-slate-950/90 border border-emerald-500/30 rounded-2xl space-y-1.5 text-xs">
              <div className="font-black text-emerald-300 flex items-center gap-1.5">
                <Scale className="w-4 h-4" />
                <span>Melhor Preço por Material (Caso Divida a Carga):</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {bestPerMaterialSummary.map((item) => (
                  <span
                    key={item.material.id}
                    className="px-2.5 py-1 bg-slate-900 border border-white/10 rounded-lg text-[11px] text-slate-200 tabular-nums"
                  >
                    {item.material.emoji} <strong className="text-white">{item.material.name}:</strong>{" "}
                    <strong className="text-emerald-300">{item.bestName}</strong> (R${" "}
                    {formatBrl(item.bestPrice)}/{item.unit} · Prev. R${" "}
                    {formatBrl(item.expectedTotal)})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BLOCO 2: DESEMPENHO REAL EM CADA FERRO VELHO QUE VOCÊ JÁ REVENDI */}
      {buyerRows.length > 0 && (
        <div className="bg-slate-900 border border-white/10 rounded-3xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div>
              <h4 className="text-base font-black text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <span>Valeu a Pena? Desempenho Real por Ferro Velho ({periodLabel})</span>
              </h4>
              <p className="text-xs text-slate-400">
                Resultado real de quanto entrou, quanto custou comprar e seu lucro líquido em cada local de revenda.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 tabular-nums">
            {buyerRows.map((b) => {
              const isLoss = b.totalProfit < 0;
              const isTight = !isLoss && b.marginPct < 15 && b.totalRevenue > 0;
              return (
                <div
                  key={b.key}
                  className={`p-3.5 rounded-2xl border space-y-2 text-xs ${
                    isLoss
                      ? "bg-rose-950/25 border-rose-500/40"
                      : isTight
                      ? "bg-amber-950/20 border-amber-500/35"
                      : "bg-slate-950 border-emerald-500/30"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-white text-sm truncate">{b.buyerName}</span>
                    <span
                      className={`px-2 py-0.5 rounded-md font-black text-[10px] ${
                        isLoss
                          ? "bg-rose-500 text-white"
                          : isTight
                          ? "bg-amber-400 text-slate-950"
                          : "bg-emerald-500 text-slate-950"
                      }`}
                    >
                      {isLoss
                        ? "🚨 Prejuízo"
                        : isTight
                        ? `⚠️ Margem ${b.marginPct}%`
                        : `✅ Lucro ${b.marginPct}%`}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-[10px] text-slate-400 block">
                        Vendido ({b.salesCount}x)
                      </span>
                      <strong className="font-mono text-white">
                        {formatWeightKgDetailed(b.soldKg)} kg
                        {b.soldLiters > 0 ? ` + ${formatWeightKgDetailed(b.soldLiters)} L` : ""}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Entrou Lá</span>
                      <strong className="font-mono text-cyan-300">
                        R$ {formatBrl(b.totalRevenue)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">Lucro Líquido</span>
                      <strong
                        className={`font-mono font-black ${
                          b.totalProfit >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {b.totalProfit >= 0 ? "+" : ""}R$ {formatBrl(b.totalProfit)}
                      </strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
