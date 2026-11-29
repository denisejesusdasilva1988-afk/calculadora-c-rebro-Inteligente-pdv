import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  DollarSign,
  Lock,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Unlock,
  X,
  Zap
} from "lucide-react";
import { CartItem, CustomProduct } from "./PDVModule";

export interface PDVQuickRetailModeProps {
  isCashRegisterOpen: boolean;
  initialCash: number;
  currentDrawerCash: number;
  activeProductsList: CustomProduct[];
  cart: CartItem[];
  cartTotal: number;
  cartPaymentMethod: "dinheiro" | "pix" | "cartao_debito" | "cartao_credito" | "fiado";
  setCartPaymentMethod: (m: "dinheiro" | "pix" | "cartao_debito" | "cartao_credito" | "fiado") => void;
  amountPaidByClient: string;
  setAmountPaidByClient: (v: string) => void;
  clientName: string;
  setClientName: (v: string) => void;
  changeToGive: number;
  onAddToCart: (
    name: string,
    price: number,
    productId?: string,
    extra?: { size?: string; color?: string; unit?: string; quickCode?: string; description?: string; brand?: string },
    customQty?: number
  ) => void;
  onUpdateCartQty: (idx: number, delta: number) => void;
  onRemoveFromCart: (idx: number) => void;
  onClearCart: () => void;
  onCheckout: () => void;
  onOpenScanner: () => void;
  onOpenQuick4Digits: () => void;
  onOpenCashierModal: () => void;
  onCloseCashierModal: () => void;
  onQuickCashAdjustment: (kind: "suprimento" | "sangria", amount: number, reason: string, method: "dinheiro" | "pix") => boolean;
  onSwitchToFullMode: () => void;
  formatCurrency: (v: number) => string;
  parsePortugueseNumber: (s: string) => number;
  showNotification: (msg: string, type: "success" | "error" | "info" | "warning") => void;
}

export const PDVQuickRetailMode: React.FC<PDVQuickRetailModeProps> = ({
  isCashRegisterOpen,
  initialCash,
  currentDrawerCash,
  activeProductsList,
  cart,
  cartTotal,
  cartPaymentMethod,
  setCartPaymentMethod,
  amountPaidByClient,
  setAmountPaidByClient,
  clientName,
  setClientName,
  changeToGive,
  onAddToCart,
  onUpdateCartQty,
  onRemoveFromCart,
  onClearCart,
  onCheckout,
  onOpenScanner,
  onOpenQuick4Digits,
  onOpenCashierModal,
  onCloseCashierModal,
  onQuickCashAdjustment,
  onSwitchToFullMode,
  formatCurrency,
  parsePortugueseNumber,
  showNotification
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [quickQtyStr, setQuickQtyStr] = useState("1");
  const [cashActionKind, setCashActionKind] = useState<"suprimento" | "sangria" | null>(null);
  const [cashActionAmount, setCashActionAmount] = useState("");
  const [cashActionReason, setCashActionReason] = useState("");
  const [cashActionMethod, setCashActionMethod] = useState<"dinheiro" | "pix">("dinheiro");

  const searchInputRef = useRef<HTMLInputElement>(null);
  const qtyInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 80);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleKeys = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inCashInput = target?.dataset?.quickCashField === "true";
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === "F4" && !inCashInput) {
        e.preventDefault();
        qtyInputRef.current?.focus();
        qtyInputRef.current?.select();
      } else if (e.key === "F8") {
        e.preventDefault();
        onOpenScanner();
      } else if (e.key === "F10") {
        e.preventDefault();
        if (isCashRegisterOpen && cart.length > 0) {
          onCheckout();
        }
      } else if (e.key === "Escape") {
        if (cashActionKind) {
          setCashActionKind(null);
        } else if (searchQuery) {
          setSearchQuery("");
        }
      }
    };
    window.addEventListener("keydown", handleKeys);
    return () => window.removeEventListener("keydown", handleKeys);
  }, [cashActionKind, searchQuery, isCashRegisterOpen, cart.length, onCheckout, onOpenScanner]);

  const filteredProducts = useMemo(() => {
    const raw = searchQuery.trim().toLowerCase();
    const cleanTerm = raw.replace(/^\d+\s*\*\s*/, "").trim();
    if (!cleanTerm) {
      return activeProductsList.slice(0, 24);
    }
    return activeProductsList
      .filter((p) => {
        const nameMatch = p.name.toLowerCase().includes(cleanTerm);
        const barcodeMatch =
          (p.barcode && p.barcode.toLowerCase().includes(cleanTerm)) ||
          (p.quickCode && p.quickCode.toLowerCase().includes(cleanTerm)) ||
          (Array.isArray(p.additionalBarcodes) &&
            p.additionalBarcodes.some((b) => String(b).toLowerCase().includes(cleanTerm)));
        return nameMatch || barcodeMatch;
      })
      .slice(0, 30);
  }, [activeProductsList, searchQuery]);

  const parsedQty = Math.max(1, parseInt(quickQtyStr || "1", 10) || 1);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = searchQuery.trim();
    if (!raw) return;

    // Suporta formato supermercado: 3*7891000 ou 3*coca
    let qtyToAdd = parsedQty;
    let lookup = raw;
    const multMatch = raw.match(/^(\d+)\s*\*\s*(.+)$/);
    if (multMatch) {
      qtyToAdd = Math.max(1, parseInt(multMatch[1], 10) || 1);
      lookup = multMatch[2].trim();
    }
    const qLower = lookup.toLowerCase();

    const exactMatch = activeProductsList.find(
      (p) =>
        (p.barcode && p.barcode.toLowerCase() === qLower) ||
        (p.quickCode && p.quickCode.toLowerCase() === qLower) ||
        (Array.isArray(p.additionalBarcodes) &&
          p.additionalBarcodes.some((b) => String(b).toLowerCase() === qLower)) ||
        p.name.toLowerCase() === qLower
    );

    const chosen = exactMatch || (filteredProducts.length === 1 ? filteredProducts[0] : null);
    if (chosen) {
      onAddToCart(
        chosen.name,
        chosen.price,
        chosen.id,
        {
          size: chosen.size,
          color: chosen.color,
          unit: chosen.unit,
          quickCode: chosen.quickCode,
          description: chosen.description,
          brand: chosen.brand
        },
        qtyToAdd
      );
      setSearchQuery("");
      setQuickQtyStr("1");
      searchInputRef.current?.focus();
    } else if (filteredProducts.length === 0) {
      showNotification(`Produto "${lookup}" não encontrado no catálogo.`, "warning");
    }
  };

  const handleSubmitCashAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cashActionKind) return;
    const amt = parsePortugueseNumber(cashActionAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showNotification("Digite um valor maior que R$ 0,00.", "error");
      return;
    }
    const defaultReason =
      cashActionKind === "suprimento" ? "Suprimento de Troco" : "Sangria / Retirada";
    const ok = onQuickCashAdjustment(
      cashActionKind,
      amt,
      cashActionReason.trim() || defaultReason,
      cashActionMethod
    );
    if (ok) {
      setCashActionAmount("");
      setCashActionReason("");
      setCashActionKind(null);
    }
  };

  return (
    <div className="space-y-3 text-left">
      {/* BARRA SIMPLES DO CAIXA: ABRIR / SUPRIMENTO / SANGRIA / FECHAR */}
      <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-lg">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                isCashRegisterOpen ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            <span className="text-xs sm:text-sm font-black uppercase text-white tracking-wide">
              {isCashRegisterOpen ? "Caixa Aberto" : "Caixa Fechado"}
            </span>
          </div>
          <div className="h-4 w-px bg-white/15 hidden sm:block" />
          <div className="text-xs sm:text-sm font-mono">
            <span className="text-slate-400 mr-1.5">Gaveta:</span>
            <strong className="text-emerald-400 font-black">
              {formatCurrency(currentDrawerCash)}
            </strong>
            <span className="text-[11px] text-slate-400 ml-2 hidden md:inline">
              (Abertura {formatCurrency(initialCash)})
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isCashRegisterOpen ? (
            <button
              type="button"
              onClick={onOpenCashierModal}
              className="min-h-[40px] px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Abrir Caixa</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() =>
                  setCashActionKind((prev) => (prev === "suprimento" ? null : "suprimento"))
                }
                className={`min-h-[40px] px-3 py-1.5 font-black text-xs uppercase rounded-xl border flex items-center gap-1 cursor-pointer ${
                  cashActionKind === "suprimento"
                    ? "bg-emerald-500 text-slate-950 border-emerald-400"
                    : "bg-slate-950 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/15"
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Suprimento</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setCashActionKind((prev) => (prev === "sangria" ? null : "sangria"))
                }
                className={`min-h-[40px] px-3 py-1.5 font-black text-xs uppercase rounded-xl border flex items-center gap-1 cursor-pointer ${
                  cashActionKind === "sangria"
                    ? "bg-rose-500 text-white border-rose-400"
                    : "bg-slate-950 text-rose-300 border-rose-500/35 hover:bg-rose-500/15"
                }`}
              >
                <Minus className="w-3.5 h-3.5" />
                <span>Sangria</span>
              </button>
              <button
                type="button"
                onClick={onCloseCashierModal}
                className="min-h-[40px] px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-black text-xs uppercase rounded-xl border border-white/15 flex items-center gap-1 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-amber-400" />
                <span>Fechar</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onSwitchToFullMode}
            className="min-h-[40px] px-2.5 py-1.5 bg-slate-950 hover:bg-slate-800 text-slate-300 font-bold text-[11px] uppercase rounded-xl border border-white/10 cursor-pointer"
            title="Ir para a tela completa com explicações"
          >
            Tela Completa
          </button>
        </div>
      </div>

      {/* FORMULÁRIO RÁPIDO DE SUPRIMENTO / SANGRIA (1 LINHA LIMPA) */}
      {cashActionKind && (
        <form
          onSubmit={handleSubmitCashAdjustment}
          className={`p-3 rounded-2xl border grid grid-cols-1 sm:grid-cols-12 gap-2 items-end ${
            cashActionKind === "suprimento"
              ? "bg-emerald-950/35 border-emerald-500/40"
              : "bg-rose-950/35 border-rose-500/40"
          }`}
        >
          <div className="sm:col-span-3 space-y-1">
            <label className="text-[10px] font-black uppercase text-slate-200 block">
              {cashActionKind === "suprimento" ? "+ Valor Suprimento (R$)" : "− Valor Sangria (R$)"}
            </label>
            <input
              data-quick-cash-field="true"
              type="text"
              inputMode="decimal"
              value={cashActionAmount}
              onChange={(e) => setCashActionAmount(e.target.value)}
              placeholder="Ex: 20,00"
              autoFocus
              className="w-full min-h-[42px] bg-slate-950 border border-white/20 rounded-xl px-3 text-white font-mono font-black text-sm outline-none focus:border-emerald-400"
            />
          </div>
          <div className="sm:col-span-4 space-y-1">
            <label className="text-[10px] font-black uppercase text-slate-200 block">
              Motivo Curto (opcional)
            </label>
            <input
              data-quick-cash-field="true"
              type="text"
              value={cashActionReason}
              onChange={(e) => setCashActionReason(e.target.value)}
              placeholder={cashActionKind === "suprimento" ? "Ex: Troco" : "Ex: Pagamento"}
              className="w-full min-h-[42px] bg-slate-950 border border-white/20 rounded-xl px-3 text-white font-bold text-xs outline-none focus:border-emerald-400"
            />
          </div>
          <div className="sm:col-span-2 grid grid-cols-2 gap-1">
            {(["dinheiro", "pix"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setCashActionMethod(m)}
                className={`min-h-[42px] rounded-xl text-[11px] font-black uppercase border cursor-pointer ${
                  cashActionMethod === m
                    ? "bg-white text-slate-950 border-white"
                    : "bg-slate-950 text-slate-300 border-white/15"
                }`}
              >
                {m === "dinheiro" ? "💵 Din." : "📱 PIX"}
              </button>
            ))}
          </div>
          <div className="sm:col-span-3 flex gap-1.5">
            <button
              type="submit"
              className={`flex-1 min-h-[42px] rounded-xl font-black text-xs uppercase cursor-pointer flex items-center justify-center gap-1 ${
                cashActionKind === "suprimento"
                  ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                  : "bg-rose-500 hover:bg-rose-400 text-white"
              }`}
            >
              <Check className="w-4 h-4" />
              <span>Confirmar</span>
            </button>
            <button
              type="button"
              onClick={() => setCashActionKind(null)}
              className="min-h-[42px] px-3 rounded-xl bg-slate-900 text-slate-300 border border-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {/* TELA DE CAIXA RÁPIDO ESTILO SUPERMERCADO (SEM POLUIÇÃO) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* COLUNA ESQUERDA: CÓDIGO DE BARRAS + LISTA SIMPLES (7/12) */}
        <div className="lg:col-span-7 bg-slate-900 border border-white/10 rounded-2xl p-3.5 space-y-3">
          <form onSubmit={handleSearchSubmit} className="grid grid-cols-12 gap-2">
            <div className="col-span-3 sm:col-span-2">
              <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                Qtd (F4)
              </label>
              <input
                ref={qtyInputRef}
                type="number"
                min={1}
                value={quickQtyStr}
                onChange={(e) => setQuickQtyStr(e.target.value)}
                className="w-full min-h-[48px] bg-slate-950 border border-white/15 rounded-xl px-2 text-center text-white font-mono font-black text-base outline-none focus:border-emerald-400"
              />
            </div>

            <div className="col-span-9 sm:col-span-7">
              <label className="text-[10px] font-black uppercase text-emerald-400 block mb-1">
                Código de Barras ou Nome do Produto (F2)
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Bipe ou digite (ex: 2*arroz ou código)"
                  className="w-full min-h-[48px] bg-slate-950 border-2 border-emerald-500/40 focus:border-emerald-400 rounded-xl pl-9 pr-3 text-white font-bold text-sm outline-none"
                />
              </div>
            </div>

            <div className="col-span-12 sm:col-span-3 flex items-end gap-1.5">
              <button
                type="button"
                onClick={onOpenScanner}
                className="flex-1 min-h-[48px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                title="Ler Código de Barras na Câmera (F8)"
              >
                <Camera className="w-4 h-4" />
                <span>Bipar</span>
              </button>
              <button
                type="button"
                onClick={onOpenQuick4Digits}
                className="min-h-[48px] px-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase rounded-xl flex items-center justify-center cursor-pointer"
                title="Venda avulsa rápida"
              >
                <Zap className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* TABELA DIRETA: CÓDIGO | PRODUTO | PREÇO */}
          <div className="border border-white/10 rounded-xl overflow-hidden bg-slate-950">
            <div className="grid grid-cols-12 px-3 py-2 bg-slate-900 border-b border-white/10 text-[10px] font-black uppercase text-slate-400">
              <div className="col-span-3 sm:col-span-3">Código</div>
              <div className="col-span-6 sm:col-span-6">Produto</div>
              <div className="col-span-3 sm:col-span-3 text-right">Preço</div>
            </div>
            <div className="max-h-[420px] overflow-y-auto divide-y divide-white/5">
              {filteredProducts.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  Nenhum produto encontrado. Use ⚡ ao lado para lançar item rápido.
                </div>
              ) : (
                filteredProducts.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => {
                      onAddToCart(
                        prod.name,
                        prod.price,
                        prod.id,
                        {
                          size: prod.size,
                          color: prod.color,
                          unit: prod.unit,
                          quickCode: prod.quickCode,
                          description: prod.description,
                          brand: prod.brand
                        },
                        parsedQty
                      );
                      setQuickQtyStr("1");
                    }}
                    className="w-full grid grid-cols-12 items-center px-3 py-2.5 text-left hover:bg-emerald-500/10 active:bg-emerald-500/20 transition-colors cursor-pointer touch-manipulation"
                  >
                    <div className="col-span-3 text-[11px] font-mono text-slate-400 truncate pr-2">
                      {prod.barcode || prod.quickCode || "—"}
                    </div>
                    <div className="col-span-6 text-xs sm:text-sm font-bold text-white truncate pr-2">
                      {prod.name}
                    </div>
                    <div className="col-span-3 text-right font-mono font-black text-xs sm:text-sm text-emerald-400">
                      {formatCurrency(prod.price)}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* COLUNA DIREITA: CUPOM DO CAIXA & PAGAMENTO (5/12) */}
        <div className="lg:col-span-5 bg-slate-900 border-2 border-emerald-500/35 rounded-2xl p-3.5 space-y-3 lg:sticky lg:top-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-emerald-400" />
              <span className="text-xs sm:text-sm font-black uppercase text-white">
                Cupom ({cart.reduce((s, i) => s + i.quantity, 0)} itens)
              </span>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                className="text-[11px] font-bold text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpar</span>
              </button>
            )}
          </div>

          <div className="max-h-[240px] overflow-y-auto divide-y divide-white/10 bg-slate-950 rounded-xl border border-white/10">
            {cart.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Caixa livre — bipe ou toque em um produto à esquerda.
              </div>
            ) : (
              cart.map((item, idx) => (
                <div
                  key={`${item.name}_${idx}`}
                  className="px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white truncate">{item.name}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {item.quantity} × {formatCurrency(item.price)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onUpdateCartQty(idx, -1)}
                      className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-black flex items-center justify-center cursor-pointer"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateCartQty(idx, 1)}
                      className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-black flex items-center justify-center cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <div className="text-right font-mono font-black text-xs text-emerald-400 min-w-[72px]">
                    {formatCurrency(item.price * item.quantity)}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveFromCart(idx)}
                    className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                    aria-label="Remover item"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* TOTAL GRANDE */}
          <div className="p-3 bg-slate-950 border border-emerald-500/35 rounded-xl flex items-center justify-between">
            <span className="text-xs font-black uppercase text-slate-300">Total a Pagar</span>
            <strong className="text-2xl sm:text-3xl font-mono font-black text-emerald-400">
              {formatCurrency(cartTotal)}
            </strong>
          </div>

          {/* PAGAMENTO EM 1 CLIQUE */}
          <div className="grid grid-cols-5 gap-1">
            {(
              [
                { id: "dinheiro", label: "Dinheiro" },
                { id: "pix", label: "PIX" },
                { id: "cartao_debito", label: "Débito" },
                { id: "cartao_credito", label: "Crédito" },
                { id: "fiado", label: "Fiado" }
              ] as const
            ).map((pm) => (
              <button
                key={pm.id}
                type="button"
                onClick={() => setCartPaymentMethod(pm.id)}
                className={`min-h-[42px] px-1 rounded-xl text-[11px] font-black uppercase border cursor-pointer transition-all ${
                  cartPaymentMethod === pm.id
                    ? "bg-emerald-500 text-slate-950 border-emerald-400"
                    : "bg-slate-950 text-slate-300 border-white/10 hover:text-white"
                }`}
              >
                {pm.label}
              </button>
            ))}
          </div>

          {cartPaymentMethod === "dinheiro" && (
            <div className="grid grid-cols-2 gap-2 items-center">
              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                  Valor Recebido (R$)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amountPaidByClient}
                  onChange={(e) => setAmountPaidByClient(e.target.value)}
                  placeholder={cartTotal > 0 ? cartTotal.toFixed(2).replace(".", ",") : "0,00"}
                  className="w-full min-h-[42px] bg-slate-950 border border-white/15 rounded-xl px-3 text-white font-mono font-black text-sm outline-none focus:border-emerald-400"
                />
              </div>
              <div className="p-2 bg-slate-950 border border-white/10 rounded-xl text-right">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Troco</span>
                <strong className="text-base font-mono font-black text-amber-300">
                  {formatCurrency(Math.max(0, changeToGive))}
                </strong>
              </div>
            </div>
          )}

          {cartPaymentMethod === "fiado" && (
            <div>
              <label className="text-[10px] font-black uppercase text-amber-300 block mb-1">
                Nome do Cliente (Obrigatório p/ Fiado)
              </label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Digite o nome do cliente..."
                className="w-full min-h-[42px] bg-slate-950 border border-amber-400/50 rounded-xl px-3 text-white font-bold text-xs outline-none"
              />
            </div>
          )}

          <button
            type="button"
            disabled={!isCashRegisterOpen || cart.length === 0}
            onClick={onCheckout}
            className={`w-full min-h-[54px] rounded-2xl font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
              !isCashRegisterOpen || cart.length === 0
                ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                : "bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-xl shadow-emerald-500/25 cursor-pointer active:scale-[0.99]"
            }`}
          >
            <DollarSign className="w-5 h-5" />
            <span>
              {!isCashRegisterOpen
                ? "Abra o Caixa Acima para Vender"
                : "Finalizar Venda (F10) ✓"}
            </span>
          </button>
        </div>
      </div>

      {/* RODAPÉ FIXO DE ATALHOS (PC & CELULAR) */}
      <div className="bg-slate-950 border border-white/10 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-300">
        <span>Atalhos PC/Notebook:</span>
        <div className="flex flex-wrap gap-2">
          <span><strong className="text-emerald-400">F2</strong> Produto/Código</span>
          <span><strong className="text-emerald-400">F4</strong> Qtd</span>
          <span><strong className="text-emerald-400">F8</strong> Câmera</span>
          <span><strong className="text-emerald-400">F10</strong> Finalizar</span>
          <span><strong className="text-emerald-400">Esc</strong> Limpar</span>
        </div>
      </div>
    </div>
  );
};
