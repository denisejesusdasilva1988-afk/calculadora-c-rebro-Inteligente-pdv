import React, { useMemo, useState } from "react";
import { Check, Coins, Plus, Printer, Search, Trash2, User } from "lucide-react";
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
  addToStock: boolean;
}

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
      addWeightToStock: boolean;
    }[];
    collabChoiceId: string;
    collabMode?: "cadastrado" | "sem_nome" | "nome_avulso";
    customName?: string;
    mode: "pago_dinheiro" | "pago_pix" | "parcial" | "caderninho" | "so_estoque";
    bonusAmount?: number;
    bonusReason?: string;
    discountAmount?: number;
    discountReason?: string;
    partialPaidNow?: number;
    partialNowMethod?: "dinheiro" | "pix";
    partialRemainingPref?: "pix_ou_dinheiro" | "pix" | "dinheiro" | "bolsa_familia" | "caminhao_victor";
    partialDueDate?: string;
  }) => boolean;
  recentPurchases: CompletedPurchaseTicket[];
  onOpenReceipt: (ticket: CompletedPurchaseTicket) => void;
  onSwitchToFullScale: () => void;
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
  showNotification
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(
    () => materials[0]?.id || "scrap_pet"
  );
  const [weightDraft, setWeightDraft] = useState<string>("");
  const [priceDraft, setPriceDraft] = useState<string>(() => {
    const first = materials[0];
    return first && first.buyPricePerKg > 0 ? String(first.buyPricePerKg).replace(".", ",") : "";
  });
  const [roundingOption, setRoundingOption] = useState<"exato" | "teto_real" | "multiplo_5" | "custom">("exato");
  const [customPaidDraft, setCustomPaidDraft] = useState<string>("");
  const [paymentMode, setPaymentMode] = useState<"pago_dinheiro" | "pago_pix" | "parcial" | "caderninho">("pago_dinheiro");
  const [partialPaidDraft, setPartialPaidDraft] = useState<string>("");
  const [partialNowMethod, setPartialNowMethod] = useState<"dinheiro" | "pix">("dinheiro");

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
  };

  const currentWeight = roundWeightKg(parseDec(weightDraft));
  const currentPrice = roundCurrencyBrl(parseDec(priceDraft));
  const currentLineTotal =
    currentWeight > 0 && currentPrice > 0 ? computeScrapLineTotal(currentWeight, currentPrice) : 0;

  const basketSubtotal = useMemo(
    () =>
      roundCurrencyBrl(
        scrapBasket.reduce((acc, item) => acc + computeScrapLineTotal(item.weightKg, item.pricePerKg), 0)
      ),
    [scrapBasket]
  );

  const exactSubtotal = useMemo(() => {
    if (scrapBasket.length > 0) {
      return roundCurrencyBrl(basketSubtotal + currentLineTotal);
    }
    return currentLineTotal;
  }, [scrapBasket.length, basketSubtotal, currentLineTotal]);

  const ceilRealValue = useMemo(() => {
    if (exactSubtotal <= 0) return 0;
    const roundedUp = Math.ceil(exactSubtotal);
    return roundedUp > exactSubtotal ? roundedUp : exactSubtotal;
  }, [exactSubtotal]);

  const ceilFiveValue = useMemo(() => {
    if (exactSubtotal <= 0) return 0;
    const up = Math.ceil(exactSubtotal / 5) * 5;
    return up > exactSubtotal ? up : exactSubtotal + 5;
  }, [exactSubtotal]);

  const effectiveFinalTotal = useMemo(() => {
    if (exactSubtotal <= 0) return 0;
    if (roundingOption === "teto_real") return ceilRealValue;
    if (roundingOption === "multiplo_5") return ceilFiveValue;
    if (roundingOption === "custom") {
      const customVal = roundCurrencyBrl(parseDec(customPaidDraft));
      return customVal > 0 ? customVal : exactSubtotal;
    }
    return exactSubtotal;
  }, [exactSubtotal, roundingOption, ceilRealValue, ceilFiveValue, customPaidDraft]);

  const roundingDiff = useMemo(
    () => Number((effectiveFinalTotal - exactSubtotal).toFixed(2)),
    [effectiveFinalTotal, exactSubtotal]
  );

  const isFounderSelected = useMemo(() => {
    if (collabMode !== "cadastrado") return false;
    return !!collaborators.find((c) => c.id === selectedCollabId)?.isFounder;
  }, [collabMode, collaborators, selectedCollabId]);

  const handleAddCurrentToBasket = () => {
    if (!activeMaterial) return;
    if (currentWeight <= 0) {
      showNotification?.("Digite o peso antes de somar mais um material.", "warning");
      return;
    }
    onAddItemToBasket({
      material: activeMaterial,
      weightKg: currentWeight,
      units: 0,
      pricePerKg: currentPrice,
      addToStock: true
    });
    setWeightDraft("");
  };

  const handleFinishQuickPurchase = () => {
    const entries: {
      material: OtherScrapMaterial;
      weightKg: number;
      units: number;
      pricePerKg: number;
      addWeightToStock: boolean;
    }[] = scrapBasket.map((b) => {
      const mat = materials.find((m) => m.id === b.materialId) || {
        id: b.materialId,
        name: b.materialName,
        emoji: b.emoji,
        unitType: b.unitLabel || "kg",
        stockKg: 0,
        buyPricePerKg: b.pricePerKg
      };
      return {
        material: mat,
        weightKg: b.weightKg,
        units: b.units,
        pricePerKg: b.pricePerKg,
        addWeightToStock: b.addToStock
      };
    });

    if (activeMaterial && currentWeight > 0) {
      entries.push({
        material: activeMaterial,
        weightKg: currentWeight,
        units: 0,
        pricePerKg: currentPrice,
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

    const ok = onCommitPurchase({
      entries,
      collabChoiceId: selectedCollabId,
      collabMode,
      customName: customCollabName,
      mode: paymentMode,
      bonusAmount,
      bonusReason: bonusAmount > 0 ? "Arredondamento p/ facilitar pagamento" : "",
      discountAmount,
      discountReason: discountAmount > 0 ? "Desconto / Ajuste no pagamento" : "",
      partialPaidNow,
      partialNowMethod,
      partialRemainingPref: "pix_ou_dinheiro"
    });

    if (ok) {
      onClearBasket();
      setWeightDraft("");
      setRoundingOption("exato");
      setCustomPaidDraft("");
      setPartialPaidDraft("");
    }
  };

  const recentScrapTickets = useMemo(
    () => recentPurchases.filter((t) => !t.isCancelled && t.isScrapPurchase).slice(0, 6),
    [recentPurchases]
  );

  const unitSuffix = activeMaterial ? resolveScrapMaterialUnit(activeMaterial) : "kg";
  const founderCollab = collaborators.find((c) => c.isFounder);
  const regularCollabs = collaborators.filter((c) => !c.isFounder);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* COLUNA ESQUERDA: SELETOR RÁPIDO DE MATERIAL */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white">
                1. O que você está comprando?
              </h3>
              <p className="text-xs text-slate-400">
                Toque no material · Valores salvos automaticamente para próximas compras
              </p>
            </div>
            <button
              type="button"
              onClick={onSwitchToFullScale}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver Estoque &amp; Balança Completa
            </button>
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

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[340px] overflow-y-auto pr-1">
            {filteredMaterials.map((mat) => {
              const selected = activeMaterial?.id === mat.id;
              const unit = resolveScrapMaterialUnit(mat);
              return (
                <button
                  key={mat.id}
                  type="button"
                  onClick={() => handleSelectMaterial(mat)}
                  className={`min-h-[58px] p-2.5 rounded-xl border text-left transition-colors cursor-pointer touch-manipulation flex flex-col justify-between gap-1 ${
                    selected
                      ? "bg-cyan-500/15 border-cyan-400 text-white"
                      : "bg-slate-950 border-slate-800 hover:border-slate-600 text-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-base shrink-0">{mat.emoji}</span>
                    <span className="text-xs font-bold truncate">{mat.name}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                    <span className={selected ? "text-cyan-300 font-bold" : "text-emerald-300"}>
                      {mat.buyPricePerKg > 0 ? `R$ ${fmtBrl(mat.buyPricePerKg)}/${unit}` : "Definir preço"}
                    </span>
                    {mat.stockKg > 0 && (
                      <span>
                        {formatWeightKgDetailed(mat.stockKg)} {unit}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* COLUNA DIREITA: PESAGEM + ARREDONDAMENTO + PAGAMENTO + NOTINHA */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div className="min-w-0">
              <span className="text-xs text-slate-400 block">Material selecionado</span>
              <strong className="text-base font-bold text-white truncate block">
                {activeMaterial ? `${activeMaterial.emoji} ${activeMaterial.name}` : "Selecione um material"}
              </strong>
            </div>
            <span className="text-xs font-mono tabular-nums text-cyan-300 shrink-0">
              Pátio: {activeMaterial ? formatQuantityDetailed(activeMaterial.stockKg, unitSuffix) : "0"}
            </span>
          </div>

          {/* PESO E PREÇO */}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-semibold text-slate-300">
                Peso ({unitSuffix})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={weightDraft}
                onChange={(e) => setWeightDraft(e.target.value.replace(/[^0-9.,]/g, ""))}
                placeholder="0,000"
                className="w-full min-h-[48px] bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-xl px-3 text-lg font-mono tabular-nums font-bold text-white outline-none"
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-xs font-semibold text-slate-300">
                Preço Pago (R$/{unitSuffix})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={priceDraft}
                onChange={(e) => setPriceDraft(e.target.value.replace(/[^0-9.,]/g, ""))}
                placeholder="0,00"
                className="w-full min-h-[48px] bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-xl px-3 text-lg font-mono tabular-nums font-bold text-emerald-300 outline-none"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {[1, 5, 10].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() =>
                    setWeightDraft(String(roundWeightKg(currentWeight + q)).replace(".", ","))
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
              disabled={currentWeight <= 0}
              className="min-h-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-cyan-300 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Somar + Material</span>
            </button>
          </div>

          {/* LISTA DE ITENS NA MESMA NOTINHA (QUANDO HÁ MAIS DE 1 MATERIAL) */}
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
                    <span className="text-slate-200 truncate">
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

          {/* VALOR EXATO & ARREDONDAMENTO */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-slate-400">Total exato na balança</span>
              <strong className="text-xl font-mono tabular-nums font-bold text-white">
                R$ {fmtBrl(exactSubtotal)}
              </strong>
            </div>

            {exactSubtotal > 0 && (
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

          {/* COLABORADOR */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-300 block">
              2. Quem trouxe o material?
            </span>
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
                Colaborador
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
                Digitar Nome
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
              <select
                value={selectedCollabId}
                onChange={(e) => onSelectCollabId(e.target.value)}
                className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-sm text-white outline-none"
              >
                {regularCollabs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.balancePending > 0 ? `(Deve R$ ${fmtBrl(c.balancePending)})` : ""}
                  </option>
                ))}
              </select>
            )}

            {collabMode === "nome_avulso" && (
              <input
                type="text"
                value={customCollabName}
                onChange={(e) => onChangeCustomCollabName(e.target.value)}
                placeholder="Digite o nome do colaborador..."
                className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-sm text-white outline-none"
              />
            )}
          </div>

          {/* FORMA DE PAGAMENTO */}
          {!isFounderSelected && (
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-300 block">
                3. Como vai pagar?
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {[
                  { id: "pago_dinheiro", label: "💵 Dinheiro" },
                  { id: "pago_pix", label: "📱 PIX" },
                  { id: "parcial", label: "💸 Entrada" },
                  { id: "caderninho", label: "📓 Caderninho" }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setPaymentMode(opt.id as "pago_dinheiro" | "pago_pix" | "parcial" | "caderninho")
                    }
                    className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      paymentMode === opt.id
                        ? "bg-emerald-500 text-slate-950 border-emerald-400 font-bold"
                        : "bg-slate-950 border-slate-800 text-slate-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {paymentMode === "parcial" && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={partialPaidDraft}
                      onChange={(e) => setPartialPaidDraft(e.target.value.replace(/[^0-9.,]/g, ""))}
                      placeholder="Pago agora (R$)"
                      className="min-h-[44px] bg-slate-900 border border-slate-700 rounded-lg px-3 text-sm font-mono tabular-nums text-white outline-none"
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
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Falta pagar no Caderninho:</span>
                    <strong className="font-mono tabular-nums text-amber-300">
                      R$ {fmtBrl(Math.max(0, effectiveFinalTotal - parseDec(partialPaidDraft)))}
                    </strong>
                  </div>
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
                : `Finalizar Compra (R$ ${fmtBrl(effectiveFinalTotal)}) & Gerar Notinha`}
            </span>
          </button>
        </div>
      </div>

      {/* ÚLTIMAS COMPRAS DO PORTÃO — REABRIR NOTINHA EM 1 TOQUE */}
      {recentScrapTickets.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <strong className="text-sm font-bold text-white flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-emerald-400" />
              <span>Últimas Notinhas Geradas</span>
            </strong>
            <span>Toque para imprimir na Fun Print ou salvar imagem</span>
          </div>
          <div className="divide-y divide-slate-800">
            {recentScrapTickets.map((t) => {
              const paidNow = t.paidNowAmount ?? t.totalPaid;
              return (
                <div key={t.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{t.collectorName}</span>
                      <span className="text-slate-500 font-normal">· {t.timestamp}</span>
                    </div>
                    <div className="text-slate-400 truncate mt-0.5">
                      {t.items.map((i) => i.name.split(" (")[0]).join(", ")} ·{" "}
                      {formatWeightKgDetailed(t.totalWeightKg)} kg
                      {t.bonusAmount && t.bonusAmount > 0 ? ` · Arredond. +R$ ${fmtBrl(t.bonusAmount)}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right font-mono tabular-nums">
                      <strong className="text-emerald-300 block">
                        R$ {fmtBrl(paidNow)}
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
