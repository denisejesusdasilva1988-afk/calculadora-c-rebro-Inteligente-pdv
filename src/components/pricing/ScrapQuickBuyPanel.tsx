import React, { useMemo, useState } from "react";
import { BookOpen, Check, Coins, Plus, Printer, Search, Trash2, User, UserPlus } from "lucide-react";
import type {
  CollaboratorAccount,
  CompletedPurchaseTicket,
  OtherScrapMaterial
} from "./GlassBarcodeScannerCart";
import {
  computeScrapLineTotal,
  formatQuantityDetailed,
  formatWeightKgDetailed,
  resolveScrapMaterialUnit,
  roundCurrencyBrl,
  roundWeightKg
} from "../../utils/scrapHardwareHelper";

export interface ScrapBasketEntryDraft {
  id: string;
  materialId: string;
  materialName: string;
  emoji: string;
  unitLabel?: "kg" | "L" | "un";
  weightKg: number;
  units: number;
  pricePerKg: number;
  sellPricePerKg?: number;
  addToStock: boolean;
}

export type ScrapQuickPaymentMode =
  | "pago_dinheiro"
  | "pago_pix"
  | "pago_pix_dinheiro"
  | "parcial"
  | "caderninho";

interface ScrapQuickBuyPanelProps {
  materials: OtherScrapMaterial[];
  collaborators: CollaboratorAccount[];
  selectedCollabId: string;
  onSelectCollabId: (id: string) => void;
  collabMode: "cadastrado" | "sem_nome" | "nome_avulso";
  onChangeCollabMode: (mode: "cadastrado" | "sem_nome" | "nome_avulso") => void;
  customCollabName: string;
  onChangeCustomCollabName: (name: string) => void;
  scrapBasket: ScrapBasketEntryDraft[];
  onAddItemToBasket: (args: {
    material: OtherScrapMaterial;
    weightKg: number;
    units?: number;
    pricePerKg: number;
    sellPricePerKg?: number;
    addToStock: boolean;
  }) => void;
  onRemoveBasketItem: (id: string) => void;
  onClearBasket: () => void;
  onCommitPurchase: (args: {
    entries: {
      material: OtherScrapMaterial;
      weightKg: number;
      units: number;
      pricePerKg: number;
      sellPricePerKg?: number;
      addWeightToStock: boolean;
    }[];
    collabChoiceId: string;
    collabMode?: "cadastrado" | "sem_nome" | "nome_avulso";
    customName?: string;
    mode: ScrapQuickPaymentMode | "so_estoque";
    bonusAmount?: number;
    bonusReason?: string;
    discountAmount?: number;
    discountReason?: string;
    partialPaidNow?: number;
    partialNowMethod?: "dinheiro" | "pix";
    splitCashAmount?: number;
    splitPixAmount?: number;
    partialRemainingPref?: "pix_ou_dinheiro" | "pix" | "dinheiro" | "bolsa_familia" | "caminhao_victor";
    partialDueDate?: string;
  }) => boolean;
  recentPurchases: CompletedPurchaseTicket[];
  onOpenReceipt: (ticket: CompletedPurchaseTicket) => void;
  onSwitchToFullScale: () => void;
  onOpenAddCollaborator?: () => void;
  onOpenCaderninho?: () => void;
  onOpenReports?: () => void;
  onOpenDispatchModal?: () => void;
  onUpdateMaterialPrices?: (materialId: string, buyPricePerKg: number, sellPricePerKg: number) => void;
  showNotification?: (msg: string, type: "success" | "error" | "info" | "warning") => void;
}

const parseDec = (raw: string): number => {
  const cleaned = raw.replace(/\s+/g, "").replace(",", ".");
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const fmtBrl = (v: number): string =>
  Math.max(0, roundCurrencyBrl(v)).toFixed(2).replace(".", ",");

export const ScrapQuickBuyPanel: React.FC<ScrapQuickBuyPanelProps> = ({
  materials,
  collaborators,
  selectedCollabId,
  onSelectCollabId,
  collabMode,
  onChangeCollabMode,
  customCollabName,
  onChangeCustomCollabName,
  scrapBasket,
  onAddItemToBasket,
  onRemoveBasketItem,
  onClearBasket,
  onCommitPurchase,
  recentPurchases,
  onOpenReceipt,
  onSwitchToFullScale,
  onOpenAddCollaborator,
  onOpenCaderninho,
  onOpenReports,
  onOpenDispatchModal,
  onUpdateMaterialPrices,
  showNotification
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(
    () => materials[0]?.id || "scrap_pet"
  );
  const [weightDraft, setWeightDraft] = useState<string>("");
  const [savedFixedTareKg, setSavedFixedTareKg] = useState<number>(() => {
    try {
      const saved = parseFloat(localStorage.getItem("pdv_dw_saved_scale_tare_kg_v1") || "0");
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  });
  const [tareDraft, setTareDraft] = useState<string>(() => {
    try {
      const saved = parseFloat(localStorage.getItem("pdv_dw_saved_scale_tare_kg_v1") || "0");
      return Number.isFinite(saved) && saved > 0 ? saved.toFixed(3).replace(".", ",") : "";
    } catch {
      return "";
    }
  });
  const [priceDraft, setPriceDraft] = useState<string>(() => {
    const first = materials[0];
    return first && first.buyPricePerKg > 0 ? String(first.buyPricePerKg).replace(".", ",") : "";
  });
  const [sellPriceDraft, setSellPriceDraft] = useState<string>(() => {
    const first = materials[0];
    return first && (first.sellPricePerKg || 0) > 0 ? String(first.sellPricePerKg).replace(".", ",") : "";
  });
  const [roundingOption, setRoundingOption] = useState<"exato" | "teto_real" | "custom">("exato");
  const [customPaidDraft, setCustomPaidDraft] = useState<string>("");
  const [paymentMode, setPaymentMode] = useState<ScrapQuickPaymentMode>("pago_dinheiro");
  const [partialPaidDraft, setPartialPaidDraft] = useState<string>("");
  const [partialNowMethod, setPartialNowMethod] = useState<"dinheiro" | "pix">("dinheiro");
  const [partialDueDateDraft, setPartialDueDateDraft] = useState<string>("");
  const [splitCashDraft, setSplitCashDraft] = useState<string>("");
  const [splitPixDraft, setSplitPixDraft] = useState<string>("");

  const activeMaterial = useMemo(
    () => materials.find((m) => m.id === selectedMaterialId) || materials[0],
    [materials, selectedMaterialId]
  );

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return materials;
    return materials.filter((m) => m.name.toLowerCase().includes(q));
  }, [materials, searchQuery]);

  const handleSelectMaterial = (mat: OtherScrapMaterial) => {
    setSelectedMaterialId(mat.id);
    setPriceDraft(mat.buyPricePerKg > 0 ? String(mat.buyPricePerKg).replace(".", ",") : "");
    setSellPriceDraft((mat.sellPricePerKg || 0) > 0 ? String(mat.sellPricePerKg).replace(".", ",") : "");
  };

  const grossWeight = roundWeightKg(parseDec(weightDraft));
  const tareWeight = roundWeightKg(parseDec(tareDraft));
  const currentWeight = Math.max(0, roundWeightKg(grossWeight - tareWeight));
  const currentPrice = roundCurrencyBrl(parseDec(priceDraft));
  const currentSellPrice = roundCurrencyBrl(parseDec(sellPriceDraft));
  const currentLineTotal =
    currentWeight > 0 && currentPrice > 0 ? computeScrapLineTotal(currentWeight, currentPrice) : 0;
  const currentLineResale =
    currentWeight > 0 && currentSellPrice > 0 ? computeScrapLineTotal(currentWeight, currentSellPrice) : 0;

  const basketSubtotal = useMemo(
    () =>
      roundCurrencyBrl(
        scrapBasket.reduce((acc, item) => acc + computeScrapLineTotal(item.weightKg, item.pricePerKg), 0)
      ),
    [scrapBasket]
  );

  const basketProjectedResale = useMemo(
    () =>
      roundCurrencyBrl(
        scrapBasket.reduce((acc, item) => {
          const matSell =
            typeof item.sellPricePerKg === "number" && item.sellPricePerKg > 0
              ? item.sellPricePerKg
              : materials.find((m) => m.id === item.materialId)?.sellPricePerKg || 0;
          return acc + (matSell > 0 ? computeScrapLineTotal(item.weightKg, matSell) : 0);
        }, 0)
      ),
    [scrapBasket, materials]
  );

  const exactSubtotal = useMemo(() => {
    if (scrapBasket.length > 0) {
      return roundCurrencyBrl(basketSubtotal + currentLineTotal);
    }
    return currentLineTotal;
  }, [scrapBasket.length, basketSubtotal, currentLineTotal]);

  const projectedResaleTotal = useMemo(() => {
    if (scrapBasket.length > 0) {
      return roundCurrencyBrl(basketProjectedResale + currentLineResale);
    }
    return currentLineResale;
  }, [scrapBasket.length, basketProjectedResale, currentLineResale]);

  const ceilRealValue = useMemo(() => {
    if (exactSubtotal <= 0) return 0;
    const roundedUp = Math.ceil(exactSubtotal);
    return roundedUp > exactSubtotal ? roundedUp : exactSubtotal;
  }, [exactSubtotal]);

  const effectiveFinalTotal = useMemo(() => {
    if (exactSubtotal <= 0) return 0;
    if (roundingOption === "teto_real") return ceilRealValue;
    if (roundingOption === "custom") {
      const customVal = roundCurrencyBrl(parseDec(customPaidDraft));
      return customVal > 0 ? customVal : exactSubtotal;
    }
    return exactSubtotal;
  }, [exactSubtotal, roundingOption, ceilRealValue, customPaidDraft]);

  const roundingDiff = useMemo(
    () => Number((effectiveFinalTotal - exactSubtotal).toFixed(2)),
    [effectiveFinalTotal, exactSubtotal]
  );

  const founderCollab = collaborators.find((c) => c.isFounder);
  const regularCollabs = collaborators.filter((c) => !c.isFounder);

  const isFounderSelected = useMemo(() => {
    if (collabMode !== "cadastrado") return false;
    return !!collaborators.find((c) => c.id === selectedCollabId)?.isFounder;
  }, [collabMode, collaborators, selectedCollabId]);

  const selectedRegularCollab = useMemo(() => {
    if (collabMode !== "cadastrado" || isFounderSelected) return undefined;
    return regularCollabs.find((c) => c.id === selectedCollabId) || regularCollabs[0];
  }, [collabMode, isFounderSelected, regularCollabs, selectedCollabId]);

  const handleSaveFixedTare = () => {
    try {
      if (tareWeight > 0) {
        localStorage.setItem("pdv_dw_saved_scale_tare_kg_v1", String(Number(tareWeight.toFixed(3))));
      } else {
        localStorage.removeItem("pdv_dw_saved_scale_tare_kg_v1");
      }
    } catch {}
    setSavedFixedTareKg(tareWeight);
    showNotification?.(
      tareWeight > 0
        ? `Peso do saco/tara fixado em ${formatWeightKgDetailed(tareWeight)} kg!`
        : "Peso do saco/tara zerado.",
      "info"
    );
  };

  const handleAddCurrentToBasket = () => {
    if (!activeMaterial) return;
    if (grossWeight <= 0) {
      showNotification?.("Digite o peso antes de somar mais um material.", "warning");
      return;
    }
    if (currentWeight <= 0) {
      showNotification?.("O peso líquido após descontar o saco/tara precisa ser maior que zero.", "warning");
      return;
    }
    onAddItemToBasket({
      material: activeMaterial,
      weightKg: currentWeight,
      units: 0,
      pricePerKg: currentPrice,
      sellPricePerKg: currentSellPrice > 0 ? currentSellPrice : activeMaterial.sellPricePerKg || 0,
      addToStock: true
    });
    setWeightDraft("");
  };

  const handleSelectPaymentMode = (nextMode: ScrapQuickPaymentMode) => {
    setPaymentMode(nextMode);
    if ((nextMode === "caderninho" || nextMode === "parcial") && collabMode === "sem_nome") {
      if (regularCollabs.length > 0) {
        onChangeCollabMode("cadastrado");
        if (!selectedCollabId || collaborators.find((c) => c.id === selectedCollabId)?.isFounder) {
          onSelectCollabId(regularCollabs[0].id);
        }
      } else {
        onChangeCollabMode("nome_avulso");
      }
    }
  };

  const handleFinishQuickPurchase = () => {
    if (grossWeight > 0 && tareWeight >= grossWeight && scrapBasket.length === 0) {
      showNotification?.("O peso do saco/tara está maior ou igual ao peso na balança.", "warning");
      return;
    }

    const entries: {
      material: OtherScrapMaterial;
      weightKg: number;
      units: number;
      pricePerKg: number;
      sellPricePerKg?: number;
      addWeightToStock: boolean;
    }[] = scrapBasket.map((b) => {
      const mat = materials.find((m) => m.id === b.materialId) || {
        id: b.materialId,
        name: b.materialName,
        emoji: b.emoji,
        unitType: b.unitLabel || "kg",
        stockKg: 0,
        buyPricePerKg: b.pricePerKg,
        sellPricePerKg: b.sellPricePerKg || 0
      };
      return {
        material: mat,
        weightKg: b.weightKg,
        units: b.units,
        pricePerKg: b.pricePerKg,
        sellPricePerKg:
          typeof b.sellPricePerKg === "number" && b.sellPricePerKg > 0
            ? b.sellPricePerKg
            : mat.sellPricePerKg || 0,
        addWeightToStock: b.addToStock
      };
    });

    if (activeMaterial && currentWeight > 0) {
      entries.push({
        material: activeMaterial,
        weightKg: currentWeight,
        units: 0,
        pricePerKg: currentPrice,
        sellPricePerKg: currentSellPrice > 0 ? currentSellPrice : activeMaterial.sellPricePerKg || 0,
        addWeightToStock: true
      });
    }

    if (entries.length === 0) {
      showNotification?.("Escolha o material e informe o peso para comprar.", "warning");
      return;
    }

    const bonusAmount = roundingDiff > 0 ? roundCurrencyBrl(roundingDiff) : 0;
    const discountAmount = roundingDiff < 0 ? roundCurrencyBrl(Math.abs(roundingDiff)) : 0;
    const partialPaidNow = paymentMode === "parcial" ? roundCurrencyBrl(parseDec(partialPaidDraft)) : 0;

    let splitCashAmount = 0;
    let splitPixAmount = 0;
    if (paymentMode === "pago_pix_dinheiro") {
      splitCashAmount = roundCurrencyBrl(parseDec(splitCashDraft));
      splitPixAmount = roundCurrencyBrl(parseDec(splitPixDraft));
      if (splitCashAmount <= 0 && splitPixAmount <= 0) {
        showNotification?.("Digite quanto está pagando em Dinheiro e/ou no PIX.", "warning");
        return;
      }
      if (splitCashAmount > 0 && splitPixAmount === 0 && splitCashAmount < effectiveFinalTotal) {
        splitPixAmount = roundCurrencyBrl(effectiveFinalTotal - splitCashAmount);
      } else if (splitPixAmount > 0 && splitCashAmount === 0 && splitPixAmount < effectiveFinalTotal) {
        splitCashAmount = roundCurrencyBrl(effectiveFinalTotal - splitPixAmount);
      }
      const splitSum = roundCurrencyBrl(splitCashAmount + splitPixAmount);
      if (Math.abs(splitSum - effectiveFinalTotal) > 0.02) {
        showNotification?.(
          `A soma de Dinheiro + PIX (R$ ${fmtBrl(splitSum)}) deve bater com o total de R$ ${fmtBrl(effectiveFinalTotal)}.`,
          "warning"
        );
        return;
      }
    }

    const ok = onCommitPurchase({
      entries,
      collabChoiceId: selectedRegularCollab?.id || selectedCollabId,
      collabMode,
      customName: customCollabName,
      mode: paymentMode,
      bonusAmount,
      bonusReason: bonusAmount > 0 ? "Arredondamento p/ facilitar pagamento" : "",
      discountAmount,
      discountReason: discountAmount > 0 ? "Desconto / Ajuste no pagamento" : "",
      partialPaidNow,
      partialNowMethod,
      splitCashAmount,
      splitPixAmount,
      partialRemainingPref: "pix_ou_dinheiro",
      partialDueDate: partialDueDateDraft.trim()
    });

    if (ok) {
      onClearBasket();
      setWeightDraft("");
      setRoundingOption("exato");
      setCustomPaidDraft("");
      setPartialPaidDraft("");
      setPartialDueDateDraft("");
      setSplitCashDraft("");
      setSplitPixDraft("");
    }
  };

  const recentScrapTickets = useMemo(
    () => recentPurchases.filter((t) => !t.isCancelled && t.isScrapPurchase).slice(0, 6),
    [recentPurchases]
  );

  const unitSuffix = activeMaterial ? resolveScrapMaterialUnit(activeMaterial) : "kg";
  const splitCashNum = roundCurrencyBrl(parseDec(splitCashDraft));
  const splitPixNum = roundCurrencyBrl(parseDec(splitPixDraft));
  const splitSumNum = roundCurrencyBrl(splitCashNum + splitPixNum);

  return (
    <div className="space-y-4 overflow-x-hidden max-w-full">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* COLUNA ESQUERDA: SELETOR RÁPIDO DE MATERIAL (NOME COMPLETO SEM CORTE) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white">
                1. O que você está comprando?
              </h3>
              <p className="text-xs text-slate-400">
                Toque no material · Compra, revenda e pátio salvos para o BI
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {onOpenDispatchModal && (
                <button
                  type="button"
                  onClick={onOpenDispatchModal}
                  className="min-h-[42px] px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-bold text-emerald-200 whitespace-nowrap cursor-pointer"
                >
                  🚚 Despachar Bags
                </button>
              )}
              {onOpenReports && (
                <button
                  type="button"
                  onClick={onOpenReports}
                  className="min-h-[42px] px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-xs font-bold text-cyan-200 whitespace-nowrap cursor-pointer"
                >
                  📊 BI &amp; Auditoria
                </button>
              )}
              <button
                type="button"
                onClick={onSwitchToFullScale}
                className="min-h-[42px] px-3 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap cursor-pointer"
              >
                Estoque &amp; Balança
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar material (PET, Latinha, Cobre, Papelão...)"
              className="w-full min-h-[44px] bg-slate-950 border border-slate-800 focus:border-cyan-400 rounded-xl pl-10 pr-3 text-sm text-white placeholder:text-slate-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-[380px] overflow-y-auto pr-1">
            {filteredMaterials.map((mat) => {
              const selected = activeMaterial?.id === mat.id;
              const unit = resolveScrapMaterialUnit(mat);
              const sellP = Math.max(0, Number(mat.sellPricePerKg) || 0);
              return (
                <button
                  key={mat.id}
                  type="button"
                  onClick={() => handleSelectMaterial(mat)}
                  className={`min-h-[58px] p-3 rounded-xl border text-left transition-colors cursor-pointer touch-manipulation flex flex-col justify-between gap-1.5 ${
                    selected
                      ? "bg-cyan-500/15 border-cyan-400 text-white"
                      : "bg-slate-950 border-slate-800 hover:border-slate-600 text-slate-200"
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="text-base shrink-0 leading-snug">{mat.emoji}</span>
                    <span className="text-xs font-bold leading-snug break-words">{mat.name}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-400 min-w-0">
                    <span className={`whitespace-nowrap ${selected ? "text-cyan-300 font-bold" : "text-emerald-300"}`}>
                      {mat.buyPricePerKg > 0 ? `Pago: R$ ${fmtBrl(mat.buyPricePerKg)}/${unit}` : "Definir compra"}
                    </span>
                    <span className={`whitespace-nowrap ${sellP > 0 ? "text-amber-300 font-semibold" : "text-slate-500"}`}>
                      {sellP > 0 ? `Rev: R$ ${fmtBrl(sellP)}/${unit}` : "Rev: --"}
                    </span>
                    {mat.stockKg > 0 && (
                      <span className="text-[10px] text-slate-400 whitespace-nowrap">
                        Pátio: {formatWeightKgDetailed(mat.stockKg)} {unit}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* COLUNA DIREITA: PESAGEM + TARA + COLABORADOR + CADERNINHO + PAGAMENTO */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-2.5 border-b border-slate-800">
            <div className="min-w-0">
              <span className="text-xs text-slate-400 block">Material selecionado</span>
              <strong className="text-base font-bold text-white leading-snug break-words block">
                {activeMaterial ? `${activeMaterial.emoji} ${activeMaterial.name}` : "Selecione um material"}
              </strong>
            </div>
            <span className="text-xs font-mono tabular-nums text-cyan-300 shrink-0 self-start sm:self-center">
              Pátio: {activeMaterial ? formatQuantityDetailed(activeMaterial.stockKg, unitSuffix) : "0"}
            </span>
          </div>

          {/* PESO, PREÇO PAGO, PREÇO DE REVENDA E PESO DO SACO / TARA */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 block min-w-0">
                <span className="text-xs font-semibold text-slate-300">
                  Peso na Balança ({unitSuffix})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={weightDraft}
                  onChange={(e) => setWeightDraft(e.target.value.replace(/[^0-9.,]/g, ""))}
                  placeholder="0,000"
                  className="min-w-0 w-full min-h-[48px] bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-xl px-3 text-lg font-mono tabular-nums font-bold text-white outline-none"
                />
              </label>

              <label className="space-y-1 block min-w-0">
                <span className="text-xs font-semibold text-slate-300">
                  Preço Pago (R$/{unitSuffix})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={priceDraft}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9.,]/g, "");
                    setPriceDraft(raw);
                    if (activeMaterial && onUpdateMaterialPrices) {
                      onUpdateMaterialPrices(
                        activeMaterial.id,
                        roundCurrencyBrl(parseDec(raw)),
                        currentSellPrice
                      );
                    }
                  }}
                  placeholder="0,00"
                  className="min-w-0 w-full min-h-[48px] bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-xl px-3 text-lg font-mono tabular-nums font-bold text-emerald-300 outline-none"
                />
              </label>
            </div>

            {/* PREÇO DE REVENDA (PARA BI, AUDITORIA E RELATÓRIOS) */}
            <div className="bg-slate-950 border border-cyan-500/35 rounded-xl p-2.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-cyan-300" htmlFor="scrap-quick-sell-price">
                  Preço de Revenda (R$/{unitSuffix}) — BI &amp; Lucro
                </label>
                {currentSellPrice > 0 && currentPrice > 0 && (
                  <span
                    className={`text-[11px] font-mono tabular-nums font-bold ${
                      currentSellPrice >= currentPrice ? "text-emerald-300" : "text-rose-400"
                    }`}
                  >
                    {currentSellPrice >= currentPrice
                      ? `Lucro: +R$ ${fmtBrl(currentSellPrice - currentPrice)}/${unitSuffix}`
                      : `Abaixo do pago: -R$ ${fmtBrl(currentPrice - currentSellPrice)}/${unitSuffix}`}
                  </span>
                )}
              </div>
              <input
                id="scrap-quick-sell-price"
                type="text"
                inputMode="decimal"
                value={sellPriceDraft}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9.,]/g, "");
                  setSellPriceDraft(raw);
                  if (activeMaterial && onUpdateMaterialPrices) {
                    onUpdateMaterialPrices(
                      activeMaterial.id,
                      currentPrice,
                      roundCurrencyBrl(parseDec(raw))
                    );
                  }
                }}
                placeholder={`Por quanto você revende o ${unitSuffix}? (ex: 3,50)`}
                className="min-w-0 w-full min-h-[44px] bg-slate-900 border border-cyan-500/35 focus:border-cyan-400 rounded-lg px-3 text-base font-mono tabular-nums font-bold text-cyan-300 outline-none"
              />
            </div>

            {/* DESCONTO DO SACO / TARA */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-amber-300">
                  Desconto Saco / Tara ({unitSuffix})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSaveFixedTare}
                    className="min-h-[34px] px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-[11px] font-bold text-amber-200 cursor-pointer"
                  >
                    📌 Fixar Tara
                  </button>
                  {(tareDraft !== "" || savedFixedTareKg > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setTareDraft("");
                        setSavedFixedTareKg(0);
                        try {
                          localStorage.removeItem("pdv_dw_saved_scale_tare_kg_v1");
                        } catch {}
                      }}
                      className="min-h-[34px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-300 cursor-pointer"
                    >
                      Zerar
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 min-w-0">
                <input
                  type="text"
                  inputMode="decimal"
                  value={tareDraft}
                  onChange={(e) => setTareDraft(e.target.value.replace(/[^0-9.,]/g, ""))}
                  placeholder="0,000 (opcional: peso do saco/caixa)"
                  className="flex-1 min-w-0 w-full min-h-[42px] bg-slate-900 border border-amber-500/30 focus:border-amber-400 rounded-lg px-3 text-sm font-mono tabular-nums font-bold text-amber-200 outline-none"
                />
                {tareWeight > 0 && grossWeight > 0 && (
                  <div className="text-right shrink-0 font-mono tabular-nums text-xs">
                    <span className="text-slate-400 block text-[10px]">Líquido a pagar:</span>
                    <strong className={currentWeight > 0 ? "text-emerald-300" : "text-rose-400"}>
                      {formatQuantityDetailed(currentWeight, unitSuffix)}
                    </strong>
                  </div>
                )}
              </div>

              {tareWeight > 0 && grossWeight > 0 && (
                <p className={`text-[11px] font-mono tabular-nums ${currentWeight > 0 ? "text-cyan-300" : "text-rose-400"}`}>
                  {currentWeight > 0
                    ? `Balança: ${formatWeightKgDetailed(grossWeight)} − Saco/Tara: ${formatWeightKgDetailed(tareWeight)} = Líquido: ${formatQuantityDetailed(currentWeight, unitSuffix)}`
                    : "Atenção: peso do saco/tara está maior ou igual ao peso na balança."}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {[1, 5, 10].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() =>
                    setWeightDraft(String(roundWeightKg(grossWeight + q)).replace(".", ","))
                  }
                  className="min-h-[40px] px-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-mono tabular-nums font-semibold text-slate-200 cursor-pointer"
                >
                  +{q} {unitSuffix}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleAddCurrentToBasket}
              className="min-h-[46px] px-3.5 rounded-xl bg-red-600 hover:bg-red-500 active:scale-[0.98] border-2 border-red-400 shadow-lg shadow-red-600/35 text-xs sm:text-sm font-black text-white flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Somar + Material</span>
            </button>
          </div>

          {/* LISTA DE ITENS NA MESMA NOTINHA */}
          {scrapBasket.length > 0 && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Itens somados na notinha ({scrapBasket.length})</span>
                <button
                  type="button"
                  onClick={onClearBasket}
                  className="text-rose-400 hover:text-rose-300 font-semibold cursor-pointer"
                >
                  Limpar lista
                </button>
              </div>
              <div className="divide-y divide-slate-800/80">
                {scrapBasket.map((item) => (
                  <div key={item.id} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-200 break-words">
                      {item.emoji} {item.materialName} ·{" "}
                      {formatQuantityDetailed(item.weightKg, item.unitLabel || "kg")}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums font-bold text-white">
                        R$ {fmtBrl(computeScrapLineTotal(item.weightKg, item.pricePerKg))}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveBasketItem(item.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                        aria-label="Remover item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VALOR EXATO, ARREDONDAMENTO & LUCRO NA REVENDA (BI) */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-slate-400">
                {isFounderSelected ? "Valor estimado (Coleta Própria)" : "Total líquido a pagar (Caixa)"}
              </span>
              <strong className="text-xl font-mono tabular-nums font-bold text-white">
                R$ {fmtBrl(exactSubtotal)}
              </strong>
            </div>

            {(exactSubtotal > 0 || projectedResaleTotal > 0) && (
              <div className="pt-2 border-t border-slate-800/80 space-y-1 text-xs font-mono tabular-nums">
                {projectedResaleTotal > 0 ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-sans">Quanto vai dar na Revenda (BI):</span>
                      <strong className="text-cyan-300">R$ {fmtBrl(projectedResaleTotal)}</strong>
                    </div>
                    {!isFounderSelected ? (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 font-sans">Lucro Bruto (sem arredondar):</span>
                          <strong
                            className={
                              projectedResaleTotal - exactSubtotal >= 0 ? "text-emerald-300" : "text-rose-400"
                            }
                          >
                            {projectedResaleTotal - exactSubtotal >= 0 ? "+" : "-"}R${" "}
                            {fmtBrl(Math.abs(projectedResaleTotal - exactSubtotal))}
                          </strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-emerald-200 font-sans font-bold">
                            Lucro Líquido Real (com arredond.):
                          </span>
                          <strong
                            className={
                              projectedResaleTotal - effectiveFinalTotal >= 0
                                ? "text-emerald-400 font-black"
                                : "text-rose-400 font-black"
                            }
                          >
                            {projectedResaleTotal - effectiveFinalTotal >= 0 ? "+" : "-"}R${" "}
                            {fmtBrl(Math.abs(projectedResaleTotal - effectiveFinalTotal))}
                          </strong>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between">
                        <span className="text-amber-200 font-sans font-bold">Lucro 100% na Revenda:</span>
                        <strong className="text-amber-300 font-black">+R$ {fmtBrl(projectedResaleTotal)}</strong>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-[11px] font-sans text-amber-300/90">
                    Preencha o <strong>Preço de Revenda</strong> acima para ver quanto vai lucrar e contabilizar no BI e Auditoria.
                  </p>
                )}
              </div>
            )}

            {exactSubtotal > 0 && !isFounderSelected && (
              <>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRoundingOption("exato")}
                    className={`min-h-[44px] px-2 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                      roundingOption === "exato"
                        ? "bg-emerald-500 text-slate-950 border-emerald-400 font-bold"
                        : "bg-slate-900 border-slate-800 text-slate-300"
                    }`}
                  >
                    Exato
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoundingOption("teto_real")}
                    className={`min-h-[44px] px-2 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer font-mono tabular-nums ${
                      roundingOption === "teto_real"
                        ? "bg-amber-400 text-slate-950 border-amber-300 font-bold"
                        : "bg-slate-900 border-slate-800 text-amber-200"
                    }`}
                  >
                    R$ {ceilRealValue.toFixed(2).replace(".", ",")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoundingOption("custom")}
                    className={`min-h-[44px] px-2 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                      roundingOption === "custom"
                        ? "bg-amber-400 text-slate-950 border-amber-300 font-bold"
                        : "bg-slate-900 border-slate-800 text-slate-300"
                    }`}
                  >
                    Outro R$
                  </button>
                </div>

                {roundingOption === "custom" && (
                  <input
                    type="text"
                    inputMode="decimal"
                    value={customPaidDraft}
                    onChange={(e) => setCustomPaidDraft(e.target.value.replace(/[^0-9.,]/g, ""))}
                    placeholder={`Valor final (ex: ${Math.ceil(exactSubtotal)},00)`}
                    className="w-full min-h-[44px] bg-slate-900 border border-amber-500/40 rounded-lg px-3 text-sm font-mono tabular-nums text-white outline-none"
                  />
                )}

                {roundingDiff !== 0 && (
                  <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800">
                    <span className={roundingDiff > 0 ? "text-amber-300" : "text-emerald-300"}>
                      {roundingDiff > 0 ? "Perda por arredondamento" : "Desconto economizado"}
                    </span>
                    <strong className="font-mono tabular-nums text-amber-300">
                      {roundingDiff > 0 ? `+R$ ${fmtBrl(roundingDiff)}` : `-R$ ${fmtBrl(Math.abs(roundingDiff))}`}
                    </strong>
                  </div>
                )}
              </>
            )}
          </div>

          {/* 2. COLABORADOR DA RECICLAGEM */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
                2. Nome do Colaborador da Reciclagem
              </span>
              {onOpenCaderninho && (
                <button
                  type="button"
                  onClick={onOpenCaderninho}
                  className="text-xs font-bold text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Caderninho de Fiado</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => onChangeCollabMode("sem_nome")}
                className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                  collabMode === "sem_nome"
                    ? "bg-cyan-500 text-slate-950 border-cyan-400 font-bold"
                    : "bg-slate-950 border-slate-800 text-slate-300"
                }`}
              >
                Sem Nome
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeCollabMode("cadastrado");
                  if (isFounderSelected && regularCollabs[0]) {
                    onSelectCollabId(regularCollabs[0].id);
                  }
                }}
                className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                  collabMode === "cadastrado" && !isFounderSelected
                    ? "bg-cyan-500 text-slate-950 border-cyan-400 font-bold"
                    : "bg-slate-950 border-slate-800 text-slate-300"
                }`}
              >
                👤 Colaborador
              </button>
              <button
                type="button"
                onClick={() => onChangeCollabMode("nome_avulso")}
                className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                  collabMode === "nome_avulso"
                    ? "bg-cyan-500 text-slate-950 border-cyan-400 font-bold"
                    : "bg-slate-950 border-slate-800 text-slate-300"
                }`}
              >
                ✍️ Digitar Nome
              </button>
              {founderCollab && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeCollabMode("cadastrado");
                    onSelectCollabId(founderCollab.id);
                  }}
                  className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    isFounderSelected
                      ? "bg-emerald-500 text-slate-950 border-emerald-400 font-bold"
                      : "bg-slate-950 border-slate-800 text-slate-300"
                  }`}
                >
                  Minha Coleta
                </button>
              )}
            </div>

            {collabMode === "cadastrado" && !isFounderSelected && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <select
                    value={selectedRegularCollab?.id || selectedCollabId}
                    onChange={(e) => onSelectCollabId(e.target.value)}
                    className="flex-1 min-w-0 w-full truncate min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-sm font-bold text-white outline-none"
                  >
                    {regularCollabs.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.balancePending > 0 ? `(Caderninho: R$ ${fmtBrl(c.balancePending)})` : ""}
                      </option>
                    ))}
                  </select>
                  {onOpenAddCollaborator && (
                    <button
                      type="button"
                      onClick={onOpenAddCollaborator}
                      className="min-h-[44px] px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-bold text-emerald-300 flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Novo</span>
                    </button>
                  )}
                </div>
                {selectedRegularCollab && (
                  <div className="flex items-center justify-between text-xs px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg">
                    <span className="text-slate-300 truncate">
                      Colaborador: <strong className="text-white">{selectedRegularCollab.name}</strong>
                    </span>
                    <span className={`font-mono tabular-nums font-bold shrink-0 ${selectedRegularCollab.balancePending > 0 ? "text-amber-300" : "text-emerald-300"}`}>
                      Caderninho: R$ {fmtBrl(selectedRegularCollab.balancePending)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {collabMode === "nome_avulso" && (
              <input
                type="text"
                value={customCollabName}
                onChange={(e) => onChangeCustomCollabName(e.target.value)}
                placeholder="Digite o nome completo do colaborador da reciclagem..."
                className="min-w-0 w-full min-h-[44px] bg-slate-950 border border-amber-400/40 rounded-xl px-3 text-sm font-bold text-white outline-none"
              />
            )}
          </div>

          {/* 3. MODO DE PAGAMENTOS */}
          {!isFounderSelected && (
            <div className="space-y-2.5">
              <span className="text-xs font-semibold text-slate-300 block">
                3. Modo de Pagamento
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {[
                  { id: "pago_dinheiro", label: "💵 À Vista Dinheiro" },
                  { id: "pago_pix", label: "📱 À Vista PIX" },
                  { id: "pago_pix_dinheiro", label: "💵+📱 PIX e Dinheiro" },
                  { id: "parcial", label: "💸 Entrada + Caderninho" },
                  { id: "caderninho", label: "📓 Caderninho de Fiado" }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectPaymentMode(opt.id as ScrapQuickPaymentMode)}
                    className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      paymentMode === opt.id
                        ? opt.id === "caderninho" || opt.id === "parcial"
                          ? "bg-amber-400 text-slate-950 border-amber-300 font-bold"
                          : "bg-emerald-500 text-slate-950 border-emerald-400 font-bold"
                        : "bg-slate-950 border-slate-800 text-slate-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* PIX E DINHEIRO JUNTOS À VISTA */}
              {paymentMode === "pago_pix_dinheiro" && (
                <div className="bg-slate-950 border border-cyan-500/35 rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-cyan-300">💵 + 📱 Dividir PIX e Dinheiro (À Vista)</span>
                    <strong className="font-mono tabular-nums text-white">Total: R$ {fmtBrl(effectiveFinalTotal)}</strong>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1 block min-w-0">
                      <span className="text-[11px] font-semibold text-emerald-300">Em Dinheiro (R$)</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={splitCashDraft}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^0-9.,]/g, "");
                          setSplitCashDraft(raw);
                          if (effectiveFinalTotal > 0) {
                            const cashVal = roundCurrencyBrl(parseDec(raw));
                            if (cashVal >= 0 && cashVal <= effectiveFinalTotal) {
                              setSplitPixDraft(roundCurrencyBrl(effectiveFinalTotal - cashVal).toFixed(2).replace(".", ","));
                            }
                          }
                        }}
                        placeholder="Ex: 10,00"
                        className="min-w-0 w-full min-h-[44px] bg-slate-900 border border-emerald-500/40 rounded-lg px-3 text-sm font-mono tabular-nums font-bold text-white outline-none"
                      />
                    </label>
                    <label className="space-y-1 block min-w-0">
                      <span className="text-[11px] font-semibold text-cyan-300">No PIX (R$)</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={splitPixDraft}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^0-9.,]/g, "");
                          setSplitPixDraft(raw);
                          if (effectiveFinalTotal > 0) {
                            const pixVal = roundCurrencyBrl(parseDec(raw));
                            if (pixVal >= 0 && pixVal <= effectiveFinalTotal) {
                              setSplitCashDraft(roundCurrencyBrl(effectiveFinalTotal - pixVal).toFixed(2).replace(".", ","));
                            }
                          }
                        }}
                        placeholder="Ex: 5,00"
                        className="min-w-0 w-full min-h-[44px] bg-slate-900 border border-cyan-500/40 rounded-lg px-3 text-sm font-mono tabular-nums font-bold text-white outline-none"
                      />
                    </label>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Soma informada:</span>
                    <strong className={`font-mono tabular-nums ${Math.abs(splitSumNum - effectiveFinalTotal) <= 0.02 ? "text-emerald-300" : "text-amber-300"}`}>
                      R$ {fmtBrl(splitSumNum)} {effectiveFinalTotal > 0 && Math.abs(splitSumNum - effectiveFinalTotal) > 0.02 ? `(falta R$ ${fmtBrl(Math.max(0, effectiveFinalTotal - splitSumNum))})` : "✓"}
                    </strong>
                  </div>
                </div>
              )}

              {/* UMA PARTE PAGA AGORA + RESTANTE NO CADERNINHO */}
              {paymentMode === "parcial" && (
                <div className="bg-slate-950 border border-amber-500/35 rounded-xl p-3 space-y-2.5">
                  <span className="text-xs font-bold text-amber-300 block">
                    💸 Pagar Uma Parte Agora + Restante no Caderninho de Fiado
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={partialPaidDraft}
                      onChange={(e) => setPartialPaidDraft(e.target.value.replace(/[^0-9.,]/g, ""))}
                      placeholder="Entrada paga agora (R$)"
                      className="min-w-0 w-full min-h-[44px] bg-slate-900 border border-slate-700 rounded-lg px-3 text-sm font-mono tabular-nums text-white outline-none"
                    />
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => setPartialNowMethod("dinheiro")}
                        className={`min-h-[44px] rounded-lg border text-xs font-semibold cursor-pointer ${
                          partialNowMethod === "dinheiro"
                            ? "bg-emerald-500 text-slate-950 border-emerald-400 font-bold"
                            : "bg-slate-900 border-slate-800 text-slate-300"
                        }`}
                      >
                        Dinheiro
                      </button>
                      <button
                        type="button"
                        onClick={() => setPartialNowMethod("pix")}
                        className={`min-h-[44px] rounded-lg border text-xs font-semibold cursor-pointer ${
                          partialNowMethod === "pix"
                            ? "bg-cyan-500 text-slate-950 border-cyan-400 font-bold"
                            : "bg-slate-900 border-slate-800 text-slate-300"
                        }`}
                      >
                        PIX
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={partialDueDateDraft}
                    onChange={(e) => setPartialDueDateDraft(e.target.value)}
                    placeholder="Data combinada para acertar o restante (opcional)"
                    className="min-w-0 w-full min-h-[40px] bg-slate-900 border border-slate-800 rounded-lg px-3 text-xs text-white outline-none"
                  />
                  <div className="flex items-center justify-between text-xs text-slate-300 pt-1 border-t border-slate-800">
                    <span>Falta no Caderninho de Fiado:</span>
                    <strong className="font-mono tabular-nums text-amber-300">
                      R$ {fmtBrl(Math.max(0, effectiveFinalTotal - parseDec(partialPaidDraft)))}
                    </strong>
                  </div>
                </div>
              )}

              {/* CADERNINHO DE FIADO TOTAL */}
              {paymentMode === "caderninho" && (
                <div className="bg-slate-950 border border-amber-500/35 rounded-xl p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-amber-300">📓 Anotar 100% no Caderninho de Fiado</span>
                    <strong className="font-mono tabular-nums text-amber-200">
                      R$ {fmtBrl(effectiveFinalTotal)}
                    </strong>
                  </div>
                  {selectedRegularCollab && (
                    <div className="flex items-center justify-between text-slate-300 font-mono tabular-nums">
                      <span>Novo saldo de {selectedRegularCollab.name}:</span>
                      <strong className="text-white">
                        R$ {fmtBrl(selectedRegularCollab.balancePending + effectiveFinalTotal)}
                      </strong>
                    </div>
                  )}
                  <input
                    type="text"
                    value={partialDueDateDraft}
                    onChange={(e) => setPartialDueDateDraft(e.target.value)}
                    placeholder="Data combinada para pagamento (opcional)"
                    className="min-w-0 w-full min-h-[40px] bg-slate-900 border border-slate-800 rounded-lg px-3 text-xs text-white outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {/* CTA FINALIZAR */}
          <button
            type="button"
            onClick={handleFinishQuickPurchase}
            disabled={exactSubtotal <= 0 && scrapBasket.length === 0}
            className="w-full min-h-[54px] px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-black text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Check className="w-5 h-5" />
            <span>
              {isFounderSelected
                ? "Registrar Minha Coleta & Abrir Recibo"
                : paymentMode === "caderninho"
                ? `Anotar no Caderninho (R$ ${fmtBrl(effectiveFinalTotal)}) & Gerar Notinha`
                : `Finalizar Compra (R$ ${fmtBrl(effectiveFinalTotal)}) & Gerar Notinha`}
            </span>
          </button>
        </div>
      </div>

      {/* ÚLTIMAS COMPRAS DO PORTÃO — REABRIR NOTINHA EM 1 TOQUE */}
      {recentScrapTickets.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <strong className="text-sm font-bold text-white flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-emerald-400" />
              <span>Últimas Notinhas Geradas</span>
            </strong>
            <div className="flex items-center gap-3">
              {onOpenReports && (
                <button
                  type="button"
                  onClick={onOpenReports}
                  className="text-cyan-300 hover:text-cyan-200 font-bold cursor-pointer"
                >
                  📊 BI, Auditoria &amp; Caixa
                </button>
              )}
              {onOpenCaderninho && (
                <button
                  type="button"
                  onClick={onOpenCaderninho}
                  className="text-amber-300 hover:text-amber-200 font-bold cursor-pointer"
                >
                  📖 Ver Caderninho de Fiado
                </button>
              )}
            </div>
          </div>
          <div className="divide-y divide-slate-800">
            {recentScrapTickets.map((t) => {
              const paidNow = t.paidNowAmount ?? t.totalPaid;
              const estResale =
                t.expectedPlantRevenue && t.expectedPlantRevenue > 0
                  ? t.expectedPlantRevenue
                  : roundCurrencyBrl(
                      t.items.reduce((s, it) => {
                        const mat = materials.find((m) => m.id === it.materialId);
                        const sellP = Math.max(0, Number(mat?.sellPricePerKg) || 0);
                        return s + (sellP > 0 ? computeScrapLineTotal(it.totalWeightKg, sellP) : 0);
                      }, 0)
                    );
              const estProfit =
                estResale > 0 ? roundCurrencyBrl(estResale - (t.isFounder ? 0 : t.totalPaid)) : 0;
              return (
                <div key={t.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{t.collectorName}</span>
                      <span className="text-slate-500 font-normal">· {t.timestamp}</span>
                    </div>
                    <div className="text-slate-400 break-words mt-0.5">
                      {t.items.map((i) => i.name.split(" (")[0]).join(", ")} ·{" "}
                      {formatWeightKgDetailed(t.totalWeightKg)} kg
                      {t.bonusAmount && t.bonusAmount > 0 ? ` · Arredond. +R$ ${fmtBrl(t.bonusAmount)}` : ""}
                      {estResale > 0 ? (
                        <span className="text-cyan-300 font-mono tabular-nums">
                          {` · Revenda R$ ${fmtBrl(estResale)} · Lucro ${estProfit >= 0 ? "+" : "-"}R$ ${fmtBrl(Math.abs(estProfit))}`}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right font-mono tabular-nums">
                      <strong className="text-emerald-300 block">
                        R$ {fmtBrl(t.paymentStatus === "pendente_caderninho" && (t.remainingToPay || 0) > 0 && paidNow === 0 ? t.totalPaid : paidNow)}
                      </strong>
                      <span className="text-[11px] text-slate-400">
                        {t.paidNowMethodLabel || (t.isFounder ? "Coleta" : "Caderninho")}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenReceipt(t)}
                      className="min-h-[44px] px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Notinha</span>
                    </button>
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

