import { getApps, initializeApp, deleteApp, FirebaseApp } from "firebase/app";
import {
  getFirestore,
  collection,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  addDoc,
  query,
  limit,
  serverTimestamp,
  Firestore
} from "firebase/firestore";
import { getAuth, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { getScopedItem, setScopedItem } from "./userScopedStorage";

export type BrechoSiteSyncMode = "firebase" | "webhook" | "manual";

export interface BrechoSiteFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

export interface BrechoSiteFieldMap {
  name: string;
  price: string;
  cost: string;
  status: string;
  soldValues: string; // comma-separated: "sold,vendido,vendida,esgotado,true"
  availableValue: string;
  soldValue: string;
  size: string;
  sku: string;
  brand: string;
  condition: string;
  imageUrl: string;
  paymentMethod: string;
  customerName: string;
}

export interface BrechoSiteConfig {
  syncMode: BrechoSiteSyncMode;
  siteUrl: string;
  collectionName: string;
  firebaseConfig: BrechoSiteFirebaseConfig;
  fieldMap: BrechoSiteFieldMap;
  storeSyncId: string;
  webhookToken: string;
  autoWriteOffInPdv: boolean;
  autoMarkSoldOnSite: boolean;
  showcaseSiteUrl?: string;
  bannerWhatsapp?: string;
  lastSyncAt?: string;
  lastSyncSummary?: string;
}

export interface BrechoSitePiece {
  externalId: string;
  sku?: string;
  name: string;
  size?: string;
  brand?: string;
  condition?: string;
  buyCost: number;
  salePrice: number;
  quantity?: number;
  status: "available" | "sold";
  paymentMethod?: string;
  customerName?: string;
  soldAt?: string;
  imageUrl?: string;
  source: "site" | "pdv" | "both";
  updatedAt?: string;
  rawStatusKey?: string;
  rawBoolSoldKey?: string;
}

export interface BrechoIncomingWebhookEvent {
  id: string;
  event: "piece.sold" | "piece.created" | "piece.updated" | "stock.sync";
  receivedAt: string;
  piece?: Partial<BrechoSitePiece> & { id?: string; externalId?: string };
  pieces?: Array<Partial<BrechoSitePiece> & { id?: string; externalId?: string }>;
}

export interface BrechoAccountingSnapshot {
  totalPieces: number;
  availablePieces: number;
  soldPieces: number;
  stockCostValue: number;
  stockRetailValue: number;
  monthRevenueTotal: number;
  monthRevenueSite: number;
  monthRevenuePdv: number;
  monthCmv: number;
  monthGrossProfit: number;
  monthExpenses: number;
  monthNetProfit: number;
  marginPercent: number;
  estimatedSimplesTax: number;
  meiMonthlyLimit: number;
  meiUsagePercent: number;
}

export const DEFAULT_FIELD_MAP: BrechoSiteFieldMap = {
  name: "name",
  price: "price",
  cost: "buyCost",
  status: "status",
  soldValues: "sold,vendido,vendida,esgotado,indisponivel,true",
  availableValue: "available",
  soldValue: "sold",
  size: "size",
  sku: "sku",
  brand: "brand",
  condition: "condition",
  imageUrl: "imageUrl",
  paymentMethod: "paymentMethod",
  customerName: "customerName"
};

export const PORTUGUESE_FIELD_MAP: BrechoSiteFieldMap = {
  name: "nome",
  price: "preco",
  cost: "custo",
  status: "status",
  soldValues: "vendido,vendida,sold,esgotado,indisponivel,true",
  availableValue: "disponivel",
  soldValue: "vendido",
  size: "tamanho",
  sku: "codigo",
  brand: "marca",
  condition: "estado",
  imageUrl: "imagem",
  paymentMethod: "formaPagamento",
  customerName: "cliente"
};

export const DEFAULT_BRECHO_SITE_CONFIG: BrechoSiteConfig = {
  syncMode: "firebase",
  siteUrl: "",
  collectionName: "pieces",
  firebaseConfig: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    appId: "",
    firestoreDatabaseId: "",
    storageBucket: "",
    messagingSenderId: ""
  },
  fieldMap: { ...DEFAULT_FIELD_MAP },
  storeSyncId: "",
  webhookToken: "",
  autoWriteOffInPdv: true,
  autoMarkSoldOnSite: true
};

export function normalizeBrPrice(val: any): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val !== "string") return 0;
  let clean = val.replace(/[R$\s]/g, "").trim();
  if (!clean) return 0;
  if (clean.includes(".") && clean.includes(",")) {
    clean = clean.replace(/\./g, "").replace(",", ".");
  } else if (clean.includes(",")) {
    clean = clean.replace(",", ".");
  }
  const parsed = parseFloat(clean);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function loadBrechoSiteConfig(userId?: string | null): BrechoSiteConfig {
  try {
    const raw = getScopedItem("brecho_site_integration_config", userId);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_BRECHO_SITE_CONFIG,
        ...parsed,
        firebaseConfig: {
          ...DEFAULT_BRECHO_SITE_CONFIG.firebaseConfig,
          ...(parsed.firebaseConfig || {})
        },
        fieldMap: {
          ...DEFAULT_BRECHO_SITE_CONFIG.fieldMap,
          ...(parsed.fieldMap || {})
        }
      };
    }
  } catch {}
  const uidSlug = (userId && userId !== "guest_visitor" ? userId : "loja_brecho")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 24);
  return {
    ...DEFAULT_BRECHO_SITE_CONFIG,
    storeSyncId: `brecho_${uidSlug || "loja"}`
  };
}

export function saveBrechoSiteConfig(config: BrechoSiteConfig, userId?: string | null): void {
  try {
    setScopedItem("brecho_site_integration_config", JSON.stringify(config), userId);
  } catch (e) {
    console.warn("Falha ao salvar config do Site Brechó:", e);
  }
}

export function loadSyncedSitePieces(userId?: string | null): BrechoSitePiece[] {
  try {
    const raw = getScopedItem("brecho_site_pieces_cache", userId);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  return [];
}

export function saveSyncedSitePieces(pieces: BrechoSitePiece[], userId?: string | null): void {
  try {
    setScopedItem("brecho_site_pieces_cache", JSON.stringify(pieces), userId);
  } catch {}
}

export function loadSyncedSaleIds(userId?: string | null): string[] {
  try {
    const raw = getScopedItem("brecho_site_synced_sale_ids", userId);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  return [];
}

export function saveSyncedSaleIds(ids: string[], userId?: string | null): void {
  try {
    const unique = Array.from(new Set(ids)).slice(-2000);
    setScopedItem("brecho_site_synced_sale_ids", JSON.stringify(unique), userId);
  } catch {}
}

export function parseFirebaseConfigInput(rawInput: string): Partial<BrechoSiteFirebaseConfig> | null {
  if (!rawInput || !rawInput.trim()) return null;
  const trimmed = rawInput.trim();
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object") {
      return {
        apiKey: String(parsed.apiKey || ""),
        authDomain: String(parsed.authDomain || ""),
        projectId: String(parsed.projectId || ""),
        appId: String(parsed.appId || ""),
        firestoreDatabaseId: parsed.firestoreDatabaseId ? String(parsed.firestoreDatabaseId) : "",
        storageBucket: parsed.storageBucket ? String(parsed.storageBucket) : "",
        messagingSenderId: parsed.messagingSenderId ? String(parsed.messagingSenderId) : ""
      };
    }
  } catch {
    // Attempt extracting JS object keys like apiKey: "...", projectId: "..."
    const extract = (key: string) => {
      const re = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`, "i");
      const m = trimmed.match(re);
      return m ? m[1].trim() : "";
    };
    const projectId = extract("projectId");
    const apiKey = extract("apiKey");
    const appId = extract("appId");
    if (projectId || apiKey || appId) {
      return {
        apiKey,
        authDomain: extract("authDomain") || (projectId ? `${projectId}.firebaseapp.com` : ""),
        projectId,
        appId,
        firestoreDatabaseId: extract("firestoreDatabaseId"),
        storageBucket: extract("storageBucket"),
        messagingSenderId: extract("messagingSenderId")
      };
    }
  }
  return null;
}

const EXTERNAL_APP_NAME = "brecho_site_external_sync";

export async function getOrInitExternalBrechoFirebase(
  fbConfig: BrechoSiteFirebaseConfig
): Promise<{ app: FirebaseApp; db: Firestore }> {
  if (!fbConfig.projectId || !fbConfig.apiKey) {
    throw new Error("Informe pelo menos o Project ID e a API Key do Firebase do seu site.");
  }

  const normalizedConfig = {
    apiKey: fbConfig.apiKey.trim(),
    authDomain: (fbConfig.authDomain || `${fbConfig.projectId.trim()}.firebaseapp.com`).trim(),
    projectId: fbConfig.projectId.trim(),
    appId: (fbConfig.appId || "1:000000000000:web:brechosite").trim(),
    storageBucket: fbConfig.storageBucket?.trim() || `${fbConfig.projectId.trim()}.firebasestorage.app`,
    messagingSenderId: fbConfig.messagingSenderId?.trim() || ""
  };

  const existing = getApps().find((a) => a.name === EXTERNAL_APP_NAME);
  let app: FirebaseApp;

  if (existing) {
    const opts = existing.options as any;
    const sameProject =
      opts?.projectId === normalizedConfig.projectId &&
      opts?.apiKey === normalizedConfig.apiKey &&
      opts?.appId === normalizedConfig.appId;
    if (sameProject) {
      app = existing;
    } else {
      await deleteApp(existing);
      app = initializeApp(normalizedConfig, EXTERNAL_APP_NAME);
    }
  } else {
    app = initializeApp(normalizedConfig, EXTERNAL_APP_NAME);
  }

  const dbId = fbConfig.firestoreDatabaseId?.trim();
  const db = dbId && dbId !== "(default)" ? getFirestore(app, dbId) : getFirestore(app);
  return { app, db };
}

export async function signInExternalBrechoGoogle(
  fbConfig: BrechoSiteFirebaseConfig
): Promise<{ email: string | null; uid: string }> {
  const { app } = await getOrInitExternalBrechoFirebase(fbConfig);
  const extAuth = getAuth(app);
  const provider = new GoogleAuthProvider();
  try {
    const cred = await signInWithPopup(extAuth, provider);
    return { email: cred.user.email, uid: cred.user.uid };
  } catch (err: any) {
    const code = err?.code || "";
    const msg = err?.message || String(err);
    if (code === "auth/unauthorized-domain" || msg.includes("unauthorized-domain")) {
      const currentHost = typeof window !== "undefined" ? window.location.hostname : "este domínio";
      throw new Error(
        `O Firebase do seu site bloqueou login vindo de "${currentHost}". Adicione este domínio em Firebase > Authentication > Settings > Authorized domains no projeto do seu site, OU use a Aba 3 (Webhook + Prompt AI Studio) que funciona sem precisar liberar domínio!`
      );
    }
    if (code === "auth/popup-blocked" || msg.includes("popup-blocked")) {
      throw new Error(
        "O navegador bloqueou a janela do Google. Permita pop-ups ou use a Aba 3 (Webhook + Prompt AI Studio)."
      );
    }
    throw err;
  }
}

export function getExternalBrechoUserEmail(fbConfig: BrechoSiteFirebaseConfig): string | null {
  try {
    const existing = getApps().find((a) => a.name === EXTERNAL_APP_NAME);
    if (!existing) return null;
    if ((existing.options as any)?.projectId !== fbConfig.projectId?.trim()) return null;
    return getAuth(existing).currentUser?.email || null;
  } catch {
    return null;
  }
}

function pickField(docData: Record<string, any>, preferredKey: string, fallbacks: string[]): { value: any; matchedKey?: string } {
  if (preferredKey && docData[preferredKey] !== undefined && docData[preferredKey] !== null && docData[preferredKey] !== "") {
    return { value: docData[preferredKey], matchedKey: preferredKey };
  }
  for (const key of fallbacks) {
    if (docData[key] !== undefined && docData[key] !== null && docData[key] !== "") {
      return { value: docData[key], matchedKey: key };
    }
  }
  return { value: undefined };
}

function unwrapImageCandidate(val: any): string | undefined {
  if (!val) return undefined;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    if (
      /^https?:\/\//i.test(trimmed) ||
      /^data:image\/(jpeg|jpg|png|webp|gif|avif);base64,/i.test(trimmed)
    ) {
      return trimmed;
    }
    return undefined;
  }
  if (Array.isArray(val)) {
    for (const entry of val) {
      const found = unwrapImageCandidate(entry);
      if (found) return found;
    }
    return undefined;
  }
  if (typeof val === "object") {
    for (const k of ["url", "src", "downloadURL", "downloadUrl", "imageUrl", "image_url", "image", "imagem", "foto", "href"]) {
      if (val[k]) {
        const found = unwrapImageCandidate(val[k]);
        if (found) return found;
      }
    }
  }
  return undefined;
}

export function extractCoverImageUrl(docData: Record<string, any>, preferredKey?: string): string | undefined {
  if (!docData || typeof docData !== "object") return undefined;
  const candidateKeys = [
    preferredKey,
    "imageUrl",
    "image_url",
    "coverImage",
    "cover_image",
    "cover",
    "capa",
    "fotoCapa",
    "foto_capa",
    "mainImage",
    "main_image",
    "imagemPrincipal",
    "imagem_principal",
    "photoUrl",
    "photo_url",
    "fotoUrl",
    "foto_url",
    "thumbnail",
    "thumb",
    "imagem",
    "foto",
    "image",
    "photo",
    "picture",
    "img",
    "imgUrl",
    "img_url",
    "images",
    "imageUrls",
    "image_urls",
    "fotos",
    "photos",
    "imagens",
    "media",
    "gallery",
    "galeria",
    "pictures",
    "url"
  ].filter(Boolean) as string[];

  for (const key of candidateKeys) {
    const found = unwrapImageCandidate(docData[key]);
    if (found) return found;
  }
  return undefined;
}

export function normalizeExternalDocToPiece(
  docId: string,
  docData: Record<string, any>,
  fieldMap: BrechoSiteFieldMap
): BrechoSitePiece {
  const namePick = pickField(docData, fieldMap.name, [
    "name", "nome", "title", "titulo", "peca", "produto", "descricao", "description"
  ]);
  const pricePick = pickField(docData, fieldMap.price, [
    "price", "preco", "precoVenda", "preco_venda", "valor", "salePrice", "sale_price", "valorVenda", "valor_venda", "appraisedPrice"
  ]);
  const costPick = pickField(docData, fieldMap.cost, [
    "buyCost", "buy_cost", "costPrice", "cost_price", "cost", "custo",
    "precoCusto", "preco_custo", "valorCompra", "valor_compra",
    "valorCusto", "valor_custo", "custoUnitario", "custo_unitario", "custoCompra", "custo_compra"
  ]);
  const qtyPick = pickField(docData, "quantity", [
    "quantity", "qty", "quantidade", "qtd", "stock", "estoque", "stockQty", "availableQty", "unidades"
  ]);
  const sizePick = pickField(docData, fieldMap.size, ["size", "tamanho", "tam", "medida"]);
  const skuPick = pickField(docData, fieldMap.sku, ["sku", "code", "codigo", "quickCode", "ref"]);
  const brandPick = pickField(docData, fieldMap.brand, ["brand", "marca"]);
  const condPick = pickField(docData, fieldMap.condition, ["condition", "estado", "conservacao"]);
  const extractedImageUrl = extractCoverImageUrl(docData, fieldMap.imageUrl);
  const payPick = pickField(docData, fieldMap.paymentMethod, ["paymentMethod", "payment_method", "formaPagamento", "pagamento"]);
  const custPick = pickField(docData, fieldMap.customerName, ["customerName", "customer_name", "cliente", "comprador", "buyer"]);

  const soldTokens = (fieldMap.soldValues || "sold,vendido,vendida,esgotado,indisponivel,true")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  // Determine sold status from explicit status field OR boolean flags (vendido, sold, disponivel, stock/estoque)
  let isSold = false;
  let rawStatusKey: string | undefined;
  let rawBoolSoldKey: string | undefined;

  const statusPick = pickField(docData, fieldMap.status, ["status", "situacao", "estadoVenda"]);
  if (statusPick.value !== undefined) {
    rawStatusKey = statusPick.matchedKey;
    const statusStr = String(statusPick.value).trim().toLowerCase();
    if (soldTokens.includes(statusStr) || statusStr === "sold" || statusStr.startsWith("vendid") || statusStr === "esgotado") {
      isSold = true;
    }
  }

  for (const boolKey of ["vendido", "vendida", "sold", "isSold", "is_sold"]) {
    if (typeof docData[boolKey] === "boolean") {
      rawBoolSoldKey = boolKey;
      if (docData[boolKey] === true) isSold = true;
    }
  }

  if (typeof docData.disponivel === "boolean" && docData.disponivel === false) {
    isSold = true;
  }
  if (typeof docData.available === "boolean" && docData.available === false) {
    isSold = true;
  }

  const parsedQtyRaw = qtyPick.value !== undefined ? Math.max(0, Math.floor(normalizeBrPrice(String(qtyPick.value)))) : undefined;
  if (parsedQtyRaw !== undefined && parsedQtyRaw <= 0) {
    isSold = true;
  }
  const quantity = isSold ? 0 : Math.max(1, parsedQtyRaw ?? 1);

  const soldAtRaw = docData.soldAt || docData.sold_at || docData.vendidoEm || docData.dataVenda || docData.updatedAt;
  let soldAtStr: string | undefined;
  if (soldAtRaw) {
    if (typeof soldAtRaw?.toDate === "function") {
      soldAtStr = soldAtRaw.toDate().toISOString();
    } else if (typeof soldAtRaw === "string" || typeof soldAtRaw === "number") {
      soldAtStr = String(soldAtRaw);
    }
  }

  return {
    externalId: String(docData.externalId || docId),
    sku: skuPick.value ? String(skuPick.value).trim() : undefined,
    name: String(namePick.value || `Peça ${docId.slice(0, 6)}`).trim(),
    size: sizePick.value ? String(sizePick.value).trim() : "Único",
    brand: brandPick.value ? String(brandPick.value).trim() : undefined,
    condition: condPick.value ? String(condPick.value).trim() : "Excelente",
    buyCost: normalizeBrPrice(costPick.value),
    salePrice: normalizeBrPrice(pricePick.value),
    quantity,
    status: isSold ? "sold" : "available",
    paymentMethod: payPick.value ? String(payPick.value).trim().toLowerCase() : "pix",
    customerName: custPick.value ? String(custPick.value).trim() : undefined,
    soldAt: isSold ? soldAtStr || new Date().toISOString() : undefined,
    imageUrl: extractedImageUrl,
    source: "site",
    updatedAt: new Date().toISOString(),
    rawStatusKey,
    rawBoolSoldKey
  };
}

export async function fetchExternalBrechoPiecesWithDiscovery(
  config: BrechoSiteConfig
): Promise<{ pieces: BrechoSitePiece[]; resolvedCollection: string }> {
  const rawPrimary = (config.collectionName || "pieces").trim();
  if (!rawPrimary) throw new Error("Informe o nome da coleção do Firestore no site (ex: pieces, pecas, products).");
  const { app, db } = await getOrInitExternalBrechoFirebase(config.firebaseConfig);
  const extUid = getAuth(app).currentUser?.uid || "";
  const primaryCol = extUid ? rawPrimary.replace(/\{uid\}/gi, extUid) : rawPrimary;

  const readCol = async (colName: string): Promise<BrechoSitePiece[]> => {
    const segs = colName.split("/").filter(Boolean);
    if (segs.length % 2 === 0 && segs.length === 2) {
      return readDocArrays(segs[0], segs[1]);
    }
    const q = query(collection(db, colName), limit(500));
    const snap = await getDocs(q);
    const list: BrechoSitePiece[] = [];
    snap.forEach((d) => {
      list.push(normalizeExternalDocToPiece(d.id, d.data() || {}, config.fieldMap));
    });
    return list;
  };

  const readDocArrays = async (colName: string, docId: string): Promise<BrechoSitePiece[]> => {
    if (!docId) return [];
    const snap = await getDoc(doc(db, colName, docId));
    if (!snap.exists()) return [];
    const data = snap.data() || {};
    const arrayKeys = ["pieces", "products", "pecas", "produtos", "items", "roupas", "inventory", "garimpo", "catalog", "brechoItems", "clothes"];
    for (const k of arrayKeys) {
      if (Array.isArray(data[k]) && data[k].length > 0) {
        return data[k]
          .filter((row: any) => row && typeof row === "object")
          .map((row: any, idx: number) =>
            normalizeExternalDocToPiece(String(row.id || row.externalId || row.sku || `${k}_${idx + 1}`), row, config.fieldMap)
          );
      }
    }
    return [];
  };

  const rootCandidates = [
    "pecas",
    "peças",
    "products",
    "produtos",
    "roupas",
    "items",
    "garimpo",
    "catalog",
    "inventory",
    "estoque",
    "clothes",
    "brecho",
    "stock",
    "listings",
    "catalog_items",
    "pieces"
  ];
  const userSubCandidates = extUid
    ? [
        `users/${extUid}/pieces`,
        `users/${extUid}/products`,
        `users/${extUid}/pecas`,
        `users/${extUid}/produtos`,
        `users/${extUid}/roupas`,
        `users/${extUid}/items`,
        `users/${extUid}/inventory`,
        `users/${extUid}/garimpo`,
        `users/${extUid}/clothes`
      ]
    : [];
  const allCandidates = [...rootCandidates, ...userSubCandidates].filter((c) => c !== primaryCol);

  try {
    const pieces = await readCol(primaryCol);
    if (pieces.length > 0) {
      return { pieces, resolvedCollection: primaryCol };
    }
    // Primary readable but empty: check fallbacks with data
    for (const alt of allCandidates) {
      try {
        const altPieces = await readCol(alt);
        if (altPieces.length > 0) {
          return { pieces: altPieces, resolvedCollection: alt };
        }
      } catch {}
    }
    if (extUid) {
      for (const docCol of ["users", "userData", "stores"]) {
        try {
          const arrPieces = await readDocArrays(docCol, extUid);
          if (arrPieces.length > 0) {
            return { pieces: arrPieces, resolvedCollection: `${docCol}/${extUid}` };
          }
        } catch {}
      }
    }
    return { pieces, resolvedCollection: primaryCol };
  } catch (err: any) {
    const msg = String(err?.message || err).toLowerCase();
    if (msg.includes("permission") || msg.includes("insufficient")) {
      let readableEmptyCol: string | null = null;
      for (const alt of allCandidates) {
        try {
          const altPieces = await readCol(alt);
          if (altPieces.length > 0) {
            return { pieces: altPieces, resolvedCollection: alt };
          }
          if (!readableEmptyCol) readableEmptyCol = alt;
        } catch {}
      }
      if (extUid) {
        for (const docCol of ["users", "userData", "stores"]) {
          try {
            const arrPieces = await readDocArrays(docCol, extUid);
            if (arrPieces.length > 0) {
              return { pieces: arrPieces, resolvedCollection: `${docCol}/${extUid}` };
            }
          } catch {}
        }
      }
      if (readableEmptyCol) {
        return { pieces: [], resolvedCollection: readableEmptyCol };
      }
    }
    throw err;
  }
}

export async function fetchExternalBrechoPieces(config: BrechoSiteConfig): Promise<BrechoSitePiece[]> {
  const { pieces } = await fetchExternalBrechoPiecesWithDiscovery(config);
  return pieces;
}

export async function updateExternalBrechoPieceStatus(
  config: BrechoSiteConfig,
  piece: BrechoSitePiece,
  targetStatus: "available" | "sold"
): Promise<void> {
  const colName = (config.collectionName || "pieces").trim();
  if (colName.split("/").filter(Boolean).length % 2 === 0) return;
  const { db } = await getOrInitExternalBrechoFirebase(config.firebaseConfig);
  const docRef = doc(db, colName, piece.externalId);
  const isSold = targetStatus === "sold";
  const statusField = piece.rawStatusKey || config.fieldMap.status || "status";
  const statusValue = isSold
    ? config.fieldMap.soldValue || "sold"
    : config.fieldMap.availableValue || "available";

  const payload: Record<string, any> = {
    [statusField]: statusValue,
    updatedAt: serverTimestamp(),
    syncedFromPdvAt: new Date().toISOString()
  };

  if (piece.rawBoolSoldKey) {
    payload[piece.rawBoolSoldKey] = isSold;
  }
  if (isSold) {
    payload.soldAt = new Date().toISOString();
  }

  await updateDoc(docRef, payload);
}

export async function publishPieceToExternalFirebase(
  config: BrechoSiteConfig,
  piece: {
    name: string;
    salePrice: number;
    buyCost: number;
    size?: string;
    brand?: string;
    condition?: string;
    sku?: string;
    imageUrl?: string;
    status?: "available" | "sold";
  }
): Promise<string> {
  const colName = (config.collectionName || "pieces").trim();
  const { db } = await getOrInitExternalBrechoFirebase(config.firebaseConfig);
  const fm = config.fieldMap;
  const isSold = piece.status === "sold";
  const docBody: Record<string, any> = {
    [fm.name || "name"]: piece.name.trim(),
    [fm.price || "price"]: Number(piece.salePrice) || 0,
    [fm.cost || "buyCost"]: Number(piece.buyCost) || 0,
    [fm.status || "status"]: isSold ? (fm.soldValue || "sold") : (fm.availableValue || "available"),
    [fm.size || "size"]: piece.size || "Único",
    [fm.condition || "condition"]: piece.condition || "Excelente",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    source: "calculadora_cerebro_pdv"
  };
  if (piece.sku) docBody[fm.sku || "sku"] = piece.sku;
  if (piece.brand) docBody[fm.brand || "brand"] = piece.brand;
  if (piece.imageUrl) docBody[fm.imageUrl || "imageUrl"] = piece.imageUrl;

  const ref = await addDoc(collection(db, colName), docBody);
  return ref.id;
}

export function parseBulkSiteCatalogText(rawText: string, fieldMap: BrechoSiteFieldMap = DEFAULT_FIELD_MAP): BrechoSitePiece[] {
  const text = (rawText || "").trim();
  if (!text) return [];

  if (text.startsWith("[") || text.startsWith("{")) {
    const parsed = JSON.parse(text);
    const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.pieces) ? parsed.pieces : Array.isArray(parsed.products) ? parsed.products : [parsed];
    return arr
      .filter((row: any) => row && typeof row === "object")
      .map((row: any, idx: number) =>
        normalizeExternalDocToPiece(String(row.id || row.externalId || row.sku || `site_import_${idx + 1}`), row, fieldMap)
      );
  }

  // CSV / Semicolon parsing
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const sep = lines[0].includes(";") ? ";" : ",";
  const headers = lines[0].split(sep).map((h) => h.trim().toLowerCase());
  const hasHeader = headers.some((h) =>
    ["nome", "name", "peca", "produto", "preco", "price", "valor", "status", "vendido", "sold"].includes(h)
  );

  const startIdx = hasHeader ? 1 : 0;
  const pieces: BrechoSitePiece[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split(sep).map((c) => c.trim().replace(/^"|"$/g, ""));
    if (cols.length === 0 || !cols[0]) continue;
    if (hasHeader) {
      const rowObj: Record<string, any> = {};
      headers.forEach((h, idx) => {
        rowObj[h] = cols[idx] ?? "";
      });
      pieces.push(
        normalizeExternalDocToPiece(String(rowObj.id || rowObj.codigo || rowObj.sku || `csv_${i}`), rowObj, fieldMap)
      );
    } else {
      const name = cols[0];
      const price = normalizeBrPrice(cols[1] ?? "0");
      const statusRaw = (cols[2] || "").toLowerCase();
      const size = cols[3] || "Único";
      const cost = normalizeBrPrice(cols[4] ?? "0");
      const isSold = ["sold", "vendido", "vendida", "esgotado", "sim", "true"].includes(statusRaw);
      pieces.push({
        externalId: `csv_${i}_${name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12)}`,
        name,
        salePrice: price,
        buyCost: cost,
        size,
        status: isSold ? "sold" : "available",
        source: "site",
        updatedAt: new Date().toISOString()
      });
    }
  }
  return pieces;
}

export interface ReconciliationResult {
  mergedPieces: BrechoSitePiece[];
  newSalesCount: number;
  newProductsCount: number;
  updatedGarimpoCount: number;
  soldInPdvPendingSiteCount: number;
  revenueAdded: number;
  costAdded: number;
  newPdvTransactions: any[];
  nextCustomProducts: any[];
  nextProductStockData: Record<string, any>;
  nextGarimpoItems: any[];
  nextSyncedSaleIds: string[];
  piecesPendingSiteSold: BrechoSitePiece[];
}

export function reconcileBrechoSiteWithStore(params: {
  incomingSitePieces: BrechoSitePiece[];
  currentCustomProducts: any[];
  currentProductStockData: Record<string, any>;
  currentTransactions: any[];
  currentGarimpoItems: any[];
  syncedSaleIds: string[];
  autoWriteOffInPdv: boolean;
}): ReconciliationResult {
  const {
    incomingSitePieces,
    currentCustomProducts,
    currentProductStockData,
    currentGarimpoItems,
    syncedSaleIds,
    autoWriteOffInPdv
  } = params;

  const syncedSet = new Set(syncedSaleIds);
  const nextProducts = [...currentCustomProducts];
  const nextStock = { ...currentProductStockData };
  const nextGarimpo = [...currentGarimpoItems];
  const newTransactions: any[] = [];
  const mergedPieces: BrechoSitePiece[] = [];
  const piecesPendingSiteSold: BrechoSitePiece[] = [];

  let newSalesCount = 0;
  let newProductsCount = 0;
  let updatedGarimpoCount = 0;
  let revenueAdded = 0;
  let costAdded = 0;

  const normalizeName = (s: string) =>
    String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const findProductIndex = (piece: BrechoSitePiece) => {
    const extId = piece.externalId;
    const byExt = nextProducts.findIndex(
      (p) => p.externalSiteId === extId || p.id === `brecho_site_${extId}`
    );
    if (byExt >= 0) return byExt;
    if (piece.sku) {
      const bySku = nextProducts.findIndex(
        (p) => p.niche === "brecho" && (p.quickCode === piece.sku || p.barcode === piece.sku)
      );
      if (bySku >= 0) return bySku;
    }
    const targetName = normalizeName(piece.name);
    return nextProducts.findIndex(
      (p) => p.niche === "brecho" && normalizeName(p.name) === targetName
    );
  };

  const findGarimpoIndex = (piece: BrechoSitePiece) => {
    const byExt = nextGarimpo.findIndex(
      (g) => g.externalSiteId === piece.externalId || g.id === `garimpo_site_${piece.externalId}`
    );
    if (byExt >= 0) return byExt;
    const targetName = normalizeName(piece.name);
    return nextGarimpo.findIndex((g) => normalizeName(g.name) === targetName);
  };

  incomingSitePieces.forEach((piece) => {
    const pIdx = findProductIndex(piece);
    const gIdx = findGarimpoIndex(piece);

    let effectiveStatus: "available" | "sold" = piece.status;
    let source: BrechoSitePiece["source"] = "site";

    // Check if already sold in PDV stock or Garimpo while site still says available
    const pdvProd = pIdx >= 0 ? nextProducts[pIdx] : null;
    const pdvStock = pdvProd ? nextStock[pdvProd.id] : undefined;
    const garimpoItem = gIdx >= 0 ? nextGarimpo[gIdx] : null;

    const soldLocallyInPdv =
      (pdvStock && (pdvStock.stockQty || 0) <= 0 && (pdvStock.salesCount || 0) > 0) ||
      (garimpoItem && garimpoItem.status === "sold");

    if (piece.status === "available" && soldLocallyInPdv) {
      source = "both";
      piecesPendingSiteSold.push(piece);
      effectiveStatus = "sold";
    } else if (pIdx >= 0 || gIdx >= 0) {
      source = "both";
    }

    // 1. Sync into PDV Products & Stock (isolated to niche "brecho")
    const pieceQty = effectiveStatus === "sold" ? 0 : Math.max(1, Number(piece.quantity) || 1);
    const productId = pdvProd?.id || `brecho_site_${piece.externalId}`;
    if (pIdx < 0) {
      nextProducts.unshift({
        id: productId,
        name: piece.name,
        price: piece.salePrice,
        costPrice: piece.buyCost,
        niche: "brecho",
        category: "Moda & Loja Online",
        size: piece.size || "Único",
        brand: piece.brand || "",
        description: piece.condition ? `Estado: ${piece.condition}` : "Sincronizado da Loja Online",
        quickCode: piece.sku || "",
        imageUrl: piece.imageUrl || "",
        isSinglePiece: pieceQty <= 1,
        externalSiteId: piece.externalId,
        siteSyncedAt: new Date().toISOString()
      });
      nextStock[productId] = {
        costPrice: piece.buyCost,
        stockQty: pieceQty,
        minStockAlert: 1,
        salesCount: effectiveStatus === "sold" ? 1 : 0
      };
      newProductsCount++;
    } else {
      nextProducts[pIdx] = {
        ...nextProducts[pIdx],
        name: piece.name || nextProducts[pIdx].name,
        price: piece.salePrice > 0 ? piece.salePrice : nextProducts[pIdx].price,
        costPrice: piece.buyCost > 0 ? piece.buyCost : nextProducts[pIdx].costPrice,
        size: piece.size || nextProducts[pIdx].size,
        brand: piece.brand || nextProducts[pIdx].brand,
        imageUrl: piece.imageUrl || nextProducts[pIdx].imageUrl,
        isSinglePiece: pieceQty <= 1,
        externalSiteId: piece.externalId
      };
      const existingStock = nextStock[productId] || { stockQty: pieceQty, salesCount: 0, minStockAlert: 1 };
      nextStock[productId] = {
        ...existingStock,
        costPrice: piece.buyCost > 0 ? piece.buyCost : existingStock.costPrice,
        stockQty: effectiveStatus === "sold" ? 0 : pieceQty,
        salesCount: effectiveStatus === "sold" ? Math.max(1, existingStock.salesCount || 0) : (existingStock.salesCount || 0)
      };
    }

    // 2. Sync into Brecho Garimpo Items
    if (gIdx < 0) {
      nextGarimpo.unshift({
        id: `garimpo_site_${piece.externalId}`,
        name: piece.name,
        buyCost: piece.buyCost,
        appraisedPrice: piece.salePrice,
        size: piece.size || "Único",
        condition: piece.condition || "Excelente",
        status: effectiveStatus,
        createdAt: new Date().toLocaleDateString("pt-BR"),
        externalSiteId: piece.externalId,
        sku: piece.sku,
        brand: piece.brand,
        imageUrl: piece.imageUrl,
        source: "site_brecho"
      });
      updatedGarimpoCount++;
    } else {
      const nextStatus = effectiveStatus === "sold" ? "sold" : nextGarimpo[gIdx].status;
      if (nextGarimpo[gIdx].status !== nextStatus || !nextGarimpo[gIdx].externalSiteId) {
        nextGarimpo[gIdx] = {
          ...nextGarimpo[gIdx],
          status: nextStatus,
          externalSiteId: piece.externalId,
          appraisedPrice: piece.salePrice > 0 ? piece.salePrice : nextGarimpo[gIdx].appraisedPrice,
          buyCost: piece.buyCost > 0 ? piece.buyCost : nextGarimpo[gIdx].buyCost
        };
        updatedGarimpoCount++;
      }
    }

    // 3. Automatic Accounting + Stock Write-off Transaction when SOLD on Site and not yet registered
    if (autoWriteOffInPdv && piece.status === "sold" && !syncedSet.has(piece.externalId)) {
      const saleTimestamp = piece.soldAt ? Date.parse(piece.soldAt) || Date.now() : Date.now();
      const validTs = Number.isFinite(saleTimestamp) ? saleTimestamp : Date.now();
      const paymentMethod = ["dinheiro", "pix", "cartao_debito", "cartao_credito", "fiado"].includes(
        (piece.paymentMethod || "").toLowerCase()
      )
        ? (piece.paymentMethod || "pix").toLowerCase()
        : "pix";

      newTransactions.push({
        id: `pdv_tx_site_${piece.externalId}_${validTs}`,
        type: "entrada",
        amount: piece.salePrice,
        description: `🛍️ Venda Loja Online: ${piece.name}${piece.size ? ` (Tam ${piece.size})` : ""}`,
        paymentMethod,
        category: "venda",
        date: new Date(validTs).toLocaleString("pt-BR"),
        timestamp: validTs,
        clientName: piece.customerName || "Cliente Loja Online",
        source: "site_brecho",
        nicheTag: "brecho",
        externalSiteId: piece.externalId,
        items: [
          {
            name: piece.name,
            price: piece.salePrice,
            quantity: 1,
            size: piece.size,
            brand: piece.brand,
            quickCode: piece.sku,
            costPrice: piece.buyCost,
            isSinglePiece: true
          }
        ]
      });

      syncedSet.add(piece.externalId);
      newSalesCount++;
      revenueAdded += piece.salePrice;
      costAdded += piece.buyCost;
    }

    const resolvedImageUrl = piece.imageUrl || pdvProd?.imageUrl || garimpoItem?.imageUrl || undefined;
    mergedPieces.push({
      ...piece,
      imageUrl: resolvedImageUrl,
      quantity: pieceQty,
      status: effectiveStatus,
      source
    });
  });

  // Also include local PDV Brechó pieces that aren't on the site yet so user sees full count
  nextProducts
    .filter((p) => p.niche === "brecho" && !p.externalSiteId)
    .forEach((p) => {
      const st = nextStock[p.id];
      const rawQty = st ? Number(st.stockQty ?? 1) : 1;
      const isSold = st ? rawQty <= 0 && (st.salesCount || 0) > 0 : false;
      mergedPieces.push({
        externalId: p.id,
        sku: p.quickCode || p.barcode,
        name: p.name,
        size: p.size || "Único",
        brand: p.brand,
        buyCost: Number(p.costPrice ?? st?.costPrice ?? 0) || 0,
        salePrice: Number(p.price) || 0,
        quantity: isSold ? 0 : Math.max(1, rawQty),
        status: isSold ? "sold" : "available",
        imageUrl: p.imageUrl,
        source: "pdv"
      });
    });

  return {
    mergedPieces,
    newSalesCount,
    newProductsCount,
    updatedGarimpoCount,
    soldInPdvPendingSiteCount: piecesPendingSiteSold.length,
    revenueAdded,
    costAdded,
    newPdvTransactions: newTransactions,
    nextCustomProducts: nextProducts,
    nextProductStockData: nextStock,
    nextGarimpoItems: nextGarimpo,
    nextSyncedSaleIds: Array.from(syncedSet),
    piecesPendingSiteSold
  };
}

export function computeBrechoAccountingSnapshot(userId?: string | null): BrechoAccountingSnapshot {
  let products: any[] = [];
  let stockData: Record<string, any> = {};
  let transactions: any[] = [];
  let garimpo: any[] = [];
  let expenses: any[] = [];
  let sitePieces: BrechoSitePiece[] = [];

  try {
    const rawProds = getScopedItem("pdv_custom_products", userId);
    if (rawProds) products = JSON.parse(rawProds) || [];
  } catch {}
  try {
    const rawStock = getScopedItem("pdv_product_stock_data", userId);
    if (rawStock) stockData = JSON.parse(rawStock) || {};
  } catch {}
  try {
    const rawTxs = getScopedItem("pdv_transactions", userId);
    if (rawTxs) transactions = JSON.parse(rawTxs) || [];
  } catch {}
  try {
    const key = userId ? `brecho_garimpo_user_${userId}` : "brecho_garimpo_guest";
    const rawG = localStorage.getItem(key);
    if (rawG) garimpo = JSON.parse(rawG) || [];
  } catch {}
  try {
    const key = userId ? `brecho_expenses_user_${userId}` : "brecho_expenses_guest";
    const rawE = localStorage.getItem(key);
    if (rawE) expenses = JSON.parse(rawE) || [];
  } catch {}
  sitePieces = loadSyncedSitePieces(userId);

  const brechoProds = products.filter((p) => p && p.niche === "brecho");
  let availablePieces = 0;
  let soldPieces = 0;
  let stockCostValue = 0;
  let stockRetailValue = 0;

  if (brechoProds.length > 0) {
    brechoProds.forEach((p) => {
      const st = stockData[p.id];
      const qty = st ? Number(st.stockQty ?? 1) : 1;
      const cost = Number(p.costPrice ?? st?.costPrice ?? 0) || 0;
      const price = Number(p.price ?? 0) || 0;
      if (qty > 0) {
        availablePieces += qty;
        stockCostValue += cost * qty;
        stockRetailValue += price * qty;
      } else {
        soldPieces += Math.max(1, Number(st?.salesCount ?? 1));
      }
    });
  } else if (sitePieces.length > 0) {
    sitePieces.forEach((p) => {
      if (p.status === "available") {
        availablePieces++;
        stockCostValue += p.buyCost || 0;
        stockRetailValue += p.salePrice || 0;
      } else {
        soldPieces++;
      }
    });
  } else if (garimpo.length > 0) {
    garimpo.forEach((g) => {
      if (g.status === "available") {
        availablePieces++;
        stockCostValue += Number(g.buyCost) || 0;
        stockRetailValue += Number(g.appraisedPrice) || 0;
      } else {
        soldPieces++;
      }
    });
  }

  const now = new Date();
  const curMonth = now.getMonth();
  const curYear = now.getFullYear();

  const brechoProdIds = new Set(brechoProds.map((p) => p.id));
  const brechoProdNames = new Set(brechoProds.map((p) => String(p.name || "").toLowerCase().trim()));
  const selectedNiche = getScopedItem("pdv_selected_segment", userId) || "";

  let monthRevenueSite = 0;
  let monthRevenuePdv = 0;
  let monthCmv = 0;

  transactions.forEach((tx) => {
    if (!tx || tx.isDeleted || tx.type !== "entrada" || tx.category !== "venda") return;
    // Exclude Ferro Velho strictly
    const descLower = String(tx.description || "").toLowerCase();
    if (descLower.includes("ferro velho") || descLower.includes("sucata") || tx.nicheTag === "ferro_velho_vidros") {
      return;
    }

    const d = new Date(tx.timestamp || Date.now());
    if (d.getMonth() !== curMonth || d.getFullYear() !== curYear) return;

    const isSiteSale = tx.source === "site_brecho" || descLower.includes("site brechó") || descLower.includes("loja online");
    const hasBrechoItem =
      Array.isArray(tx.items) &&
      tx.items.some(
        (it: any) =>
          it.isSinglePiece ||
          brechoProdIds.has(it.productId) ||
          brechoProdNames.has(String(it.name || "").toLowerCase().trim())
      );

    if (isSiteSale || tx.nicheTag === "brecho" || hasBrechoItem || selectedNiche === "brecho") {
      const amt = Number(tx.amount) || 0;
      if (isSiteSale) {
        monthRevenueSite += amt;
      } else {
        monthRevenuePdv += amt;
      }
      if (Array.isArray(tx.items)) {
        tx.items.forEach((it: any) => {
          monthCmv += (Number(it.costPrice) || 0) * (Number(it.quantity) || 1);
        });
      }
    }
  });

  // Also include Brecho Garimpo sold items if PDV transactions don't have them yet
  if (monthRevenueSite === 0 && monthRevenuePdv === 0 && garimpo.length > 0) {
    garimpo.forEach((g) => {
      if (g.status === "sold") {
        monthRevenuePdv += Number(g.appraisedPrice) || 0;
        monthCmv += Number(g.buyCost) || 0;
      }
    });
  }

  let monthExpenses = 0;
  expenses.forEach((exp) => {
    monthExpenses += Number(exp.amount) || 0;
  });

  const monthRevenueTotal = monthRevenueSite + monthRevenuePdv;
  const monthGrossProfit = monthRevenueTotal - monthCmv;
  const monthNetProfit = monthGrossProfit - monthExpenses;
  const marginPercent = monthRevenueTotal > 0 ? (monthNetProfit / monthRevenueTotal) * 100 : 0;
  const estimatedSimplesTax = monthRevenueTotal * 0.04; // Anexo I Comércio faixa 1
  const meiMonthlyLimit = 81000 / 12;
  const meiUsagePercent = Math.min(100, (monthRevenueTotal / meiMonthlyLimit) * 100);

  return {
    totalPieces: availablePieces + soldPieces,
    availablePieces,
    soldPieces,
    stockCostValue,
    stockRetailValue,
    monthRevenueTotal,
    monthRevenueSite,
    monthRevenuePdv,
    monthCmv,
    monthGrossProfit,
    monthExpenses,
    monthNetProfit,
    marginPercent,
    estimatedSimplesTax,
    meiMonthlyLimit,
    meiUsagePercent
  };
}
