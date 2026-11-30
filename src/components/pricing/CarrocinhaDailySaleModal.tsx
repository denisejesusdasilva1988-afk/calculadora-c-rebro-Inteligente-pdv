import React, { useEffect, useMemo, useState } from "react";
import { Crown, Plus, Scale, Trash2, Truck, X } from "lucide-react";
import {
  formatBrl,
  formatWeightKgDetailed,
  resolveScrapMaterialUnit,
  roundCurrencyBrl,
  roundWeightKg,
  ScrapUnitType
} from "../../utils/scrapHardwareHelper";
import { ScrapBuyerProfile } from "../../utils/scrapReportsHelper";

export interface CarrocinhaMaterialSource {
  id: string;
  name: string;
  emoji: string;
  unitType?: ScrapUnitType;
  stockKg: number;
  boughtStockKg?: number;
  ownStockKg?: number;
  stockUnits?: number;
  buyPricePerKg: number;
  sellPricePerKg?: number;
}

export interface CarrocinhaSaleDraftLine {
  materialId: string;
  weightKgStr: string;
  bagsCountStr: string;
  bagTareStr: string;
  sellPriceStr: string;
  unitsStr: string;
  revenueStr: string;
  manualRevenue: boolean;
  lineOrigin?: "auto" | "compra" | "coleta_propria";
}

export interface CarrocinhaConfirmedLine {
  material: CarrocinhaMaterialSource;
  grossWeightKg: number;
  bagTareKg: number;
  bagsCount: number;
  weightKg: number;
  boughtWeightKg: number;
  ownWeightKg: number;
  sellPricePerKg: number;
  units: number;
  revenueReceived: number;
  lineOriginMode: "misto" | "compra" | "coleta_propria";
}

interface CarrocinhaDailySaleModalProps {
  isOpen: boolean;
  materials: CarrocinhaMaterialSource[];
  buyers?: ScrapBuyerProfile[];
  preselectedBuyerId?: string | null;
  onClose: () => void;
  onConfirmBatchSale: (payload: {
    lines: CarrocinhaConfirmedLine[];
    buyerName: string;
    paymentMethod: "dinheiro" | "pix" | "cartao_debito" | "cartao_credito";
    originType: "misto" | "compra" | "coleta_propria";
    clearEntireYard?: boolean;
  }) => void;
}

const parseDec = (raw: string): number => {
  const n = Number.parseFloat((raw || "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

export const CarrocinhaDailySaleModal: React.FC<CarrocinhaDailySaleModalProps> = ({
  isOpen,
  materials,
  buyers = [],
  preselectedBuyerId = null,
  onClose,
  onConfirmBatchSale
}) => {
  const [lines, setLines] = useState<CarrocinhaSaleDraftLine[]>([]);
  const [buyerName, setBuyerName] = useState<string>("");
  const [selectedBuyerId, setSelectedBuyerId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<
    "dinheiro" | "pix" | "cartao_debito" | "cartao_credito"
  >("dinheiro");
  const [originMode, setOriginMode] = useState<"misto_auto" | "compra" | "coleta_propria">("misto_auto");
  const [defaultSingleBagTareStr, setDefaultSingleBagTareStr] = useState<string>("1,500");
  const [extraMatId, setExtraMatId] = useState<string>("");
  const [clearEntireYard, setClearEntireYard] = useState<boolean>(false);

  const activeBuyerObj = useMemo(
    () => buyers.find((b) => b.id === selectedBuyerId) || null,
    [buyers, selectedBuyerId]
  );

  const resolveEffectiveSellPrice = (
    mat: CarrocinhaMaterialSource,
    buyerOverride?: ScrapBuyerProfile | null
  ): number => {
    const buyer = buyerOverride !== undefined ? buyerOverride : activeBuyerObj;
    const custom = buyer?.pricesByMaterialId?.[mat.id];
    if (typeof custom === "number" && custom > 0) return custom;
    return Math.max(0, Number(mat.sellPricePerKg) || 0);
  };

  const resolveBoughtAvailableKg = (mat: CarrocinhaMaterialSource): number => {
    if (typeof mat.boughtStockKg === "number" && Number.isFinite(mat.boughtStockKg)) {
      return Math.max(0, roundWeightKg(mat.boughtStockKg));
    }
    const own = typeof mat.ownStockKg === "number" && Number.isFinite(mat.ownStockKg) ? mat.ownStockKg : 0;
    return Math.max(0, roundWeightKg((Number(mat.stockKg) || 0) - own));
  };

  const buildAllInStockLines = (buyerOverride?: ScrapBuyerProfile | null): CarrocinhaSaleDraftLine[] => {
    return materials
      .filter((m) => (Number(m.stockKg) || 0) > 0 || (Number(m.stockUnits) || 0) > 0)
      .map((m) => {
        const kg = roundWeightKg(Number(m.stockKg) || 0);
        const units = Math.max(0, Math.round(Number(m.stockUnits) || 0));
        const sellP = resolveEffectiveSellPrice(m, buyerOverride);
        const estRev = kg > 0 && sellP > 0 ? roundCurrencyBrl(kg * sellP).toFixed(2) : "";
        return {
          materialId: m.id,
          weightKgStr: kg > 0 ? String(kg).replace(".", ",") : "",
          bagsCountStr: "1",
          bagTareStr: "",
          sellPriceStr: sellP > 0 ? sellP.toFixed(2).replace(".", ",") : "",
          unitsStr: units > 0 ? String(units) : "",
          revenueStr: estRev.replace(".", ","),
          manualRevenue: false,
          lineOrigin: "auto"
        };
      });
  };

  useEffect(() => {
    if (isOpen) {
      const preBuyer = preselectedBuyerId
        ? buyers.find((b) => b.id === preselectedBuyerId) || null
        : null;
      setSelectedBuyerId(preBuyer ? preBuyer.id : null);
      setBuyerName(preBuyer ? preBuyer.name : "");

      const initial = buildAllInStockLines(preBuyer);
      if (initial.length === 0 && materials.length > 0) {
        const firstMat = materials[0];
        const sellP = resolveEffectiveSellPrice(firstMat, preBuyer);
        setLines([
          {
            materialId: firstMat.id,
            weightKgStr: "",
            bagsCountStr: "1",
            bagTareStr: "",
            sellPriceStr: sellP > 0 ? sellP.toFixed(2).replace(".", ",") : "",
            unitsStr: "",
            revenueStr: "",
            manualRevenue: false,
            lineOrigin: "auto"
          }
        ]);
      } else {
        setLines(initial);
      }
      setOriginMode("misto_auto");
      setClearEntireYard(false);
      setExtraMatId(materials[0]?.id || "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, preselectedBuyerId]);

  const materialById = useMemo(
    () => new Map(materials.map((m) => [m.id, m])),
    [materials]
  );

  const summary = useMemo(() => {
    let totalGrossKg = 0;
    let totalTareKg = 0;
    let totalKg = 0;
    let totalLiters = 0;
    let totalUnits = 0;
    let totalBoughtKg = 0;
    let totalOwnKg = 0;
    let totalOwnRevenue = 0;
    let totalRevenue = 0;
    let totalEstimatedCost = 0;
    const validLines: CarrocinhaConfirmedLine[] = [];

    lines.forEach((ln) => {
      const mat = materialById.get(ln.materialId);
      if (!mat) return;
      const grossW = roundWeightKg(parseDec(ln.weightKgStr));
      const tareW = roundWeightKg(parseDec(ln.bagTareStr));
      const w = roundWeightKg(Math.max(0, grossW - tareW));
      const bagsCount = Math.max(0, Math.round(parseDec(ln.bagsCountStr) || 0));
      const u = Math.max(0, parseInt(ln.unitsStr || "0", 10) || 0);
      const lineSellP = roundCurrencyBrl(parseDec(ln.sellPriceStr)) || resolveEffectiveSellPrice(mat);
      const rev = roundCurrencyBrl(parseDec(ln.revenueStr));
      if (w <= 0 && u <= 0 && rev <= 0) return;

      const effectiveMode =
        ln.lineOrigin && ln.lineOrigin !== "auto"
          ? ln.lineOrigin
          : originMode === "coleta_propria"
          ? "coleta_propria"
          : originMode === "compra"
          ? "compra"
          : "auto";

      const boughtAvail = resolveBoughtAvailableKg(mat);
      let boughtPartKg = 0;
      let ownPartKg = 0;

      if (effectiveMode === "coleta_propria") {
        boughtPartKg = 0;
        ownPartKg = w;
      } else if (effectiveMode === "compra") {
        boughtPartKg = w;
        ownPartKg = 0;
      } else {
        boughtPartKg = roundWeightKg(Math.min(w, boughtAvail));
        ownPartKg = roundWeightKg(Math.max(0, w - boughtPartKg));
      }

      const buyP = Math.max(0, Number(mat.buyPricePerKg) || 0);
      const cost = roundCurrencyBrl(boughtPartKg * buyP);
      const actualUnitRev = w > 0 && rev > 0 ? rev / w : lineSellP;
      const ownRev = roundCurrencyBrl(ownPartKg * actualUnitRev);

      const lineOriginMode: "misto" | "compra" | "coleta_propria" =
        boughtPartKg > 0 && ownPartKg > 0
          ? "misto"
          : ownPartKg > 0
          ? "coleta_propria"
          : "compra";

      if (resolveScrapMaterialUnit(mat) === "L") {
        totalLiters = roundWeightKg(totalLiters + w);
      } else {
        totalGrossKg = roundWeightKg(totalGrossKg + grossW);
        totalTareKg = roundWeightKg(totalTareKg + tareW);
        totalKg = roundWeightKg(totalKg + w);
      }
      totalUnits += u;
      totalBoughtKg = roundWeightKg(totalBoughtKg + boughtPartKg);
      totalOwnKg = roundWeightKg(totalOwnKg + ownPartKg);
      totalOwnRevenue = roundCurrencyBrl(totalOwnRevenue + ownRev);
      totalRevenue = roundCurrencyBrl(totalRevenue + rev);
      totalEstimatedCost = roundCurrencyBrl(totalEstimatedCost + cost);

      validLines.push({
        material: mat,
        grossWeightKg: grossW,
        bagTareKg: tareW,
        bagsCount,
        weightKg: w,
        boughtWeightKg: boughtPartKg,
        ownWeightKg: ownPartKg,
        sellPricePerKg: Number((actualUnitRev || 0).toFixed(2)),
        units: u,
        revenueReceived: rev,
        lineOriginMode
      });
    });

    const profit = Number((totalRevenue - totalEstimatedCost).toFixed(2));

    return {
      totalGrossKg,
      totalTareKg,
      totalKg,
      totalLiters,
      totalUnits,
      totalBoughtKg,
      totalOwnKg,
      totalOwnRevenue,
      totalRevenue,
      totalEstimatedCost,
      profit,
      validLines
    };
  }, [lines, materialById, originMode, activeBuyerObj]);

  if (!isOpen) return null;

  const availableToAdd = materials.filter(
    (m) => !lines.some((l) => l.materialId === m.id)
  );

  const singleBagTareVal = roundWeightKg(parseDec(defaultSingleBagTareStr));

  const batchOriginSummary: "misto" | "compra" | "coleta_propria" =
    summary.totalBoughtKg > 0 && summary.totalOwnKg > 0
      ? "misto"
      : summary.totalOwnKg > 0 && summary.totalBoughtKg === 0
      ? "coleta_propria"
      : "compra";

  return (
    <div className="fixed inset-0 z-[80] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border-2 border-cyan-500/45 rounded-3xl p-4 sm:p-6 max-w-2xl w-full space-y-4 shadow-2xl text-left my-auto max-h-[92vh] overflow-y-auto">
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5 text-cyan-300" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white">
                Despacho do Pátio &amp; Re-pesagem nas Bags
              </h3>
              <span className="text-xs text-cyan-300 font-semibold block">
                Não é nova compra — é saída do pátio para revenda (desconta tara da bag + soma coleta própria 100%).
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-950 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Regra Inteligente de Origem + Tara Padrão das Bags */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setOriginMode("misto_auto")}
              className={`min-h-[48px] px-3 py-2 rounded-xl border font-black text-xs text-left cursor-pointer transition-colors ${
                originMode === "misto_auto"
                  ? "bg-cyan-400 text-slate-950 border-cyan-300"
                  : "bg-slate-950 text-slate-300 border-white/15 hover:border-white/30"
              }`}
            >
              <span className="block">🔄 Inteligente (Compra + Própria)</span>
              <span className={`block text-[10.5px] font-semibold ${originMode === "misto_auto" ? "text-slate-900" : "text-slate-400"}`}>
                O que passar do comprado vira Coleta Própria (100%)
              </span>
            </button>
            <button
              type="button"
              onClick={() => setOriginMode("coleta_propria")}
              className={`min-h-[48px] px-3 py-2 rounded-xl border font-black text-xs text-left cursor-pointer transition-colors flex items-center gap-2 ${
                originMode === "coleta_propria"
                  ? "bg-amber-400 text-slate-950 border-amber-300"
                  : "bg-slate-950 text-amber-200 border-amber-500/35 hover:border-amber-400"
              }`}
            >
              <Crown className="w-4 h-4 shrink-0" />
              <div>
                <span className="block">100% Coleta Própria</span>
                <span className={`block text-[10.5px] font-semibold ${originMode === "coleta_propria" ? "text-slate-900" : "text-amber-200/75"}`}>
                  Custo R$ 0,00 · Lucro 100%
                </span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setOriginMode("compra")}
              className={`min-h-[48px] px-3 py-2 rounded-xl border font-black text-xs text-left cursor-pointer transition-colors ${
                originMode === "compra"
                  ? "bg-emerald-500 text-slate-950 border-emerald-400"
                  : "bg-slate-950 text-slate-300 border-white/15 hover:border-white/30"
              }`}
            >
              <span className="block">👤 Só Compras Portão</span>
              <span className={`block text-[10.5px] font-semibold ${originMode === "compra" ? "text-slate-900" : "text-slate-400"}`}>
                Desconta custo compra em tudo
              </span>
            </button>
          </div>

          {/* Barra rápida: Peso unitário da bag + Carregar Estoque + Incluir material */}
          <div className="p-2.5 bg-slate-950 rounded-2xl border border-amber-500/25 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-amber-300 font-bold flex items-center gap-1">
                <Scale className="w-3.5 h-3.5" />
                Tara de 1 Bag (kg):
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={defaultSingleBagTareStr}
                onChange={(e) => setDefaultSingleBagTareStr(e.target.value.replace(/[^0-9.,]/g, ""))}
                placeholder="1,500"
                className="w-20 min-h-[36px] bg-slate-900 border border-amber-500/40 rounded-lg px-2 text-center font-mono font-bold text-amber-200 outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (singleBagTareVal <= 0) return;
                  setLines((prev) =>
                    prev.map((item) => {
                      const mat = materialById.get(item.materialId);
                      if (!mat || resolveScrapMaterialUnit(mat) === "L") return item;
                      const nBags = Math.max(1, Math.round(parseDec(item.bagsCountStr) || 1));
                      const tare = roundWeightKg(nBags * singleBagTareVal);
                      const gross = roundWeightKg(parseDec(item.weightKgStr));
                      const netW = roundWeightKg(Math.max(0, gross - tare));
                      const p = roundCurrencyBrl(parseDec(item.sellPriceStr)) || resolveEffectiveSellPrice(mat);
                      return {
                        ...item,
                        bagsCountStr: String(nBags),
                        bagTareStr: tare.toFixed(3).replace(".", ","),
                        revenueStr: !item.manualRevenue && p > 0 ? roundCurrencyBrl(netW * p).toFixed(2).replace(".", ",") : item.revenueStr
                      };
                    })
                  );
                }}
                className="min-h-[36px] px-2.5 bg-amber-500/15 hover:bg-amber-500 hover:text-slate-950 text-amber-200 font-black text-[11px] rounded-lg border border-amber-500/35 cursor-pointer"
              >
                Aplicar Tara nas Bags
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setLines(buildAllInStockLines())}
                className="min-h-[38px] px-3 py-1.5 bg-cyan-500/15 hover:bg-cyan-500 hover:text-slate-950 text-cyan-300 font-black text-xs rounded-xl border border-cyan-500/35 cursor-pointer"
              >
                Carregar Todo Pátio
              </button>
              <button
                type="button"
                onClick={() =>
                  setLines((prev) =>
                    prev.map((l) => ({
                      ...l,
                      weightKgStr: "",
                      bagTareStr: "",
                      unitsStr: "",
                      revenueStr: "",
                      manualRevenue: false
                    }))
                  )
                }
                className="min-h-[38px] px-3 py-1.5 bg-slate-950 hover:bg-slate-800 text-slate-300 font-bold text-xs rounded-xl border border-white/10 cursor-pointer"
              >
                Zerar Pesos
              </button>
            </div>

            {availableToAdd.length > 0 && (
              <div className="flex items-center gap-1.5">
                <select
                  value={extraMatId || availableToAdd[0].id}
                  onChange={(e) => setExtraMatId(e.target.value)}
                  className="min-h-[38px] bg-slate-950 border border-white/15 rounded-xl px-2.5 text-xs text-white font-bold outline-none max-w-[180px]"
                >
                  {availableToAdd.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.emoji} {m.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const targetId =
                      extraMatId && availableToAdd.some((m) => m.id === extraMatId)
                        ? extraMatId
                        : availableToAdd[0].id;
                    const mat = materialById.get(targetId);
                    if (!mat) return;
                    const kg = roundWeightKg(Number(mat.stockKg) || 0);
                    const sellP = resolveEffectiveSellPrice(mat);
                    setLines((prev) => [
                      ...prev,
                      {
                        materialId: mat.id,
                        weightKgStr: kg > 0 ? String(kg).replace(".", ",") : "",
                        bagsCountStr: "1",
                        bagTareStr: "",
                        sellPriceStr: sellP > 0 ? sellP.toFixed(2).replace(".", ",") : "",
                        unitsStr: (mat.stockUnits || 0) > 0 ? String(mat.stockUnits) : "",
                        revenueStr: kg > 0 && sellP > 0 ? roundCurrencyBrl(kg * sellP).toFixed(2).replace(".", ",") : "",
                        manualRevenue: false,
                        lineOrigin: "auto"
                      }
                    ]);
                  }}
                  className="min-h-[38px] px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Incluir</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Lista de Materiais Separados p/ Re-pesagem nas Bags */}
        {lines.length === 0 ? (
          <div className="p-5 bg-slate-950 rounded-2xl border border-white/10 text-center text-xs text-slate-400">
            Nenhum material listado ainda. Use <strong>Incluir</strong> acima para lançar sua Coleta Própria ou re-pesagem nas bags.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
            {lines.map((ln) => {
              const mat = materialById.get(ln.materialId);
              if (!mat) return null;
              const defaultSellP = resolveEffectiveSellPrice(mat);
              const lineSellP = roundCurrencyBrl(parseDec(ln.sellPriceStr)) || defaultSellP;
              const buyP = Math.max(0, Number(mat.buyPricePerKg) || 0);
              const boughtAvailKg = resolveBoughtAvailableKg(mat);
              const unit = resolveScrapMaterialUnit(mat);
              const gross = roundWeightKg(parseDec(ln.weightKgStr));
              const tare = roundWeightKg(parseDec(ln.bagTareStr));
              const net = roundWeightKg(Math.max(0, gross - tare));
              const revNum = roundCurrencyBrl(parseDec(ln.revenueStr));

              const effMode =
                ln.lineOrigin && ln.lineOrigin !== "auto"
                  ? ln.lineOrigin
                  : originMode === "coleta_propria"
                  ? "coleta_propria"
                  : originMode === "compra"
                  ? "compra"
                  : "auto";
              const boughtPart =
                effMode === "coleta_propria"
                  ? 0
                  : effMode === "compra"
                  ? net
                  : roundWeightKg(Math.min(net, boughtAvailKg));
              const ownPart = roundWeightKg(Math.max(0, net - boughtPart));
              const boughtCost = roundCurrencyBrl(boughtPart * buyP);
              const lineUnitRev = net > 0 && revNum > 0 ? revNum / net : lineSellP;
              const ownRev = roundCurrencyBrl(ownPart * lineUnitRev);

              return (
                <div
                  key={ln.materialId}
                  className="p-3 bg-slate-950 rounded-2xl border border-white/10 space-y-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-black text-white text-sm leading-snug break-words">
                        {mat.emoji} {mat.name}
                      </div>
                      <div className="text-[11px] text-slate-400 tabular-nums mt-0.5 flex flex-wrap gap-x-2">
                        <span>
                          Pátio: <strong className="text-emerald-300">{formatWeightKgDetailed(mat.stockKg || 0)} {unit}</strong>
                        </span>
                        {boughtAvailKg > 0 && (
                          <span>
                            (Comprado: <strong className="text-amber-300">{formatWeightKgDetailed(boughtAvailKg)} {unit}</strong>)
                          </span>
                        )}
                        {buyP > 0 && <span>· Pago: R$ {formatBrl(buyP)}/{unit}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) =>
                            prev.map((item) =>
                              item.materialId === ln.materialId
                                ? {
                                    ...item,
                                    lineOrigin: item.lineOrigin === "coleta_propria" ? "auto" : "coleta_propria"
                                  }
                                : item
                            )
                          )
                        }
                        className={`min-h-[32px] px-2 rounded-lg border text-[10.5px] font-bold cursor-pointer ${
                          effMode === "coleta_propria"
                            ? "bg-amber-400 text-slate-950 border-amber-300"
                            : "bg-slate-900 text-amber-200 border-amber-500/30"
                        }`}
                        title="Marcar este material como 100% Coleta Própria (Lucro 100%)"
                      >
                        👑 {effMode === "coleta_propria" ? "100% Própria" : "Minha Coleta"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) => prev.filter((item) => item.materialId !== ln.materialId))
                        }
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-rose-400 rounded-lg cursor-pointer"
                        title="Remover da lista"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-12 gap-2">
                    <div className="col-span-1 sm:col-span-4">
                      <label className="text-[10px] font-bold text-slate-300 block mb-0.5">
                        {unit === "L" ? "Litros Bruto (L)" : "Peso Bruto Re-pesado (kg)"}
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={ln.weightKgStr}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9.,]/g, "");
                          const parsedGross = roundWeightKg(parseDec(val));
                          setLines((prev) =>
                            prev.map((item) => {
                              if (item.materialId !== ln.materialId) return item;
                              const t = roundWeightKg(parseDec(item.bagTareStr));
                              const netW = roundWeightKg(Math.max(0, parsedGross - t));
                              const p = roundCurrencyBrl(parseDec(item.sellPriceStr)) || defaultSellP;
                              const nextRev =
                                !item.manualRevenue && p > 0
                                  ? netW > 0
                                    ? roundCurrencyBrl(netW * p).toFixed(2).replace(".", ",")
                                    : ""
                                  : item.revenueStr;
                              return { ...item, weightKgStr: val, revenueStr: nextRev };
                            })
                          );
                        }}
                        placeholder="0,000"
                        className="w-full min-h-[40px] bg-slate-900 border border-cyan-500/35 rounded-xl px-2.5 font-mono font-black text-white text-sm outline-none"
                      />
                    </div>

                    <div className="col-span-1 sm:col-span-2">
                      <label className="text-[10px] font-bold text-slate-400 block mb-0.5">
                        Qtd Bags
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={ln.bagsCountStr}
                        onChange={(e) => {
                          const rawBags = e.target.value.replace(/[^0-9]/g, "");
                          const countNum = Math.max(0, parseInt(rawBags || "0", 10) || 0);
                          setLines((prev) =>
                            prev.map((item) => {
                              if (item.materialId !== ln.materialId) return item;
                              if (singleBagTareVal > 0 && countNum > 0) {
                                const autoTare = roundWeightKg(countNum * singleBagTareVal);
                                const netW = roundWeightKg(Math.max(0, parseDec(item.weightKgStr) - autoTare));
                                const p = roundCurrencyBrl(parseDec(item.sellPriceStr)) || defaultSellP;
                                return {
                                  ...item,
                                  bagsCountStr: rawBags,
                                  bagTareStr: autoTare.toFixed(3).replace(".", ","),
                                  revenueStr:
                                    !item.manualRevenue && p > 0
                                      ? roundCurrencyBrl(netW * p).toFixed(2).replace(".", ",")
                                      : item.revenueStr
                                };
                              }
                              return { ...item, bagsCountStr: rawBags };
                            })
                          );
                        }}
                        placeholder="1"
                        className="w-full min-h-[40px] bg-slate-900 border border-slate-700 rounded-xl px-2 text-center font-mono font-bold text-white text-sm outline-none"
                      />
                    </div>

                    <div className="col-span-1 sm:col-span-2">
                      <label className="text-[10px] font-bold text-amber-300 block mb-0.5">
                        Tara Bag (kg)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={ln.bagTareStr}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9.,]/g, "");
                          const parsedTare = roundWeightKg(parseDec(val));
                          setLines((prev) =>
                            prev.map((item) => {
                              if (item.materialId !== ln.materialId) return item;
                              const g = roundWeightKg(parseDec(item.weightKgStr));
                              const netW = roundWeightKg(Math.max(0, g - parsedTare));
                              const p = roundCurrencyBrl(parseDec(item.sellPriceStr)) || defaultSellP;
                              const nextRev =
                                !item.manualRevenue && p > 0
                                  ? netW > 0
                                    ? roundCurrencyBrl(netW * p).toFixed(2).replace(".", ",")
                                    : ""
                                  : item.revenueStr;
                              return { ...item, bagTareStr: val, revenueStr: nextRev };
                            })
                          );
                        }}
                        placeholder="0,000"
                        className="w-full min-h-[40px] bg-slate-900 border border-amber-500/35 rounded-xl px-2 font-mono font-bold text-amber-300 text-sm outline-none"
                      />
                    </div>

                    <div className="col-span-1 sm:col-span-2">
                      <label className="text-[10px] font-bold text-cyan-300 block mb-0.5">
                        Revenda (R$/{unit})
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={ln.sellPriceStr}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9.,]/g, "");
                          const p = roundCurrencyBrl(parseDec(val));
                          setLines((prev) =>
                            prev.map((item) => {
                              if (item.materialId !== ln.materialId) return item;
                              const g = roundWeightKg(parseDec(item.weightKgStr));
                              const t = roundWeightKg(parseDec(item.bagTareStr));
                              const netW = roundWeightKg(Math.max(0, g - t));
                              return {
                                ...item,
                                sellPriceStr: val,
                                manualRevenue: false,
                                revenueStr: netW > 0 && p > 0 ? roundCurrencyBrl(netW * p).toFixed(2).replace(".", ",") : item.revenueStr
                              };
                            })
                          );
                        }}
                        placeholder="0,00"
                        className="w-full min-h-[40px] bg-slate-900 border border-cyan-500/35 rounded-xl px-2 font-mono font-bold text-cyan-300 text-sm outline-none"
                      />
                    </div>

                    <div className="col-span-2 sm:col-span-2">
                      <label className="text-[10px] font-bold text-emerald-300 block mb-0.5">
                        Recebido (R$)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={ln.revenueStr}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^0-9.,]/g, "");
                          setLines((prev) =>
                            prev.map((item) =>
                              item.materialId === ln.materialId
                                ? { ...item, revenueStr: val, manualRevenue: true }
                                : item
                            )
                          );
                        }}
                        placeholder="0,00"
                        className="w-full min-h-[40px] bg-slate-900 border border-emerald-500/40 rounded-xl px-2.5 font-mono font-black text-emerald-300 text-sm outline-none"
                      />
                    </div>
                  </div>

                  {net > 0 && (
                    <div className="pt-1.5 border-t border-white/5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                      <span className="text-slate-300">
                        Líquido: <strong className="text-white">{formatWeightKgDetailed(net)} {unit}</strong>
                        {tare > 0 ? ` (Bruto ${formatWeightKgDetailed(gross)} − Tara ${formatWeightKgDetailed(tare)})` : ""}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {boughtPart > 0 && (
                          <span className="text-amber-300">
                            Compra: {formatWeightKgDetailed(boughtPart)} {unit} (Custo R$ {formatBrl(boughtCost)})
                          </span>
                        )}
                        {ownPart > 0 && (
                          <span className="text-emerald-300 font-bold">
                            👑 Coleta Própria (100%): {formatWeightKgDetailed(ownPart)} {unit} (+R$ {formatBrl(ownRev)})
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Destino / Ferro Velho + Forma de Recebimento */}
        {buyers.length > 0 && (
          <div className="p-2.5 bg-slate-950 rounded-2xl border border-cyan-500/25 space-y-1.5">
            <span className="text-[10.5px] font-black uppercase text-cyan-300 block">
              Centro de Reciclagem / Comprador (Aplica preços de revenda dele automaticamente):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {buyers.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setSelectedBuyerId(b.id);
                    setBuyerName(b.name);
                    setLines((prev) =>
                      prev.map((item) => {
                        const mat = materialById.get(item.materialId);
                        if (!mat || item.manualRevenue) return item;
                        const p = resolveEffectiveSellPrice(mat, b);
                        const gross = roundWeightKg(parseDec(item.weightKgStr));
                        const tare = roundWeightKg(parseDec(item.bagTareStr));
                        const w = roundWeightKg(Math.max(0, gross - tare));
                        return {
                          ...item,
                          sellPriceStr: p > 0 ? p.toFixed(2).replace(".", ",") : item.sellPriceStr,
                          revenueStr: w > 0 && p > 0 ? roundCurrencyBrl(w * p).toFixed(2).replace(".", ",") : item.revenueStr
                        };
                      })
                    );
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-black border cursor-pointer transition-colors ${
                    selectedBuyerId === b.id
                      ? "bg-cyan-400 text-slate-950 border-cyan-300"
                      : "bg-slate-900 text-slate-200 border-white/10 hover:border-cyan-400/50"
                  }`}
                >
                  🏭 {b.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={buyerName}
            onChange={(e) => {
              setBuyerName(e.target.value);
              setSelectedBuyerId(null);
            }}
            placeholder="Destino (ex: Centro de Reciclagem / Ferro Velho)"
            className="min-h-[44px] bg-slate-950 border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
          />
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as any)}
            className="min-h-[44px] bg-slate-950 border border-white/15 rounded-xl px-3 text-xs text-white font-bold outline-none"
          >
            <option value="dinheiro">💵 Recebi em Dinheiro</option>
            <option value="pix">💳 Recebi no PIX</option>
            <option value="cartao_debito">💳 Cartão Débito</option>
            <option value="cartao_credito">💳 Cartão Crédito</option>
          </select>
        </div>

        {/* Resumo Completo do Despacho (Bruto - Tara = Líquido, Compra vs Coleta Própria 100%, Lucro Real) */}
        <div className="p-3.5 bg-slate-950 rounded-2xl border border-emerald-500/35 space-y-2.5 text-xs tabular-nums">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <span className="text-slate-400 block text-[10.5px]">Líquido Despachado</span>
              <strong className="font-mono font-black text-white text-sm">
                {formatWeightKgDetailed(summary.totalKg)} kg
                {summary.totalLiters > 0 ? ` + ${formatWeightKgDetailed(summary.totalLiters)} L` : ""}
              </strong>
              {summary.totalTareKg > 0 && (
                <span className="text-[10px] text-amber-300 block">
                  Bruto {formatWeightKgDetailed(summary.totalGrossKg)} − Tara {formatWeightKgDetailed(summary.totalTareKg)}
                </span>
              )}
            </div>
            <div>
              <span className="text-slate-400 block text-[10.5px]">Entrou na Revenda</span>
              <strong className="font-mono font-black text-cyan-300 text-sm">
                R$ {formatBrl(summary.totalRevenue)}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[10.5px]">Custo Compras Portão</span>
              <strong className="font-mono font-black text-amber-300 text-sm">
                R$ {formatBrl(summary.totalEstimatedCost)}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[10.5px]">Lucro Real Despacho</span>
              <strong
                className={`font-mono font-black text-sm ${
                  summary.profit >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {summary.profit >= 0 ? "+" : ""}R$ {formatBrl(summary.profit)}
              </strong>
            </div>
          </div>

          {summary.totalOwnKg > 0 && (
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-amber-300 font-bold">
                👑 Coleta Própria no Despacho (Você + Marido / Excedente): {formatWeightKgDetailed(summary.totalOwnKg)} kg
              </span>
              <strong className="font-mono text-emerald-300">
                100% Lucro: +R$ {formatBrl(summary.totalOwnRevenue)}
              </strong>
            </div>
          )}
        </div>

        {/* Esvaziar Pátio Todo ao Confirmar (para recomeçar sem sobras de quebra/tara) */}
        <label className="p-3 bg-slate-950 rounded-2xl border border-amber-400/35 flex items-start gap-2.5 cursor-pointer text-xs">
          <input
            type="checkbox"
            checked={clearEntireYard}
            onChange={(e) => setClearEntireYard(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-amber-400 cursor-pointer shrink-0"
          />
          <div className="space-y-0.5">
            <strong className="text-amber-300 block">
              🧹 Esvaziar Pátio Todo após este Despacho (Zerar sobras de balança)
            </strong>
            <span className="text-[11px] text-slate-400 block">
              Marque quando todo o material saiu nas bags e você quer zerar sobras de peso do pátio para começar um novo ciclo limpo.
            </span>
          </div>
        </label>

        {/* Botões finais */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={summary.validLines.length === 0}
            onClick={() => {
              onConfirmBatchSale({
                lines: summary.validLines,
                buyerName: buyerName.trim() || "Despacho Pátio / Centro de Reciclagem",
                paymentMethod,
                originType: batchOriginSummary,
                clearEntireYard
              });
            }}
            className="min-h-[48px] px-5 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 disabled:opacity-40 text-slate-950 font-black text-xs sm:text-sm uppercase rounded-xl cursor-pointer touch-manipulation"
          >
            Confirmar Despacho ({summary.validLines.length})
          </button>
        </div>
      </div>
    </div>
  );
};
