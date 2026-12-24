import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  X,
  RefreshCw,
  Globe,
  CheckCircle2,
  AlertTriangle,
  Database,
  Webhook,
  Calculator,
  Copy,
  Check,
  Upload,
  Shirt,
  ArrowDownUp,
  TrendingUp,
  DollarSign,
  Send,
  Sparkles,
  LogIn,
  FileSpreadsheet,
  KeyRound,
  PackageCheck,
  MessageCircle,
  ExternalLink,
  Edit3
} from "lucide-react";
import {
  BrechoSiteConfig,
  BrechoSitePiece,
  DEFAULT_FIELD_MAP,
  PORTUGUESE_FIELD_MAP,
  loadBrechoSiteConfig,
  saveBrechoSiteConfig,
  loadSyncedSitePieces,
  saveSyncedSitePieces,
  loadSyncedSaleIds,
  saveSyncedSaleIds,
  parseFirebaseConfigInput,
  signInExternalBrechoGoogle,
  getExternalBrechoUserEmail,
  fetchExternalBrechoPiecesWithDiscovery,
  updateExternalBrechoPieceStatus,
  publishPieceToExternalFirebase,
  parseBulkSiteCatalogText,
  reconcileBrechoSiteWithStore,
  computeBrechoAccountingSnapshot
} from "../utils/brechoSiteSync";
import { getScopedItem, setScopedItem } from "../utils/userScopedStorage";
import { loadCompanyProfile } from "../utils/companyProfile";

interface BrechoSiteIntegrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string | null;
  formatCurrency: (val: number) => string;
  showNotification: (msg: string, type: "success" | "error" | "info" | "warning") => void;
  // Optional live hooks when opened from PDVModule or BrechoSales
  customProducts?: any[];
  productStockData?: Record<string, any>;
  transactions?: any[];
  garimpoItems?: any[];
  onApplyPdvSync?: (payload: {
    nextCustomProducts: any[];
    nextProductStockData: Record<string, any>;
    newTransactions: any[];
  }) => void;
  onApplyGarimpoSync?: (nextGarimpoItems: any[]) => void;
  onOpenContabilidade?: () => void;
}

type IntegrationTab = "estoque_baixas" | "firebase_site" | "webhook_prompt" | "contabilidade";

export const BrechoSiteIntegrationModal: React.FC<BrechoSiteIntegrationModalProps> = ({
  isOpen,
  onClose,
  userId,
  formatCurrency,
  showNotification,
  customProducts: propProducts,
  productStockData: propStock,
  transactions: propTransactions,
  garimpoItems: propGarimpo,
  onApplyPdvSync,
  onApplyGarimpoSync,
  onOpenContabilidade
}) => {
  const [activeTab, setActiveTab] = useState<IntegrationTab>("estoque_baixas");
  const [config, setConfig] = useState<BrechoSiteConfig>(() => loadBrechoSiteConfig(userId));
  const [pieces, setPieces] = useState<BrechoSitePiece[]>(() => loadSyncedSitePieces(userId));
  const [syncedSaleIds, setSyncedSaleIds] = useState<string[]>(() => loadSyncedSaleIds(userId));
  const [pieceFilter, setPieceFilter] = useState<"all" | "available" | "sold" | "divergent">("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [rawFirebaseJson, setRawFirebaseJson] = useState("");
  const [bulkImportText, setBulkImportText] = useState("");
  const [isSyncingNow, setIsSyncingNow] = useState(false);
  const [isGeneratingToken, setIsGeneratingToken] = useState(false);
  const [isTestingToken, setIsTestingToken] = useState(false);
  const [tokenTestStatus, setTokenTestStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [externalAuthEmail, setExternalAuthEmail] = useState<string | null>(null);
  const [firebaseSyncError, setFirebaseSyncError] = useState<string | null>(null);
  const [pendingPushCount, setPendingPushCount] = useState(0);
  const [isEditingPromoBanner, setIsEditingPromoBanner] = useState(false);
  const [promoUrlInput, setPromoUrlInput] = useState("");
  const [promoWhatsappInput, setPromoWhatsappInput] = useState("");
  const [failedImgKeys, setFailedImgKeys] = useState<Record<string, boolean>>({});
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const loaded = loadBrechoSiteConfig(userId);
    const company = loadCompanyProfile(userId);
    setConfig(loaded);
    setPieces(loadSyncedSitePieces(userId));
    setSyncedSaleIds(loadSyncedSaleIds(userId));
    setExternalAuthEmail(getExternalBrechoUserEmail(loaded.firebaseConfig));
    setFirebaseSyncError(null);
    setPromoUrlInput(loaded.showcaseSiteUrl || loaded.siteUrl || company.website || "");
    setPromoWhatsappInput(loaded.bannerWhatsapp || company.whatsapp || "");
    setIsEditingPromoBanner(false);
  }, [isOpen, userId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const updateConfig = useCallback(
    (updater: (prev: BrechoSiteConfig) => BrechoSiteConfig) => {
      setConfig((prev) => {
        const next = updater(prev);
        saveBrechoSiteConfig(next, userId);
        return next;
      });
    },
    [userId]
  );

  // Resolve active local/storage data if modal opened outside PDVModule or BrechoSales
  const getStoreArrays = useCallback(() => {
    let prods = propProducts;
    if (!prods) {
      try {
        prods = JSON.parse(getScopedItem("pdv_custom_products", userId) || "[]");
      } catch {
        prods = [];
      }
    }
    let stock = propStock;
    if (!stock) {
      try {
        stock = JSON.parse(getScopedItem("pdv_product_stock_data", userId) || "{}");
      } catch {
        stock = {};
      }
    }
    let txs = propTransactions;
    if (!txs) {
      try {
        txs = JSON.parse(getScopedItem("pdv_transactions", userId) || "[]");
      } catch {
        txs = [];
      }
    }
    let garimpo = propGarimpo;
    if (!garimpo) {
      try {
        const gKey = userId ? `brecho_garimpo_user_${userId}` : "brecho_garimpo_guest";
        garimpo = JSON.parse(localStorage.getItem(gKey) || "[]");
      } catch {
        garimpo = [];
      }
    }
    return {
      prods: Array.isArray(prods) ? prods : [],
      stock: stock && typeof stock === "object" ? stock : {},
      txs: Array.isArray(txs) ? txs : [],
      garimpo: Array.isArray(garimpo) ? garimpo : []
    };
  }, [propProducts, propStock, propTransactions, propGarimpo, userId]);

  const applyReconciliationToStore = useCallback(
    (incomingPieces: BrechoSitePiece[], currentConfig: BrechoSiteConfig) => {
      const { prods, stock, txs, garimpo } = getStoreArrays();
      const result = reconcileBrechoSiteWithStore({
        incomingSitePieces: incomingPieces,
        currentCustomProducts: prods,
        currentProductStockData: stock,
        currentTransactions: txs,
        currentGarimpoItems: garimpo,
        syncedSaleIds,
        autoWriteOffInPdv: currentConfig.autoWriteOffInPdv
      });

      const nextTxs =
        result.newPdvTransactions.length > 0 ? [...result.newPdvTransactions, ...txs] : txs;

      // Always persist scoped storage so PDV, Brechó and Contabilidade stay synced even across tabs
      try {
        setScopedItem("pdv_custom_products", JSON.stringify(result.nextCustomProducts), userId);
        setScopedItem("pdv_product_stock_data", JSON.stringify(result.nextProductStockData), userId);
        if (result.newPdvTransactions.length > 0) {
          setScopedItem("pdv_transactions", JSON.stringify(nextTxs), userId);
        }
        const gKey = userId ? `brecho_garimpo_user_${userId}` : "brecho_garimpo_guest";
        localStorage.setItem(gKey, JSON.stringify(result.nextGarimpoItems));
      } catch (err) {
        console.warn("Erro ao persistir reconciliação local:", err);
      }

      if (onApplyPdvSync) {
        onApplyPdvSync({
          nextCustomProducts: result.nextCustomProducts,
          nextProductStockData: result.nextProductStockData,
          newTransactions: result.newPdvTransactions
        });
      }
      if (onApplyGarimpoSync) {
        onApplyGarimpoSync(result.nextGarimpoItems);
      }

      setPieces(result.mergedPieces);
      saveSyncedSitePieces(result.mergedPieces, userId);
      setSyncedSaleIds(result.nextSyncedSaleIds);
      saveSyncedSaleIds(result.nextSyncedSaleIds, userId);
      setPendingPushCount(result.soldInPdvPendingSiteCount);

      return result;
    },
    [getStoreArrays, syncedSaleIds, userId, onApplyPdvSync, onApplyGarimpoSync]
  );

  const handleSyncNow = async () => {
    setIsSyncingNow(true);
    setFirebaseSyncError(null);
    let activeConfig = config;
    try {
      let incomingPieces: BrechoSitePiece[] = [];
      let pulledFromFirebase = false;
      let pulledFromWebhook = false;

      // 1. Direct Firebase pull if configured (with auto-discovery of collection name)
      if (activeConfig.firebaseConfig.projectId && activeConfig.firebaseConfig.apiKey) {
        const { pieces: fbPieces, resolvedCollection } = await fetchExternalBrechoPiecesWithDiscovery(activeConfig);
        if (resolvedCollection && resolvedCollection !== activeConfig.collectionName) {
          activeConfig = { ...activeConfig, collectionName: resolvedCollection };
          updateConfig((prev) => ({ ...prev, collectionName: resolvedCollection }));
        }
        incomingPieces = fbPieces;
        pulledFromFirebase = true;
      }

      // 2. Webhook queue pull if token configured
      if (config.webhookToken && config.storeSyncId) {
        try {
          const res = await fetch(
            `/api/brecho-site/events?storeId=${encodeURIComponent(config.storeSyncId)}`,
            {
              headers: {
                "X-Brecho-Token": config.webhookToken,
                "X-Brecho-Store": config.storeSyncId
              }
            }
          );
          if (res.ok) {
            const data = await res.json();
            const events = Array.isArray(data.events) ? data.events : [];
            if (events.length > 0) {
              pulledFromWebhook = true;
              const eventIds: string[] = [];
              const byId = new Map<string, BrechoSitePiece>();
              incomingPieces.forEach((p) => byId.set(p.externalId, p));

              events.forEach((evt: any) => {
                eventIds.push(evt.id);
                if (evt.piece) {
                  byId.set(evt.piece.externalId, evt.piece);
                }
                if (Array.isArray(evt.pieces)) {
                  evt.pieces.forEach((p: BrechoSitePiece) => byId.set(p.externalId, p));
                }
              });

              incomingPieces = Array.from(byId.values());

              // Acknowledge processed events
              await fetch("/api/brecho-site/events/ack", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "X-Brecho-Token": config.webhookToken,
                  "X-Brecho-Store": config.storeSyncId
                },
                body: JSON.stringify({ storeId: config.storeSyncId, eventIds })
              }).catch(() => {});
            }
          }
        } catch (webhookErr) {
          console.warn("Aviso ao consultar eventos webhook:", webhookErr);
        }
      }

      if (!pulledFromFirebase && !pulledFromWebhook && incomingPieces.length === 0) {
        // Run reconciliation with cached pieces & PDV stock at minimum
        incomingPieces = pieces.filter((p) => p.source !== "pdv");
      }

      const result = applyReconciliationToStore(incomingPieces, activeConfig);

      // 3. Push counter sales back to site if autoMarkSoldOnSite is active
      let pushedToSiteCount = 0;
      let queuedWebhookCount = 0;
      if (activeConfig.autoMarkSoldOnSite && result.piecesPendingSiteSold.length > 0) {
        if (activeConfig.firebaseConfig.projectId && activeConfig.firebaseConfig.apiKey) {
          for (const p of result.piecesPendingSiteSold) {
            try {
              await updateExternalBrechoPieceStatus(activeConfig, p, "sold");
              pushedToSiteCount++;
            } catch (err) {
              console.warn("Não foi possível atualizar status no Firebase do site:", err);
            }
          }
        }
        if (activeConfig.webhookToken && activeConfig.storeSyncId) {
          try {
            const outRes = await fetch("/api/brecho-site/outbound", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Brecho-Token": activeConfig.webhookToken,
                "X-Brecho-Store": activeConfig.storeSyncId
              },
              body: JSON.stringify({
                storeId: activeConfig.storeSyncId,
                updates: result.piecesPendingSiteSold.map((p) => ({
                  externalId: p.externalId,
                  sku: p.sku,
                  name: p.name,
                  status: "sold"
                }))
              })
            });
            if (outRes.ok) {
              queuedWebhookCount = result.piecesPendingSiteSold.length;
            }
          } catch {}
        }
      }

      const pendingNote =
        queuedWebhookCount > pushedToSiteCount
          ? ` • ${queuedWebhookCount} na fila p/ site (toque em "Sincronizar PDV" na loja)`
          : "";
      const summary = `${result.mergedPieces.length} peças conferidas • ${result.newSalesCount} baixa(s) contábil • ${pushedToSiteCount} atualizada(s) no site${pendingNote}`;
      updateConfig((prev) => ({
        ...prev,
        lastSyncAt: new Date().toLocaleString("pt-BR"),
        lastSyncSummary: summary
      }));

      if (!pulledFromFirebase && !pulledFromWebhook && incomingPieces.length === 0) {
        showNotification(
          "Contagem local atualizada! Para puxar do seu site, conecte o Firebase do site ou o Webhook na aba ao lado.",
          "info"
        );
      } else {
        showNotification(`Sincronização concluída! ${summary} ✅`, "success");
      }
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (msg.toLowerCase().includes("permission") || msg.toLowerCase().includes("insufficient")) {
        const permMsg =
          "O Firebase do seu site bloqueou a leitura direta (regras do Firestore ou nome da coleção diferente). Veja as 2 soluções rápidas abaixo!";
        setFirebaseSyncError(permMsg);
        setActiveTab("firebase_site");
        showNotification(permMsg, "error");
      } else {
        setFirebaseSyncError(msg);
        showNotification(`Erro na sincronização: ${msg}`, "error");
      }
    } finally {
      setIsSyncingNow(false);
    }
  };

  const handleParseFirebaseJson = () => {
    const parsed = parseFirebaseConfigInput(rawFirebaseJson);
    if (!parsed || !parsed.projectId) {
      showNotification("Não encontrei projectId/apiKey válidos. Cole o conteúdo do firebase-applet-config.json.", "error");
      return;
    }
    updateConfig((prev) => ({
      ...prev,
      syncMode: "firebase",
      firebaseConfig: {
        ...prev.firebaseConfig,
        ...parsed
      }
    }));
    setRawFirebaseJson("");
    showNotification(`Configuração do projeto "${parsed.projectId}" preenchida! Agora clique em "Sincronizar Tudo Agora".`, "success");
  };

  const handleGoogleLoginSiteFirebase = async () => {
    setFirebaseSyncError(null);
    try {
      const res = await signInExternalBrechoGoogle(config.firebaseConfig);
      setExternalAuthEmail(res.email);
      showNotification(`Conectado ao Firebase do Site como ${res.email || res.uid}! Puxando estoque...`, "success");
      await handleSyncNow();
    } catch (err: any) {
      const msg = err?.message || String(err);
      setFirebaseSyncError(msg);
      showNotification(msg, "error");
    }
  };

  const handleGenerateWebhookToken = async () => {
    setIsGeneratingToken(true);
    setTokenTestStatus(null);
    try {
      const storeId = (config.storeSyncId || "compras_inteligente_pdv").trim();
      const res = await fetch("/api/brecho-site/token/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          currentToken: config.webhookToken || undefined
        })
      });
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error(
          "Este endereço publicado não possui backend Node ativo para gerar o token. Abra o app pelo servidor com API ativa ou use a Aba 2 (Firebase do Site)."
        );
      }
      const data = await res.json();
      if (!res.ok || !data.token) {
        throw new Error(data.error || "Falha ao gerar token.");
      }
      updateConfig((prev) => ({
        ...prev,
        syncMode: "webhook",
        storeSyncId: data.storeId,
        webhookToken: data.token
      }));
      setActiveTab("webhook_prompt");
      setTokenTestStatus({
        ok: true,
        message: `Token ativo criado para a loja "${data.storeId}". Copie o X-Brecho-Token e use nas rotas /webhook e /outbound.`
      });
      showNotification("Token seguro X-Brecho-Token gerado e pronto para copiar! 🔑✅", "success");
    } catch (err: any) {
      const msg = `${err?.message || err}`;
      setTokenTestStatus({ ok: false, message: msg });
      showNotification(msg, "error");
    } finally {
      setIsGeneratingToken(false);
    }
  };

  const handleTestWebhookToken = async () => {
    if (!config.webhookToken || !config.storeSyncId) {
      showNotification("Clique em 'Gerar Token Seguro' primeiro.", "error");
      return;
    }
    setIsTestingToken(true);
    setTokenTestStatus(null);
    try {
      const res = await fetch(
        `/api/brecho-site/outbound?storeId=${encodeURIComponent(config.storeSyncId)}`,
        {
          method: "GET",
          headers: {
            "X-Brecho-Token": config.webhookToken,
            "X-Brecho-Store": config.storeSyncId
          }
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Falha HTTP ${res.status}`);
      }
      const msg = `Conexão validada! Token aceito para a loja "${data.storeId || config.storeSyncId}" (${Array.isArray(data.updates) ? data.updates.length : 0} baixa(s) na fila).`;
      setTokenTestStatus({ ok: true, message: msg });
      showNotification(msg, "success");
    } catch (err: any) {
      const msg = err?.message || "Erro ao validar token.";
      setTokenTestStatus({ ok: false, message: msg });
      showNotification(msg, "error");
    } finally {
      setIsTestingToken(false);
    }
  };

  const handleBulkImport = () => {
    try {
      const parsed = parseBulkSiteCatalogText(bulkImportText, config.fieldMap);
      if (parsed.length === 0) {
        showNotification("Nenhuma peça encontrada. Cole um JSON ou CSV com nome, preço e status.", "error");
        return;
      }
      const result = applyReconciliationToStore(parsed, config);
      setBulkImportText("");
      setActiveTab("estoque_baixas");
      showNotification(
        `${parsed.length} peça(s) importada(s)! ${result.newSalesCount} venda(s) baixada(s) no PDV e na Contabilidade.`,
        "success"
      );
    } catch (err: any) {
      showNotification(`Erro ao ler catálogo colado: ${err?.message || err}`, "error");
    }
  };

  const handleMarkPieceSoldEverywhere = async (piece: BrechoSitePiece) => {
    const updatedPiece: BrechoSitePiece = { ...piece, status: "sold", soldAt: new Date().toISOString() };
    const nextList = pieces.map((p) => (p.externalId === piece.externalId ? updatedPiece : p));
    applyReconciliationToStore(nextList.filter((p) => p.source !== "pdv"), config);

    if (piece.source !== "pdv" && config.firebaseConfig.projectId && config.firebaseConfig.apiKey) {
      try {
        await updateExternalBrechoPieceStatus(config, piece, "sold");
        showNotification(`"${piece.name}" baixada no PDV, Contabilidade e marcada como VENDIDA no Site! ✅`, "success");
        return;
      } catch (err) {
        console.warn("Erro ao atualizar site Firebase:", err);
      }
    }
    if (config.webhookToken && config.storeSyncId) {
      fetch("/api/brecho-site/outbound", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Brecho-Token": config.webhookToken,
          "X-Brecho-Store": config.storeSyncId
        },
        body: JSON.stringify({
          storeId: config.storeSyncId,
          updates: [{ externalId: piece.externalId, sku: piece.sku, name: piece.name, status: "sold" }]
        })
      }).catch(() => {});
    }
    showNotification(`"${piece.name}" baixada no estoque e lançada na Contabilidade! ✅`, "success");
  };

  const handlePublishLocalPieceToSite = async (piece: BrechoSitePiece) => {
    if (!config.firebaseConfig.projectId || !config.firebaseConfig.apiKey) {
      showNotification("Conecte o Firebase do seu site na aba 'Firebase do Site' para publicar direto!", "error");
      return;
    }
    try {
      const newDocId = await publishPieceToExternalFirebase(config, {
        name: piece.name,
        salePrice: piece.salePrice,
        buyCost: piece.buyCost,
        size: piece.size,
        brand: piece.brand,
        condition: piece.condition,
        sku: piece.sku,
        imageUrl: piece.imageUrl,
        status: piece.status
      });
      showNotification(`Peça "${piece.name}" publicada na Loja Online (ID: ${newDocId.slice(0, 8)})! 🌐✨`, "success");
      handleSyncNow();
    } catch (err: any) {
      showNotification(`Não foi possível publicar no Firebase do site: ${err?.message || err}`, "error");
    }
  };

  const copyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
      showNotification(`${label} copiado!`, "success");
    } catch {
      showNotification("Não foi possível copiar automaticamente. Selecione o texto manualmente.", "error");
    }
  };

  const accounting = useMemo(() => computeBrechoAccountingSnapshot(userId), [userId, pieces, isSyncingNow]);

  const counts = useMemo(() => {
    const total = pieces.length;
    const availableItems = pieces.filter((p) => p.status === "available");
    const soldItems = pieces.filter((p) => p.status === "sold");
    const available = availableItems.length;
    const sold = soldItems.length;
    const availableUnits = availableItems.reduce((sum, p) => sum + Math.max(1, Number(p.quantity) || 1), 0);
    const stockCost = availableItems.reduce((sum, p) => sum + (p.buyCost || 0) * Math.max(1, Number(p.quantity) || 1), 0);
    const stockRetail = availableItems.reduce((sum, p) => sum + (p.salePrice || 0) * Math.max(1, Number(p.quantity) || 1), 0);
    const totalSoldValue = soldItems.reduce((sum, p) => sum + (p.salePrice || 0), 0);
    const soldWithCost = soldItems.filter((p) => (p.buyCost || 0) > 0);
    const soldCostInvested = soldWithCost.reduce((sum, p) => sum + (p.buyCost || 0), 0);
    const soldGrossProfit = soldWithCost.reduce((sum, p) => sum + ((p.salePrice || 0) - (p.buyCost || 0)), 0);
    const missingCostCount = pieces.filter((p) => !(p.buyCost > 0)).length;
    return {
      total,
      available,
      availableUnits,
      sold,
      stockCost,
      stockRetail,
      totalSoldValue,
      soldCostInvested,
      soldGrossProfit,
      missingCostCount
    };
  }, [pieces]);

  const filteredPieces = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return pieces.filter((p) => {
      if (pieceFilter === "available" && p.status !== "available") return false;
      if (pieceFilter === "sold" && p.status !== "sold") return false;
      if (pieceFilter === "divergent" && p.source !== "pdv") return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku || "").toLowerCase().includes(q) ||
        (p.size || "").toLowerCase().includes(q) ||
        (p.brand || "").toLowerCase().includes(q)
      );
    });
  }, [pieces, pieceFilter, searchTerm]);

  const originUrl = typeof window !== "undefined" ? window.location.origin : "https://SEU-APP-CEREBRO-PDV";
  const webhookEndpoint = `${originUrl}/api/brecho-site/webhook`;
  const outboundEndpoint = `${originUrl}/api/brecho-site/outbound?storeId=${encodeURIComponent(config.storeSyncId || "loja_brecho")}`;

  const aiStudioPrompt = `Integre meu site de Loja Online (roupas novas, brechó ou catálogo) com meu sistema Calculadora Cérebro PDV usando fetch:

1) Sempre que eu cadastrar uma peça ou marcar uma peça como VENDIDA no meu site, envie um POST para:
URL: ${webhookEndpoint}
Headers:
  "Content-Type": "application/json"
  "X-Brecho-Token": "${config.webhookToken || "GERE_O_TOKEN_NO_PDV"}"
  "X-Brecho-Store": "${config.storeSyncId || "loja_brecho"}"
Body JSON:
{
  "storeId": "${config.storeSyncId || "loja_brecho"}",
  "event": "piece.sold", // ou "piece.created" / "piece.updated"
  "piece": {
    "externalId": docId,
    "sku": codigoDaPeca,
    "name": nomeDaPeca,
    "size": tamanho,
    "brand": marca,
    "buyCost": precoDeCustoNumber,
    "salePrice": precoDeVendaNumber,
    "status": "sold", // ou "available"
    "paymentMethod": "pix",
    "customerName": nomeCliente,
    "imageUrl": urlFoto
  }
}

2) Crie também um botão "Sincronizar Baixas da Loja Física" que lê GET ${outboundEndpoint} com o mesmo header X-Brecho-Token e marca no Firestore do meu site como "sold" todas as peças vendidas no balcão do PDV.`;

  const safeHttpUrl = (raw?: string): string => {
    const trimmed = (raw || "").trim();
    if (!trimmed) return "";
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(candidate);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
    } catch {
      return "";
    }
  };

  const DEFAULT_SHOWCASE_URL = "https://ais-pre-7suth6gfu74c24ywgz2wun-436964211905.us-west2.run.app";
  const companyProfile = useMemo(() => loadCompanyProfile(userId), [userId, isOpen]);
  const showcaseUrl = safeHttpUrl(config.showcaseSiteUrl || config.siteUrl || companyProfile.website || DEFAULT_SHOWCASE_URL);
  const rawWhatsappDigits = (config.bannerWhatsapp || companyProfile.whatsapp || "").replace(/\D/g, "");
  const whatsappFullDigits =
    rawWhatsappDigits.length >= 10
      ? rawWhatsappDigits.startsWith("55")
        ? rawWhatsappDigits
        : `55${rawWhatsappDigits}`
      : "";
  const whatsappHref = whatsappFullDigits
    ? `https://wa.me/${whatsappFullDigits}?text=${encodeURIComponent("Olá! Quero conhecer o app Compras Inteligentes PDV integrado com a Calculadora Cérebro PDV por R$ 29,90!")}`
    : "";

  const handleSavePromoBanner = () => {
    const cleanedUrl = promoUrlInput.trim() ? safeHttpUrl(promoUrlInput.trim()) : "";
    if (promoUrlInput.trim() && !cleanedUrl) {
      showNotification("Informe um link válido (ex: https://...).", "error");
      return;
    }
    const cleanedPhone = promoWhatsappInput.replace(/\D/g, "");
    if (promoWhatsappInput.trim() && cleanedPhone.length < 10) {
      showNotification("Informe um número de WhatsApp com DDD válido.", "error");
      return;
    }
    updateConfig((prev) => ({
      ...prev,
      showcaseSiteUrl: cleanedUrl,
      siteUrl: cleanedUrl || prev.siteUrl,
      bannerWhatsapp: cleanedPhone
    }));
    setIsEditingPromoBanner(false);
    showNotification("Link da vitrine e WhatsApp salvos no banner! ✅", "success");
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/85 backdrop-blur-md flex items-start lg:items-center justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain touch-pan-y"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-slate-900 border border-pink-500/30 rounded-3xl w-full max-w-5xl max-h-[calc(100dvh-16px)] lg:max-h-[92dvh] flex flex-col shadow-2xl overflow-y-auto lg:overflow-hidden overscroll-contain touch-pan-y my-auto text-slate-100">
        {/* Header */}
        <div className="shrink-0 p-3.5 sm:p-5 bg-gradient-to-r from-slate-900 via-pink-950/35 to-slate-900 border-b border-white/10 space-y-2.5 sm:space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-start sm:items-center gap-3 text-left">
              <div className="p-2.5 rounded-2xl bg-pink-500/20 border border-pink-500/30 text-pink-400 shrink-0">
                <Globe className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-white">
                  Integração Loja Online ↔ Calculadora Cérebro PDV
                </h2>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Para loja de roupas novas, brechó ou comércio em geral — controle estoque, dê baixa automática e alimente sua contabilidade sem retrabalho.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              <button
                type="button"
                onClick={handleSyncNow}
                disabled={isSyncingNow}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-60 active:scale-95"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncingNow ? "animate-spin" : ""}`} />
                <span>{isSyncingNow ? "Sincronizando..." : "Sincronizar Agora"}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar janela de integração"
                className="min-w-[42px] min-h-[42px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Promotional Banner: Compras Inteligentes PDV + Calculadora Cérebro PDV */}
          <div className="rounded-2xl bg-gradient-to-r from-emerald-600/20 via-pink-600/20 to-amber-500/20 border border-emerald-400/35 px-3.5 py-3 space-y-2 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                  <p className="text-xs sm:text-sm font-black text-white uppercase tracking-wide">
                    Compras Inteligentes PDV + Calculadora Cérebro PDV
                  </p>
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500 text-slate-950 text-[10px] font-black uppercase">
                    R$ 29,90
                  </span>
                </div>
                <p className="text-[11px] text-slate-200 leading-snug">
                  Sua vitrine online integrada ao estoque, baixas e lucro do seu PDV — também na <strong>Play Store</strong> por apenas <strong>R$ 29,90</strong>!
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={showcaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-[11px] font-black uppercase flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir Vitrine</span>
                </a>

                {whatsappHref ? (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black uppercase flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditingPromoBanner(true)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black uppercase flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsEditingPromoBanner((v) => !v)}
                  title="Editar link da vitrine e WhatsApp do banner"
                  aria-label="Editar link da vitrine e WhatsApp do banner"
                  className="min-h-[36px] min-w-[36px] rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {isEditingPromoBanner && (
              <div className="pt-2 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="url"
                  value={promoUrlInput}
                  onChange={(e) => setPromoUrlInput(e.target.value)}
                  placeholder={DEFAULT_SHOWCASE_URL}
                  className="bg-slate-950/90 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-pink-400"
                />
                <input
                  type="tel"
                  value={promoWhatsappInput}
                  onChange={(e) => setPromoWhatsappInput(e.target.value)}
                  placeholder="Seu WhatsApp com DDD (ex: 21999999999)"
                  className="bg-slate-950/90 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleSavePromoBanner}
                    className="flex-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black uppercase cursor-pointer"
                  >
                    Salvar Banner
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingPromoBanner(false)}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="shrink-0 sticky top-0 z-20 lg:static px-3.5 sm:px-4 pt-2.5 sm:pt-3 pb-2 bg-slate-950/95 backdrop-blur-md border-b border-white/10 flex gap-2 overflow-x-auto no-scrollbar">
          {[
            { id: "estoque_baixas", label: "1. Contar Estoque & Baixas", icon: PackageCheck },
            { id: "firebase_site", label: "2. Conectar Firebase do Site", icon: Database },
            { id: "webhook_prompt", label: "3. Webhook + Prompt AI Studio", icon: Webhook },
            { id: "contabilidade", label: "4. Contabilidade & Lucro", icon: Calculator }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as IntegrationTab)}
                className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${
                  active
                    ? "bg-pink-600 text-white shadow-lg shadow-pink-600/20"
                    : "bg-slate-900 text-slate-400 hover:text-white border border-white/5"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="lg:flex-1 lg:overflow-y-auto min-h-0 p-3.5 sm:p-5 space-y-5 text-left pb-8 sm:pb-6">
          {/* Quick Token Strip — Always visible so user immediately finds "Gerar Token Seguro" & X-Brecho-Token */}
          <div className="bg-gradient-to-r from-emerald-950/60 via-slate-950/80 to-slate-950/80 border border-emerald-500/35 rounded-2xl p-3.5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <KeyRound className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-300">
                    Token de Integração — Compras Inteligente PDV
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Gere o <code className="text-emerald-300 font-mono">X-Brecho-Token</code> abaixo para autenticar{" "}
                  <code className="text-slate-200 font-mono">POST /api/brecho-site/webhook</code> e{" "}
                  <code className="text-slate-200 font-mono">GET /api/brecho-site/outbound</code> com o ID da loja.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleGenerateWebhookToken}
                  disabled={isGeneratingToken}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-60 active:scale-95"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>
                    {isGeneratingToken
                      ? "Gerando..."
                      : config.webhookToken
                        ? "Gerar Novo Token Seguro"
                        : "Gerar Token Seguro"}
                  </span>
                </button>
                {config.webhookToken && (
                  <button
                    type="button"
                    onClick={handleTestWebhookToken}
                    disabled={isTestingToken}
                    className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-emerald-500/35 text-emerald-300 font-black text-xs uppercase cursor-pointer disabled:opacity-60"
                  >
                    {isTestingToken ? "Testando..." : "Testar Token"}
                  </button>
                )}
              </div>
            </div>

            {config.webhookToken && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                <div className="bg-slate-900/90 border border-white/10 rounded-xl p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[9px] font-black uppercase text-slate-400 block">
                      ID da Loja (X-Brecho-Store / storeId)
                    </span>
                    <span className="font-mono font-bold text-white break-all">{config.storeSyncId}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText("quick_store_id", config.storeSyncId, "ID da Loja")}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-black uppercase flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedKey === "quick_store_id" ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === "quick_store_id" ? "Copiado" : "Copiar"}</span>
                  </button>
                </div>

                <div className="bg-slate-900/90 border border-emerald-500/30 rounded-xl p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[9px] font-black uppercase text-emerald-400 block">
                      X-Brecho-Token (copie e cole na sua loja)
                    </span>
                    <span className="font-mono font-bold text-emerald-300 break-all">{config.webhookToken}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText("quick_token", config.webhookToken, "X-Brecho-Token")}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedKey === "quick_token" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === "quick_token" ? "Copiado" : "Copiar"}</span>
                  </button>
                </div>
              </div>
            )}

            {tokenTestStatus && (
              <div
                className={`rounded-xl px-3 py-2 text-[11px] font-bold flex items-center gap-2 border ${
                  tokenTestStatus.ok
                    ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-200"
                    : "bg-rose-500/15 border-rose-500/35 text-rose-200"
                }`}
              >
                {tokenTestStatus.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                )}
                <span>{tokenTestStatus.message}</span>
              </div>
            )}
          </div>

          {/* TAB 1: ESTOQUE & BAIXAS */}
          {activeTab === "estoque_baixas" && (
            <div className="space-y-4">
              {/* Summary KPIs — Espelhados 1:1 com Compras Inteligente PDV (incluindo unidades reais e lucro só c/ custo) */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                <div className="bg-slate-950/70 border border-white/10 rounded-2xl p-3">
                  <span className="text-[9px] font-black uppercase text-slate-400 block">Na Vitrine / Total</span>
                  <span className="text-xl font-black text-white font-mono">{counts.total}</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    {counts.available} disp. · {counts.sold} vend.
                  </span>
                </div>
                <div className="bg-slate-950/70 border border-amber-500/25 rounded-2xl p-3">
                  <span className="text-[9px] font-black uppercase text-amber-400 block">Valor em Estoque</span>
                  <span className="text-base sm:text-lg font-black text-amber-300 font-mono">{formatCurrency(counts.stockRetail)}</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    {counts.availableUnits} peça(s)/un. · Custo: {formatCurrency(counts.stockCost)}
                  </span>
                </div>
                <div className="bg-slate-950/70 border border-emerald-500/25 rounded-2xl p-3">
                  <span className="text-[9px] font-black uppercase text-emerald-400 block">Total Vendido</span>
                  <span className="text-base sm:text-lg font-black text-emerald-300 font-mono">{formatCurrency(counts.totalSoldValue)}</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    {counts.sold} baixa(s) marcada(s)
                  </span>
                </div>
                <div className="bg-slate-950/70 border border-pink-500/25 rounded-2xl p-3">
                  <span className="text-[9px] font-black uppercase text-pink-400 block">Lucro Bruto (Vend.)</span>
                  <span className="text-base sm:text-lg font-black text-pink-300 font-mono">{formatCurrency(counts.soldGrossProfit)}</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Custo invest.: {formatCurrency(counts.soldCostInvested)}
                  </span>
                </div>
              </div>

              {counts.missingCostCount > 0 && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>{counts.missingCostCount} peça(s)</strong> estão sem <strong>Preço de Custo</strong> preenchido.
                    Assim como no Compras Inteligente PDV, o cálculo de <strong>Lucro Bruto</strong> soma somente as peças vendidas com custo informado.
                  </span>
                </div>
              )}

              {/* Quick Automations Bar */}
              <div className="bg-slate-950/60 border border-white/10 rounded-2xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.autoWriteOffInPdv}
                      onChange={(e) => updateConfig((p) => ({ ...p, autoWriteOffInPdv: e.target.checked }))}
                      className="w-4 h-4 accent-pink-500"
                    />
                    <span>Dar baixa no PDV & lançar na Contabilidade ao vender no site</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.autoMarkSoldOnSite}
                      onChange={(e) => updateConfig((p) => ({ ...p, autoMarkSoldOnSite: e.target.checked }))}
                      className="w-4 h-4 accent-emerald-500"
                    />
                    <span>Marcar vendida no site ao vender no balcão</span>
                  </label>
                </div>
                {config.lastSyncAt && (
                  <div className="text-[10px] text-slate-400 font-mono">
                    Última sinc.: <span className="text-emerald-300">{config.lastSyncAt}</span>
                  </div>
                )}
              </div>

              {pendingPushCount > 0 && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-amber-200 font-bold">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      {pendingPushCount} peça(s) vendida(s) no balcão ainda não foram baixadas no site. Toque em <strong>"Sincronizar Agora"</strong> aqui e depois em <strong>"Sincronizar PDV"</strong> no Compras Inteligente PDV para igualar os totais!
                    </span>
                  </div>
                </div>
              )}

              {/* Search & Filter */}
              <div className="flex flex-col sm:flex-row gap-2.5 justify-between">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar peça por nome, código, tamanho ou marca..."
                  className="flex-1 bg-slate-950 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-pink-500"
                />
                <div className="flex gap-1.5 flex-wrap">
                  {[
                    { id: "all", label: `Todas (${counts.total})` },
                    { id: "available", label: `Disponíveis (${counts.available})` },
                    { id: "sold", label: `Vendidas (${counts.sold})` },
                    { id: "divergent", label: "Só no PDV" }
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setPieceFilter(f.id as any)}
                      className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase cursor-pointer ${
                        pieceFilter === f.id
                          ? "bg-pink-600 text-white"
                          : "bg-slate-950 text-slate-400 border border-white/10 hover:text-white"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Pieces Table */}
              <div className="bg-slate-950/60 border border-white/10 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto lg:max-h-[340px]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950 text-[10px] uppercase text-slate-400 border-b border-white/10 sticky top-0">
                      <tr>
                        <th className="p-3">Peça</th>
                        <th className="p-3">Tam.</th>
                        <th className="p-3">Custo</th>
                        <th className="p-3">Venda</th>
                        <th className="p-3">Origem</th>
                        <th className="p-3 text-center">Status</th>
                        <th className="p-3 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredPieces.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="p-8 text-center text-slate-400">
                            <div className="space-y-2">
                              <Shirt className="w-8 h-8 mx-auto text-pink-400/60" />
                              <p className="font-bold text-slate-300">
                                Nenhuma peça sincronizada ainda.
                              </p>
                              <p className="text-[11px] text-slate-400 max-w-md mx-auto">
                                Conecte o Firebase do seu site na aba <strong>"2. Conectar Firebase do Site"</strong> ou cole seu catálogo / webhook na aba <strong>"3. Webhook + Prompt AI Studio"</strong>.
                              </p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        filteredPieces.map((piece) => (
                          <tr key={`${piece.source}_${piece.externalId}`} className="hover:bg-white/[0.03]">
                            <td className="p-3">
                              <div className="flex items-center gap-2.5">
                                {piece.imageUrl && !failedImgKeys[`${piece.source}_${piece.externalId}`] ? (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewImage({ url: piece.imageUrl!, name: piece.name })}
                                    title="Toque para ampliar a foto da peça"
                                    className="w-12 h-12 rounded-xl overflow-hidden border border-pink-500/30 hover:border-pink-400 shrink-0 cursor-pointer bg-slate-950"
                                  >
                                    <img
                                      src={piece.imageUrl}
                                      alt={piece.name}
                                      referrerPolicy="no-referrer"
                                      loading="lazy"
                                      onError={() =>
                                        setFailedImgKeys((prev) => ({
                                          ...prev,
                                          [`${piece.source}_${piece.externalId}`]: true
                                        }))
                                      }
                                      className="w-full h-full object-cover"
                                    />
                                  </button>
                                ) : (
                                  <div
                                    title="Esta peça veio sem foto do site (envie imageUrl ou images[0] na integração)"
                                    className="w-12 h-12 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center shrink-0"
                                  >
                                    <Shirt className="w-5 h-5 text-pink-400" />
                                  </div>
                                )}
                                <div>
                                  <div className="font-black text-white text-xs flex flex-wrap items-center gap-1.5">
                                    <span>{piece.name}</span>
                                    {piece.status === "available" && (Number(piece.quantity) || 1) > 1 && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[9px] font-mono">
                                        {piece.quantity} un.
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    {piece.sku ? `Cód: ${piece.sku} • ` : ""}
                                    {piece.brand || piece.condition || "Peça Única"}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 rounded bg-slate-800 text-pink-300 font-black text-[10px]">
                                {piece.size || "Único"}
                              </span>
                            </td>
                            <td className="p-3 font-mono text-slate-300">
                              {(piece.buyCost || 0) > 0 ? (
                                formatCurrency(piece.buyCost || 0)
                              ) : (
                                <span className="text-[10px] text-amber-400 font-bold">Sem custo</span>
                              )}
                            </td>
                            <td className="p-3 font-mono font-bold text-emerald-300">{formatCurrency(piece.salePrice || 0)}</td>
                            <td className="p-3 text-[10px] font-bold uppercase">
                              {piece.source === "both" ? (
                                <span className="text-emerald-400">Site + PDV</span>
                              ) : piece.source === "site" ? (
                                <span className="text-sky-400">Site</span>
                              ) : (
                                <span className="text-amber-400">Só PDV</span>
                              )}
                            </td>
                            <td className="p-3 text-center">
                              {piece.status === "available" ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                  Disponível
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-pink-500/15 text-pink-300 border border-pink-500/30">
                                  Vendida ✓
                                </span>
                              )}
                            </td>
                            <td className="p-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {piece.status === "available" && (
                                  <button
                                    type="button"
                                    onClick={() => handleMarkPieceSoldEverywhere(piece)}
                                    className="px-2.5 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 text-white font-black text-[10px] uppercase cursor-pointer"
                                  >
                                    Dar Baixa
                                  </button>
                                )}
                                {piece.source === "pdv" && config.firebaseConfig.projectId && (
                                  <button
                                    type="button"
                                    onClick={() => handlePublishLocalPieceToSite(piece)}
                                    className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-black text-[10px] uppercase cursor-pointer flex items-center gap-1"
                                  >
                                    <Send className="w-3 h-3" /> Postar no Site
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CONECTAR FIREBASE DO SITE */}
          {activeTab === "firebase_site" && (
            <div className="space-y-4">
              <div className="bg-indigo-500/10 border border-indigo-500/25 rounded-2xl p-4 space-y-2">
                <h3 className="text-xs font-black uppercase text-indigo-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  Como pegar a configuração do seu site no Google AI Studio / GitHub:
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Abra o projeto da sua <strong>Loja Online</strong> no Google AI Studio ou no GitHub, abra o arquivo{" "}
                  <code className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-300">firebase-applet-config.json</code> (ou onde está o{" "}
                  <code className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-300">firebaseConfig</code>), copie o conteúdo e cole abaixo.
                </p>
              </div>

              {/* Paste JSON quick loader */}
              <div className="bg-slate-950/70 border border-white/10 rounded-2xl p-4 space-y-2.5">
                <label className="text-[11px] font-black uppercase text-slate-300 block">
                  Colar firebase-applet-config.json inteiro (Preenchimento Automático):
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <textarea
                    rows={3}
                    value={rawFirebaseJson}
                    onChange={(e) => setRawFirebaseJson(e.target.value)}
                    placeholder='{"projectId": "...", "apiKey": "...", "appId": "...", "firestoreDatabaseId": "ai-studio-..."}'
                    className="flex-1 bg-slate-900 border border-white/10 rounded-xl p-2.5 text-xs font-mono text-white outline-none focus:border-pink-500"
                  />
                  <button
                    type="button"
                    onClick={handleParseFirebaseJson}
                    className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-black text-xs uppercase cursor-pointer self-start sm:self-stretch"
                  >
                    Ler JSON Automaticamente
                  </button>
                </div>
              </div>

              {/* Manual Fields + Collection */}
              <div className="bg-slate-950/70 border border-white/10 rounded-2xl p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">Project ID</label>
                    <input
                      type="text"
                      value={config.firebaseConfig.projectId}
                      onChange={(e) =>
                        updateConfig((p) => ({
                          ...p,
                          firebaseConfig: { ...p.firebaseConfig, projectId: e.target.value }
                        }))
                      }
                      placeholder="gen-lang-client-..."
                      className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">API Key (Web)</label>
                    <input
                      type="text"
                      value={config.firebaseConfig.apiKey}
                      onChange={(e) =>
                        updateConfig((p) => ({
                          ...p,
                          firebaseConfig: { ...p.firebaseConfig, apiKey: e.target.value }
                        }))
                      }
                      placeholder="AIza..."
                      className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">App ID</label>
                    <input
                      type="text"
                      value={config.firebaseConfig.appId}
                      onChange={(e) =>
                        updateConfig((p) => ({
                          ...p,
                          firebaseConfig: { ...p.firebaseConfig, appId: e.target.value }
                        }))
                      }
                      placeholder="1:...:web:..."
                      className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                      Firestore Database ID (se AI Studio)
                    </label>
                    <input
                      type="text"
                      value={config.firebaseConfig.firestoreDatabaseId || ""}
                      onChange={(e) =>
                        updateConfig((p) => ({
                          ...p,
                          firebaseConfig: { ...p.firebaseConfig, firestoreDatabaseId: e.target.value }
                        }))
                      }
                      placeholder="Ex: ai-studio-... ou deixe vazio para (default)"
                      className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                      Nome da Coleção de Peças no Site
                    </label>
                    <input
                      type="text"
                      value={config.collectionName}
                      onChange={(e) => updateConfig((p) => ({ ...p, collectionName: e.target.value }))}
                      placeholder="pieces, pecas, products, produtos..."
                      className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">URL do Seu Site (Opcional)</label>
                    <input
                      type="url"
                      value={config.siteUrl}
                      onChange={(e) => updateConfig((p) => ({ ...p, siteUrl: e.target.value }))}
                      placeholder="https://minhaloja..."
                      className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                {/* Preset Collection & Field Map */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">Coleções comuns:</span>
                    {["pieces", "pecas", "products", "produtos", "roupas", "items"].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => updateConfig((p) => ({ ...p, collectionName: c }))}
                        className={`px-2 py-1 rounded-lg text-[10px] font-mono cursor-pointer ${
                          config.collectionName === c
                            ? "bg-pink-600 text-white"
                            : "bg-slate-900 text-slate-300 border border-white/10"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => updateConfig((p) => ({ ...p, fieldMap: { ...DEFAULT_FIELD_MAP } }))}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-[10px] font-bold text-slate-300 cursor-pointer"
                    >
                      Campos em Inglês
                    </button>
                    <button
                      type="button"
                      onClick={() => updateConfig((p) => ({ ...p, fieldMap: { ...PORTUGUESE_FIELD_MAP } }))}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-[10px] font-bold text-slate-300 cursor-pointer"
                    >
                      Campos em Português
                    </button>
                  </div>
                </div>

                {firebaseSyncError && (
                  <div className="bg-rose-500/15 border border-rose-500/40 rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div className="text-xs text-rose-100 space-y-1">
                        <p className="font-black text-rose-300 uppercase">Por que o Firebase bloqueou?</p>
                        <p className="leading-relaxed">{firebaseSyncError}</p>
                        <p className="text-[11px] text-rose-200/90">
                          <strong>Como resolver em 10 segundos:</strong> Clique em{" "}
                          <strong>Entrar com Google no Firebase do Site</strong> abaixo, OU use a{" "}
                          <strong>Aba 3 (Webhook + Prompt Pronto)</strong> — onde o seu próprio site envia as peças para cá automaticamente sem depender de regra do Firebase!
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab("webhook_prompt")}
                        className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] uppercase cursor-pointer"
                      >
                        Usar Aba 3: Webhook + Prompt (Sem Bloqueio)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            "rules_prompt",
                            `Verifique no código e no firestore.rules do meu site qual é o nome exato da coleção onde ficam as peças/produtos da loja e garanta que a leitura pública dos itens disponíveis/vendidos (ou leitura autenticada para meu e-mail) esteja liberada no firestore.rules e faça deploy das regras.`,
                            "Prompt de liberação"
                          )
                        }
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-white/15 font-bold text-[11px] uppercase cursor-pointer"
                      >
                        {copiedKey === "rules_prompt" ? "Copiado!" : "Copiar Prompt p/ AI Studio do Site"}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleGoogleLoginSiteFirebase}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 border border-sky-400/30 text-xs font-black text-white flex items-center gap-2 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4 text-white" />
                      <span>
                        {externalAuthEmail
                          ? `Logado no Site: ${externalAuthEmail}`
                          : "Entrar com Google no Firebase do Site"}
                      </span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleSyncNow}
                    disabled={isSyncingNow}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowDownUp className="w-4 h-4" />
                    <span>Testar Conexão &amp; Puxar Estoque</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: WEBHOOK AUTOMÁTICO + PROMPT AI STUDIO + CSV/JSON */}
          {activeTab === "webhook_prompt" && (
            <div className="space-y-4">
              <div className="bg-slate-950/70 border border-emerald-500/25 rounded-2xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-black uppercase text-emerald-300 flex items-center gap-1.5">
                      <KeyRound className="w-4 h-4" />
                      Integração em Tempo Real — Compras Inteligentes PDV / Loja Online
                    </h3>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Clique em <strong>Gerar Token Seguro</strong> para criar e exibir o{" "}
                      <code className="text-emerald-300 font-mono">X-Brecho-Token</code> validado junto com o{" "}
                      <code className="text-white font-mono">storeId</code> nas rotas{" "}
                      <code className="text-amber-300 font-mono">POST /api/brecho-site/webhook</code> e{" "}
                      <code className="text-amber-300 font-mono">GET /api/brecho-site/outbound</code>.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateWebhookToken}
                    disabled={isGeneratingToken}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase cursor-pointer shrink-0"
                  >
                    {isGeneratingToken
                      ? "Gerando..."
                      : config.webhookToken
                        ? "Gerar Novo Token"
                        : "Gerar Token Seguro"}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-slate-900 p-2.5 rounded-xl border border-white/10 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="text-[9px] uppercase text-slate-400 font-bold block">ID da Loja (storeId / X-Brecho-Store):</span>
                      <input
                        type="text"
                        value={config.storeSyncId}
                        onChange={(e) => updateConfig((p) => ({ ...p, storeSyncId: e.target.value }))}
                        className="w-full bg-transparent text-white font-mono font-bold outline-none mt-0.5"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText("tab_store_id", config.storeSyncId, "ID da Loja")}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-black uppercase flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copiedKey === "tab_store_id" ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === "tab_store_id" ? "Copiado" : "Copiar"}</span>
                    </button>
                  </div>
                  <div className="bg-slate-900 p-2.5 rounded-xl border border-emerald-500/25 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="text-[9px] uppercase text-emerald-400 font-bold block">Token Webhook (X-Brecho-Token):</span>
                      <span className="font-mono font-bold text-emerald-300 break-all block mt-0.5">
                        {config.webhookToken || "Toque no botão verde 'GERAR TOKEN SEGURO' acima"}
                      </span>
                    </div>
                    {config.webhookToken && (
                      <button
                        type="button"
                        onClick={() => copyText("tab_token", config.webhookToken, "X-Brecho-Token")}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {copiedKey === "tab_token" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === "tab_token" ? "Copiado" : "Copiar"}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-slate-400">
                      Prompt Pronto para Colar no Google AI Studio do Seu Site:
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText("prompt", aiStudioPrompt, "Prompt para Google AI Studio")}
                      className="px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 text-white text-[10px] font-black uppercase flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === "prompt" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === "prompt" ? "Copiado!" : "Copiar Prompt"}</span>
                    </button>
                  </div>
                  <pre className="bg-slate-900 border border-white/10 rounded-xl p-3 text-[11px] font-mono text-slate-200 whitespace-pre-wrap max-h-44 overflow-y-auto">
                    {aiStudioPrompt}
                  </pre>
                </div>
              </div>

              {/* Bulk JSON / CSV Importer */}
              <div className="bg-slate-950/70 border border-white/10 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase text-amber-300 flex items-center gap-1.5">
                    <FileSpreadsheet className="w-4 h-4" />
                    Importar / Conciliar Lista JSON ou CSV do Site (Sem configurar nada)
                  </h4>
                  <label className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold uppercase cursor-pointer flex items-center gap-1">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Carregar Arquivo</span>
                    <input
                      type="file"
                      accept=".json,.csv,.txt"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => setBulkImportText(String(reader.result || ""));
                        reader.readAsText(file);
                      }}
                    />
                  </label>
                </div>
                <textarea
                  rows={4}
                  value={bulkImportText}
                  onChange={(e) => setBulkImportText(e.target.value)}
                  placeholder={`Cole JSON do site OU CSV:\nnome;preco;status;tamanho;custo\nVestido Linho Farm;120,00;vendido;M;35,00\nJaqueta Jeans Vintage;145,00;disponivel;G;45,00`}
                  className="w-full bg-slate-900 border border-white/10 rounded-xl p-3 text-xs font-mono text-white outline-none focus:border-amber-500"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleBulkImport}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase cursor-pointer"
                  >
                    Importar, Contar Estoque &amp; Dar Baixa
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CONTABILIDADE & LUCRO */}
          {activeTab === "contabilidade" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-slate-950/70 border border-emerald-500/25 rounded-2xl p-3.5">
                  <span className="text-[9px] font-black uppercase text-emerald-400 block">Faturamento do Mês (Total)</span>
                  <span className="text-lg font-black text-white font-mono">{formatCurrency(accounting.monthRevenueTotal)}</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Site: {formatCurrency(accounting.monthRevenueSite)} | Balcão: {formatCurrency(accounting.monthRevenuePdv)}
                  </span>
                </div>
                <div className="bg-slate-950/70 border border-white/10 rounded-2xl p-3.5">
                  <span className="text-[9px] font-black uppercase text-slate-400 block">Custo das Peças (CMV)</span>
                  <span className="text-lg font-black text-amber-300 font-mono">{formatCurrency(accounting.monthCmv)}</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Despesas extras: {formatCurrency(accounting.monthExpenses)}
                  </span>
                </div>
                <div className="bg-slate-950/70 border border-pink-500/25 rounded-2xl p-3.5">
                  <span className="text-[9px] font-black uppercase text-pink-400 block">Lucro Líquido Real (Mês)</span>
                  <span className={`text-lg font-black font-mono ${accounting.monthNetProfit >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                    {formatCurrency(accounting.monthNetProfit)}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Margem líquida: {accounting.marginPercent.toFixed(1)}%
                  </span>
                </div>
                <div className="bg-slate-950/70 border border-indigo-500/25 rounded-2xl p-3.5">
                  <span className="text-[9px] font-black uppercase text-indigo-400 block">Previsão Simples / MEI</span>
                  <span className="text-lg font-black text-indigo-300 font-mono">{formatCurrency(accounting.estimatedSimplesTax)}</span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    {accounting.meiUsagePercent.toFixed(0)}% do teto mensal MEI
                  </span>
                </div>
              </div>

              <div className="bg-slate-950/70 border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h4 className="text-xs font-black uppercase text-white flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-emerald-400" />
                    Patrimônio em Peças &amp; Isolamento Contábil
                  </h4>
                  <p className="text-xs text-slate-300">
                    Você tem <strong>{accounting.availablePieces} peças disponíveis</strong> avaliadas em{" "}
                    <strong className="text-emerald-300">{formatCurrency(accounting.stockRetailValue)}</strong> de venda
                    (custo investido de <strong>{formatCurrency(accounting.stockCostValue)}</strong>). Todos os cálculos da Loja Online (Moda Nova, Brechó e Catálogo) ficam 100% separados do Ferro Velho.
                  </p>
                </div>
                {onOpenContabilidade && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenContabilidade();
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <DollarSign className="w-4 h-4" />
                    <span>Abrir Contabilidade Completa</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {previewImage && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-md w-full bg-slate-900 border border-pink-500/40 rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10">
              <p className="text-xs font-black text-white truncate">{previewImage.name}</p>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                aria-label="Fechar foto"
                className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center p-3">
              <img
                src={previewImage.url}
                alt={previewImage.name}
                referrerPolicy="no-referrer"
                className="max-h-[70dvh] w-auto rounded-2xl object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
