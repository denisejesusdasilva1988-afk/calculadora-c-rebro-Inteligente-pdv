import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Camera,
  Barcode,
  Plus,
  Trash2,
  Edit3,
  ShoppingCart,
  Check,
  RefreshCw,
  X,
  Share2,
  DollarSign,
  Scale,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Search,
  Zap,
  Tag,
  Wine,
  Coins,
  User,
  UserPlus,
  Users,
  History,
  FileText,
  Truck,
  Eraser,
  Calendar,
  CreditCard,
  Banknote,
  Award,
  Crown,
  ChevronRight,
  CheckSquare,
  Copy,
  Printer,
  Sliders,
  Package,
  Cloud,
  Link2,
  RotateCcw,
  Usb,
  BookOpen,
  Folder,
  FolderOpen,
  Scissors,
  TrendingUp,
  Volume2,
  VolumeX,
  Bluetooth,
  Mic,
  MicOff,
  FlaskConical,
  Flashlight,
  Focus,
  ZoomIn,
  Pin,
  StickyNote,
  Image as ImageIcon,
  Maximize2,
  Download,
  Upload,
  BarChart3
} from "lucide-react";
import { doc, setDoc, onSnapshot } from "firebase/firestore";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import {
  normalizeGlassCatalogList,
  hasMeaningfulGlassYardData,
  syncGlassYardWithCloud
} from "../../utils/glassYardCloudSync";
import { SmartNumericInput } from "./SmartNumericInput";
import { PlasticRecyclingGuidePanel } from "./PlasticRecyclingGuidePanel";
import { RecyclingReportsPanel } from "./RecyclingReportsPanel";
import { ScrapQuickBuyPanel } from "./ScrapQuickBuyPanel";
import { CarrocinhaConfirmedLine, CarrocinhaDailySaleModal } from "./CarrocinhaDailySaleModal";
import {
  computeCashCycleHealth,
  getDefaultCycleStartIso,
  RecyclingCashAdjustment,
  RecyclingCashCycleClosure,
  ScrapBuyerProfile
} from "../../utils/scrapReportsHelper";
import { CollaboratorRecyclingGallery } from "./CollaboratorRecyclingGallery";
import {
  RecyclingMomentCategory,
  RecyclingMomentPhoto,
  RECYCLING_MOMENT_CATEGORIES,
  compressRecyclingMomentPhoto,
  readLocalGalleryCache,
  saveRecyclingMomentPhoto,
  subscribeCloudRecyclingGallery,
  syncPendingLocalPhotosToCloud,
  verifyFirestoreGalleryConnection
} from "../../utils/recyclingGalleryCloud";
import {
  getIsFirestoreQuotaPaused,
  isQuotaExhaustedError,
  markFirestoreQuotaPaused
} from "../../utils/firestoreQuotaManager";
import {
  loadPrinterConfig,
  savePrinterConfig,
  buildMiniPrintPocketConfig,
  executeThermalPrint,
  PrinterConfig,
  ThermalCanvasReceiptPayload,
  buildThermalDocumentHtmlFromPayload,
  generateMiniPrint57mmPngBlob,
  downloadReceiptPngDirect,
  shareOrDownloadReceiptPng,
  isBluetoothPrintSupported,
  printViaBluetoothEscPos
} from "../../utils/thermalPrinterHelper";
import {
  roundCurrencyBrl,
  roundWeightKg,
  computeScrapLineTotal,
  getTicketEffectiveMonetaryValue,
  computeFolderSectorBreakdown,
  FolderSectorBreakdown,
  getVoiceAnnouncerEnabled,
  setVoiceAnnouncerEnabled,
  speakYardAnnouncement,
  stopYardAnnouncement,
  formatCurrencyPtBrForSpeech,
  formatWeightKgForSpeech,
  isBluetoothScaleSupported,
  connectBluetoothHookScale,
  BluetoothScaleConnection,
  isVoiceWeightSupported,
  startVoiceWeightDictation,
  computeGlassCatalogSummary,
  reconcileGlassCatalogFromActiveTickets,
  GlassYardSummary,
  formatBrl,
  ScrapUnitType,
  resolveScrapMaterialUnit,
  formatWeightKgDetailed,
  formatQuantityDetailed,
  splitTicketKgAndLiters,
  getTicketPaidNowAmount
} from "../../utils/scrapHardwareHelper";
import {
  CameraTrackStatus,
  inspectCameraTrackStatus,
  applyCameraTorch,
  applyCameraZoom,
  triggerCameraRefocus,
  startTransparentBottleContrastLoop,
  scanBarcodeFromPhotoFile
} from "../../utils/enhancedBarcodeScanner";
import { loadCompanyProfile } from "../../utils/companyProfile";
import {
  loadPersistedString,
  savePersistedString,
  loadPersistedJson,
  savePersistedJson,
  removePersistedKey,
  readAppNotepadSnapshot,
  loadPinnedReferencePhotos,
  savePinnedReferencePhotos,
  compressGalleryImageToReferenceDataUrl,
  PinnedReferencePhoto,
  AppNotepadSnapshot
} from "../../utils/workspaceDraftPersistence";

export interface CatalogBottleItem {
  id: string;
  name: string; // Nome da garrafa (ex: "Heineken Longneck", "Dreher", "Cachaça 51")
  volumeMl: number; // Volume em ML (ex: 330ml, 210ml, 275ml, 900ml, 600ml, 1000ml)
  barcode: string; // Código de barras principal EAN (ex: "78936683")
  additionalBarcodes?: string[]; // Até 4 códigos extras (total de 1 a 5 códigos por item, ex: Stella, Império)
  unitWeightGrams: number; // Peso da garrafa vazia na balança em gramas (ex: 185g, 490g, 500g)
  unitWeightKg: number; // Peso em kg (ex: 0.185 kg)
  category: "longneck" | "900ml" | "litrao" | "cerveja600" | "vinho" | "pote" | "caco" | "outro";
  buyPricePerUnit: number; // Preço pago ao colaborador por unidade (R$)
  returnableSellPrice?: number; // Preço se for casco retornável inteiro para bar (R$)
  warningAlert?: string; // Alerta de margem de lucro / casco retornável vs caco
  emoji: string;
  stockUnits: number; // Estoque real acumulado no pátio desta garrafa
  quickPresets: number[]; // [3, 6, 10, 20, 25, 30, 60] ou [2, 4, 10, 20, 25, 100]
}

export type ScrapCategoryGroup = "plasticos" | "metais" | "eletronicos" | "papeis" | "outros";

export interface OtherScrapMaterial {
  id: string;
  name: string;
  emoji: string;
  categoryGroup?: ScrapCategoryGroup;
  unitType?: ScrapUnitType;
  stockKg: number;
  boughtStockKg?: number;
  ownStockKg?: number;
  stockUnits?: number;
  trackUnits?: boolean;
  buyPricePerKg: number; // 0 = Sem preço de compra definido ainda
  sellPricePerKg?: number; // 0 = Sem preço de revenda definido ainda
  notes?: string;
  isCustom?: boolean;
}

export interface ScrapSaleRecord {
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
  paymentMethod: "dinheiro" | "pix" | "cartao_debito" | "cartao_credito";
  originType?: "misto" | "compra" | "coleta_propria";
  batchId?: string;
  grossWeightKg?: number;
  bagTareKg?: number;
  bagsCount?: number;
  boughtWeightKg?: number;
  ownWeightKg?: number;
  ownRevenueAmount?: number;
  isYardDispatch?: boolean;
  syncedPdvEventId?: string;
  isCancelled?: boolean;
  cancelledAt?: string;
  cancelReason?: string;
}

export interface GlassCartItem {
  id: string;
  catalogId: string;
  name: string;
  volumeMl: number; // Volume em ML
  barcode: string;
  category: "longneck" | "900ml" | "litrao" | "cerveja600" | "vinho" | "pote" | "caco" | "outro";
  warningAlert?: string;
  emoji: string;
  quantity: number;
  unitWeightGrams: number; // Peso unitário em gramas
  unitWeightKg: number; // Peso unitário em kg
  totalWeightKg: number; // Peso total desta garrafa no carrinho
  buyPricePerUnit: number;
  totalBuyCost: number; // Valor a pagar ao colaborador por este lote
  isCustomCost?: boolean; // Se Denise editou manualmente o valor R$ desse item no carrinho
  sellPriceUnitOrWeight: number; // Valor bruto na usina ou retorno
  totalRevenue: number;
  profit: number;
}

export interface CollaboratorAccount {
  id: string;
  name: string;
  isFounder?: boolean; // Coleta própria da equipe/proprietário!
  phone?: string;
  notes?: string;
  agreedPaymentDate?: string; // Data ou regra combinada de acerto mensal (ex: "Dia 30 (Bolsa Família)", "NIS 9", "25/11/2026")
  createdAt: string;
  totalDeliveries: number;
  totalBottles: number;
  totalWeightKg: number;
  totalEarned: number; // Faturamento total que o colaborador acumulou a receber (R$)
  totalPaid: number;   // Já pago
  balancePending: number; // Saldo a pagar ainda
}

export interface CollaboratorPaymentReceipt {
  id: string;
  timestamp: string;
  collaboratorId: string;
  collaboratorName: string;
  amountPaid: number;
  paymentMethod: "bolsa_familia" | "caminhao_victor" | "dinheiro" | "pix" | "dinheiro_e_pix";
  methodLabel: string;
  cashAmountPaid?: number;
  pixAmountPaid?: number;
  remainingMethodPreference?: "pix_ou_dinheiro" | "pix" | "dinheiro" | "bolsa_familia" | "caminhao_victor";
  remainingMethodLabel?: string;
  expectedRemainingDate?: string;
  notes: string;
  previousBalance: number;
  remainingBalance: number;
  sector?: "vidros" | "ferro_velho" | "geral";
  syncedPdvEventId?: string;
  isCancelled?: boolean;
  cancelledAt?: string;
  cancelReason?: string;
}

export interface CompletedPurchaseTicket {
  id: string;
  timestamp: string;
  collectorName: string;
  collaboratorId?: string;
  isFounder: boolean; // Se foi coleta própria da empresa
  isScrapPurchase?: boolean; // Compra de Ferro Velho / Balança Digital (PET, Plástico Duro, Latinha, etc.)
  syncedPdvEventId?: string;
  isCancelled?: boolean;
  cancelledAt?: string;
  cancelReason?: string;
  items: {
    name: string;
    volumeMl: number;
    barcode: string;
    quantity: number;
    unitWeightGrams: number;
    totalWeightKg: number;
    unitLabel?: ScrapUnitType;
    costPaid: number;
    sellPricePerKg?: number;
    materialId?: string;
    addedToStock?: boolean;
    stockUnitsAdded?: number;
  }[];
  totalBottles: number;
  totalWeightKg: number;
  totalLiters?: number;
  subtotalAmount?: number;
  bonusAmount?: number;
  bonusReason?: string;
  discountAmount?: number;
  discountReason?: string;
  totalPaid: number;
  paidNowAmount?: number;
  paidNowMethodLabel?: string;
  remainingToPay?: number;
  remainingMethodLabel?: string;
  expectedPlantRevenue: number;
  netProfit: number;
  paymentStatus: "pago_na_hora" | "pendente_caderninho" | "coleta_propria_empresa";
  agreedPaymentDateSnapshot?: string;
  sellPricePerTonUsed?: number;
}

export interface DispatchedTruckShipment {
  id: string;
  timestamp: string;
  buyerName: string;
  totalBottles: number;
  totalWeightKg: number;
  totalWeightTon: number;
  grossRevenueReceived: number;
  summaryText: string;
}

// Catálogo com estoque inicial ZERADO (preenchido conforme a realidade de cada pátio)
const DEFAULT_BOTTLE_CATALOG: CatalogBottleItem[] = [
  {
    id: "bottle_cachaca_51_900",
    name: "Cachaça 51 Garrafa (900ml)",
    volumeMl: 900,
    barcode: "7896002100014",
    additionalBarcodes: ["7891154010001"],
    unitWeightGrams: 500, // 500 gramas vazia (2 garrafas = 1 kg exato)
    unitWeightKg: 0.500,
    category: "900ml",
    buyPricePerUnit: 0.05, // 10 garrafas = R$ 0,50 | 20 = R$ 1,00 | 100 = R$ 5,00
    emoji: "🥃",
    stockUnits: 0,
    quickPresets: [2, 4, 10, 20, 25, 100]
  },
  {
    id: "bottle_dreher_900",
    name: "Dreher Garrafa (900ml)",
    volumeMl: 900,
    barcode: "7896010006360",
    additionalBarcodes: ["7896010000108"],
    unitWeightGrams: 490, // ~490g a 500g vazia na balança
    unitWeightKg: 0.490,
    category: "900ml",
    buyPricePerUnit: 0.05, // 10 garrafas = R$ 0,50 | 20 = R$ 1,00 | 100 = R$ 5,00
    emoji: "🍾",
    stockUnits: 0,
    quickPresets: [2, 4, 10, 20, 25, 100]
  },
  {
    id: "bottle_heineken_330",
    name: "Heineken Longneck (330ml)",
    volumeMl: 330,
    barcode: "78936683",
    additionalBarcodes: ["7891991010856", "8712000025649", "7896045506101"],
    unitWeightGrams: 182, // 182 gramas vazia na balança!
    unitWeightKg: 0.182,
    category: "longneck",
    buyPricePerUnit: 0.50 / 30, // 30 garrafas = R$ 0,50 (1,67¢ por garrafa)
    emoji: "🍺",
    stockUnits: 0,
    quickPresets: [10, 20, 30, 50, 60, 100]
  },
  {
    id: "bottle_imperio_210",
    name: "Império Longneck (210ml)",
    volumeMl: 210,
    barcode: "7898915949162",
    additionalBarcodes: [],
    unitWeightGrams: 150, // 150 gramas vazia na balança
    unitWeightKg: 0.150,
    category: "longneck",
    buyPricePerUnit: 0.50 / 30, // 30 garrafas = R$ 0,50 | 60 = R$ 1,00
    emoji: "🍺",
    stockUnits: 0,
    quickPresets: [3, 6, 10, 20, 25, 30, 60]
  },
  {
    id: "bottle_ice_275",
    name: "Ice Longneck (275ml)",
    volumeMl: 275,
    barcode: "7896002111034",
    additionalBarcodes: [],
    unitWeightGrams: 170, // 170 gramas vazia na balança
    unitWeightKg: 0.170,
    category: "longneck",
    buyPricePerUnit: 0.50 / 30, // 30 garrafas = R$ 0,50 | 60 = R$ 1,00
    emoji: "🧊",
    stockUnits: 0,
    quickPresets: [3, 6, 10, 20, 25, 30, 60]
  },
  {
    id: "bottle_cerveja_600",
    name: "Cerveja 600ml Tradicional (Vidro Âmbar)",
    volumeMl: 600,
    barcode: "7891991000826",
    additionalBarcodes: ["7891149100101"],
    unitWeightGrams: 450, // 450 gramas vazia na balança
    unitWeightKg: 0.450,
    category: "cerveja600",
    buyPricePerUnit: 0.50 / 12, // Preço normal por peso: 12 un (~5.4 kg) = R$ 0,50
    emoji: "🍻",
    stockUnits: 0,
    quickPresets: [2, 6, 12, 24, 50]
  },
  {
    id: "bottle_litrao_1000",
    name: "Garrafão Litrão 1 Litro (Vidro)",
    volumeMl: 1000,
    barcode: "7891991001342",
    additionalBarcodes: [],
    unitWeightGrams: 700, // 700 gramas vazia na balança
    unitWeightKg: 0.700,
    category: "litrao",
    buyPricePerUnit: 0.50 / 8, // Preço normal por peso: 8 un (~5.6 kg) = R$ 0,50
    emoji: "🍾",
    stockUnits: 0,
    quickPresets: [2, 4, 8, 16, 24]
  },
  {
    id: "bottle_vinho_750",
    name: "Garrafas de Vinho / Espumante (750ml)",
    volumeMl: 750,
    barcode: "7891050000107",
    additionalBarcodes: [],
    unitWeightGrams: 600, // 600g (vidro espesso ~5.4 kg em 9 un)
    unitWeightKg: 0.600,
    category: "vinho",
    buyPricePerUnit: 0.50 / 9, // Lote de 9 garrafas (~5.4 kg) = R$ 0,50
    emoji: "🍷",
    stockUnits: 0,
    quickPresets: [9, 18, 27, 45, 90]
  },
  {
    id: "bottle_potes_conserva",
    name: "Potes de Conserva (Palmito, Azeitona, Maionese)",
    volumeMl: 500,
    barcode: "7891000053508",
    additionalBarcodes: [],
    unitWeightGrams: 280, // 280g (~5.0 kg em 18 un)
    unitWeightKg: 0.280,
    category: "pote",
    buyPricePerUnit: 0.50 / 18, // Lote de 18 potes (~5.0 kg) = R$ 0,50
    emoji: "🫙",
    stockUnits: 0,
    quickPresets: [18, 36, 54, 90]
  },
  {
    id: "bottle_cacos_sacola",
    name: "Cacos de Vidro na Sacola Reforçada (1 sacola ~5kg)",
    volumeMl: 5000,
    barcode: "",
    unitWeightGrams: 5000,
    unitWeightKg: 5.0,
    category: "caco",
    buyPricePerUnit: 0.50, // Paga R$ 0,50 por sacola de 5 kg (recebe R$ 0,75 do Victor = Lucro R$ 0,25)
    emoji: "🛍️",
    stockUnits: 0,
    quickPresets: [1, 2, 3, 5, 10]
  },
  {
    id: "bottle_cacos_balde",
    name: "Cacos de Vidro no Balde de 20L (~16kg)",
    volumeMl: 20000,
    barcode: "",
    unitWeightGrams: 16000,
    unitWeightKg: 16.0,
    category: "caco",
    buyPricePerUnit: 1.50, // Paga R$ 1,50 por balde de 16 kg (recebe R$ 2,40 do Victor = Lucro R$ 0,90)
    emoji: "🪣",
    stockUnits: 0,
    quickPresets: [1, 2, 3, 5, 10]
  }
];

// Modelos de Referência para "Cadastrar Parecido / Duplicar"
export const SIMILAR_GLASS_PRESETS = [
  {
    name: "51 / Dreher / Velho Barreiro (900ml)",
    volumeMl: 900,
    unitWeightGrams: 500,
    category: "900ml" as const,
    emoji: "🥃",
    buyPricePerUnit: 0.05,
    quickPresets: [2, 4, 10, 20, 25, 100],
    description: "500g vazia (2 garrafas = 1 kg exato)"
  },
  {
    name: "Heineken / Stella / Corona Longneck (330ml)",
    volumeMl: 330,
    unitWeightGrams: 185,
    category: "longneck" as const,
    emoji: "🍺",
    buyPricePerUnit: 0.50 / 30,
    quickPresets: [3, 6, 10, 20, 25, 30],
    description: "185g vazia (Lote de 30 un = R$ 0,50)"
  },
  {
    name: "Império Longneck (210ml)",
    volumeMl: 210,
    unitWeightGrams: 170,
    category: "longneck" as const,
    emoji: "🍺",
    buyPricePerUnit: 0.50 / 30,
    quickPresets: [3, 6, 10, 20, 25, 30],
    description: "170g vazia"
  },
  {
    name: "Ice Longneck (275ml)",
    volumeMl: 275,
    unitWeightGrams: 210,
    category: "longneck" as const,
    emoji: "🍾",
    buyPricePerUnit: 0.50 / 30,
    quickPresets: [3, 6, 10, 20, 25, 30],
    description: "210g vazia"
  },
  {
    name: "Cerveja 600ml (Vidro 450g)",
    volumeMl: 600,
    unitWeightGrams: 450,
    category: "cerveja600" as const,
    emoji: "🍻",
    buyPricePerUnit: 0.50 / 12,
    quickPresets: [2, 6, 12, 24, 50],
    description: "450g vazia (Preço por peso • Lote 12 un = R$ 0,50)"
  },
  {
    name: "Garrafão Litrão 1 Litro (Vidro 700g)",
    volumeMl: 1000,
    unitWeightGrams: 700,
    category: "litrao" as const,
    emoji: "🍾",
    buyPricePerUnit: 0.50 / 8,
    quickPresets: [2, 4, 8, 16, 24],
    description: "700g vazia (Preço por peso • Lote 8 un = R$ 0,50)"
  },
  {
    name: "Garrafa de Vinho / Espumante (750ml)",
    volumeMl: 750,
    unitWeightGrams: 600,
    category: "vinho" as const,
    emoji: "🍷",
    buyPricePerUnit: 0.50 / 9,
    quickPresets: [9, 18, 27, 45],
    description: "600g vazia (Lote de 9 garrafas = R$ 0,50)"
  },
  {
    name: "Pote de Conserva Médio (Palmito/Azeitona 500ml)",
    volumeMl: 500,
    unitWeightGrams: 280,
    category: "pote" as const,
    emoji: "🫙",
    buyPricePerUnit: 0.50 / 18,
    quickPresets: [18, 36, 54],
    description: "280g vazio (Lote de 18 potes = R$ 0,50)"
  },
  {
    name: "Pote de Maionese / Geléia (350ml)",
    volumeMl: 350,
    unitWeightGrams: 200,
    category: "pote" as const,
    emoji: "🫙",
    buyPricePerUnit: 0.50 / 25,
    quickPresets: [25, 50, 75],
    description: "200g vazio (Lote de 25 potes = R$ 0,50)"
  },
  {
    name: "Pote de Papinha / Molho Pequeno (150ml)",
    volumeMl: 150,
    unitWeightGrams: 130,
    category: "pote" as const,
    emoji: "🫙",
    buyPricePerUnit: 0.50 / 35,
    quickPresets: [35, 70],
    description: "130g vazio"
  },
  {
    name: "Cacos de Vidro na Sacola Reforçada (~5kg)",
    volumeMl: 5000,
    unitWeightGrams: 5000,
    category: "caco" as const,
    emoji: "🛍️",
    buyPricePerUnit: 0.50,
    quickPresets: [1, 2, 3, 5, 10],
    description: "5 kg de cacos = R$ 0,50"
  },
  {
    name: "Cacos de Vidro no Balde de 20L (~16kg)",
    volumeMl: 20000,
    unitWeightGrams: 16000,
    category: "caco" as const,
    emoji: "🪣",
    buyPricePerUnit: 1.50,
    quickPresets: [1, 2, 3, 5, 10],
    description: "16 kg de cacos = R$ 1,50"
  }
];

const DEFAULT_CADERNINHO_PAYMENT_DATE = "Dia 30 / NIS 9 (Bolsa Família) ou Toneladas da Usina";

const CADERNINHO_PAYMENT_DATE_PRESETS = [
  "Dia 30 (Bolsa Família)",
  "Calendário NIS 9",
  "Dia 30 ou NIS 9 (Bolsa Família)",
  "Ao fechar Toneladas da Usina",
  "Todo dia 05",
  "Todo dia 10"
];

const sanitizeGlassBuyerLabel = (raw?: string): string => {
  const clean = (raw || "").trim();
  if (!clean) return "Usina Parceira de Vidros (Carga Fechada)";
  if (/victor|campo\s*grande/i.test(clean)) {
    return "Usina Parceira de Vidros (Carga Fechada)";
  }
  return clean;
};

const maskBuyerPrivacyText = (raw?: string): string => {
  if (!raw) return "";
  return raw
    .replace(/Victor\s*In[aá]cio\s*\([^)]*\)/gi, "Usina Parceira")
    .replace(/Caminh[aã]o\s+do\s+Victor/gi, "Caminhão da Usina")
    .replace(/\(\s*Victor\s*\)/gi, "(Usina)")
    .replace(/\bVictor\s+Vidros\b/gi, "Usina Parceira")
    .replace(/\bVictor\b/gi, "Usina Parceira")
    .replace(/\bCampo\s+Grande\s*-?\s*RJ\b/gi, "Região Parceira");
};

const formatDateIsoToBr = (isoDate: string): string => {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const parseBrlDecimalInput = (raw: string | number): number => {
  if (typeof raw === "number") return Number.isFinite(raw) ? roundCurrencyBrl(Math.max(0, raw)) : 0;
  const cleaned = String(raw || "")
    .replace(/R\$/gi, "")
    .replace(/\s+/g, "")
    .trim();
  if (!cleaned) return 0;
  const normalized =
    cleaned.includes(",") && cleaned.includes(".")
      ? cleaned.replace(/\./g, "").replace(",", ".")
      : cleaned.replace(",", ".");
  const parsed = parseFloat(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? roundCurrencyBrl(parsed) : 0;
};

const REMAINING_METHOD_LABELS: Record<
  "pix_ou_dinheiro" | "pix" | "dinheiro" | "bolsa_familia" | "caminhao_victor",
  string
> = {
  pix_ou_dinheiro: "Pix ou Dinheiro",
  pix: "Pix",
  dinheiro: "Dinheiro",
  bolsa_familia: "Bolsa Família (Dia 30 / NIS 9)",
  caminhao_victor: "Fechamento Toneladas da Usina"
};

const getRelativeBrDateLabel = (offsetDays: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

// Colaborador padrão para lançamentos internos da própria equipe da empresa
const INITIAL_COLLABORATORS: CollaboratorAccount[] = [
  {
    id: "collab_coleta_propria",
    name: "Coleta Própria (Empresa)",
    isFounder: true,
    phone: "",
    notes: "Material coletado pela própria equipe da empresa (economia de 100% do custo de compra).",
    createdAt: "Novembro/2026",
    totalDeliveries: 0,
    totalBottles: 0,
    totalWeightKg: 0,
    totalEarned: 0,
    totalPaid: 0,
    balancePending: 0
  },
  {
    id: "collab_joao",
    name: "João da Carroça (Colaborador)",
    isFounder: false,
    phone: "",
    notes: "Entrega toda terça e quinta. Acerto mensal com Bolsa Família.",
    agreedPaymentDate: "Dia 30 (Bolsa Família)",
    createdAt: "Novembro/2026",
    totalDeliveries: 0,
    totalBottles: 0,
    totalWeightKg: 0,
    totalEarned: 0,
    totalPaid: 0,
    balancePending: 0
  },
  {
    id: "collab_ze",
    name: "Zé do Vidro (Colaborador)",
    isFounder: false,
    phone: "",
    notes: "Traz garrafas de bares e restaurantes. Acerto ao fechar toneladas da usina.",
    agreedPaymentDate: "Ao fechar Toneladas da Usina",
    createdAt: "Novembro/2026",
    totalDeliveries: 0,
    totalBottles: 0,
    totalWeightKg: 0,
    totalEarned: 0,
    totalPaid: 0,
    balancePending: 0
  },
  {
    id: "collab_maria",
    name: "Maria da Reciclagem (Colaboradora)",
    isFounder: false,
    phone: "",
    notes: "Parceira fiel da região.",
    agreedPaymentDate: "Dia 30 ou NIS 9 (Bolsa Família)",
    createdAt: "Novembro/2026",
    totalDeliveries: 0,
    totalBottles: 0,
    totalWeightKg: 0,
    totalEarned: 0,
    totalPaid: 0,
    balancePending: 0
  }
];

// Peso padrão de referência em gramas por categoria caso o item ainda não tenha gramatura informada
const DEFAULT_CATEGORY_WEIGHT_GRAMS: Record<string, number> = {
  longneck: 182,
  "900ml": 500,
  cerveja600: 450,
  litrao: 700,
  vinho: 600,
  pote: 280,
  caco: 5000,
  outro: 350
};

export const GLASS_BUY_RATE_SHARE = 0.62; // Paga 62% ao reciclador e retém 38% de margem bruta no pátio

export const getExactGlassBuyRatePerKg = (sellPricePerKg = 0.15): number => {
  const effectiveSellKg = sellPricePerKg > 0 ? sellPricePerKg : 0.15;
  return Math.round((effectiveSellKg * GLASS_BUY_RATE_SHARE + Number.EPSILON) * 10000) / 10000;
};

// Cálculo de unidades aproximadas no lote de R$ 0,50 (referência visual)
export const getVictorSafeLotUnits = (
  category: string,
  sellPricePerKg = 0.15,
  unitWeightGrams?: number
): number => {
  if (category === "caco") return 1;
  const effectiveSellKg = sellPricePerKg > 0 ? sellPricePerKg : 0.15;
  const grams =
    unitWeightGrams && unitWeightGrams > 0
      ? unitWeightGrams
      : DEFAULT_CATEGORY_WEIGHT_GRAMS[category] || 350;

  const buyTargetPerKg = getExactGlassBuyRatePerKg(effectiveSellKg);
  const targetLotGrams = (0.50 / buyTargetPerKg) * 1000;
  return Math.max(1, Math.round(targetLotGrams / grams));
};

// Preço unitário exato por garrafa calculado diretamente pelo peso real em gramas × tarifa/kg do portão
export const getExactGlassUnitBuyPrice = (
  category: string,
  defaultUnitCost?: number,
  sellPricePerKg = 0.15,
  unitWeightGrams?: number
): number => {
  const effectiveSellKg = sellPricePerKg > 0 ? sellPricePerKg : 0.15;
  if (category === "caco") {
    const weightKg = (unitWeightGrams && unitWeightGrams > 0 ? unitWeightGrams : 5000) / 1000;
    const isDefault150Tier = effectiveSellKg >= 0.145 && effectiveSellKg <= 0.155;
    if (isDefault150Tier && defaultUnitCost && defaultUnitCost > 0) {
      return defaultUnitCost;
    }
    return Math.max(0.05, roundCurrencyBrl(weightKg * getExactGlassBuyRatePerKg(effectiveSellKg)));
  }

  const grams =
    unitWeightGrams && unitWeightGrams > 0
      ? unitWeightGrams
      : DEFAULT_CATEGORY_WEIGHT_GRAMS[category] || 350;
  return (grams / 1000) * getExactGlassBuyRatePerKg(effectiveSellKg);
};

// Cálculo EXATO de custo por peso real (100% proporcional em kg/gramas sem distorção de lote)
export const calculateGlassBuyCost = (
  category: string,
  quantity: number,
  defaultUnitCost?: number,
  sellPricePerKg = 0.15,
  unitWeightGrams?: number
): number => {
  if (quantity <= 0) return 0;
  const unitPrice = getExactGlassUnitBuyPrice(category, defaultUnitCost, sellPricePerKg, unitWeightGrams);
  return roundCurrencyBrl(quantity * unitPrice);
};

// Rótulo explicativo claro em centavos, tarifa por kg e peso real para cada garrafa
export const getBottleCentavosLabel = (
  category: string,
  defaultUnitCost?: number,
  sellPricePerKg = 0.15,
  unitWeightGrams?: number
): string => {
  const effectiveSellKg = sellPricePerKg > 0 ? sellPricePerKg : 0.15;
  const buyRatePerKg = getExactGlassBuyRatePerKg(effectiveSellKg);
  if (category === "caco") {
    const kg = (unitWeightGrams && unitWeightGrams > 0 ? unitWeightGrams : 5000) / 1000;
    const unitCost = calculateGlassBuyCost("caco", 1, defaultUnitCost, effectiveSellKg, unitWeightGrams);
    return `~${kg.toFixed(0)}kg = R$ ${unitCost.toFixed(2)} por un (R$ ${buyRatePerKg.toFixed(3).replace(".", ",")}/kg)`;
  }

  const grams =
    unitWeightGrams && unitWeightGrams > 0
      ? unitWeightGrams
      : DEFAULT_CATEGORY_WEIGHT_GRAMS[category] || 350;
  const lotUnits = getVictorSafeLotUnits(category, effectiveSellKg, grams);
  const unitCents = (getExactGlassUnitBuyPrice(category, defaultUnitCost, effectiveSellKg, grams) * 100).toFixed(2).replace(".", ",");
  const itemLabel = category === "pote" ? "pote" : "garrafa";

  return `${unitCents}¢/${itemLabel} • R$ ${buyRatePerKg.toFixed(3).replace(".", ",")}/kg (${grams}g/un • ~${lotUnits} un ≈ R$ 0,50)`;
};

function getGlassTicketMathSummary(ticket: CompletedPurchaseTicket, fallbackSellTon = 150) {
  const sellPerTon = Number(ticket.sellPricePerTonUsed) > 0 ? Number(ticket.sellPricePerTonUsed) : fallbackSellTon;
  const sellPerKg = sellPerTon / 1000;
  const buyPerKg = getExactGlassBuyRatePerKg(sellPerKg);
  const itemsSum = roundCurrencyBrl(
    (ticket.items || []).reduce((s, it) => s + roundCurrencyBrl(Number(it.costPaid) || 0), 0)
  );
  const weightKg = roundWeightKg(Number(ticket.totalWeightKg) || 0);
  const plantGrossValue = roundCurrencyBrl(
    Number(ticket.expectedPlantRevenue) > 0 ? Number(ticket.expectedPlantRevenue) : weightKg * sellPerKg
  );
  const bonus = roundCurrencyBrl(Number(ticket.bonusAmount) || 0);
  const discount = roundCurrencyBrl(Number(ticket.discountAmount) || 0);
  const netPayable = ticket.isFounder ? 0 : roundCurrencyBrl(Number(ticket.totalPaid) || Math.max(0, itemsSum + bonus - discount));
  const companyMarginValue = roundCurrencyBrl(
    ticket.isFounder ? plantGrossValue : Math.max(0, plantGrossValue - netPayable)
  );
  return {
    sellPerTon,
    sellPerKg,
    buyPerKg,
    itemsSum,
    weightKg,
    plantGrossValue,
    netPayable,
    companyMarginValue
  };
}

// Som sonoro de bip do scanner
const playScannerBeep = (freq = 1900, duration = 0.08) => {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([40, 20, 40]);
    }
  } catch {}
};

// Materiais iniciais de outros ferro velhos (100% separados do pátio de vidros e sem preços definidos inicialmente!)
const INITIAL_OTHER_SCRAP_MATERIALS: OtherScrapMaterial[] = [
  { id: "scrap_pet", name: "PET (Garrafas PET)", emoji: "🧴", categoryGroup: "plasticos", stockKg: 0, stockUnits: 0, buyPricePerKg: 0, notes: "PET cristal, verde, óleo ou bandeja limpa" },
  { id: "scrap_plastico_duro", name: "Plásticos Duros (PEAD / PP)", emoji: "🪣", categoryGroup: "plasticos", stockKg: 0, stockUnits: 0, buyPricePerKg: 0, notes: "Baldes, bacias, potes de doce/margarina, galões e tampas" },
  { id: "scrap_alto_impacto", name: "Plásticos Alto Impacto (PS / PSAI)", emoji: "🥛", categoryGroup: "plasticos", stockKg: 0, stockUnits: 0, buyPricePerKg: 0, notes: "Potinho de iogurte/Danone, copo descartável, forro de geladeira (racha ao dobrar)" },
  { id: "scrap_latinhas", name: "Latinhas de Alumínio", emoji: "🥤", categoryGroup: "metais", stockKg: 0, stockUnits: 0, buyPricePerKg: 0, notes: "Latinhas de cerveja e refrigerante" },
  { id: "scrap_aluminio", name: "Alumínio Grosso / Panelas / Perfil", emoji: "🍳", categoryGroup: "metais", stockKg: 0, stockUnits: 0, buyPricePerKg: 0, notes: "Panelas, chapas, perfis e peças de alumínio" },
  { id: "scrap_ferro", name: "Ferro & Sucata Pesada", emoji: "🔩", categoryGroup: "metais", stockKg: 0, stockUnits: 0, buyPricePerKg: 0, notes: "Ferro batido, chaparia e ferragens" },
  { id: "scrap_cobre", name: "Cobre (Mel / Misto / Fios)", emoji: "🪙", categoryGroup: "metais", stockKg: 0, stockUnits: 0, buyPricePerKg: 0, notes: "Fio descascado, encapado ou tubulação" },
  { id: "scrap_eletronicos", name: "Eletrônicos (Celulares, Notebooks, PC)", emoji: "💻", categoryGroup: "eletronicos", stockKg: 0, stockUnits: 0, trackUnits: true, buyPricePerKg: 0, notes: "Celulares, notebooks, placas, fontes e gabinetes" },
  { id: "scrap_tvs", name: "TVs (Tubo, LED, LCD, Smart)", emoji: "📺", categoryGroup: "eletronicos", stockKg: 0, stockUnits: 0, trackUnits: true, buyPricePerKg: 0, notes: "Televisores inteiros ou desmontados" },
  { id: "scrap_eletrodomesticos", name: "Eletrodomésticos", emoji: "🧺", categoryGroup: "eletronicos", stockKg: 0, stockUnits: 0, trackUnits: true, buyPricePerKg: 0, notes: "Geladeira, fogão, máquina de lavar, micro-ondas" },
  { id: "scrap_papeis_midias", name: "Papéis, CDs, DVDs e Livros", emoji: "📚", categoryGroup: "papeis", stockKg: 0, stockUnits: 0, buyPricePerKg: 0, notes: "Papel branco/misto, livros, cadernos, CDs e DVDs" },
  { id: "scrap_papelao", name: "Papelão (Caixas & Fardos)", emoji: "📦", categoryGroup: "papeis", stockKg: 0, stockUnits: 0, buyPricePerKg: 0, notes: "Caixas onduladas e fardos de papelão" },
  { id: "scrap_oleo", name: "Óleo de Cozinha Usado (Litro)", emoji: "🛢️", categoryGroup: "outros", unitType: "L", stockKg: 0, stockUnits: 0, buyPricePerKg: 0, notes: "Óleo de fritura usado medido em litros (L) — garrafas 900ml/1L/2L ou galões" }
];

const SCRAP_GROUP_META: Record<ScrapCategoryGroup, { label: string; badge: string }> = {
  plasticos: { label: "🧴 Plásticos", badge: "Plásticos" },
  metais: { label: "🔩 Metais", badge: "Metais" },
  eletronicos: { label: "📺 Eletrônicos & Eletro", badge: "Eletrônicos & Eletro" },
  papeis: { label: "📦 Papéis & Papelão", badge: "Papéis & Papelão" },
  outros: { label: "🧩 Outros", badge: "Outros" }
};

function mergeScrapMaterialsWithDefaults(
  rawList: any,
  resetLegacyDummyPrices = false
): OtherScrapMaterial[] {
  const savedArr: any[] = Array.isArray(rawList) ? rawList : [];
  const savedById = new Map<string, any>();
  savedArr.forEach((item) => {
    if (item && typeof item.id === "string") {
      savedById.set(item.id, item);
    }
  });

  const legacyPricesById: Record<string, number> = {
    scrap_aluminio: 5.5,
    scrap_ferro: 0.7,
    scrap_papelao: 0.4,
    scrap_cobre: 35.0
  };

  const mergedDefaults: OtherScrapMaterial[] = INITIAL_OTHER_SCRAP_MATERIALS.map((def) => {
    const existing = savedById.get(def.id);
    if (!existing) return { ...def };

    const stockKg = Math.max(0, Number(existing.stockKg) || 0);
    const stockUnits = Math.max(0, Math.round(Number(existing.stockUnits) || 0));
    let buyPricePerKg = Math.max(0, Number(existing.buyPricePerKg) || 0);
    if (
      resetLegacyDummyPrices &&
      stockKg === 0 &&
      stockUnits === 0 &&
      legacyPricesById[def.id] !== undefined &&
      Math.abs(buyPricePerKg - legacyPricesById[def.id]) < 0.001
    ) {
      buyPricePerKg = 0;
    }

    let resolvedName = typeof existing.name === "string" && existing.name.trim() ? existing.name : def.name;
    let resolvedNotes = typeof existing.notes === "string" && existing.notes.trim() ? existing.notes : def.notes;
    if (def.id === "scrap_papelao" && resolvedName === "Papelão & Plástico Limpo") {
      resolvedName = def.name;
      resolvedNotes = def.notes;
    }
    if (def.id === "scrap_aluminio" && resolvedName === "Alumínio & Latinhas") {
      resolvedName = def.name;
      resolvedNotes = def.notes;
    }

    return {
      ...def,
      name: resolvedName,
      emoji: typeof existing.emoji === "string" && existing.emoji.trim() ? existing.emoji : def.emoji,
      categoryGroup: existing.categoryGroup || def.categoryGroup,
      unitType: (existing.unitType as ScrapUnitType) || def.unitType,
      stockKg,
      stockUnits,
      trackUnits: existing.trackUnits ?? def.trackUnits,
      buyPricePerKg,
      sellPricePerKg: Math.max(0, Number(existing.sellPricePerKg) || 0),
      notes: resolvedNotes
    };
  });

  const defaultIds = new Set(INITIAL_OTHER_SCRAP_MATERIALS.map((d) => d.id));
  const customSaved: OtherScrapMaterial[] = savedArr
    .filter((item) => item && typeof item.id === "string" && !defaultIds.has(item.id))
    .map((item) => ({
      id: item.id,
      name: String(item.name || "Material Personalizado"),
      emoji: String(item.emoji || "♻️"),
      categoryGroup: (item.categoryGroup as ScrapCategoryGroup) || "outros",
      unitType: resolveScrapMaterialUnit(item),
      stockKg: Math.max(0, Number(item.stockKg) || 0),
      stockUnits: Math.max(0, Math.round(Number(item.stockUnits) || 0)),
      trackUnits: Boolean(item.trackUnits),
      buyPricePerKg: Math.max(0, Number(item.buyPricePerKg) || 0),
      sellPricePerKg: Math.max(0, Number(item.sellPricePerKg) || 0),
      notes: typeof item.notes === "string" ? item.notes : "",
      isCustom: true
    }));

  return [...mergedDefaults, ...customSaved];
}

function resolveCleanPaymentMethodTag(
  rawMethodLabel?: string,
  paymentMethod?: string,
  cashAmt?: number,
  pixAmt?: number
): string {
  if (
    ((cashAmt || 0) > 0 && (pixAmt || 0) > 0) ||
    paymentMethod === "dinheiro_e_pix" ||
    (/dinheiro/i.test(String(rawMethodLabel || "")) && /\bpix\b/i.test(String(rawMethodLabel || "")))
  ) {
    return "DINHEIRO + PIX";
  }
  const cleanRaw = String(rawMethodLabel || "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, "")
    .trim();
  if (paymentMethod === "pix" || /\bpix\b/i.test(cleanRaw)) {
    return "PIX";
  }
  if (paymentMethod === "dinheiro" || /dinheiro|m[aã]os/i.test(cleanRaw)) {
    return "DINHEIRO";
  }
  if (paymentMethod === "bolsa_familia" || /bolsa/i.test(cleanRaw)) {
    return "BOLSA FAMÍLIA";
  }
  if (paymentMethod === "caminhao_victor" || /usina|tonelada|caminh/i.test(cleanRaw)) {
    return "CARGA USINA";
  }
  if (cleanRaw && !/^na\s*hora$/i.test(cleanRaw)) {
    return maskBuyerPrivacyText(cleanRaw).toUpperCase();
  }
  return "DINHEIRO";
}

// Construtor de HTML térmico (58mm / 80mm / A4) para Comprovante de Compra no Portão
function buildGlassPurchaseThermalHtml(ticket: CompletedPurchaseTicket, config: PrinterConfig, yardCurrentKg: number, yardGoalKg: number): string {
  const is58mm = config.printerType === "58mm";
  const isA4 = config.printerType === "A4";
  const printableWidth = is58mm ? "48mm" : isA4 ? "100%" : "72mm";
  const maxContainerWidth = is58mm ? "48mm" : isA4 ? "760px" : "72mm";
  const pageSize = is58mm ? "58mm auto" : isA4 ? "A4 portrait" : "80mm auto";
  const fontBasePx = config.fontSize === "pequena" ? (is58mm ? 9.5 : 10.5) : config.fontSize === "grande" ? (is58mm ? 12 : 13.5) : (is58mm ? 10.5 : 11.5);
  const fontHeaderPx = fontBasePx + 2;
  const fontSmallPx = fontBasePx - 1.5;

  const prof = loadCompanyProfile();
  const storeTitle = config.storeName?.trim() || prof.name?.trim() || "PÁTIO & RECICLAGEM";
  const storeCnpj = config.storeCnpjCpf?.trim() || prof.cnpjCpf?.trim() || "";
  const paidNowAmt = ticket.isFounder
    ? 0
    : typeof ticket.paidNowAmount === "number"
    ? roundCurrencyBrl(ticket.paidNowAmount)
    : ticket.paymentStatus === "pago_na_hora"
    ? roundCurrencyBrl(ticket.totalPaid || 0)
    : 0;
  const totalBuyAmt = ticket.isFounder ? getTicketEffectiveMonetaryValue(ticket) : roundCurrencyBrl(ticket.totalPaid || 0);
  const remainingAmt = ticket.isFounder ? 0 : Math.max(0, roundCurrencyBrl(totalBuyAmt - paidNowAmt));
  const isPartial = !ticket.isFounder && paidNowAmt > 0 && remainingAmt > 0;
  const paidMethodTag = resolveCleanPaymentMethodTag(ticket.paidNowMethodLabel);
  const statusLabel =
    String(ticket.paymentStatus || "").startsWith("coleta_propria")
      ? "COLETA PRÓPRIA (100% EMPRESA)"
      : isPartial
      ? `ENTRADA R$ ${paidNowAmt.toFixed(2).replace(".", ",")} (${paidMethodTag}) • FALTA R$ ${remainingAmt.toFixed(2).replace(".", ",")}`
      : ticket.paymentStatus === "pago_na_hora"
      ? `PAGO EM ${paidMethodTag} (GARANTIA DE PAGAMENTO)`
      : "CADERNINHO (FALTA PAGAR)";

  const rowsHtml = ticket.items
    .map((it) => {
      const unitLabel = resolveScrapMaterialUnit(it);
      const qtyFormatted = formatWeightKgDetailed(it.totalWeightKg);
      return `
      <tr>
        <td colspan="3" style="padding-top:3px;font-weight:900;font-size:${fontBasePx}px;">
          ${it.name.toUpperCase()}${it.volumeMl > 0 ? ` (${it.volumeMl}ml)` : ""}
        </td>
      </tr>
      <tr style="border-bottom:1px dotted #444;">
        <td style="padding-bottom:4px;font-size:${fontSmallPx}px;">
          ${it.volumeMl > 0 ? `${it.quantity} un × ${it.unitWeightGrams}g = ` : unitLabel === "L" ? "Volume Líquido: " : "Peso Líquido: "}${qtyFormatted} ${unitLabel}
        </td>
        <td></td>
        <td style="padding-bottom:4px;text-align:right;font-weight:900;font-family:monospace;">
          R$ ${it.costPaid.toFixed(2).replace(".", ",")}
        </td>
      </tr>
    `;
    })
    .join("");

  return `
    <!DOCTYPE html>
    <html lang="pt-BR">
      <head>
        <meta charset="utf-8" />
        <title>Comprovante Compra - ${ticket.id}</title>
        <style>
          @page { size: ${pageSize}; margin: 0mm; }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
            color: #000 !important;
            font-family: 'Courier New', Courier, monospace;
            font-size: ${fontBasePx}px;
            width: ${printableWidth};
            max-width: ${maxContainerWidth};
            margin-left: auto !important;
            margin-right: auto !important;
          }
        </style>
      </head>
      <body>
        <div style="padding:4px 2px;">
          ${
            ticket.isCancelled
              ? `<div style="border:2px solid #000;background:#000;color:#fff;text-align:center;font-weight:900;font-size:${fontHeaderPx}px;padding:4px;margin-bottom:6px;">
                  *** COMPRA CANCELADA / ESTORNADA ***
                  ${ticket.cancelledAt ? `<div style="font-size:${fontSmallPx}px;font-weight:700;margin-top:2px;">EM: ${ticket.cancelledAt}</div>` : ""}
                  ${ticket.cancelReason ? `<div style="font-size:${fontSmallPx}px;font-weight:700;">MOTIVO: ${ticket.cancelReason.toUpperCase()}</div>` : ""}
                </div>`
              : ""
          }
          <div style="text-align:center;margin-bottom:4px;">
            <div style="font-size:${fontHeaderPx}px;font-weight:900;text-transform:uppercase;">${storeTitle}</div>
            ${storeCnpj ? `<div style="font-size:${fontSmallPx}px;">CNPJ/CPF: ${storeCnpj}</div>` : ""}
            <div style="font-size:${fontSmallPx}px;font-weight:900;margin-top:3px;border:1px solid #000;padding:2px;">
              ${
                !ticket.isFounder && (ticket.paymentStatus === "pago_na_hora" || isPartial)
                  ? "COMPROVANTE / GARANTIA DE PAGAMENTO"
                  : ticket.isScrapPurchase
                  ? "RECIBO - FERRO VELHO & RECICLAGEM"
                  : "COMPROVANTE DE COMPRA - GARRAFAS / VIDROS"
              }
            </div>
          </div>
          <div style="border-top:1px dashed #000;border-bottom:1px dashed #000;padding:4px 0;margin:4px 0;font-size:${fontSmallPx}px;">
            <div>DATA: ${ticket.timestamp}</div>
            <div>TICKET: ${ticket.id.slice(-8).toUpperCase()}</div>
            <div style="font-weight:900;">COLABORADOR: ${ticket.collectorName.toUpperCase()}</div>
            <div style="font-weight:900;">STATUS: ${ticket.isCancelled ? "CANCELADA / ESTORNADA" : statusLabel}</div>
            ${
              !ticket.isFounder && paidNowAmt > 0
                ? `<div style="font-weight:900;">MEIO PAGTO: ${paidMethodTag} • PAGO: R$ ${paidNowAmt.toFixed(2).replace(".", ",")}</div>`
                : !ticket.isFounder
                ? `<div style="font-weight:900;">PAGO NA HORA: R$ 0,00 (NO CADERNINHO)</div>`
                : ""
            }
            ${
              isPartial && ticket.remainingMethodLabel
                ? `<div style="font-weight:900;">RESTANTE VIA: ${ticket.remainingMethodLabel.toUpperCase()}</div>`
                : ""
            }
            ${(() => {
              if (ticket.isScrapPurchase) {
                return `<div>MODALIDADE: FERRO VELHO &amp; RECICLAGEM</div>`;
              }
              const m = getGlassTicketMathSummary(ticket);
              if (ticket.isFounder) {
                return `
                  <div>TARIFA PORTÃO (62%): R$ ${m.buyPerKg.toFixed(3).replace(".", ",")}/kg</div>
                  <div>COTAÇÃO USINA (100%): R$ ${m.sellPerTon}/t (R$ ${m.sellPerKg.toFixed(2).replace(".", ",")}/kg)</div>
                `;
              }
              return `<div>TARIFA COMPRA PORTÃO: R$ ${m.buyPerKg.toFixed(3).replace(".", ",")}/kg</div>`;
            })()}
            ${
              !ticket.isFounder && ticket.paymentStatus === "pendente_caderninho" && ticket.agreedPaymentDateSnapshot
                ? `<div style="font-weight:900;border:1px solid #000;padding:2px 4px;margin-top:3px;">PREVISÃO PAGTO: ${ticket.agreedPaymentDateSnapshot.toUpperCase()}</div>`
                : ""
            }
          </div>
          <table style="width:100%;border-collapse:collapse;margin:4px 0;">
            <thead>
              <tr style="border-bottom:1px dashed #000;font-size:${fontSmallPx}px;font-weight:900;">
                <th style="text-align:left;">MATERIAL / PESO</th>
                <th></th>
                <th style="text-align:right;">VALOR</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <div style="border-top:1px dashed #000;padding-top:4px;margin-top:4px;font-size:${fontBasePx}px;">
            ${
              !ticket.isScrapPurchase && ticket.totalBottles > 0
                ? `<div style="display:flex;justify-content:space-between;font-weight:900;">
                    <span>QTD TOTAL GARRAFAS:</span>
                    <span>${ticket.totalBottles} un</span>
                  </div>`
                : ""
            }
            ${(() => {
              const { kgTotal, litersTotal } = splitTicketKgAndLiters(ticket.items, ticket.totalWeightKg);
              let html = "";
              if (kgTotal > 0 || litersTotal === 0) {
                html += `<div style="display:flex;justify-content:space-between;font-weight:900;">
                  <span>${ticket.isScrapPurchase ? "PESO TOTAL COMPRADO:" : "PESO SOMADO PÁTIO:"}</span>
                  <span>+${formatWeightKgDetailed(kgTotal)} kg</span>
                </div>`;
              }
              if (litersTotal > 0) {
                html += `<div style="display:flex;justify-content:space-between;font-weight:900;">
                  <span>TOTAL ÓLEO (L):</span>
                  <span>+${formatWeightKgDetailed(litersTotal)} L</span>
                </div>`;
              }
              return html;
            })()}
            ${
              typeof ticket.subtotalAmount === "number" && ((ticket.bonusAmount || 0) > 0 || (ticket.discountAmount || 0) > 0)
                ? `<div style="display:flex;justify-content:space-between;font-size:${fontSmallPx}px;margin-top:2px;">
                    <span>SUBTOTAL MATERIAIS:</span>
                    <span>R$ ${ticket.subtotalAmount.toFixed(2).replace(".", ",")}</span>
                  </div>`
                : ""
            }
            ${
              (ticket.bonusAmount || 0) > 0
                ? `<div style="display:flex;justify-content:space-between;font-size:${fontSmallPx}px;font-weight:900;">
                    <span>(+) ACRÉSCIMO${ticket.bonusReason ? ` (${ticket.bonusReason.toUpperCase()})` : ""}:</span>
                    <span>+R$ ${(ticket.bonusAmount || 0).toFixed(2).replace(".", ",")}</span>
                  </div>`
                : ""
            }
            ${
              (ticket.discountAmount || 0) > 0
                ? `<div style="display:flex;justify-content:space-between;font-size:${fontSmallPx}px;font-weight:900;">
                    <span>(-) DESCONTO / VALE${ticket.discountReason ? ` (${ticket.discountReason.toUpperCase()})` : ""}:</span>
                    <span>-R$ ${(ticket.discountAmount || 0).toFixed(2).replace(".", ",")}</span>
                  </div>`
                : ""
            }
            ${(() => {
              if (!ticket.isFounder) return "";
              const m = getGlassTicketMathSummary(ticket);
              return `
                <div style="display:flex;justify-content:space-between;font-size:${fontSmallPx}px;font-weight:900;margin-top:2px;">
                  <span>ECONOMIA PORTÃO (${ticket.isScrapPurchase ? "COMPRA" : "62%"}):</span>
                  <span>R$ ${m.itemsSum.toFixed(2).replace(".", ",")}</span>
                </div>
                ${
                  !ticket.isScrapPurchase
                    ? `<div style="display:flex;justify-content:space-between;font-size:${fontSmallPx}px;font-weight:900;">
                        <span>VALOR BRUTO USINA (100%):</span>
                        <span>R$ ${m.plantGrossValue.toFixed(2).replace(".", ",")}</span>
                      </div>`
                    : ""
                }
              `;
            })()}
            <div style="display:flex;justify-content:space-between;font-size:${fontHeaderPx}px;font-weight:900;border-top:1px solid #000;border-bottom:1px solid #000;padding:3px 0;margin:4px 0;${ticket.isCancelled ? "text-decoration:line-through;" : ""}">
              <span>${ticket.isFounder ? "VALOR COLETA PRÓPRIA:" : "TOTAL DA COMPRA:"}</span>
              <span>R$ ${totalBuyAmt.toFixed(2).replace(".", ",")}</span>
            </div>
            ${
              !ticket.isFounder
                ? `<div style="display:flex;justify-content:space-between;font-size:${fontHeaderPx}px;font-weight:900;padding:2px 0;">
                    <span>${paidNowAmt > 0 ? `PAGO (${paidMethodTag}):` : "PAGO AGORA:"}</span>
                    <span>R$ ${paidNowAmt.toFixed(2).replace(".", ",")}</span>
                  </div>
                  <div style="display:flex;justify-content:space-between;font-size:${fontBasePx}px;font-weight:900;border-bottom:1px solid #000;padding-bottom:3px;margin-bottom:3px;">
                    <span>${remainingAmt > 0 ? "FALTA PAGAR:" : "FALTA PAGAR (QUITADO):"}</span>
                    <span>R$ ${remainingAmt.toFixed(2).replace(".", ",")}</span>
                  </div>`
                : ""
            }
            ${
              ticket.isScrapPurchase
                ? ""
                : `<div style="font-size:${fontSmallPx}px;text-align:center;">
                    PÁTIO ATUAL: ${formatWeightKgDetailed(yardCurrentKg)} kg / ${yardGoalKg.toLocaleString("pt-BR")} kg
                  </div>`
            }
          </div>
          <div style="text-align:center;margin-top:8px;border-top:1px dashed #000;padding-top:4px;font-size:${fontSmallPx}px;">
            <div style="font-weight:900;">${storeTitle}</div>
            <div>${
              ticket.isCancelled
                ? "DOCUMENTO SEM VALOR FISCAL - ESTORNADO"
                : !ticket.isFounder && paidNowAmt > 0
                ? `GARANTIA DE PAGAMENTO • PAGO EM ${paidMethodTag}: R$ ${paidNowAmt.toFixed(2).replace(".", ",")}`
                : "Obrigado pela parceria na reciclagem!"
            }</div>
          </div>
          <div style="height:${(config.feedLines || 4) * 9}px;"></div>
        </div>
      </body>
    </html>
  `;
}

export interface PdvSyncedFinancialEvent {
  id: string;
  type: "entrada" | "saida";
  amount: number;
  description: string;
  paymentMethod: "dinheiro" | "pix" | "cartao_debito" | "cartao_credito";
  category: "venda" | "despesa" | "suprimento" | "sangria" | "troco" | "outros";
  clientName?: string;
  items?: { name: string; price: number; quantity: number; unit?: string }[];
}

interface Props {
  db?: any;
  userId?: string;
  sellPricePerTon?: number; // Preço pago pela usina (ex: R$ 150/ton = R$ 0,15/kg)
  onSetSellPricePerTon?: (price: number) => void;
  buyerName?: string;
  initialActiveTab?: "compra_rapida" | "carrinho" | "caderninho" | "estoque" | "cargas" | "guia_plasticos" | "relatorios";
  initialYardControlFilter?: "vidro" | "outros";
  onAddItemsToYardStock?: (itemsToAdd: { name: string; quantity: number; weightKg: number; costPaid: number }[]) => void;
  onYardSummaryChange?: (summary: GlassYardSummary) => void;
  onSyncFinancialEventToPDV?: (event: PdvSyncedFinancialEvent) => void;
  onCancelSyncedFinancialEventFromPDV?: (eventId: string, reason?: string) => void;
  showNotification?: (msg: string, type: "success" | "error" | "info" | "warning") => void;
}

export function GlassBarcodeScannerCart({
  db,
  userId,
  sellPricePerTon = 150,
  onSetSellPricePerTon,
  buyerName = "Usina Parceira de Vidros (Carga Fechada)",
  initialActiveTab,
  initialYardControlFilter,
  onAddItemsToYardStock,
  onYardSummaryChange,
  onSyncFinancialEventToPDV,
  onCancelSyncedFinancialEventFromPDV,
  showNotification
}: Props) {
  const [internalSellPricePerTon, setInternalSellPricePerTon] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem("pdv_dw_sell_price_per_ton"));
      if (Number.isFinite(saved) && saved >= 50) return saved;
    } catch {}
    return sellPricePerTon || 150;
  });
  const activeSellPricePerTon = onSetSellPricePerTon ? sellPricePerTon : internalSellPricePerTon;
  const activeSetSellPricePerTon = onSetSellPricePerTon || setInternalSellPricePerTon;
  const sellPricePerKg = activeSellPricePerTon > 0 ? activeSellPricePerTon / 1000 : 0.15;

  // Catálogo com Nomes, ML, Códigos (1 a 5) e Pesos
  const [catalog, setCatalog] = useState<CatalogBottleItem[]>(() => {
    try {
      const isCleaned = localStorage.getItem("pdv_dw_glass_zero_clean_v10");
      if (!isCleaned) {
        localStorage.setItem("pdv_dw_glass_zero_clean_v10", "true");
        localStorage.removeItem("pdv_dw_glass_catalog_v10");
        localStorage.removeItem("pdv_dw_glass_catalog_v4");
        localStorage.removeItem("pdv_dw_glass_catalog_v3");
        return DEFAULT_BOTTLE_CATALOG.map((b) => ({
          ...b,
          stockUnits: 0,
          additionalBarcodes: Array.isArray(b.additionalBarcodes) ? b.additionalBarcodes : []
        }));
      }
      const stored = localStorage.getItem("pdv_dw_glass_catalog_v10") || localStorage.getItem("pdv_dw_glass_catalog_v4") || localStorage.getItem("pdv_dw_glass_catalog_v3");
      if (stored) {
        const parsed: CatalogBottleItem[] = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const existingIds = new Set(parsed.map((p) => p.id));
          const usedCodes = new Set<string>();
          parsed.forEach((p) => {
            if (p.barcode) usedCodes.add(p.barcode.trim());
            (p.additionalBarcodes || []).forEach((c) => {
              if (c) usedCodes.add(c.trim());
            });
          });
          const missing = DEFAULT_BOTTLE_CATALOG.filter((d) => !existingIds.has(d.id));
          const merged = parsed.map((p) => {
            let item = { ...p };
            const defMatch = DEFAULT_BOTTLE_CATALOG.find((d) => d.id === item.id);
            if (item.id === "bottle_heineken_330" && (item.unitWeightGrams === 185 || !item.unitWeightGrams)) {
              item.unitWeightGrams = 182;
              item.unitWeightKg = 0.182;
            }
            if (item.id === "bottle_cerveja_600") {
              item.name = item.name.includes("Retornável") ? "Cerveja 600ml Tradicional (Vidro Âmbar)" : item.name;
              item.buyPricePerUnit = 0.50 / 12;
              item.quickPresets = [2, 6, 12, 24, 50];
            }
            if (item.id === "bottle_litrao_1000") {
              item.name = item.name.includes("Retornável") || item.name.includes("Sucata") ? "Garrafão Litrão 1 Litro (Vidro)" : item.name;
              item.buyPricePerUnit = 0.50 / 8;
              item.quickPresets = [2, 4, 8, 16, 24];
            }
            // Preenche código padrão caso garrafa do catálogo padrão estivesse "Sem código"
            if ((!item.barcode || !item.barcode.trim()) && defMatch?.barcode && !usedCodes.has(defMatch.barcode)) {
              item.barcode = defMatch.barcode;
              usedCodes.add(defMatch.barcode);
            }
            delete item.returnableSellPrice;
            if (item.warningAlert && (item.warningAlert.includes("bar") || item.warningAlert.includes("casco"))) {
              delete item.warningAlert;
            }
            return {
              ...item,
              additionalBarcodes: Array.isArray(item.additionalBarcodes) ? item.additionalBarcodes : []
            };
          });
          return normalizeGlassCatalogList([
            ...merged,
            ...missing.map((m) => ({ ...m, additionalBarcodes: m.additionalBarcodes || [] }))
          ]);
        }
      }
    } catch {}
    return normalizeGlassCatalogList(
      DEFAULT_BOTTLE_CATALOG.map((b) => ({
        ...b,
        stockUnits: 0,
        additionalBarcodes: Array.isArray(b.additionalBarcodes) ? b.additionalBarcodes : []
      }))
    );
  });

  const catalogRef = useRef<CatalogBottleItem[]>(catalog);
  catalogRef.current = catalog;

  const commitCatalogUpdate = (
    updater: CatalogBottleItem[] | ((prev: CatalogBottleItem[]) => CatalogBottleItem[]),
    extraEvents: string[] = []
  ): CatalogBottleItem[] => {
    const base = catalogRef.current;
    const rawNext = typeof updater === "function" ? updater(base) : updater;
    const normalized = normalizeGlassCatalogList(rawNext);
    catalogRef.current = normalized;
    setCatalog(normalized);
    try {
      localStorage.setItem("pdv_dw_glass_zero_clean_v10", "true");
      localStorage.setItem("pdv_dw_glass_catalog_v10", JSON.stringify(normalized));
    } catch {}
    if (typeof window !== "undefined") {
      try {
        window.dispatchEvent(new CustomEvent("dw_glass_catalog_updated", { detail: normalized }));
        window.dispatchEvent(new CustomEvent("dw_glass_yard_updated"));
        extraEvents.forEach((evName) => {
          window.dispatchEvent(new CustomEvent(evName));
        });
      } catch {}
    }
    return normalized;
  };

  // Meta configurável do pátio de vidros (padrão 3.000 kg = Caminhão do Victor)
  const [yardGoalKg, setYardGoalKg] = useState<number>(() => {
    try {
      const saved = localStorage.getItem("pdv_dw_yard_goal_kg");
      const n = Number(saved);
      return Number.isFinite(n) && n >= 100 ? n : 3000;
    } catch {
      return 3000;
    }
  });
  const [showGoalEditor, setShowGoalEditor] = useState<boolean>(false);
  const [goalInputDraft, setGoalInputDraft] = useState<string>(() => String(yardGoalKg));

  // Estoque separado de Outros Materiais do Ferro Velho (PET, Latinhas, Plásticos Duros, Ferro, Alumínio, Cobre, Eletrônicos, TVs, Eletrodomésticos, Papéis, Papelão)
  const [otherScrapMaterials, setOtherScrapMaterials] = useState<OtherScrapMaterial[]>(() => {
    try {
      const hasZeroPriceMigrated = localStorage.getItem("pdv_dw_other_scrap_v2_noprice_init") === "1";
      const saved = localStorage.getItem("pdv_dw_other_scrap_materials_v1");
      if (!hasZeroPriceMigrated) {
        localStorage.setItem("pdv_dw_other_scrap_v2_noprice_init", "1");
      }
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return mergeScrapMaterialsWithDefaults(parsed, !hasZeroPriceMigrated);
        }
      }
    } catch {}
    return INITIAL_OTHER_SCRAP_MATERIALS;
  });

  // Setor separado: "vidros" (Pátio de Vidros 3.000 kg / Victor) vs "reciclagem" (Centro de Reciclagem / Ferro Velho)
  const [activeSector, setActiveSector] = useState<"vidros" | "reciclagem">(() => {
    const saved = loadPersistedString("pdv_dw_yard_active_sector_v1", "");
    if (saved === "vidros" || saved === "reciclagem") return saved;
    return initialYardControlFilter === "outros" || initialActiveTab === "guia_plasticos" ? "reciclagem" : "vidros";
  });

  // Painel ativo no controle de materiais do Pátio ("vidro" vs "outros")
  const [yardControlFilter, setYardControlFilter] = useState<"vidro" | "outros">(() => {
    const saved = loadPersistedString("pdv_dw_yard_control_filter_v1", "");
    if (saved === "vidro" || saved === "outros") return saved;
    return initialYardControlFilter || (initialActiveTab === "guia_plasticos" ? "outros" : "vidro");
  });

  useEffect(() => {
    savePersistedString("pdv_dw_yard_active_sector_v1", activeSector);
  }, [activeSector]);

  useEffect(() => {
    savePersistedString("pdv_dw_yard_control_filter_v1", yardControlFilter);
  }, [yardControlFilter]);

  // Histórico de vendas/baixas realizadas do Centro de Reciclagem (Ferro Velho) para cálculo real de lucros
  const [scrapSalesHistory, setScrapSalesHistory] = useState<ScrapSaleRecord[]>(() => {
    try {
      const stored = localStorage.getItem("pdv_dw_scrap_sales_v1");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  // Integração automática com Caixa, Relatórios & BI do PDV
  const [syncToPdvCash, setSyncToPdvCash] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("pdv_dw_sync_to_pdv_cash_v1");
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_sync_to_pdv_cash_v1", syncToPdvCash ? "true" : "false");
    } catch {}
  }, [syncToPdvCash]);

  // Modal de venda / baixa de lote de Outros Materiais do Ferro Velho + Baixa do Dia da Carrocinha
  const [sellingScrapMaterial, setSellingScrapMaterial] = useState<OtherScrapMaterial | null>(null);
  const [scrapSaleKgDraft, setScrapSaleKgDraft] = useState<string>("");
  const [scrapSaleUnitsDraft, setScrapSaleUnitsDraft] = useState<string>("");
  const [scrapSaleTotalValueDraft, setScrapSaleTotalValueDraft] = useState<string>("");
  const [scrapSaleBuyerDraft, setScrapSaleBuyerDraft] = useState<string>("");
  const [scrapSaleMethod, setScrapSaleMethod] = useState<"dinheiro" | "pix" | "cartao_debito" | "cartao_credito">("pix");
  const [scrapSaleOriginType, setScrapSaleOriginType] = useState<"compra" | "coleta_propria">("compra");
  const [showCarrocinhaSaleModal, setShowCarrocinhaSaleModal] = useState<boolean>(false);

  // Rascunho persistido da Balança Digital & Cesta Multi-Materiais do Ferro Velho
  const savedScrapDraftRef = useRef<any>(undefined);
  if (savedScrapDraftRef.current === undefined) {
    savedScrapDraftRef.current = loadPersistedJson<any>("pdv_dw_scrap_draft_v1", null);
  }
  const initialScrapDraft = savedScrapDraftRef.current || {};

  // Estados da Balança Digital & Filtro de Outros Materiais do Ferro Velho
  const [scrapCategoryFilter, setScrapCategoryFilter] = useState<"todos" | ScrapCategoryGroup>("todos");
  const [scrapSearchQuery, setScrapSearchQuery] = useState<string>("");
  const [scaleSelectedMaterialId, setScaleSelectedMaterialId] = useState<string>(
    () => (typeof initialScrapDraft.scaleSelectedMaterialId === "string" && initialScrapDraft.scaleSelectedMaterialId) || "scrap_pet"
  );
  const [scaleUnitMode, setScaleUnitMode] = useState<"kg" | "g">("kg");
  const [scaleGrossInput, setScaleGrossInput] = useState<string>(
    () => (typeof initialScrapDraft.scaleGrossInput === "string" ? initialScrapDraft.scaleGrossInput : "")
  );
  const [savedFixedTareKg, setSavedFixedTareKg] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem("pdv_dw_saved_scale_tare_kg_v1"));
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch {
      return 0;
    }
  });
  const [scaleTareInput, setScaleTareInput] = useState<string>(() => {
    if (typeof initialScrapDraft.scaleTareInput === "string" && initialScrapDraft.scaleTareInput !== "") {
      return initialScrapDraft.scaleTareInput;
    }
    try {
      const v = Number(localStorage.getItem("pdv_dw_saved_scale_tare_kg_v1"));
      return Number.isFinite(v) && v > 0 ? String(v) : "";
    } catch {
      return "";
    }
  });
  const [scaleSubtractTare, setScaleSubtractTare] = useState<boolean>(() => {
    try {
      return localStorage.getItem("pdv_dw_scale_subtract_tare_v1") === "true";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_scale_subtract_tare_v1", scaleSubtractTare ? "true" : "false");
    } catch {}
  }, [scaleSubtractTare]);
  const [scaleUnitsInput, setScaleUnitsInput] = useState<string>(
    () => (typeof initialScrapDraft.scaleUnitsInput === "string" ? initialScrapDraft.scaleUnitsInput : "")
  );
  const [scalePricePerKgInput, setScalePricePerKgInput] = useState<string>(
    () => (typeof initialScrapDraft.scalePricePerKgInput === "string" ? initialScrapDraft.scalePricePerKgInput : "")
  );
  const [scaleSellPricePerKgInput, setScaleSellPricePerKgInput] = useState<string>(
    () => (typeof initialScrapDraft.scaleSellPricePerKgInput === "string" ? initialScrapDraft.scaleSellPricePerKgInput : "")
  );
  const [scaleSettlementMode, setScaleSettlementMode] = useState<
    "pago_dinheiro" | "pago_pix" | "parcial" | "caderninho" | "so_estoque"
  >(() => {
    const m = initialScrapDraft.scaleSettlementMode;
    return m === "pago_dinheiro" || m === "pago_pix" || m === "parcial" || m === "caderninho" || m === "so_estoque"
      ? m
      : "pago_dinheiro";
  });
  const [scrapPartialPaidInput, setScrapPartialPaidInput] = useState<string>("");
  const [scrapPartialNowMethod, setScrapPartialNowMethod] = useState<"dinheiro" | "pix">("dinheiro");
  const [scrapPartialRemainingPref, setScrapPartialRemainingPref] = useState<
    "pix_ou_dinheiro" | "pix" | "dinheiro" | "bolsa_familia" | "caminhao_victor"
  >("pix_ou_dinheiro");
  const [scrapPartialDueDate, setScrapPartialDueDate] = useState<string>("");
  const [scrapWeightDrafts, setScrapWeightDrafts] = useState<Record<string, string>>(
    () => (initialScrapDraft.scrapWeightDrafts && typeof initialScrapDraft.scrapWeightDrafts === "object" ? initialScrapDraft.scrapWeightDrafts : {})
  );
  const [cardPayMatId, setCardPayMatId] = useState<string | null>(null);
  const [cardPayKgDraft, setCardPayKgDraft] = useState<string>("");
  const [cardPayPriceDraft, setCardPayPriceDraft] = useState<string>("");
  const [cardPayCollabId, setCardPayCollabId] = useState<string>("");
  const [cardPayMethod, setCardPayMethod] = useState<"pago_dinheiro" | "pago_pix" | "caderninho">("pago_dinheiro");
  const [cardPayAddToStock, setCardPayAddToStock] = useState<boolean>(true);

  // Opção de nome no recibo (cadastrado | sem_nome | nome_avulso) + ajustes (acréscimo / desconto) + Cesta Multi-Materiais do Dia
  const [scrapCollabMode, setScrapCollabMode] = useState<"cadastrado" | "sem_nome" | "nome_avulso">(() => {
    const m = initialScrapDraft.scrapCollabMode;
    return m === "cadastrado" || m === "sem_nome" || m === "nome_avulso" ? m : "sem_nome";
  });
  const [scrapCustomCollabName, setScrapCustomCollabName] = useState<string>(
    () => (typeof initialScrapDraft.scrapCustomCollabName === "string" ? initialScrapDraft.scrapCustomCollabName : "")
  );
  const [scrapBasket, setScrapBasket] = useState<
    {
      id: string;
      materialId: string;
      materialName: string;
      emoji: string;
      unitLabel?: ScrapUnitType;
      weightKg: number;
      units: number;
      pricePerKg: number;
      sellPricePerKg?: number;
      addToStock: boolean;
    }[]
  >(() => (Array.isArray(initialScrapDraft.scrapBasket) ? initialScrapDraft.scrapBasket : []));
  const [scrapBasketWeightDrafts, setScrapBasketWeightDrafts] = useState<Record<string, string>>(
    () => (initialScrapDraft.scrapBasketWeightDrafts && typeof initialScrapDraft.scrapBasketWeightDrafts === "object" ? initialScrapDraft.scrapBasketWeightDrafts : {})
  );
  const [scrapBasketPriceDrafts, setScrapBasketPriceDrafts] = useState<Record<string, string>>(
    () => (initialScrapDraft.scrapBasketPriceDrafts && typeof initialScrapDraft.scrapBasketPriceDrafts === "object" ? initialScrapDraft.scrapBasketPriceDrafts : {})
  );
  const [scrapBasketBonusInput, setScrapBasketBonusInput] = useState<string>(
    () => (typeof initialScrapDraft.scrapBasketBonusInput === "string" ? initialScrapDraft.scrapBasketBonusInput : "")
  );
  const [scrapBasketBonusReason, setScrapBasketBonusReason] = useState<string>(
    () => (typeof initialScrapDraft.scrapBasketBonusReason === "string" ? initialScrapDraft.scrapBasketBonusReason : "")
  );
  const [scrapBasketDiscountInput, setScrapBasketDiscountInput] = useState<string>(
    () => (typeof initialScrapDraft.scrapBasketDiscountInput === "string" ? initialScrapDraft.scrapBasketDiscountInput : "")
  );
  const [scrapBasketDiscountReason, setScrapBasketDiscountReason] = useState<string>(
    () => (typeof initialScrapDraft.scrapBasketDiscountReason === "string" ? initialScrapDraft.scrapBasketDiscountReason : "")
  );
  const [scrapBasketQuickMatId, setScrapBasketQuickMatId] = useState<string>(
    () => (typeof initialScrapDraft.scrapBasketQuickMatId === "string" && initialScrapDraft.scrapBasketQuickMatId) || "scrap_pet"
  );
  const [scrapBasketQuickKg, setScrapBasketQuickKg] = useState<string>(
    () => (typeof initialScrapDraft.scrapBasketQuickKg === "string" ? initialScrapDraft.scrapBasketQuickKg : "")
  );
  const [scrapBasketQuickPrice, setScrapBasketQuickPrice] = useState<string>(
    () => (typeof initialScrapDraft.scrapBasketQuickPrice === "string" ? initialScrapDraft.scrapBasketQuickPrice : "")
  );
  const scrapBasketPanelRef = useRef<HTMLDivElement | null>(null);

  // Ferros Velhos compradores (preços diferenciados por material) + Ciclo do Caixa (Abertura / Fechamentos)
  const [scrapBuyers, setScrapBuyers] = useState<ScrapBuyerProfile[]>(() =>
    loadPersistedJson<ScrapBuyerProfile[]>("pdv_dw_scrap_buyers_v1", [])
  );
  const [cashCycleOpeningFloat, setCashCycleOpeningFloat] = useState<number>(() => {
    try {
      const n = Number(localStorage.getItem("pdv_dw_recycling_opening_float_v1"));
      return Number.isFinite(n) && n >= 0 ? n : 0;
    } catch {
      return 0;
    }
  });
  const [cashCycleStartedAtIso, setCashCycleStartedAtIso] = useState<string>(() =>
    loadPersistedString("pdv_dw_recycling_cycle_start_v1", "") || getDefaultCycleStartIso()
  );
  const [cashCycleClosings, setCashCycleClosings] = useState<RecyclingCashCycleClosure[]>(() =>
    loadPersistedJson<RecyclingCashCycleClosure[]>("pdv_dw_recycling_cash_closures_v1", [])
  );
  const [cashAdjustments, setCashAdjustments] = useState<RecyclingCashAdjustment[]>(() =>
    loadPersistedJson<RecyclingCashAdjustment[]>("pdv_dw_recycling_cash_adjustments_v1", [])
  );
  const [carrocinhaPreselectedBuyerId, setCarrocinhaPreselectedBuyerId] = useState<string | null>(null);

  const [scaleQueueReadings, setScaleQueueReadings] = useState<
    { id: string; grossKg: number; tareKg: number; netKg: number; label: string }[]
  >([]);
  const [serialConnected, setSerialConnected] = useState<boolean>(false);
  const [serialStatusMsg, setSerialStatusMsg] = useState<string | null>(null);
  const serialPortRef = useRef<any>(null);
  const serialReaderCancelRef = useRef<boolean>(false);
  const digitalScalePanelRef = useRef<HTMLDivElement | null>(null);

  // Estados de criação de novo material, edição opcional de preço compra/revenda e confirmações inline
  const [editingScrapPriceId, setEditingScrapPriceId] = useState<string | null>(null);
  const [editingScrapPriceDraft, setEditingScrapPriceDraft] = useState<string>("");
  const [editingScrapSellPriceDraft, setEditingScrapSellPriceDraft] = useState<string>("");
  const [showProfitAccountingPanel, setShowProfitAccountingPanel] = useState<boolean>(true);
  const [showAddCustomScrapForm, setShowAddCustomScrapForm] = useState<boolean>(false);
  const [newScrapName, setNewScrapName] = useState<string>("");
  const [newScrapEmoji, setNewScrapEmoji] = useState<string>("♻️");
  const [newScrapGroup, setNewScrapGroup] = useState<ScrapCategoryGroup>("outros");
  const [newScrapUnitType, setNewScrapUnitType] = useState<ScrapUnitType>("kg");
  const [newScrapTrackUnits, setNewScrapTrackUnits] = useState<boolean>(false);
  const [newScrapNotes, setNewScrapNotes] = useState<string>("");
  const [confirmDeleteCustomScrapId, setConfirmDeleteCustomScrapId] = useState<string | null>(null);
  const [confirmClearAllScrapPrices, setConfirmClearAllScrapPrices] = useState<boolean>(false);

  // Modal de Confirmação Rápida após Bipar (Permite digitar ex: 55 direto no teclado antes de jogar no carrinho)
  const savedScannedPromptRef = useRef<{ bottle: CatalogBottleItem; matchedCode: string; qtyStr?: string } | null>(
    loadPersistedJson<{ bottle: CatalogBottleItem; matchedCode: string; qtyStr?: string } | null>("pdv_dw_scanned_prompt_v1", null)
  );
  const [scannedPrompt, setScannedPrompt] = useState<{ bottle: CatalogBottleItem; matchedCode: string } | null>(() => {
    const s = savedScannedPromptRef.current;
    return s && s.bottle ? { bottle: s.bottle, matchedCode: s.matchedCode } : null;
  });
  const [scannedPromptQtyStr, setScannedPromptQtyStr] = useState<string>(
    () => savedScannedPromptRef.current?.qtyStr || "1"
  );

  // Modal inteligente para código ainda não vinculado -> "Vincular a uma garrafa já cadastrada (1-5 códs)" ou "Cadastrar nova"
  const [unmatchedBarcodePrompt, setUnmatchedBarcodePrompt] = useState<{ code: string } | null>(null);

  // Modo "Só Quero Bipar!" Contínuo (adiciona +1/+N direto ao bipar sem fechar câmera) + HUD de feedback
  const [continuousBeepMode, setContinuousBeepMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem("pdv_dw_continuous_beep_mode") === "true";
    } catch {
      return false;
    }
  });
  const [continuousBatchQty, setContinuousBatchQty] = useState<number>(1);
  const [lastBeepHud, setLastBeepHud] = useState<{
    bottleId: string;
    bottleName: string;
    emoji: string;
    code: string;
    addedQty: number;
    unitGrams: number;
    timestamp: number;
  } | null>(null);
  const [lastMatchedBottleId, setLastMatchedBottleId] = useState<string | null>(null);
  const [catalogSearchQuery, setCatalogSearchQuery] = useState<string>("");

  // Sincronização em Nuvem (Firestore) para espelhar Pátio e Códigos entre navegador e PWA instalado no Chrome
  const [cloudSyncStatus, setCloudSyncStatus] = useState<"synced" | "syncing" | "local_only">("local_only");
  const [activeAuthUid, setActiveAuthUid] = useState<string | null>(() => {
    if (userId && userId !== "guest_visitor") return userId;
    return null;
  });
  const isApplyingCloudRef = useRef<boolean>(false);
  const hasHydratedCloudOnceRef = useRef<boolean>(false);
  const localMutationTsRef = useRef<number>((() => {
    try {
      return Number(localStorage.getItem("pdv_dw_last_updated_at")) || 0;
    } catch {
      return 0;
    }
  })());

  // Comprovante térmico gerado ao finalizar compra no portão + estados de cancelamento/estorno + MiniPrint 57mm + Pastas
  const [lastPurchaseReceipt, setLastPurchaseReceipt] = useState<CompletedPurchaseTicket | null>(null);
  const [latestSettledReceipt, setLatestSettledReceipt] = useState<CollaboratorPaymentReceipt | null>(null);
  const [cancellingTicketId, setCancellingTicketId] = useState<string | null>(null);
  const [cancelTicketReasonDraft, setCancelTicketReasonDraft] = useState<string>("");
  const [restoringTicketId, setRestoringTicketId] = useState<string | null>(null);
  const [recentCancelledTicketId, setRecentCancelledTicketId] = useState<string | null>(null);
  const [cancellingPaymentId, setCancellingPaymentId] = useState<string | null>(null);
  const [restoringPaymentId, setRestoringPaymentId] = useState<string | null>(null);
  const [cancellingScrapSaleId, setCancellingScrapSaleId] = useState<string | null>(null);
  const [restoringScrapSaleId, setRestoringScrapSaleId] = useState<string | null>(null);
  const [showZeroOnlyScrapConfirm, setShowZeroOnlyScrapConfirm] = useState<boolean>(false);
  const [printerConfigState, setPrinterConfigState] = useState<PrinterConfig>(() => loadPrinterConfig());

  useEffect(() => {
    const handler = (ev: Event) => {
      const custom = ev as CustomEvent<PrinterConfig>;
      setPrinterConfigState(custom.detail || loadPrinterConfig());
    };
    window.addEventListener("pdv_printer_config_changed", handler);
    return () => window.removeEventListener("pdv_printer_config_changed", handler);
  }, []);

  const [receiptCopiesMode, setReceiptCopiesMode] = useState<1 | 2>(() => {
    try {
      const saved = localStorage.getItem("pdv_dw_receipt_copies_mode");
      if (saved === "2") return 2;
      if (saved === "1") return 1;
      return loadPrinterConfig().printTwoCopies ? 2 : 1;
    } catch {
      return 1;
    }
  });
  const [selectedFolderKey, setSelectedFolderKey] = useState<string | null>(null);
  const [folderSearchQuery, setFolderSearchQuery] = useState<string>("");
  const [folderSectorFilter, setFolderSectorFilter] = useState<"todos" | "ferro_velho" | "vidros">(
    initialYardControlFilter === "outros" || initialActiveTab === "guia_plasticos"
      ? "ferro_velho"
      : initialYardControlFilter === "vidro"
      ? "vidros"
      : "todos"
  );
  const [isGeneratingFunPrint, setIsGeneratingFunPrint] = useState<boolean>(false);
  const [fullReceiptPngModal, setFullReceiptPngModal] = useState<{
    url: string;
    blob: Blob;
    filename: string;
    title: string;
    subtitle: string;
    copies: 1 | 2;
    buildForCopies: (copies: 1 | 2) => Promise<{ blob: Blob; filename: string }>;
  } | null>(null);

  // Hardware Real no Portão: Locutor IA (Caixa de Som Bluetooth), Balança de Gancho (BLE / Voz) & Painel Testar Tudo
  const [voiceAnnouncerEnabled, setVoiceAnnouncerEnabledState] = useState<boolean>(() =>
    getVoiceAnnouncerEnabled()
  );
  const [bleConnected, setBleConnected] = useState<boolean>(false);
  const [bleDeviceName, setBleDeviceName] = useState<string | null>(null);
  const [bleStatusMsg, setBleStatusMsg] = useState<string | null>(null);
  const bleConnectionRef = useRef<BluetoothScaleConnection | null>(null);
  const [isVoiceListening, setIsVoiceListening] = useState<boolean>(false);
  const [voiceTranscriptMsg, setVoiceTranscriptMsg] = useState<string | null>(null);
  const voiceDictationStopRef = useRef<(() => void) | null>(null);
  const [showHardwareTestSuite, setShowHardwareTestSuite] = useState<boolean>(false);
  const [funPrintTestPreviewUrl, setFunPrintTestPreviewUrl] = useState<string | null>(null);
  const [hardwareTestLogs, setHardwareTestLogs] = useState<
    { id: string; time: string; msg: string; status: "ok" | "info" | "warn" }[]
  >([]);

  // Destino da câmera: leitura de compra ("search") ou preenchimento dos 5 campos de código no modal Editar ("primary" ou índice 0..3)
  const [cameraTargetField, setCameraTargetField] = useState<"search" | "primary" | number>("search");
  const continuousBeepModeRef = useRef<boolean>(continuousBeepMode);
  continuousBeepModeRef.current = continuousBeepMode;
  const continuousBatchQtyRef = useRef<number>(continuousBatchQty);
  continuousBatchQtyRef.current = continuousBatchQty;
  const cameraTargetFieldRef = useRef<"search" | "primary" | number>(cameraTargetField);
  cameraTargetFieldRef.current = cameraTargetField;
  const lastScannedCooldownRef = useRef<{ code: string; at: number } | null>(null);

  const markLocalYardMutation = () => {
    if (isApplyingCloudRef.current) return;
    const now = Date.now();
    localMutationTsRef.current = now;
    try {
      localStorage.setItem("pdv_dw_last_updated_at", String(now));
    } catch {}
  };

  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_continuous_beep_mode", continuousBeepMode ? "true" : "false");
    } catch {}
  }, [continuousBeepMode]);

  // Ouvinte global para zerar todo o pátio e testes quando acionado no painel geral
  useEffect(() => {
    const handleYardZeroEvent = () => {
      markLocalYardMutation();
      setCatalog((prev) => prev.map((b) => ({ ...b, stockUnits: 0 })));
      setCart([]);
      setCollaborators((prev) =>
        prev.map((c) => ({
          ...c,
          totalDeliveries: 0,
          totalBottles: 0,
          totalWeightKg: 0,
          totalEarned: 0,
          totalPaid: 0,
          balancePending: 0
        }))
      );
      setPurchaseHistory([]);
      setPaymentHistory([]);
      setTruckShipments([]);
      setScrapSalesHistory([]);
      setOtherScrapMaterials((prev) => prev.map((m) => ({ ...m, stockKg: 0, stockUnits: 0 })));
      setLastPurchaseReceipt(null);
      setShowCheckoutModal(false);
    };
    window.addEventListener("dw_glass_zero_yard", handleYardZeroEvent);
    return () => window.removeEventListener("dw_glass_zero_yard", handleYardZeroEvent);
  }, []);

  // Fecha porta serial, Bluetooth BLE, voz e preview temporário caso usuário saia da tela
  useEffect(() => {
    return () => {
      serialReaderCancelRef.current = true;
      try {
        if (serialPortRef.current && typeof serialPortRef.current.close === "function") {
          serialPortRef.current.close().catch(() => {});
        }
      } catch {}
      try {
        bleConnectionRef.current?.disconnect();
      } catch {}
      try {
        voiceDictationStopRef.current?.();
      } catch {}
      try {
        stopYardAnnouncement();
      } catch {}
    };
  }, []);

  // Carrinho de compras no portão (permite misturar garrafas diferentes!)
  const [cart, setCart] = useState<GlassCartItem[]>(() => {
    try {
      const stored = localStorage.getItem("pdv_dw_cart_items_v3");
      if (stored) {
        const parsed: GlassCartItem[] = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return parsed.map((c) => {
            const cleanItem = { ...c };
            if (cleanItem.warningAlert && (cleanItem.warningAlert.includes("bar") || cleanItem.warningAlert.includes("casco"))) {
              delete cleanItem.warningAlert;
            }
            return cleanItem;
          });
        }
      }
    } catch {}
    return [];
  });

  // Caderninho de Colaboradores da Reciclagem (incluindo coleta própria)
  const [collaborators, setCollaborators] = useState<CollaboratorAccount[]>(() => {
    try {
      const stored = localStorage.getItem("pdv_dw_collaborators_accounts_v3");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((c: CollaboratorAccount) =>
            c?.isFounder ? { ...c, totalPaid: 0, balancePending: 0 } : c
          );
        }
      }
    } catch {}
    return INITIAL_COLLABORATORS;
  });

  // Colaborador atualmente selecionado (nunca inicia em Coleta Própria por acidente ao abrir do zero)
  const [selectedCollabId, setSelectedCollabId] = useState<string>(() => {
    const saved = loadPersistedString("pdv_dw_selected_collab_id_v1", "");
    if (saved && collaborators.some((c) => c.id === saved)) return saved;
    return collaborators.find((c) => !c.isFounder)?.id || INITIAL_COLLABORATORS[0].id;
  });

  useEffect(() => {
    savePersistedString("pdv_dw_selected_collab_id_v1", selectedCollabId);
  }, [selectedCollabId]);

  // Histórico de tíquetes de compras
  const [purchaseHistory, setPurchaseHistory] = useState<CompletedPurchaseTicket[]>(() => {
    try {
      const stored = localStorage.getItem("pdv_dw_purchase_tickets_v3");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  // Histórico de pagamentos/acertos
  const [paymentHistory, setPaymentHistory] = useState<CollaboratorPaymentReceipt[]>(() => {
    try {
      const stored = localStorage.getItem("pdv_dw_collaborator_payments_v3");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  // Histórico de Cargas Despachadas para a Empresa de Vidros (Caminhão do Victor)
  const [truckShipments, setTruckShipments] = useState<DispatchedTruckShipment[]>(() => {
    try {
      const stored = localStorage.getItem("pdv_dw_truck_shipments_v3");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  // Aba ativa: "compra_rapida" | "carrinho" | "caderninho" | "estoque" | "cargas" | "guia_plasticos" | "relatorios"
  const [activeTab, setActiveTab] = useState<
    "compra_rapida" | "carrinho" | "caderninho" | "estoque" | "cargas" | "guia_plasticos" | "relatorios"
  >(() => {
    const saved = loadPersistedString("pdv_dw_yard_active_tab_v1", "");
    if (
      saved === "compra_rapida" ||
      saved === "carrinho" ||
      saved === "caderninho" ||
      saved === "estoque" ||
      saved === "cargas" ||
      saved === "guia_plasticos" ||
      saved === "relatorios"
    ) {
      return saved;
    }
    if (initialActiveTab) return initialActiveTab;
    return initialYardControlFilter === "outros" ? "compra_rapida" : "carrinho";
  });

  useEffect(() => {
    savePersistedString("pdv_dw_yard_active_tab_v1", activeTab);
  }, [activeTab]);
  const [showYardDetailsHeader, setShowYardDetailsHeader] = useState(false);

  // Só aplica prop externa quando ela REALMENTE mudar após a montagem inicial (evita sobrescrever a aba fixada)
  const prevInitialActiveTabRef = useRef(initialActiveTab);
  useEffect(() => {
    if (initialActiveTab && initialActiveTab !== prevInitialActiveTabRef.current) {
      prevInitialActiveTabRef.current = initialActiveTab;
      setActiveTab(initialActiveTab);
      if (initialActiveTab === "compra_rapida" || initialActiveTab === "guia_plasticos") {
        setActiveSector("reciclagem");
        setYardControlFilter("outros");
      } else if (initialActiveTab === "carrinho") {
        setActiveSector("vidros");
      }
    }
  }, [initialActiveTab]);

  const prevInitialFilterRef = useRef(initialYardControlFilter);
  useEffect(() => {
    if (initialYardControlFilter && initialYardControlFilter !== prevInitialFilterRef.current) {
      prevInitialFilterRef.current = initialYardControlFilter;
      setYardControlFilter(initialYardControlFilter);
      setActiveSector(initialYardControlFilter === "outros" ? "reciclagem" : "vidros");
    }
  }, [initialYardControlFilter]);

  // Entrada de código de barras e controles reais de câmera (Lanterna, Zoom, Refoco, Contraste Vidro Transparente)
  const [barcodeInput, setBarcodeInput] = useState<string>("");
  const [showCameraModal, setShowCameraModal] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraTrackStatus, setCameraTrackStatus] = useState<CameraTrackStatus | null>(null);
  const [cameraTorchOn, setCameraTorchOn] = useState<boolean>(false);
  const [cameraZoom, setCameraZoom] = useState<number>(1.5);
  const [transparentBottleBoost, setTransparentBottleBoost] = useState<boolean>(true);
  const [isScanningPhoto, setIsScanningPhoto] = useState<boolean>(false);
  const [refocusFeedback, setRefocusFeedback] = useState<string | null>(null);
  const transparentBottleBoostRef = useRef<boolean>(true);
  transparentBottleBoostRef.current = transparentBottleBoost;
  const html5QrcodeRef = useRef<Html5Qrcode | null>(null);
  const contrastLoopStopRef = useRef<(() => void) | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Modais e Data Combinada de Pagamento no Caderninho
  const [caderninhoDefaultPayDate, setCaderninhoDefaultPayDate] = useState<string>(() =>
    loadPersistedString("pdv_dw_caderninho_default_pay_date_v1", DEFAULT_CADERNINHO_PAYMENT_DATE)
  );
  const [editingCollabPayDateId, setEditingCollabPayDateId] = useState<string | null>(null);
  const [editingCollabPayDateDraft, setEditingCollabPayDateDraft] = useState<string>("");

  const [showAddCollabModal, setShowAddCollabModal] = useState<boolean>(false);
  const [newCollabName, setNewCollabName] = useState<string>("");
  const [newCollabPhone, setNewCollabPhone] = useState<string>("");
  const [newCollabNotes, setNewCollabNotes] = useState<string>("");
  const [newCollabPayDate, setNewCollabPayDate] = useState<string>("");
  const [galleryPhotos, setGalleryPhotos] = useState<RecyclingMomentPhoto[]>([]);
  const [galleryModalState, setGalleryModalState] = useState<{
    isOpen: boolean;
    collaboratorId?: string | null;
    openPhotoId?: string | null;
  }>({ isOpen: false });
  const [newCollabPhotosDraft, setNewCollabPhotosDraft] = useState<
    { id: string; dataUrl: string; category: RecyclingMomentCategory; caption: string }[]
  >([]);
  const [newCollabPhotoCategory, setNewCollabPhotoCategory] = useState<RecyclingMomentCategory>("entrega");
  const [newCollabPhotoCaption, setNewCollabPhotoCaption] = useState<string>("");
  const [isCompressingDraftPhoto, setIsCompressingDraftPhoto] = useState<boolean>(false);

  const [payingCollab, setPayingCollab] = useState<CollaboratorAccount | null>(null);
  const [payAmountInput, setPayAmountInput] = useState<string>("0,00");
  const [payMethod, setPayMethod] = useState<"dinheiro" | "pix" | "dinheiro_e_pix" | "bolsa_familia" | "caminhao_victor">("dinheiro");
  const [payCashSplitInput, setPayCashSplitInput] = useState<string>("");
  const [payPixSplitInput, setPayPixSplitInput] = useState<string>("");
  const [payRemainingMethod, setPayRemainingMethod] = useState<
    "pix_ou_dinheiro" | "pix" | "dinheiro" | "bolsa_familia" | "caminhao_victor"
  >("pix_ou_dinheiro");
  const [payRemainingDueDate, setPayRemainingDueDate] = useState<string>("");
  const [payNotes, setPayNotes] = useState<string>("");

  const [glassCheckoutPayMethod, setGlassCheckoutPayMethod] = useState<"dinheiro" | "pix">("dinheiro");
  const [glassPartialMode, setGlassPartialMode] = useState<boolean>(false);
  const [glassPartialPaidInput, setGlassPartialPaidInput] = useState<string>("");
  const [glassPartialNowMethod, setGlassPartialNowMethod] = useState<"dinheiro" | "pix">("dinheiro");
  const [glassPartialRemainingPref, setGlassPartialRemainingPref] = useState<
    "pix_ou_dinheiro" | "pix" | "dinheiro" | "bolsa_familia" | "caminhao_victor"
  >("pix_ou_dinheiro");
  const [glassPartialDueDate, setGlassPartialDueDate] = useState<string>("");

  const openSettlementModal = (collab: CollaboratorAccount, suggestedAmount?: number) => {
    const baseAmt =
      typeof suggestedAmount === "number" && suggestedAmount > 0
        ? suggestedAmount
        : collab.balancePending > 0
        ? collab.balancePending
        : 10;
    setPayingCollab(collab);
    setPayAmountInput(roundCurrencyBrl(baseAmt).toFixed(2).replace(".", ","));
    setPayMethod("dinheiro");
    setPayCashSplitInput("");
    setPayPixSplitInput("");
    setPayRemainingMethod("pix_ou_dinheiro");
    setPayRemainingDueDate(collab.agreedPaymentDate || "");
    setPayNotes("");
  };

  const savedBottleEditDraftRef = useRef<{ editingBottle: CatalogBottleItem; editingWeightGramsInput: string; isRegisteringNew: boolean } | null>(
    loadPersistedJson<{ editingBottle: CatalogBottleItem; editingWeightGramsInput: string; isRegisteringNew: boolean } | null>("pdv_dw_bottle_edit_draft_v1", null)
  );
  const [editingBottle, setEditingBottle] = useState<CatalogBottleItem | null>(
    () => savedBottleEditDraftRef.current?.editingBottle || null
  );
  const [editingWeightGramsInput, setEditingWeightGramsInput] = useState<string>(
    () => savedBottleEditDraftRef.current?.editingWeightGramsInput || "185"
  );
  const [isRegisteringNew, setIsRegisteringNew] = useState<boolean>(
    () => Boolean(savedBottleEditDraftRef.current?.isRegisteringNew)
  );

  const savedCalibratingDraftRef = useRef<{ calibratingBottle: CatalogBottleItem; calibratedGramsInput: string } | null>(
    loadPersistedJson<{ calibratingBottle: CatalogBottleItem; calibratedGramsInput: string } | null>("pdv_dw_calibrating_draft_v1", null)
  );
  const [calibratingBottle, setCalibratingBottle] = useState<CatalogBottleItem | null>(
    () => savedCalibratingDraftRef.current?.calibratingBottle || null
  );
  const [calibratedGramsInput, setCalibratedGramsInput] = useState<string>(
    () => savedCalibratingDraftRef.current?.calibratedGramsInput || "185"
  );

  // Visualizador Interno: Bloco de Notas & Fotos da Galeria (Sem Sair da Tela de Estoque/Compras)
  const [showRefNotesPhotosModal, setShowRefNotesPhotosModal] = useState<boolean>(
    () => loadPersistedString("pdv_dw_ref_notes_modal_open_v1", "") === "1"
  );
  const [refNotesSubTab, setRefNotesSubTab] = useState<"notas" | "fotos">(() => {
    const saved = loadPersistedString("pdv_dw_ref_notes_subtab_v1", "");
    return saved === "fotos" ? "fotos" : "notas";
  });
  const [yardQuickNotes, setYardQuickNotes] = useState<string>(
    () => loadPersistedString("pdv_dw_yard_quick_notes_v1", "")
  );
  const [appNotepadSnap, setAppNotepadSnap] = useState<AppNotepadSnapshot>(() =>
    readAppNotepadSnapshot(activeAuthUid || userId)
  );
  const [pinnedRefPhotos, setPinnedRefPhotos] = useState<PinnedReferencePhoto[]>(() =>
    loadPinnedReferencePhotos()
  );
  const [isLoadingRefPhoto, setIsLoadingRefPhoto] = useState<boolean>(false);
  const [refPhotoError, setRefPhotoError] = useState<string | null>(null);
  const [zoomedRefPhoto, setZoomedRefPhoto] = useState<PinnedReferencePhoto | null>(null);
  const refPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const [restoredDraftBannerDismissed, setRestoredDraftBannerDismissed] = useState<boolean>(false);

  // Abertura centralizada com valor em texto limpo para permitir digitação no celular
  const openCalibrateBottleModal = (bottle: CatalogBottleItem) => {
    setCalibratingBottle(bottle);
    setCalibratedGramsInput(String(bottle.unitWeightGrams || 185));
  };

  const openEditBottleModal = (bottle: CatalogBottleItem, isNew = false) => {
    const paddedAdditional = [
      bottle.additionalBarcodes?.[0] || "",
      bottle.additionalBarcodes?.[1] || "",
      bottle.additionalBarcodes?.[2] || "",
      bottle.additionalBarcodes?.[3] || ""
    ];
    setEditingBottle({ ...bottle, additionalBarcodes: paddedAdditional });
    setEditingWeightGramsInput(String(bottle.unitWeightGrams || 185));
    setIsRegisteringNew(isNew);
  };

  const [showTruckDispatchModal, setShowTruckDispatchModal] = useState<boolean>(false);
  const [showZeroConfirmModal, setShowZeroConfirmModal] = useState<boolean>(false);
  const [confirmWipeAllPhysicalStock, setConfirmWipeAllPhysicalStock] = useState<boolean>(false);
  const [showStrategicGuideModal, setShowStrategicGuideModal] = useState<boolean>(false);
  const [showVictorRules, setShowVictorRules] = useState<boolean>(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState<boolean>(() => {
    const wantsOpen = loadPersistedString("pdv_dw_show_checkout_modal_v1", "") === "1";
    if (!wantsOpen) return false;
    const savedCart = loadPersistedJson<any[]>("pdv_dw_cart_items_v3", []);
    return Array.isArray(savedCart) && savedCart.length > 0;
  });

  // Digitação direta no teclado para quantidade de garrafas no pátio / compra (ex: 55 garrafas)
  const [bottleInputQty, setBottleInputQty] = useState<Record<string, string>>(
    () => loadPersistedJson<Record<string, string>>("pdv_dw_bottle_input_qty_v1", {})
  );

  // Sincronização contínua dos rascunhos e modais abertos no localStorage
  useEffect(() => {
    savePersistedJson("pdv_dw_bottle_input_qty_v1", bottleInputQty);
  }, [bottleInputQty]);

  useEffect(() => {
    if (editingBottle) {
      savePersistedJson("pdv_dw_bottle_edit_draft_v1", {
        editingBottle,
        editingWeightGramsInput,
        isRegisteringNew
      });
    } else {
      removePersistedKey("pdv_dw_bottle_edit_draft_v1");
    }
  }, [editingBottle, editingWeightGramsInput, isRegisteringNew]);

  useEffect(() => {
    if (calibratingBottle) {
      savePersistedJson("pdv_dw_calibrating_draft_v1", {
        calibratingBottle,
        calibratedGramsInput
      });
    } else {
      removePersistedKey("pdv_dw_calibrating_draft_v1");
    }
  }, [calibratingBottle, calibratedGramsInput]);

  useEffect(() => {
    if (scannedPrompt) {
      savePersistedJson("pdv_dw_scanned_prompt_v1", {
        bottle: scannedPrompt.bottle,
        matchedCode: scannedPrompt.matchedCode,
        qtyStr: scannedPromptQtyStr
      });
    } else {
      removePersistedKey("pdv_dw_scanned_prompt_v1");
    }
  }, [scannedPrompt, scannedPromptQtyStr]);

  useEffect(() => {
    savePersistedString("pdv_dw_show_checkout_modal_v1", showCheckoutModal && cart.length > 0 ? "1" : "");
  }, [showCheckoutModal, cart.length]);

  useEffect(() => {
    savePersistedJson("pdv_dw_scrap_draft_v1", {
      scaleSelectedMaterialId,
      scaleGrossInput,
      scaleTareInput,
      scaleUnitsInput,
      scalePricePerKgInput,
      scaleSellPricePerKgInput,
      scaleSettlementMode,
      scrapWeightDrafts,
      scrapCollabMode,
      scrapCustomCollabName,
      scrapBasket,
      scrapBasketWeightDrafts,
      scrapBasketPriceDrafts,
      scrapBasketBonusInput,
      scrapBasketBonusReason,
      scrapBasketDiscountInput,
      scrapBasketDiscountReason,
      scrapBasketQuickMatId,
      scrapBasketQuickKg,
      scrapBasketQuickPrice
    });
  }, [
    scaleSelectedMaterialId,
    scaleGrossInput,
    scaleTareInput,
    scaleUnitsInput,
    scalePricePerKgInput,
    scaleSellPricePerKgInput,
    scaleSettlementMode,
    scrapWeightDrafts,
    scrapCollabMode,
    scrapCustomCollabName,
    scrapBasket,
    scrapBasketWeightDrafts,
    scrapBasketPriceDrafts,
    scrapBasketBonusInput,
    scrapBasketBonusReason,
    scrapBasketDiscountInput,
    scrapBasketDiscountReason,
    scrapBasketQuickMatId,
    scrapBasketQuickKg,
    scrapBasketQuickPrice
  ]);

  useEffect(() => {
    savePersistedString("pdv_dw_caderninho_default_pay_date_v1", caderninhoDefaultPayDate);
  }, [caderninhoDefaultPayDate]);

  useEffect(() => {
    savePersistedString("pdv_dw_yard_quick_notes_v1", yardQuickNotes);
  }, [yardQuickNotes]);

  useEffect(() => {
    savePersistedString("pdv_dw_ref_notes_subtab_v1", refNotesSubTab);
  }, [refNotesSubTab]);

  useEffect(() => {
    savePersistedString("pdv_dw_ref_notes_modal_open_v1", showRefNotesPhotosModal ? "1" : "");
    if (showRefNotesPhotosModal) {
      setAppNotepadSnap(readAppNotepadSnapshot(activeAuthUid || userId));
    }
  }, [showRefNotesPhotosModal, activeAuthUid, userId]);

  const hasRestoredWorkspaceDraft = useMemo(() => {
    return Boolean(
      savedBottleEditDraftRef.current?.editingBottle ||
        savedCalibratingDraftRef.current?.calibratingBottle ||
        savedScannedPromptRef.current?.bottle ||
        (Array.isArray(initialScrapDraft.scrapBasket) && initialScrapDraft.scrapBasket.length > 0) ||
        (typeof initialScrapDraft.scaleGrossInput === "string" && initialScrapDraft.scaleGrossInput.trim().length > 0)
    );
  }, []);

  // Flush imediato ao sair do app / abrir Galeria / minimizar Chrome no Android
  const flushAllDraftsRef = useRef<() => void>(() => {});
  flushAllDraftsRef.current = () => {
    savePersistedString("pdv_dw_yard_active_sector_v1", activeSector);
    savePersistedString("pdv_dw_yard_control_filter_v1", yardControlFilter);
    savePersistedString("pdv_dw_yard_active_tab_v1", activeTab);
    savePersistedString("pdv_dw_selected_collab_id_v1", selectedCollabId);
    savePersistedString("pdv_dw_caderninho_default_pay_date_v1", caderninhoDefaultPayDate);
    savePersistedJson("pdv_dw_bottle_input_qty_v1", bottleInputQty);
    savePersistedString("pdv_dw_yard_quick_notes_v1", yardQuickNotes);
    savePersistedString("pdv_dw_ref_notes_subtab_v1", refNotesSubTab);
    savePersistedString("pdv_dw_ref_notes_modal_open_v1", showRefNotesPhotosModal ? "1" : "");
    savePersistedString("pdv_dw_show_checkout_modal_v1", showCheckoutModal && cart.length > 0 ? "1" : "");
    if (editingBottle) {
      savePersistedJson("pdv_dw_bottle_edit_draft_v1", {
        editingBottle,
        editingWeightGramsInput,
        isRegisteringNew
      });
    }
    if (calibratingBottle) {
      savePersistedJson("pdv_dw_calibrating_draft_v1", {
        calibratingBottle,
        calibratedGramsInput
      });
    }
    if (scannedPrompt) {
      savePersistedJson("pdv_dw_scanned_prompt_v1", {
        bottle: scannedPrompt.bottle,
        matchedCode: scannedPrompt.matchedCode,
        qtyStr: scannedPromptQtyStr
      });
    }
    savePersistedJson("pdv_dw_scrap_draft_v1", {
      scaleSelectedMaterialId,
      scaleGrossInput,
      scaleTareInput,
      scaleUnitsInput,
      scalePricePerKgInput,
      scaleSellPricePerKgInput,
      scaleSettlementMode,
      scrapWeightDrafts,
      scrapCollabMode,
      scrapCustomCollabName,
      scrapBasket,
      scrapBasketWeightDrafts,
      scrapBasketPriceDrafts,
      scrapBasketBonusInput,
      scrapBasketBonusReason,
      scrapBasketDiscountInput,
      scrapBasketDiscountReason,
      scrapBasketQuickMatId,
      scrapBasketQuickKg,
      scrapBasketQuickPrice
    });
    try {
      localStorage.setItem("pdv_dw_cart_items_v3", JSON.stringify(cart));
      localStorage.setItem("pdv_dw_glass_catalog_v10", JSON.stringify(catalog));
    } catch {}
  };

  useEffect(() => {
    const handleBackgroundFlush = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        flushAllDraftsRef.current();
      }
    };
    const handleImmediateFlush = () => {
      flushAllDraftsRef.current();
    };
    document.addEventListener("visibilitychange", handleBackgroundFlush);
    window.addEventListener("pagehide", handleImmediateFlush);
    window.addEventListener("beforeunload", handleImmediateFlush);
    return () => {
      document.removeEventListener("visibilitychange", handleBackgroundFlush);
      window.removeEventListener("pagehide", handleImmediateFlush);
      window.removeEventListener("beforeunload", handleImmediateFlush);
    };
  }, []);

  const handleOpenRefNotesPhotosModal = (initialSubTab?: "notas" | "fotos") => {
    flushAllDraftsRef.current();
    setAppNotepadSnap(readAppNotepadSnapshot(activeAuthUid || userId));
    if (initialSubTab) setRefNotesSubTab(initialSubTab);
    setRefPhotoError(null);
    setShowRefNotesPhotosModal(true);
  };

  const handleAddGalleryRefPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (files.length === 0) return;

    setIsLoadingRefPhoto(true);
    setRefPhotoError(null);
    try {
      const created: PinnedReferencePhoto[] = [];
      for (const file of files.slice(0, 4)) {
        const dataUrl = await compressGalleryImageToReferenceDataUrl(file, 820, 0.74);
        const rawName = (file.name || "Foto").replace(/\.[^.]+$/, "").slice(0, 40);
        created.push({
          id: `ref_photo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          label: rawName || "Foto de Referência",
          dataUrl,
          addedAt: new Date().toLocaleString("pt-BR")
        });
      }
      const next = [...created, ...pinnedRefPhotos].slice(0, 8);
      const savedOk = savePinnedReferencePhotos(next);
      if (!savedOk) {
        setRefPhotoError("Espaço do aparelho quase cheio. Apague alguma foto antiga para fixar novas imagens.");
      } else {
        setPinnedRefPhotos(next);
        if (showNotification) {
          showNotification(`${created.length} foto(s) fixada(s) aqui na tela sem precisar sair! 🖼️📌`, "success");
        }
      }
    } catch {
      setRefPhotoError("Não foi possível carregar uma das fotos selecionadas. Tente outra imagem da galeria.");
    } finally {
      setIsLoadingRefPhoto(false);
    }
  };

  const handleRemovePinnedRefPhoto = (photoId: string) => {
    const next = pinnedRefPhotos.filter((p) => p.id !== photoId);
    setPinnedRefPhotos(next);
    savePinnedReferencePhotos(next);
    if (zoomedRefPhoto?.id === photoId) {
      setZoomedRefPhoto(null);
    }
  };

  const handleUpdatePinnedRefPhotoLabel = (photoId: string, nextLabel: string) => {
    const next = pinnedRefPhotos.map((p) => (p.id === photoId ? { ...p, label: nextLabel } : p));
    setPinnedRefPhotos(next);
    savePinnedReferencePhotos(next);
  };

  const handleAddDirectQuantity = (bottle: CatalogBottleItem, autoOpenCheckout = false) => {
    const raw = bottleInputQty[bottle.id];
    const qty = parseInt(raw || "0", 10);
    const safeLot = getVictorSafeLotUnits(bottle.category, sellPricePerKg, bottle.unitWeightGrams);
    const finalQty = isNaN(qty) || qty <= 0 ? (safeLot || 1) : qty;
    handleAddBottleToCart(bottle, finalQty);
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (showNotification) {
      const totalAddedKg = formatWeightKgDetailed((finalQty * bottle.unitWeightGrams) / 1000);
      showNotification(`+${finalQty} un de ${bottle.name} (${totalAddedKg} kg) no carrinho de compra! 🍾⚖️`, "success");
    }
    setBottleInputQty((prev) => ({ ...prev, [bottle.id]: "" }));
    if (autoOpenCheckout) {
      setShowCheckoutModal(true);
    }
  };

  // Persistência da cotação selecionada e recálculo automático do carrinho quando a cotação do Victor muda
  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_sell_price_per_ton", String(activeSellPricePerTon));
      localStorage.setItem("pdv_glass_price_ton", String(activeSellPricePerTon));
    } catch {}
    setCart((prev) => {
      if (prev.length === 0) return prev;
      return prev.map((c) => {
        const totalWeightKg = roundWeightKg((c.quantity * c.unitWeightGrams) / 1000);
        const totalBuyCost = c.isCustomCost
          ? roundCurrencyBrl(c.totalBuyCost)
          : calculateGlassBuyCost(
              c.category,
              c.quantity,
              c.buyPricePerUnit,
              sellPricePerKg,
              c.unitWeightGrams
            );
        const totalRevenue = roundCurrencyBrl(totalWeightKg * sellPricePerKg);
        return {
          ...c,
          totalWeightKg,
          totalBuyCost,
          sellPriceUnitOrWeight: (c.unitWeightGrams / 1000) * sellPricePerKg,
          totalRevenue,
          profit: roundCurrencyBrl(totalRevenue - totalBuyCost)
        };
      });
    });
  }, [activeSellPricePerTon, sellPricePerKg]);

  // Persistência automática + marcação para sincronização em nuvem
  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_glass_catalog_v10", JSON.stringify(catalog));
    } catch {}
  }, [catalog]);

  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_cart_items_v3", JSON.stringify(cart));
    } catch {}
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_collaborators_accounts_v3", JSON.stringify(collaborators));
    } catch {}
  }, [collaborators]);

  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_purchase_tickets_v3", JSON.stringify(purchaseHistory));
    } catch {}
  }, [purchaseHistory]);

  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_collaborator_payments_v3", JSON.stringify(paymentHistory));
    } catch {}
  }, [paymentHistory]);

  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_truck_shipments_v3", JSON.stringify(truckShipments));
    } catch {}
  }, [truckShipments]);

  // Colaborador atual selecionado (prefere não-fundador como fallback seguro)
  const firstNonFounderCollab = useMemo(() => {
    return collaborators.find((c) => !c.isFounder) || collaborators[0];
  }, [collaborators]);

  const founderCollab = useMemo(() => {
    return collaborators.find((c) => c.isFounder) || null;
  }, [collaborators]);

  const activeCollab = useMemo(() => {
    return collaborators.find((c) => c.id === selectedCollabId) || firstNonFounderCollab;
  }, [collaborators, selectedCollabId, firstNonFounderCollab]);

  const isScrapFounderActive = scrapCollabMode === "cadastrado" && Boolean(activeCollab?.isFounder);

  // Persistência de meta e materiais separados
  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_yard_goal_kg", String(yardGoalKg));
    } catch {}
  }, [yardGoalKg]);

  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_other_scrap_materials_v1", JSON.stringify(otherScrapMaterials));
    } catch {}
  }, [otherScrapMaterials]);

  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_scrap_sales_v1", JSON.stringify(scrapSalesHistory));
    } catch {}
  }, [scrapSalesHistory]);

  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_scrap_buyers_v1", JSON.stringify(scrapBuyers));
    } catch {}
  }, [scrapBuyers]);

  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_recycling_opening_float_v1", String(cashCycleOpeningFloat));
    } catch {}
  }, [cashCycleOpeningFloat]);

  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_recycling_cycle_start_v1", cashCycleStartedAtIso);
    } catch {}
  }, [cashCycleStartedAtIso]);

  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_recycling_cash_closures_v1", JSON.stringify(cashCycleClosings.slice(0, 60)));
    } catch {}
  }, [cashCycleClosings]);

  useEffect(() => {
    try {
      localStorage.setItem("pdv_dw_recycling_cash_adjustments_v1", JSON.stringify(cashAdjustments.slice(0, 100)));
    } catch {}
  }, [cashAdjustments]);

  // Notifica os demais painéis do PDV (Estoque, Relatórios & BI) sempre que o Pátio/Ferro Velho mudar
  useEffect(() => {
    try {
      window.dispatchEvent(new CustomEvent("dw_glass_yard_updated"));
    } catch {}
  }, [catalog, otherScrapMaterials, scrapSalesHistory, collaborators, truckShipments, yardGoalKg, activeSellPricePerTon]);

  // Helpers para resolver e atualizar a Data Combinada de Pagamento no Caderninho
  const getCollaboratorAgreedPaymentDate = (collab?: CollaboratorAccount | null): string => {
    if (!collab || collab.isFounder) return "";
    return (collab.agreedPaymentDate || "").trim() || caderninhoDefaultPayDate.trim() || DEFAULT_CADERNINHO_PAYMENT_DATE;
  };

  const resolveTicketAgreedPaymentDate = (ticket: CompletedPurchaseTicket): string => {
    if (ticket.isFounder || ticket.paymentStatus !== "pendente_caderninho") return "";
    const matched = collaborators.find(
      (c) =>
        (ticket.collaboratorId && c.id === ticket.collaboratorId) ||
        c.name.trim().toLowerCase() === ticket.collectorName.trim().toLowerCase()
    );
    if (matched) {
      if (matched.isFounder) return "";
      return (matched.agreedPaymentDate || "").trim() || (ticket.agreedPaymentDateSnapshot || "").trim() || caderninhoDefaultPayDate.trim();
    }
    return (ticket.agreedPaymentDateSnapshot || "").trim() || caderninhoDefaultPayDate.trim();
  };

  const handleSaveCollaboratorPayDate = (collabId: string, rawDateValue: string) => {
    const cleanDate = rawDateValue.trim();
    markLocalYardMutation();
    setCollaborators((prev) =>
      prev.map((c) => (c.id === collabId ? { ...c, agreedPaymentDate: cleanDate } : c))
    );
    setEditingCollabPayDateId(null);
    setEditingCollabPayDateDraft("");
    if (showNotification) {
      const shown = cleanDate || caderninhoDefaultPayDate || DEFAULT_CADERNINHO_PAYMENT_DATE;
      showNotification(
        `Data combinada atualizada para "${shown}"! Ela já sai impressa nas notinhas do Caderninho. 📅✅`,
        "success"
      );
    }
  };

  const handleApplyDefaultPayDateToAll = () => {
    const cleanDefault = caderninhoDefaultPayDate.trim() || DEFAULT_CADERNINHO_PAYMENT_DATE;
    markLocalYardMutation();
    setCaderninhoDefaultPayDate(cleanDefault);
    setCollaborators((prev) =>
      prev.map((c) => (c.isFounder ? c : { ...c, agreedPaymentDate: cleanDefault }))
    );
    if (showNotification) {
      showNotification(`Acordo "${cleanDefault}" aplicado a todos os colaboradores do Caderninho! 📅✅`, "success");
    }
  };

  // Helper para enviar snapshot do Pátio & Códigos para Firestore userData/{uid}
  const latestCloudPayloadRef = useRef<any>(null);
  latestCloudPayloadRef.current = {
    updatedAt: localMutationTsRef.current || Date.now(),
    catalog,
    collaborators,
    purchaseHistory: purchaseHistory.slice(0, 150),
    paymentHistory: paymentHistory.slice(0, 150),
    truckShipments: truckShipments.slice(0, 50),
    scrapSalesHistory: scrapSalesHistory.slice(0, 150),
    yardGoalKg,
    sellPricePerTon: activeSellPricePerTon,
    otherScrapMaterials,
    caderninhoDefaultPayDate,
    scrapBuyers,
    cashCycleClosings: cashCycleClosings.slice(0, 60),
    cashCycleOpeningFloat,
    cashCycleStartedAtIso,
    cashAdjustments: cashAdjustments.slice(0, 100)
  };

  const applyCloudPayloadToReactState = (cloudYard: any) => {
    if (!cloudYard || typeof cloudYard !== "object") return;
    const cloudTs = Number(cloudYard.updatedAt) || Date.now();
    isApplyingCloudRef.current = true;
    try {
      if (Array.isArray(cloudYard.catalog) && cloudYard.catalog.length > 0) {
        const normalizedCatalog = normalizeGlassCatalogList(cloudYard.catalog);
        catalogRef.current = normalizedCatalog;
        setCatalog(normalizedCatalog);
        try {
          localStorage.setItem("pdv_dw_glass_zero_clean_v10", "true");
          localStorage.setItem("pdv_dw_glass_catalog_v10", JSON.stringify(normalizedCatalog));
          window.dispatchEvent(new CustomEvent("dw_glass_catalog_updated", { detail: normalizedCatalog }));
        } catch {}
      }
      if (Array.isArray(cloudYard.collaborators) && cloudYard.collaborators.length > 0) {
        const cleanCollabs = cloudYard.collaborators.map((c: CollaboratorAccount) =>
          c?.isFounder ? { ...c, totalPaid: 0, balancePending: 0 } : c
        );
        setCollaborators(cleanCollabs);
        try {
          localStorage.setItem("pdv_dw_collaborators_accounts_v3", JSON.stringify(cleanCollabs));
        } catch {}
      }
      if (Array.isArray(cloudYard.purchaseHistory)) {
        setPurchaseHistory(cloudYard.purchaseHistory);
        try {
          localStorage.setItem("pdv_dw_purchase_tickets_v3", JSON.stringify(cloudYard.purchaseHistory));
        } catch {}
      }
      if (Array.isArray(cloudYard.paymentHistory)) {
        setPaymentHistory(cloudYard.paymentHistory);
        try {
          localStorage.setItem("pdv_dw_collaborator_payments_v3", JSON.stringify(cloudYard.paymentHistory));
        } catch {}
      }
      if (Array.isArray(cloudYard.truckShipments)) {
        setTruckShipments(cloudYard.truckShipments);
        try {
          localStorage.setItem("pdv_dw_truck_shipments_v3", JSON.stringify(cloudYard.truckShipments));
        } catch {}
      }
      if (Array.isArray(cloudYard.scrapSalesHistory)) {
        setScrapSalesHistory(cloudYard.scrapSalesHistory);
        try {
          localStorage.setItem("pdv_dw_scrap_sales_v1", JSON.stringify(cloudYard.scrapSalesHistory));
        } catch {}
      }
      if (typeof cloudYard.yardGoalKg === "number" && cloudYard.yardGoalKg >= 100) {
        setYardGoalKg(cloudYard.yardGoalKg);
        try {
          localStorage.setItem("pdv_dw_yard_goal_kg", String(cloudYard.yardGoalKg));
        } catch {}
      }
      if (typeof cloudYard.sellPricePerTon === "number" && cloudYard.sellPricePerTon >= 50) {
        if (!onSetSellPricePerTon) {
          setInternalSellPricePerTon(cloudYard.sellPricePerTon);
        } else {
          onSetSellPricePerTon(cloudYard.sellPricePerTon);
        }
        try {
          localStorage.setItem("pdv_dw_sell_price_per_ton", String(cloudYard.sellPricePerTon));
          localStorage.setItem("pdv_glass_price_ton", String(cloudYard.sellPricePerTon));
        } catch {}
      }
      if (typeof cloudYard.caderninhoDefaultPayDate === "string" && cloudYard.caderninhoDefaultPayDate.trim()) {
        setCaderninhoDefaultPayDate(cloudYard.caderninhoDefaultPayDate);
        try {
          localStorage.setItem("pdv_dw_caderninho_default_pay_date_v1", cloudYard.caderninhoDefaultPayDate);
        } catch {}
      }
      if (Array.isArray(cloudYard.otherScrapMaterials) && cloudYard.otherScrapMaterials.length > 0) {
        const mergedScrap = mergeScrapMaterialsWithDefaults(cloudYard.otherScrapMaterials, false);
        setOtherScrapMaterials(mergedScrap);
        try {
          localStorage.setItem("pdv_dw_other_scrap_materials_v1", JSON.stringify(mergedScrap));
        } catch {}
      }
      if (Array.isArray(cloudYard.scrapBuyers)) {
        setScrapBuyers(cloudYard.scrapBuyers);
        try {
          localStorage.setItem("pdv_dw_scrap_buyers_v1", JSON.stringify(cloudYard.scrapBuyers));
        } catch {}
      }
      if (Array.isArray(cloudYard.cashCycleClosings)) {
        setCashCycleClosings(cloudYard.cashCycleClosings);
        try {
          localStorage.setItem("pdv_dw_recycling_cash_closures_v1", JSON.stringify(cloudYard.cashCycleClosings));
        } catch {}
      }
      if (typeof cloudYard.cashCycleOpeningFloat === "number" && cloudYard.cashCycleOpeningFloat >= 0) {
        setCashCycleOpeningFloat(cloudYard.cashCycleOpeningFloat);
        try {
          localStorage.setItem("pdv_dw_recycling_opening_float_v1", String(cloudYard.cashCycleOpeningFloat));
        } catch {}
      }
      if (typeof cloudYard.cashCycleStartedAtIso === "string" && cloudYard.cashCycleStartedAtIso.trim()) {
        setCashCycleStartedAtIso(cloudYard.cashCycleStartedAtIso);
        try {
          localStorage.setItem("pdv_dw_recycling_cycle_start_v1", cloudYard.cashCycleStartedAtIso);
        } catch {}
      }
      if (Array.isArray(cloudYard.cashAdjustments)) {
        setCashAdjustments(cloudYard.cashAdjustments);
        try {
          localStorage.setItem("pdv_dw_recycling_cash_adjustments_v1", JSON.stringify(cloudYard.cashAdjustments));
        } catch {}
      }
      localMutationTsRef.current = cloudTs;
      try {
        localStorage.setItem("pdv_dw_last_updated_at", String(cloudTs));
        window.dispatchEvent(new CustomEvent("dw_glass_yard_updated"));
      } catch {}
    } finally {
      setTimeout(() => {
        isApplyingCloudRef.current = false;
      }, 200);
    }
  };

  // Escuta sincronizações globais disparadas pelo App.tsx / atalhos de sincronização
  useEffect(() => {
    const handleExternalCloudSyncApplied = (ev: any) => {
      const detail = ev?.detail;
      if (detail?.fromCloud && detail?.payload) {
        applyCloudPayloadToReactState(detail.payload);
      }
    };
    window.addEventListener("dw_glass_yard_updated", handleExternalCloudSyncApplied);
    return () => window.removeEventListener("dw_glass_yard_updated", handleExternalCloudSyncApplied);
  }, []);

  const pushYardDataToCloud = async (explicitTs?: number, forceNotify = false) => {
    try {
      const authInstance = getAuth();
      const uid = authInstance?.currentUser?.uid || (userId && userId !== "guest_visitor" ? userId : null);
      if (!db || !uid || !authInstance?.currentUser || authInstance.currentUser.uid !== uid || getIsFirestoreQuotaPaused()) {
        return;
      }
      setCloudSyncStatus("syncing");
      const ts = explicitTs || localMutationTsRef.current || Date.now();
      localMutationTsRef.current = ts;
      try {
        localStorage.setItem("pdv_dw_last_updated_at", String(ts));
      } catch {}
      const payload = {
        ...latestCloudPayloadRef.current,
        catalog: normalizeGlassCatalogList(latestCloudPayloadRef.current?.catalog || catalogRef.current),
        updatedAt: ts
      };
      await setDoc(
        doc(db, "userData", uid),
        {
          userId: uid,
          dwGlassYardData: payload
        },
        { merge: true }
      );
      setCloudSyncStatus("synced");
      if (forceNotify && showNotification) {
        showNotification("Pátio e códigos enviados para a nuvem! ☁️⬆️✅", "success");
      }
    } catch (err: any) {
      if (isQuotaExhaustedError(err)) {
        markFirestoreQuotaPaused();
      }
      setCloudSyncStatus("local_only");
    }
  };

  const handleManualCloudPull = async () => {
    const authInstance = getAuth();
    const uid = authInstance?.currentUser?.uid || activeAuthUid || (userId && userId !== "guest_visitor" ? userId : null);
    if (!db || !uid) {
      if (showNotification) showNotification("Entre na sua conta Google para puxar o Pátio da nuvem.", "warning");
      return;
    }
    setCloudSyncStatus("syncing");
    const res = await syncGlassYardWithCloud({ db, uid, mode: "pull" });
    setCloudSyncStatus(res.status === "error" || res.status === "offline_or_unauth" ? "local_only" : "synced");
    if (showNotification) {
      showNotification(
        res.message || "Pátio atualizado a partir da nuvem!",
        res.status === "pulled" ? "success" : res.status === "error" ? "error" : "info"
      );
    }
  };

  const handleSmartCloudSync = async () => {
    const authInstance = getAuth();
    const uid = authInstance?.currentUser?.uid || activeAuthUid || (userId && userId !== "guest_visitor" ? userId : null);
    if (!db || !uid) {
      if (showNotification) showNotification("Entre na sua conta Google para sincronizar os pátios.", "warning");
      return;
    }
    setCloudSyncStatus("syncing");
    const res = await syncGlassYardWithCloud({ db, uid, mode: "auto" });
    setCloudSyncStatus(res.status === "error" || res.status === "offline_or_unauth" ? "local_only" : "synced");
    if (showNotification && res.message) {
      showNotification(res.message, res.status === "error" ? "error" : "success");
    }
  };

  // Escuta conta logada e sincroniza Pátio/Códigos em tempo real com userData/{uid}
  useEffect(() => {
    if (!db) {
      setCloudSyncStatus("local_only");
      return;
    }
    let unsubSnap: (() => void) | null = null;
    let unsubAuth: (() => void) | null = null;
    try {
      const authInstance = getAuth();
      const attachUserListener = (uid: string | null) => {
        if (unsubSnap) {
          unsubSnap();
          unsubSnap = null;
        }
        if (!uid || uid === "guest_visitor" || getIsFirestoreQuotaPaused()) {
          setActiveAuthUid(null);
          setCloudSyncStatus("local_only");
          return;
        }
        setActiveAuthUid(uid);
        setCloudSyncStatus("syncing");
        const userDocRef = doc(db, "userData", uid);
        unsubSnap = onSnapshot(
          userDocRef,
          (snap) => {
            if (!snap.exists()) {
              setCloudSyncStatus("synced");
              return;
            }
            const cloudYard = snap.data()?.dwGlassYardData;
            if (cloudYard && typeof cloudYard === "object") {
              const cloudTs = Number(cloudYard.updatedAt) || 0;
              const localTs = localMutationTsRef.current || 0;
              const localHasData = hasMeaningfulGlassYardData(latestCloudPayloadRef.current);
              const cloudHasData = hasMeaningfulGlassYardData(cloudYard);
              const shouldPull =
                !snap.metadata.hasPendingWrites &&
                (cloudTs > localTs || (!localHasData && cloudHasData));

              if (shouldPull) {
                applyCloudPayloadToReactState(cloudYard);
              } else if (!hasHydratedCloudOnceRef.current && (localTs > cloudTs || (localHasData && !cloudHasData))) {
                pushYardDataToCloud(localTs || Date.now());
              }
            } else if (!hasHydratedCloudOnceRef.current && (localMutationTsRef.current > 0 || hasMeaningfulGlassYardData(latestCloudPayloadRef.current))) {
              pushYardDataToCloud(localMutationTsRef.current || Date.now());
            }
            hasHydratedCloudOnceRef.current = true;
            setCloudSyncStatus("synced");
          },
          () => {
            setCloudSyncStatus("local_only");
          }
        );
      };

      unsubAuth = onAuthStateChanged(authInstance, (currentUser) => {
        attachUserListener(currentUser?.uid || null);
      });
    } catch {
      setCloudSyncStatus("local_only");
    }

    return () => {
      if (unsubAuth) unsubAuth();
      if (unsubSnap) unsubSnap();
    };
  }, [db, userId]);

  // Sincronização em tempo real da Galeria de Momentos da Reciclagem (Nuvem + Cache Local)
  useEffect(() => {
    let cancelled = false;
    const effectiveUid = activeAuthUid || (userId && userId !== "guest_visitor" ? userId : null);

    readLocalGalleryCache(effectiveUid).then((cached) => {
      if (!cancelled && cached.length > 0) {
        setGalleryPhotos((prev) => {
          const map = new Map<string, RecyclingMomentPhoto>();
          for (const p of prev) map.set(p.id, p);
          for (const p of cached) {
            if (!map.has(p.id)) map.set(p.id, p);
          }
          return Array.from(map.values()).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        });
      }
    });

    if (!db || !effectiveUid || getIsFirestoreQuotaPaused()) {
      return () => {
        cancelled = true;
      };
    }

    void verifyFirestoreGalleryConnection(db);
    void syncPendingLocalPhotosToCloud({ db, uid: effectiveUid }).then((res) => {
      if (!cancelled && res.syncedCount > 0) {
        setGalleryPhotos((prev) =>
          prev.map((p) => (p.syncStatus === "pending" ? { ...p, syncStatus: "synced" } : p))
        );
      }
    });

    const unsubGallery = subscribeCloudRecyclingGallery({
      db,
      uid: effectiveUid,
      onPhotosUpdate: (cloudPhotos) => {
        if (cancelled) return;
        setGalleryPhotos((prev) => {
          const pendingLocal = prev.filter(
            (p) => p.syncStatus === "pending" && !cloudPhotos.some((c) => c.id === p.id)
          );
          return [...pendingLocal, ...cloudPhotos].sort(
            (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
          );
        });
      }
    });

    return () => {
      cancelled = true;
      unsubGallery();
    };
  }, [db, activeAuthUid, userId]);

  // Debounce sync para nuvem quando dados do Pátio ou Códigos mudarem localmente
  useEffect(() => {
    if (isApplyingCloudRef.current || !activeAuthUid || !db || getIsFirestoreQuotaPaused()) return;
    const timer = setTimeout(() => {
      if (localMutationTsRef.current > 0) {
        pushYardDataToCloud(localMutationTsRef.current);
      }
    }, 1200);
    return () => clearTimeout(timer);
  }, [
    catalog,
    collaborators,
    purchaseHistory,
    paymentHistory,
    truckShipments,
    yardGoalKg,
    activeSellPricePerTon,
    otherScrapMaterials,
    scrapSalesHistory,
    caderninhoDefaultPayDate,
    activeAuthUid
  ]);

  const otherMaterialsTotalKg = useMemo(() => {
    return roundWeightKg(
      otherScrapMaterials.reduce(
        (acc, m) => acc + (resolveScrapMaterialUnit(m) !== "L" ? Number(m.stockKg) || 0 : 0),
        0
      )
    );
  }, [otherScrapMaterials]);

  const otherMaterialsTotalLiters = useMemo(() => {
    return roundWeightKg(
      otherScrapMaterials.reduce(
        (acc, m) => acc + (resolveScrapMaterialUnit(m) === "L" ? Number(m.stockKg) || 0 : 0),
        0
      )
    );
  }, [otherScrapMaterials]);

  const otherMaterialsTotalUnits = useMemo(() => {
    return otherScrapMaterials.reduce((acc, m) => acc + (Number(m.stockUnits) || 0), 0);
  }, [otherScrapMaterials]);

  // Contabilidade completa por material no Centro de Reciclagem: Quanto Paguei × Quanto Vão Me Pagar × Meu Lucro
  const recyclingProfitAccounting = useMemo(() => {
    const activeScrapPurchases = purchaseHistory.filter((t) => !t.isCancelled && t.isScrapPurchase);
    const byMaterial = otherScrapMaterials.map((mat) => {
      const unitType = resolveScrapMaterialUnit(mat);
      const stockKg = Math.max(0, Number(mat.stockKg) || 0);
      const buyPricePerKg = Math.max(0, Number(mat.buyPricePerKg) || 0);
      const sellPricePerKg = Math.max(0, Number(mat.sellPricePerKg) || 0);
      const hasBothPrices = buyPricePerKg > 0 && sellPricePerKg > 0;
      const profitPerKg = sellPricePerKg > 0 ? sellPricePerKg - buyPricePerKg : 0;
      const marginPct = hasBothPrices ? ((sellPricePerKg - buyPricePerKg) / buyPricePerKg) * 100 : 0;

      const stockInvestedAmount = Number((stockKg * buyPricePerKg).toFixed(2));
      const stockResaleValue = sellPricePerKg > 0 ? Number((stockKg * sellPricePerKg).toFixed(2)) : 0;
      const stockExpectedProfit = sellPricePerKg > 0 ? Number((stockKg * (sellPricePerKg - buyPricePerKg)).toFixed(2)) : 0;

      let realizedBoughtKg = 0;
      let realizedPaidTotal = 0;
      activeScrapPurchases.forEach((ticket) => {
        ticket.items.forEach((it) => {
          const matchesId = it.materialId === mat.id;
          const matchesName = !it.materialId && it.name.toLowerCase().includes(mat.name.toLowerCase());
          if (matchesId || matchesName) {
            realizedBoughtKg += Math.max(0, Number(it.totalWeightKg) || 0);
            realizedPaidTotal += Math.max(0, Number(it.costPaid) || 0);
          }
        });
      });

      const matSales = scrapSalesHistory.filter((s) => !s.isCancelled && s.materialId === mat.id);
      const realizedSoldKg = matSales.reduce((acc, s) => acc + Math.max(0, Number(s.weightKg) || 0), 0);
      const realizedRevenueTotal = matSales.reduce((acc, s) => acc + Math.max(0, Number(s.revenueReceived) || 0), 0);
      const realizedSaleCostTotal = matSales.reduce((acc, s) => acc + Math.max(0, Number(s.estimatedBuyCost) || 0), 0);
      const realizedProfitTotal = matSales.reduce((acc, s) => acc + (Number(s.profitAmount) || 0), 0);

      return {
        material: mat,
        unitType,
        stockKg,
        buyPricePerKg,
        sellPricePerKg,
        hasBothPrices,
        profitPerKg,
        marginPct,
        stockInvestedAmount,
        stockResaleValue,
        stockExpectedProfit,
        realizedBoughtKg: roundWeightKg(realizedBoughtKg),
        realizedPaidTotal: Number(realizedPaidTotal.toFixed(2)),
        realizedSoldKg: roundWeightKg(realizedSoldKg),
        realizedRevenueTotal: Number(realizedRevenueTotal.toFixed(2)),
        realizedSaleCostTotal: Number(realizedSaleCostTotal.toFixed(2)),
        realizedProfitTotal: Number(realizedProfitTotal.toFixed(2))
      };
    });

    const totals = byMaterial.reduce(
      (acc, row) => ({
        stockKg: row.unitType === "L" ? acc.stockKg : roundWeightKg(acc.stockKg + row.stockKg),
        stockLiters: row.unitType === "L" ? roundWeightKg(acc.stockLiters + row.stockKg) : acc.stockLiters,
        stockInvestedAmount: acc.stockInvestedAmount + row.stockInvestedAmount,
        stockResaleValue: acc.stockResaleValue + row.stockResaleValue,
        stockExpectedProfit: acc.stockExpectedProfit + row.stockExpectedProfit,
        realizedBoughtKg: row.unitType === "L" ? acc.realizedBoughtKg : roundWeightKg(acc.realizedBoughtKg + row.realizedBoughtKg),
        realizedBoughtLiters: row.unitType === "L" ? roundWeightKg(acc.realizedBoughtLiters + row.realizedBoughtKg) : acc.realizedBoughtLiters,
        realizedPaidTotal: acc.realizedPaidTotal + row.realizedPaidTotal,
        realizedSoldKg: row.unitType === "L" ? acc.realizedSoldKg : roundWeightKg(acc.realizedSoldKg + row.realizedSoldKg),
        realizedSoldLiters: row.unitType === "L" ? roundWeightKg(acc.realizedSoldLiters + row.realizedSoldKg) : acc.realizedSoldLiters,
        realizedRevenueTotal: acc.realizedRevenueTotal + row.realizedRevenueTotal,
        realizedProfitTotal: acc.realizedProfitTotal + row.realizedProfitTotal
      }),
      {
        stockKg: 0,
        stockLiters: 0,
        stockInvestedAmount: 0,
        stockResaleValue: 0,
        stockExpectedProfit: 0,
        realizedBoughtKg: 0,
        realizedBoughtLiters: 0,
        realizedPaidTotal: 0,
        realizedSoldKg: 0,
        realizedSoldLiters: 0,
        realizedRevenueTotal: 0,
        realizedProfitTotal: 0
      }
    );

    const byMaterialMap = new Map(byMaterial.map((r) => [r.material.id, r]));
    return { byMaterial, byMaterialMap, totals };
  }, [otherScrapMaterials, purchaseHistory, scrapSalesHistory]);

  const selectedScaleMaterial = useMemo(() => {
    return otherScrapMaterials.find((m) => m.id === scaleSelectedMaterialId) || otherScrapMaterials[0];
  }, [otherScrapMaterials, scaleSelectedMaterialId]);

  const selectedScaleUnit: ScrapUnitType = resolveScrapMaterialUnit(selectedScaleMaterial);

  useEffect(() => {
    const buyP = selectedScaleMaterial?.buyPricePerKg || 0;
    const sellP = selectedScaleMaterial?.sellPricePerKg || 0;
    const targetInputP = isScrapFounderActive ? (sellP > 0 ? sellP : buyP) : buyP;
    setScalePricePerKgInput(targetInputP > 0 ? String(targetInputP).replace(".", ",") : "");
    setScaleSellPricePerKgInput(sellP > 0 ? String(sellP).replace(".", ",") : "");
  }, [selectedScaleMaterial?.id, isScrapFounderActive]);

  const handleUpdateScrapPricePerKg = (materialId: string, newPrice: number) => {
    const cleanPrice = Math.max(0, Number.isFinite(newPrice) ? newPrice : 0);
    markLocalYardMutation();
    setOtherScrapMaterials((prev) =>
      prev.map((m) => (m.id === materialId ? { ...m, buyPricePerKg: cleanPrice } : m))
    );
    if (selectedScaleMaterial?.id === materialId) {
      setScalePricePerKgInput(cleanPrice > 0 ? String(cleanPrice).replace(".", ",") : "");
    }
  };

  const handleUpdateScrapPrices = (materialId: string, newBuyPrice: number, newSellPrice: number) => {
    const cleanBuy = Math.max(0, Number.isFinite(newBuyPrice) ? newBuyPrice : 0);
    const cleanSell = Math.max(0, Number.isFinite(newSellPrice) ? newSellPrice : 0);
    markLocalYardMutation();
    setOtherScrapMaterials((prev) =>
      prev.map((m) =>
        m.id === materialId ? { ...m, buyPricePerKg: cleanBuy, sellPricePerKg: cleanSell } : m
      )
    );
    if (selectedScaleMaterial?.id === materialId) {
      setScalePricePerKgInput(cleanBuy > 0 ? String(cleanBuy).replace(".", ",") : "");
      setScaleSellPricePerKgInput(cleanSell > 0 ? String(cleanSell).replace(".", ",") : "");
    }
  };

  const scaleGrossKg = useMemo(() => {
    const raw = parseFloat(scaleGrossInput.replace(",", ".")) || 0;
    return Math.max(0, scaleUnitMode === "g" ? raw / 1000 : raw);
  }, [scaleGrossInput, scaleUnitMode]);

  const scaleTareKg = useMemo(() => {
    const raw = parseFloat(scaleTareInput.replace(",", ".")) || 0;
    return Math.max(0, scaleUnitMode === "g" ? raw / 1000 : raw);
  }, [scaleTareInput, scaleUnitMode]);

  const scaleAppliedTareKg = useMemo(() => {
    return scaleSubtractTare ? scaleTareKg : 0;
  }, [scaleSubtractTare, scaleTareKg]);

  const scaleCurrentNetKg = useMemo(() => {
    return Math.max(0, scaleGrossKg - scaleAppliedTareKg);
  }, [scaleGrossKg, scaleAppliedTareKg]);

  const scaleQueueTotalNetKg = useMemo(() => {
    return scaleQueueReadings.reduce((sum, r) => sum + r.netKg, 0);
  }, [scaleQueueReadings]);

  const scaleEffectivePricePerKg = useMemo(() => {
    const parsed = parseFloat(scalePricePerKgInput.replace(",", "."));
    if (Number.isFinite(parsed) && parsed >= 0 && scalePricePerKgInput.trim() !== "") return parsed;
    if (isScrapFounderActive) {
      return (selectedScaleMaterial?.sellPricePerKg || 0) > 0
        ? selectedScaleMaterial?.sellPricePerKg || 0
        : selectedScaleMaterial?.buyPricePerKg || 0;
    }
    return selectedScaleMaterial?.buyPricePerKg || 0;
  }, [
    scalePricePerKgInput,
    isScrapFounderActive,
    selectedScaleMaterial?.buyPricePerKg,
    selectedScaleMaterial?.sellPricePerKg
  ]);

  const scaleCombinedWeightKg = roundWeightKg(scaleQueueTotalNetKg + scaleCurrentNetKg);
  const scaleCurrentPayable = computeScrapLineTotal(scaleCurrentNetKg, scaleEffectivePricePerKg);
  const scaleTotalPayable = computeScrapLineTotal(scaleCombinedWeightKg, scaleEffectivePricePerKg);

  const appendHardwareLog = (msg: string, status: "ok" | "info" | "warn" = "info") => {
    const time = new Date().toLocaleTimeString("pt-BR");
    setHardwareTestLogs((prev) => [{ id: `${Date.now()}_${Math.random()}`, time, msg, status }, ...prev].slice(0, 12));
  };

  const handleToggleVoiceAnnouncer = () => {
    const next = !voiceAnnouncerEnabled;
    setVoiceAnnouncerEnabledState(next);
    setVoiceAnnouncerEnabled(next);
    if (next) {
      speakYardAnnouncement("Locutor de voz ativado na caixa de som.", { force: true });
      appendHardwareLog("Locutor IA ativado para anunciar pesagens e totais na caixa de som.", "ok");
    } else {
      stopYardAnnouncement();
      appendHardwareLog("Locutor IA silenciado.", "info");
    }
  };

  const handleConnectBluetoothScale = async () => {
    if (!isBluetoothScaleSupported()) {
      const msg =
        "Bluetooth direto da balança funciona no Google Chrome (Android ou PC). Se sua balança de gancho não tiver Bluetooth, olhe o visor e digite o peso ou toque em Falar Peso!";
      setBleStatusMsg(msg);
      appendHardwareLog(msg, "warn");
      if (showNotification) showNotification(msg, "info");
      return;
    }

    try {
      setBleStatusMsg("Buscando balança Bluetooth...");
      const conn = await connectBluetoothHookScale({
        onWeightKg: (kg) => {
          setScaleUnitMode("kg");
          setScaleGrossInput(kg.toFixed(3).replace(/\.?0+$/, "") || "0");
        },
        onStatus: (statusMsg) => {
          setBleStatusMsg(statusMsg);
        },
        onDisconnect: () => {
          setBleConnected(false);
          setBleDeviceName(null);
          bleConnectionRef.current = null;
          setBleStatusMsg("Balança Bluetooth desconectada.");
          appendHardwareLog("Balança Bluetooth desconectada.", "warn");
        }
      });
      bleConnectionRef.current = conn;
      setBleConnected(true);
      setBleDeviceName(conn.deviceName);
      appendHardwareLog(`Balança Bluetooth conectada: ${conn.deviceName}.`, "ok");
      if (voiceAnnouncerEnabled) {
        speakYardAnnouncement(`Balança Bluetooth ${conn.deviceName} conectada.`);
      }
      if (showNotification) {
        showNotification(`Balança Bluetooth "${conn.deviceName}" conectada! 📡⚖️`, "success");
      }
    } catch (err: any) {
      setBleConnected(false);
      if (err?.name !== "NotFoundError") {
        const msg = err?.message || "Não foi possível parear a balança Bluetooth.";
        setBleStatusMsg(msg);
        appendHardwareLog(msg, "warn");
        if (showNotification) showNotification(msg, "info");
      } else {
        setBleStatusMsg(null);
      }
    }
  };

  const handleDisconnectBluetoothScale = () => {
    try {
      bleConnectionRef.current?.disconnect();
    } catch {}
    bleConnectionRef.current = null;
    setBleConnected(false);
    setBleDeviceName(null);
    setBleStatusMsg("Balança Bluetooth desconectada.");
  };

  const handleToggleVoiceWeight = () => {
    if (isVoiceListening) {
      voiceDictationStopRef.current?.();
      voiceDictationStopRef.current = null;
      setIsVoiceListening(false);
      return;
    }
    if (!isVoiceWeightSupported()) {
      const msg = "Ditado por voz não está disponível neste navegador. Digite o peso direto do visor da balança.";
      setVoiceTranscriptMsg(msg);
      if (showNotification) showNotification(msg, "info");
      return;
    }

    setIsVoiceListening(true);
    setVoiceTranscriptMsg("🎤 Fale o peso (ex: 3 quilos e 200 ou 850 gramas)...");
    voiceDictationStopRef.current = startVoiceWeightDictation({
      onWeightKg: (kg, transcript) => {
        setScaleUnitMode("kg");
        setScaleGrossInput(kg.toFixed(3).replace(/\.?0+$/, "") || "0");
        const okMsg = `🎤 Ouvi "${transcript}" → ${formatQuantityDetailed(kg, selectedScaleUnit)}`;
        setVoiceTranscriptMsg(okMsg);
        appendHardwareLog(`Ditado por voz aplicado: ${formatQuantityDetailed(kg, selectedScaleUnit)} ("${transcript}").`, "ok");
        if (voiceAnnouncerEnabled) {
          const spoken =
            selectedScaleUnit === "L"
              ? `${Math.floor(kg)} litros e ${Math.round((kg - Math.floor(kg)) * 1000)} mililitros`
              : formatWeightKgForSpeech(kg);
          speakYardAnnouncement(`Quantidade anotada: ${spoken}.`);
        }
      },
      onError: (errMsg) => {
        setVoiceTranscriptMsg(`⚠️ ${errMsg}`);
        appendHardwareLog(errMsg, "warn");
      },
      onEnd: () => {
        setIsVoiceListening(false);
        voiceDictationStopRef.current = null;
      }
    });
  };

  const filteredScrapMaterials = useMemo(() => {
    const q = scrapSearchQuery.trim().toLowerCase();
    return otherScrapMaterials.filter((mat) => {
      if (scrapCategoryFilter !== "todos" && (mat.categoryGroup || "outros") !== scrapCategoryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = `${mat.name} ${mat.notes || ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [otherScrapMaterials, scrapCategoryFilter, scrapSearchQuery]);

  const handleDisconnectUsbScale = async () => {
    serialReaderCancelRef.current = true;
    setSerialConnected(false);
    try {
      if (serialPortRef.current && typeof serialPortRef.current.close === "function") {
        await serialPortRef.current.close();
      }
    } catch {}
    serialPortRef.current = null;
    setSerialStatusMsg("Balança USB desconectada. Você pode digitar o peso do visor normalmente.");
  };

  const handleConnectUsbScale = async () => {
    const navAny = navigator as any;
    if (!navAny || !navAny.serial) {
      setSerialStatusMsg(
        "Este celular/navegador não usa cabo USB direto (Web Serial). Sem problemas: use Bluetooth, Falar Peso ou digite o peso do visor abaixo!"
      );
      if (showNotification) {
        showNotification("Use Bluetooth, Falar Peso ou digite o peso do visor no campo abaixo! ⚖️", "info");
      }
      return;
    }

    try {
      const port = await navAny.serial.requestPort();
      await port.open({ baudRate: 9600 });
      serialPortRef.current = port;
      serialReaderCancelRef.current = false;
      setSerialConnected(true);
      setSerialStatusMsg("Balança USB conectada! Lendo peso em tempo real...");
      appendHardwareLog("Balança USB/Serial conectada com sucesso.", "ok");
      if (showNotification) {
        showNotification("Balança digital USB conectada ao app! ⚖️🔌", "success");
      }

      const decoder = new TextDecoderStream();
      port.readable.pipeTo(decoder.writable).catch(() => {});
      const reader = decoder.readable.getReader();
      let buffer = "";

      while (!serialReaderCancelRef.current) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) {
          buffer += value;
          const lines = buffer.split(/[\r\n]+/);
          buffer = lines.pop() || "";
          for (const line of lines) {
            const match = line.match(/(\d+[.,]\d+|\d+)/);
            if (match) {
              const numericWeight = parseFloat(match[1].replace(",", "."));
              if (!isNaN(numericWeight) && numericWeight >= 0) {
                setScaleUnitMode("kg");
                setScaleGrossInput(numericWeight.toFixed(3).replace(/\.?0+$/, "") || "0");
              }
            }
          }
        }
      }
      reader.releaseLock();
    } catch (err: any) {
      setSerialConnected(false);
      if (err?.name !== "NotFoundError") {
        setSerialStatusMsg("Não foi possível ler a porta USB. Digite o peso direto do visor da sua balança.");
      }
    }
  };

  const handleAddReadingToScaleQueue = () => {
    if (scaleCurrentNetKg <= 0) {
      if (showNotification) showNotification("Digite o peso da balança maior que a tara antes de somar na lista.", "warning");
      return;
    }
    setScaleQueueReadings((prev) => [
      ...prev,
      {
        id: `pesada_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        grossKg: scaleGrossKg,
        tareKg: scaleAppliedTareKg,
        netKg: scaleCurrentNetKg,
        label: `Pesada #${prev.length + 1}`
      }
    ]);
    if (voiceAnnouncerEnabled) {
      const spoken =
        selectedScaleUnit === "L"
          ? `${Math.floor(scaleCurrentNetKg)} litros e ${Math.round((scaleCurrentNetKg - Math.floor(scaleCurrentNetKg)) * 1000)} mililitros`
          : formatWeightKgForSpeech(scaleCurrentNetKg);
      speakYardAnnouncement(`Pesada adicionada: ${spoken}.`);
    }
    setScaleGrossInput("");
    playScannerBeep(980, 0.06);
  };

  const scrapBasketStats = useMemo(() => {
    const totalWeightKg = roundWeightKg(
      scrapBasket.reduce((s, item) => s + (resolveScrapMaterialUnit(item) !== "L" ? Math.max(0, item.weightKg) : 0), 0)
    );
    const totalLiters = roundWeightKg(
      scrapBasket.reduce((s, item) => s + (resolveScrapMaterialUnit(item) === "L" ? Math.max(0, item.weightKg) : 0), 0)
    );
    const totalUnits = scrapBasket.reduce((s, item) => s + Math.max(0, item.units), 0);
    // Soma exatamente os valores já arredondados de cada linha para bater centavo por centavo com o recibo!
    const subtotal = roundCurrencyBrl(
      scrapBasket.reduce((s, item) => s + computeScrapLineTotal(item.weightKg, item.pricePerKg), 0)
    );
    const bonus = roundCurrencyBrl(parseFloat(scrapBasketBonusInput.replace(",", ".")) || 0);
    const discount = roundCurrencyBrl(parseFloat(scrapBasketDiscountInput.replace(",", ".")) || 0);
    const rawNet = Math.round(((subtotal + bonus - discount) + Number.EPSILON) * 100) / 100;
    const netPayable = Math.max(0, roundCurrencyBrl(rawNet));
    const remainingDebt = rawNet < 0 ? roundCurrencyBrl(Math.abs(rawNet)) : 0;
    return { totalWeightKg, totalLiters, totalUnits, subtotal, bonus, discount, netPayable, remainingDebt };
  }, [scrapBasket, scrapBasketBonusInput, scrapBasketDiscountInput]);

  useEffect(() => {
    const mat = otherScrapMaterials.find((m) => m.id === scrapBasketQuickMatId);
    if (mat) {
      const targetP = isScrapFounderActive
        ? (mat.sellPricePerKg || 0) > 0
          ? mat.sellPricePerKg || 0
          : mat.buyPricePerKg
        : mat.buyPricePerKg;
      setScrapBasketQuickPrice(targetP > 0 ? String(targetP).replace(".", ",") : "");
    }
  }, [scrapBasketQuickMatId, isScrapFounderActive]);

  const handleAddItemToScrapBasket = ({
    material,
    weightKg,
    units,
    pricePerKg,
    sellPricePerKg,
    addToStock
  }: {
    material: OtherScrapMaterial;
    weightKg: number;
    units?: number;
    pricePerKg: number;
    sellPricePerKg?: number;
    addToStock: boolean;
  }) => {
    const cleanW = roundWeightKg(weightKg);
    const cleanP = Math.max(0, Number.isFinite(pricePerKg) ? pricePerKg : 0);
    const cleanSellP =
      typeof sellPricePerKg === "number" && Number.isFinite(sellPricePerKg) && sellPricePerKg > 0
        ? roundCurrencyBrl(sellPricePerKg)
        : Math.max(0, Number(material.sellPricePerKg) || 0);
    const cleanU = Math.max(0, Math.round(units || 0));
    const unitLabel = resolveScrapMaterialUnit(material);
    if (cleanW <= 0 && cleanU <= 0) {
      if (showNotification) {
        showNotification(
          unitLabel === "L" ? "Informe os litros (L) antes de somar no recibo." : "Informe o peso (kg) antes de somar no recibo.",
          "warning"
        );
      }
      return;
    }

    const rowValue = computeScrapLineTotal(cleanW, cleanP);
    const nextSubtotal = roundCurrencyBrl(scrapBasketStats.subtotal + rowValue);

    setScrapBasket((prev) => [
      ...prev,
      {
        id: `basket_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        materialId: material.id,
        materialName: material.name,
        emoji: material.emoji,
        unitLabel,
        weightKg: cleanW,
        units: cleanU,
        pricePerKg: cleanP,
        sellPricePerKg: cleanSellP > 0 ? cleanSellP : undefined,
        addToStock
      }
    ]);
    playScannerBeep(1040, 0.07);
    if (voiceAnnouncerEnabled) {
      const spokenQty =
        unitLabel === "L"
          ? `${Math.floor(cleanW)} litros e ${Math.round((cleanW - Math.floor(cleanW)) * 1000)} mililitros`
          : formatWeightKgForSpeech(cleanW);
      const spokenLine =
        rowValue > 0
          ? `${material.name}, ${spokenQty}, ${formatCurrencyPtBrForSpeech(rowValue)}. Parcial do recibo: ${formatCurrencyPtBrForSpeech(nextSubtotal)}.`
          : `${material.name}, ${spokenQty} somado no recibo.`;
      speakYardAnnouncement(spokenLine);
    }
    if (showNotification) {
      showNotification(
        `${material.emoji} ${material.name} (${formatQuantityDetailed(cleanW, unitLabel)} • R$ ${rowValue.toFixed(2).replace(".", ",")}) somado no Recibo do Dia! 🧺`,
        "success"
      );
    }
  };

  const resolveScrapCollaboratorTarget = ({
    collabChoiceId,
    collabMode,
    customName,
    wantCaderninho
  }: {
    collabChoiceId: string;
    collabMode: "cadastrado" | "sem_nome" | "nome_avulso";
    customName: string;
    wantCaderninho: boolean;
  }): {
    displayName: string;
    matchedCollab: CollaboratorAccount | null;
    isFounder: boolean;
    createdNewCollab: CollaboratorAccount | null;
  } => {
    if (collabMode === "sem_nome") {
      return {
        displayName: "Reciclador Avulso (Sem Nome)",
        matchedCollab: null,
        isFounder: false,
        createdNewCollab: null
      };
    }
    if (collabMode === "nome_avulso") {
      const trimmed = customName.trim();
      if (!trimmed) {
        return {
          displayName: "Reciclador Avulso (Sem Nome)",
          matchedCollab: null,
          isFounder: false,
          createdNewCollab: null
        };
      }
      const existing = collaborators.find((c) => c.name.toLowerCase() === trimmed.toLowerCase());
      if (existing) {
        return {
          displayName: existing.name,
          matchedCollab: existing,
          isFounder: !!existing.isFounder,
          createdNewCollab: null
        };
      }
      if (wantCaderninho) {
        const newCollab: CollaboratorAccount = {
          id: `collab_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          name: trimmed,
          notes: "Cadastrado direto na pesagem/recibo",
          createdAt: new Date().toLocaleDateString("pt-BR"),
          totalDeliveries: 0,
          totalBottles: 0,
          totalWeightKg: 0,
          totalEarned: 0,
          totalPaid: 0,
          balancePending: 0
        };
        return {
          displayName: newCollab.name,
          matchedCollab: newCollab,
          isFounder: false,
          createdNewCollab: newCollab
        };
      }
      return {
        displayName: trimmed,
        matchedCollab: null,
        isFounder: false,
        createdNewCollab: null
      };
    }

    const found = collaborators.find((c) => c.id === collabChoiceId) || collaborators[0];
    return {
      displayName: found?.name || "Reciclador Avulso (Sem Nome)",
      matchedCollab: found || null,
      isFounder: !!found?.isFounder,
      createdNewCollab: null
    };
  };

  const commitScrapItemsWithAdjustments = ({
    entries,
    collabChoiceId,
    collabMode = scrapCollabMode,
    customName = scrapCustomCollabName,
    mode,
    bonusAmount = 0,
    bonusReason = "",
    discountAmount = 0,
    discountReason = "",
    partialPaidNow = 0,
    partialNowMethod = "dinheiro",
    splitCashAmount = 0,
    splitPixAmount = 0,
    partialRemainingPref = "pix_ou_dinheiro",
    partialDueDate = ""
  }: {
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
    mode: "pago_dinheiro" | "pago_pix" | "pago_pix_dinheiro" | "parcial" | "caderninho" | "so_estoque";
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
  }) => {
    const validEntries = entries.filter((e) => e.weightKg > 0 || e.units > 0);
    if (validEntries.length === 0) return false;

    const totalWeightKg = roundWeightKg(
      validEntries.reduce((s, e) => s + (resolveScrapMaterialUnit(e.material) !== "L" ? Math.max(0, e.weightKg) : 0), 0)
    );
    const totalLiters = roundWeightKg(
      validEntries.reduce((s, e) => s + (resolveScrapMaterialUnit(e.material) === "L" ? Math.max(0, e.weightKg) : 0), 0)
    );
    const totalUnits = validEntries.reduce((s, e) => s + Math.max(0, Math.round(e.units)), 0);
    // Garante que o subtotal seja a soma exata dos valores arredondados de cada item do recibo
    const subtotalAmount = roundCurrencyBrl(
      validEntries.reduce((s, e) => s + computeScrapLineTotal(e.weightKg, e.pricePerKg), 0)
    );
    const cleanBonus = roundCurrencyBrl(bonusAmount || 0);
    const cleanDiscount = roundCurrencyBrl(discountAmount || 0);
    const netTotalAmount = Math.max(
      0,
      roundCurrencyBrl(subtotalAmount + cleanBonus - cleanDiscount)
    );

    const isPartialMode = mode === "parcial";
    const clampedPartialPaid = isPartialMode
      ? Math.min(netTotalAmount, Math.max(0, roundCurrencyBrl(partialPaidNow || 0)))
      : 0;
    const partialRemainingAmt = isPartialMode
      ? Math.max(0, roundCurrencyBrl(netTotalAmount - clampedPartialPaid))
      : 0;

    if (isPartialMode && clampedPartialPaid <= 0 && netTotalAmount > 0) {
      if (showNotification) {
        showNotification("Digite quanto está pagando agora (ex: R$ 6,00) ou selecione Caderninho.", "warning");
      }
      return false;
    }

    const isCaderninhoRequested = mode === "caderninho" || (isPartialMode && partialRemainingAmt > 0);
    const resolved = resolveScrapCollaboratorTarget({
      collabChoiceId,
      collabMode,
      customName,
      wantCaderninho: isCaderninhoRequested
    });

    if (isCaderninhoRequested && !resolved.matchedCollab) {
      if (showNotification) {
        showNotification(
          isPartialMode
            ? "Para deixar restante pendente no Caderninho, escolha um colaborador ou digite o nome dele!"
            : "Para anotar no Caderninho, escolha um colaborador ou digite o nome dele!",
          "warning"
        );
      }
      return false;
    }

    markLocalYardMutation();

    const isFounder = resolved.isFounder;

    // 1. Atualiza estoque & preços (compra + revenda) dos materiais lançados
    setOtherScrapMaterials((prev) =>
      prev.map((m) => {
        const matchingEntries = validEntries.filter((e) => e.material.id === m.id);
        if (matchingEntries.length === 0) return m;
        const addKg = matchingEntries.reduce((s, e) => s + (e.addWeightToStock ? Math.max(0, e.weightKg) : 0), 0);
        const addUn = matchingEntries.reduce((s, e) => s + (e.addWeightToStock ? Math.max(0, Math.round(e.units)) : 0), 0);
        const lastEntry = matchingEntries[matchingEntries.length - 1];
        const lastPrice = lastEntry.pricePerKg;
        const lastSellPrice =
          typeof lastEntry.sellPricePerKg === "number" && lastEntry.sellPricePerKg > 0
            ? roundCurrencyBrl(lastEntry.sellPricePerKg)
            : Number(m.sellPricePerKg) || 0;
        const baseOwnKg = typeof m.ownStockKg === "number" ? m.ownStockKg : 0;
        const baseBoughtKg =
          typeof m.boughtStockKg === "number" ? m.boughtStockKg : Math.max(0, roundWeightKg(m.stockKg - baseOwnKg));
        return {
          ...m,
          buyPricePerKg: Math.max(0, Number.isFinite(lastPrice) ? lastPrice : m.buyPricePerKg),
          sellPricePerKg: Math.max(0, lastSellPrice),
          stockKg: Number((m.stockKg + addKg).toFixed(3)),
          boughtStockKg: isFounder ? baseBoughtKg : Number((baseBoughtKg + addKg).toFixed(3)),
          ownStockKg: isFounder ? Number((baseOwnKg + addKg).toFixed(3)) : baseOwnKg,
          stockUnits: (m.stockUnits || 0) + addUn
        };
      })
    );
    const isSplitCashPixMode = mode === "pago_pix_dinheiro";
    const clampedSplitCash = isSplitCashPixMode
      ? Math.min(netTotalAmount, Math.max(0, roundCurrencyBrl(splitCashAmount || 0)))
      : 0;
    const clampedSplitPix = isSplitCashPixMode
      ? Math.min(roundCurrencyBrl(netTotalAmount - clampedSplitCash), Math.max(0, roundCurrencyBrl(splitPixAmount || 0)))
      : 0;
    const effectivePaidNowAmt = isFounder
      ? 0
      : mode === "pago_dinheiro" || mode === "pago_pix"
      ? netTotalAmount
      : isSplitCashPixMode
      ? roundCurrencyBrl(clampedSplitCash + clampedSplitPix)
      : isPartialMode
      ? clampedPartialPaid
      : 0;
    const effectiveRemainingAmt = isFounder ? 0 : Math.max(0, roundCurrencyBrl(netTotalAmount - effectivePaidNowAmt));
    const paidFullNow = !isFounder && effectivePaidNowAmt > 0 && effectiveRemainingAmt === 0;
    const paidNowMethodLabel =
      effectivePaidNowAmt <= 0
        ? undefined
        : isSplitCashPixMode
        ? clampedSplitCash > 0 && clampedSplitPix > 0
          ? `Dinheiro R$ ${clampedSplitCash.toFixed(2).replace(".", ",")} + Pix R$ ${clampedSplitPix.toFixed(2).replace(".", ",")}`
          : clampedSplitPix > 0
          ? "Pix"
          : "Dinheiro"
        : mode === "pago_pix" || (isPartialMode && partialNowMethod === "pix")
        ? "Pix"
        : "Dinheiro";
    const cleanRemainingMethodLabel =
      effectiveRemainingAmt > 0 ? REMAINING_METHOD_LABELS[partialRemainingPref] || "Pix ou Dinheiro" : undefined;
    const cleanDueDate = partialDueDate.trim();
    const shouldGenerateReceipt =
      isFounder || (mode !== "so_estoque" && (netTotalAmount > 0 || subtotalAmount > 0 || cleanDiscount > 0 || cleanBonus > 0));

    // 2. Atualiza Caderninho (se colaborador identificado ou recém-criado)
    if (shouldGenerateReceipt && resolved.matchedCollab) {
      const targetCollab = resolved.matchedCollab;
      if (resolved.createdNewCollab) {
        setSelectedCollabId(targetCollab.id);
        setScrapCollabMode("cadastrado");
        setScrapCustomCollabName("");
      }
      setCollaborators((prev) => {
        const listWithNew = resolved.createdNewCollab ? [...prev, resolved.createdNewCollab] : prev;
        return listWithNew.map((c) => {
          if (c.id !== targetCollab.id) return c;
          const newDeliveries = c.totalDeliveries + 1;
          const newWeight = roundWeightKg(c.totalWeightKg + totalWeightKg);
          const newEarned = roundCurrencyBrl(c.totalEarned + netTotalAmount);
          if (c.isFounder) {
            return {
              ...c,
              totalDeliveries: newDeliveries,
              totalBottles: c.totalBottles + totalUnits,
              totalWeightKg: newWeight,
              totalEarned: newEarned,
              totalPaid: 0,
              balancePending: 0
            };
          }
          const newPaid = roundCurrencyBrl(c.totalPaid + effectivePaidNowAmt);
          const newPending = Math.max(0, roundCurrencyBrl(newEarned - newPaid));
          return {
            ...c,
            totalDeliveries: newDeliveries,
            totalBottles: c.totalBottles + totalUnits,
            totalWeightKg: newWeight,
            totalEarned: newEarned,
            totalPaid: newPaid,
            balancePending: newPending,
            agreedPaymentDate:
              effectiveRemainingAmt > 0 && cleanDueDate ? cleanDueDate : c.agreedPaymentDate
          };
        });
      });
    }

    // 3. Gera Recibo Único (com ou sem nome, 1 ou vários materiais, com acréscimo/desconto)
    if (shouldGenerateReceipt) {
      const paymentStatus: CompletedPurchaseTicket["paymentStatus"] = isFounder
        ? "coleta_propria_empresa"
        : paidFullNow
        ? "pago_na_hora"
        : "pendente_caderninho";

      const ticketId = `ticket_scrap_${Date.now()}`;
      const pdvEventId = effectivePaidNowAmt > 0 ? `pdv_fv_scrap_${ticketId}` : undefined;

      const resolvedItemsWithResale = validEntries.map((e) => {
        const itemCost = computeScrapLineTotal(e.weightKg, e.pricePerKg);
        const itemUnit = resolveScrapMaterialUnit(e.material);
        const matchedCatalogMat = otherScrapMaterials.find((m) => m.id === e.material.id);
        const itemSellP =
          typeof e.sellPricePerKg === "number" && e.sellPricePerKg > 0
            ? roundCurrencyBrl(e.sellPricePerKg)
            : Math.max(0, Number(matchedCatalogMat?.sellPricePerKg ?? e.material.sellPricePerKg) || 0);
        return {
          name: `${e.material.emoji} ${e.material.name} (R$ ${e.pricePerKg.toFixed(2).replace(".", ",")}/${itemUnit})`,
          volumeMl: 0,
          barcode: "BALANCA",
          quantity: e.units > 0 ? e.units : 1,
          unitWeightGrams: Math.round(e.weightKg * 1000),
          totalWeightKg: Number(e.weightKg.toFixed(3)),
          unitLabel: itemUnit,
          costPaid: itemCost,
          sellPricePerKg: itemSellP > 0 ? itemSellP : undefined,
          materialId: e.material.id,
          addedToStock: e.addWeightToStock,
          stockUnitsAdded: e.addWeightToStock ? Math.max(0, Math.round(e.units)) : 0,
          projectedResaleLine: itemSellP > 0 ? computeScrapLineTotal(e.weightKg, itemSellP) : 0
        };
      });

      const ticketExpectedResale = roundCurrencyBrl(
        resolvedItemsWithResale.reduce((s, it) => s + it.projectedResaleLine, 0)
      );
      const ticketNetProfit =
        ticketExpectedResale > 0
          ? roundCurrencyBrl(ticketExpectedResale - (isFounder ? 0 : netTotalAmount))
          : 0;

      const ticket: CompletedPurchaseTicket = {
        id: ticketId,
        timestamp: new Date().toLocaleString("pt-BR"),
        collectorName: resolved.displayName,
        collaboratorId: resolved.matchedCollab?.id,
        isFounder,
        isScrapPurchase: true,
        syncedPdvEventId: pdvEventId,
        items: resolvedItemsWithResale.map(({ projectedResaleLine: _omit, ...rest }) => rest),
        totalBottles: totalUnits,
        totalWeightKg,
        totalLiters: totalLiters > 0 ? totalLiters : undefined,
        subtotalAmount,
        bonusAmount: cleanBonus > 0 ? cleanBonus : undefined,
        bonusReason: bonusReason.trim() || undefined,
        discountAmount: cleanDiscount > 0 ? cleanDiscount : undefined,
        discountReason: discountReason.trim() || undefined,
        totalPaid: isFounder ? 0 : netTotalAmount,
        paidNowAmount: isFounder ? 0 : effectivePaidNowAmt,
        paidNowMethodLabel,
        remainingToPay: isFounder ? 0 : effectiveRemainingAmt,
        remainingMethodLabel: cleanRemainingMethodLabel,
        expectedPlantRevenue: ticketExpectedResale,
        netProfit: ticketNetProfit,
        paymentStatus,
        agreedPaymentDateSnapshot:
          paymentStatus === "pendente_caderninho"
            ? cleanDueDate || getCollaboratorAgreedPaymentDate(resolved.matchedCollab)
            : undefined,
        sellPricePerTonUsed: activeSellPricePerTon
      };

      setPurchaseHistory((prev) => [ticket, ...prev.slice(0, 149)]);
      setLastPurchaseReceipt(ticket);

      if (syncToPdvCash && onSyncFinancialEventToPDV && pdvEventId && effectivePaidNowAmt > 0) {
        const itemsSummary = validEntries
          .map((e) => `${e.material.name} (${formatQuantityDetailed(e.weightKg, resolveScrapMaterialUnit(e.material))})`)
          .join(" + ");
        const partialTag =
          effectiveRemainingAmt > 0
            ? ` [Entrada R$ ${effectivePaidNowAmt.toFixed(2).replace(".", ",")} / Resta R$ ${effectiveRemainingAmt.toFixed(2).replace(".", ",")}]`
            : "";
        if (isSplitCashPixMode && clampedSplitCash > 0 && clampedSplitPix > 0) {
          onSyncFinancialEventToPDV({
            id: `${pdvEventId}__dinheiro`,
            type: "saida",
            amount: clampedSplitCash,
            description: `COMPRA RECICLAGEM (DINHEIRO): ${resolved.displayName.toUpperCase()} — ${itemsSummary}`,
            paymentMethod: "dinheiro",
            category: "despesa",
            clientName: resolved.displayName
          });
          onSyncFinancialEventToPDV({
            id: `${pdvEventId}__pix`,
            type: "saida",
            amount: clampedSplitPix,
            description: `COMPRA RECICLAGEM (PIX): ${resolved.displayName.toUpperCase()} — ${itemsSummary}`,
            paymentMethod: "pix",
            category: "despesa",
            clientName: resolved.displayName
          });
        } else {
          onSyncFinancialEventToPDV({
            id: pdvEventId,
            type: "saida",
            amount: effectivePaidNowAmt,
            description: `COMPRA RECICLAGEM: ${resolved.displayName.toUpperCase()} — ${itemsSummary}${partialTag}`,
            paymentMethod: paidNowMethodLabel === "Pix" ? "pix" : "dinheiro",
            category: "despesa",
            clientName: resolved.displayName
          });
        }
      }
    }

    playScannerBeep(1180, 0.09);

    if (voiceAnnouncerEnabled) {
      const targetSpoken = resolved.displayName;
      const qtySpeechParts: string[] = [];
      if (totalWeightKg > 0) qtySpeechParts.push(formatWeightKgForSpeech(totalWeightKg));
      if (totalLiters > 0) {
        const wL = Math.floor(totalLiters);
        const ml = Math.round((totalLiters - wL) * 1000);
        qtySpeechParts.push(`${wL > 0 ? `${wL} litros` : ""}${wL > 0 && ml > 0 ? " e " : ""}${ml > 0 ? `${ml} mililitros de óleo` : wL > 0 ? " de óleo" : ""}`);
      }
      const spokenQtySummary = qtySpeechParts.join(" e ") || formatWeightKgForSpeech(0);
      if (isFounder) {
        speakYardAnnouncement(
          `Coleta própria registrada para ${targetSpoken}. ${spokenQtySummary}, economia equivalente de ${formatCurrencyPtBrForSpeech(netTotalAmount)}.`
        );
      } else if (shouldGenerateReceipt) {
        speakYardAnnouncement(
          paidFullNow
            ? `Recibo fechado para ${targetSpoken}. ${spokenQtySummary}. Total pago: ${formatCurrencyPtBrForSpeech(effectivePaidNowAmt)}.`
            : effectivePaidNowAmt > 0
            ? `Entrada paga para ${targetSpoken}: ${formatCurrencyPtBrForSpeech(effectivePaidNowAmt)}. Falta pagar ${formatCurrencyPtBrForSpeech(effectiveRemainingAmt)}.`
            : `Anotado no caderninho de ${targetSpoken}. ${spokenQtySummary}, valor ${formatCurrencyPtBrForSpeech(netTotalAmount)}.`
        );
      } else {
        speakYardAnnouncement(`Quantidade lançada no estoque: ${spokenQtySummary}.`);
      }
    }

    if (showNotification) {
      const qtyParts: string[] = [];
      if (totalWeightKg > 0) qtyParts.push(`${formatWeightKgDetailed(totalWeightKg)} kg`);
      if (totalLiters > 0) qtyParts.push(`${formatWeightKgDetailed(totalLiters)} L óleo`);
      const qtyText = qtyParts.join(" + ") || "0,000 kg";
      const countLabel =
        validEntries.length > 1
          ? `${validEntries.length} materiais (${qtyText})`
          : `${validEntries[0].material.emoji} ${validEntries[0].material.name} (${formatQuantityDetailed(validEntries[0].weightKg, resolveScrapMaterialUnit(validEntries[0].material))})`;
      if (shouldGenerateReceipt && !isFounder) {
        if (paidFullNow) {
          showNotification(
            `Recibo fechado! ${countLabel} • Pago R$ ${effectivePaidNowAmt.toFixed(2).replace(".", ",")} (${paidNowMethodLabel || "Dinheiro"}) — ${resolved.displayName}! 💵✅`,
            "success"
          );
        } else if (effectivePaidNowAmt > 0) {
          showNotification(
            `Recibo fechado! Pago agora R$ ${effectivePaidNowAmt.toFixed(2).replace(".", ",")} (${paidNowMethodLabel}) • Falta pagar R$ ${effectiveRemainingAmt.toFixed(2).replace(".", ",")} (${cleanRemainingMethodLabel})! 💸✅`,
            "success"
          );
        } else {
          showNotification(
            `Anotado no Caderninho! ${countLabel} • R$ ${netTotalAmount.toFixed(2).replace(".", ",")} para ${resolved.displayName}! 📓✅`,
            "info"
          );
        }
      } else {
        showNotification(`${countLabel} lançado no estoque! ⚖️✅`, "success");
      }
    }
    return true;
  };

  const registerScrapPurchaseForCollaborator = ({
    material,
    weightKg,
    units,
    pricePerKg,
    collabId,
    collabMode,
    customName,
    mode,
    addWeightToStock,
    partialPaidNow,
    partialNowMethod,
    partialRemainingPref,
    partialDueDate
  }: {
    material: OtherScrapMaterial;
    weightKg: number;
    units: number;
    pricePerKg: number;
    collabId: string;
    collabMode?: "cadastrado" | "sem_nome" | "nome_avulso";
    customName?: string;
    mode: "pago_dinheiro" | "pago_pix" | "parcial" | "caderninho" | "so_estoque";
    addWeightToStock: boolean;
    partialPaidNow?: number;
    partialNowMethod?: "dinheiro" | "pix";
    partialRemainingPref?: "pix_ou_dinheiro" | "pix" | "dinheiro" | "bolsa_familia" | "caminhao_victor";
    partialDueDate?: string;
  }) => {
    return commitScrapItemsWithAdjustments({
      entries: [
        {
          material,
          weightKg,
          units,
          pricePerKg,
          addWeightToStock
        }
      ],
      collabChoiceId: collabId,
      collabMode,
      customName,
      mode,
      partialPaidNow,
      partialNowMethod,
      partialRemainingPref,
      partialDueDate
    });
  };

  const handleCommitDigitalScaleToStock = () => {
    if (!selectedScaleMaterial) return;
    const totalWeightToAddKg = scaleQueueTotalNetKg + scaleCurrentNetKg;
    const unitsToAdd = Math.max(0, parseInt(scaleUnitsInput || "0", 10) || 0);

    if (totalWeightToAddKg <= 0 && unitsToAdd <= 0) {
      if (showNotification) {
        showNotification("Informe o peso da balança digital (ou a quantidade em unidades) para lançar.", "warning");
      }
      return;
    }

    const ok = registerScrapPurchaseForCollaborator({
      material: selectedScaleMaterial,
      weightKg: totalWeightToAddKg,
      units: unitsToAdd,
      pricePerKg: scaleEffectivePricePerKg,
      collabId: activeCollab?.id || selectedCollabId,
      collabMode: scrapCollabMode,
      customName: scrapCustomCollabName,
      mode: scaleSettlementMode,
      addWeightToStock: true,
      partialPaidNow: parseBrlDecimalInput(scrapPartialPaidInput),
      partialNowMethod: scrapPartialNowMethod,
      partialRemainingPref: scrapPartialRemainingPref,
      partialDueDate: scrapPartialDueDate
    });

    if (ok) {
      setScaleGrossInput("");
      setScaleUnitsInput("");
      setScaleQueueReadings([]);
      if (scaleSettlementMode === "parcial") {
        setScrapPartialPaidInput("");
      }
    }
  };

  const handleSelectMaterialForScale = (materialId: string) => {
    setScaleSelectedMaterialId(materialId);
    setActiveSector("reciclagem");
    setYardControlFilter("outros");
    setActiveTab("estoque");
    setTimeout(() => {
      digitalScalePanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  const handleConfirmScrapSale = () => {
    if (!sellingScrapMaterial) return;
    const kgToDeduct = Math.max(0, parseFloat(scrapSaleKgDraft.replace(",", ".")) || 0);
    const unitsToDeduct = Math.max(0, parseInt(scrapSaleUnitsDraft || "0", 10) || 0);
    const saleAmount = Math.max(0, parseFloat(scrapSaleTotalValueDraft.replace(",", ".")) || 0);

    if (kgToDeduct <= 0 && unitsToDeduct <= 0) {
      if (showNotification) showNotification("Informe o peso (kg) ou unidades para dar baixa no lote.", "warning");
      return;
    }

    const isOwn100 = scrapSaleOriginType === "coleta_propria";
    const buyPerKg = isOwn100 ? 0 : Math.max(0, Number(sellingScrapMaterial.buyPricePerKg) || 0);
    const estimatedCost = isOwn100 ? 0 : Number((kgToDeduct * buyPerKg).toFixed(2));
    const sellPerKgActual =
      kgToDeduct > 0 && saleAmount > 0
        ? Number((saleAmount / kgToDeduct).toFixed(2))
        : Number(sellingScrapMaterial.sellPricePerKg || 0);
    const profitAmount = saleAmount > 0 ? Number((saleAmount - estimatedCost).toFixed(2)) : 0;

    markLocalYardMutation();
    setOtherScrapMaterials((prev) =>
      prev.map((m) =>
        m.id === sellingScrapMaterial.id
          ? {
              ...m,
              stockKg: Math.max(0, Number((m.stockKg - kgToDeduct).toFixed(3))),
              stockUnits: Math.max(0, (m.stockUnits || 0) - unitsToDeduct)
            }
          : m
      )
    );

    const saleUnit = resolveScrapMaterialUnit(sellingScrapMaterial);
    const buyerLabel = scrapSaleBuyerDraft.trim() || (isOwn100 ? "Revenda Coleta Própria (100%)" : "Comprador Reciclagem");
    const saleId = `scrap_sale_${Date.now()}`;
    const pdvSaleEventId = saleAmount > 0 ? `pdv_fv_sale_${saleId}` : undefined;
    if (saleAmount > 0 || kgToDeduct > 0) {
      const saleRecord: ScrapSaleRecord = {
        id: saleId,
        timestamp: new Date().toLocaleString("pt-BR"),
        materialId: sellingScrapMaterial.id,
        materialName: sellingScrapMaterial.name,
        emoji: sellingScrapMaterial.emoji,
        unitType: saleUnit,
        weightKg: Number(kgToDeduct.toFixed(3)),
        units: unitsToDeduct,
        buyPricePerKgAtSale: buyPerKg,
        estimatedBuyCost: estimatedCost,
        sellPricePerKgActual: sellPerKgActual,
        revenueReceived: Number(saleAmount.toFixed(2)),
        profitAmount,
        buyerName: buyerLabel,
        paymentMethod: scrapSaleMethod,
        originType: scrapSaleOriginType,
        syncedPdvEventId: pdvSaleEventId
      };
      setScrapSalesHistory((prev) => [saleRecord, ...prev.slice(0, 149)]);
    }

    const saleQtyFormatted = formatQuantityDetailed(kgToDeduct, saleUnit);
    if (syncToPdvCash && onSyncFinancialEventToPDV && pdvSaleEventId && saleAmount > 0) {
      onSyncFinancialEventToPDV({
        id: pdvSaleEventId,
        type: "entrada",
        amount: saleAmount,
        description: `VENDA RECICLAGEM: ${sellingScrapMaterial.name.toUpperCase()} (${saleQtyFormatted}${unitsToDeduct > 0 ? ` / ${unitsToDeduct} un` : ""})`,
        paymentMethod: scrapSaleMethod,
        category: "venda",
        clientName: buyerLabel,
        items: [
          {
            name: `${sellingScrapMaterial.emoji} ${sellingScrapMaterial.name} (${saleQtyFormatted})`,
            price: saleAmount,
            quantity: 1,
            unit: "lote"
          }
        ]
      });
    }

    const soldName = sellingScrapMaterial.name;
    setSellingScrapMaterial(null);
    setScrapSaleKgDraft("");
    setScrapSaleUnitsDraft("");
    setScrapSaleTotalValueDraft("");
    setScrapSaleBuyerDraft("");
    setScrapSaleOriginType("compra");
    playScannerBeep(2100, 0.12);

    if (showNotification) {
      const profitText =
        saleAmount > 0 && (buyPerKg > 0 || isOwn100)
          ? ` • Lucro: ${profitAmount >= 0 ? "+" : ""}R$ ${profitAmount.toFixed(2).replace(".", ",")}`
          : "";
      showNotification(
        `Venda/Baixa em ${soldName} (-${saleQtyFormatted})${saleAmount > 0 ? ` • Recebido R$ ${saleAmount.toFixed(2).replace(".", ",")}` : ""}${profitText} 🚚✅`,
        "success"
      );
    }
  };

  const handleConfirmCarrocinhaBatchSale = ({
    lines,
    buyerName: batchBuyer,
    paymentMethod,
    originType,
    clearEntireYard
  }: {
    lines: CarrocinhaConfirmedLine[];
    buyerName: string;
    paymentMethod: "dinheiro" | "pix" | "cartao_debito" | "cartao_credito";
    originType: "misto" | "compra" | "coleta_propria";
    clearEntireYard?: boolean;
  }) => {
    if (!lines || lines.length === 0) return;
    const nowTs = new Date().toLocaleString("pt-BR");
    const batchId = `carrocinha_${Date.now()}`;

    markLocalYardMutation();

    // 1. Deduzir todos os materiais despachados do estoque atual (separando comprado vs coleta própria, ou zerando o pátio)
    const lineByMatId = new Map(lines.map((l) => [l.material.id, l]));
    setOtherScrapMaterials((prev) =>
      prev.map((m) => {
        const soldLine = lineByMatId.get(m.id);
        const nextSellP =
          soldLine && soldLine.sellPricePerKg > 0 ? roundCurrencyBrl(soldLine.sellPricePerKg) : m.sellPricePerKg;
        if (clearEntireYard) {
          return {
            ...m,
            sellPricePerKg: nextSellP,
            stockKg: 0,
            boughtStockKg: 0,
            ownStockKg: 0,
            stockUnits: 0
          };
        }
        if (!soldLine) return m;
        const baseOwn = typeof m.ownStockKg === "number" ? m.ownStockKg : 0;
        const baseBought =
          typeof m.boughtStockKg === "number" ? m.boughtStockKg : Math.max(0, roundWeightKg(m.stockKg - baseOwn));
        const nextBought = Math.max(0, Number((baseBought - soldLine.boughtWeightKg).toFixed(3)));
        const nextOwn = Math.max(0, Number((baseOwn - soldLine.ownWeightKg).toFixed(3)));
        return {
          ...m,
          sellPricePerKg: nextSellP,
          stockKg: Math.max(0, Number((m.stockKg - soldLine.weightKg).toFixed(3))),
          boughtStockKg: nextBought,
          ownStockKg: nextOwn,
          stockUnits: Math.max(0, (m.stockUnits || 0) - soldLine.units)
        };
      })
    );

    // 2. Gerar registros de despacho do pátio (NÃO gera nova compra — apenas entrada de revenda e lucro real!)
    let totalBatchKg = 0;
    let totalBatchLiters = 0;
    let totalBatchRevenue = 0;
    let totalBatchProfit = 0;

    const newSaleRecords: ScrapSaleRecord[] = lines.map((ln, idx) => {
      const lineUnit = resolveScrapMaterialUnit(ln.material);
      const buyPerKg = Math.max(0, Number(ln.material.buyPricePerKg) || 0);
      const boughtKgPart = Math.max(0, roundWeightKg(ln.boughtWeightKg));
      const ownKgPart = Math.max(0, roundWeightKg(ln.ownWeightKg));
      const estCost = roundCurrencyBrl(boughtKgPart * buyPerKg);
      const rev = roundCurrencyBrl(ln.revenueReceived);
      const sellPerKgActual =
        ln.sellPricePerKg > 0
          ? Number(ln.sellPricePerKg.toFixed(2))
          : ln.weightKg > 0 && rev > 0
          ? Number((rev / ln.weightKg).toFixed(2))
          : Number(ln.material.sellPricePerKg || 0);
      const ownRevAmount = roundCurrencyBrl(ownKgPart * sellPerKgActual);
      const profit = Number((rev - estCost).toFixed(2));
      const saleId = `scrap_sale_${Date.now()}_${idx}`;
      const pdvSaleEventId = rev > 0 ? `pdv_fv_sale_${saleId}` : undefined;
      const lineQtyStr = formatQuantityDetailed(ln.weightKg, lineUnit);

      if (lineUnit === "L") {
        totalBatchLiters = roundWeightKg(totalBatchLiters + ln.weightKg);
      } else {
        totalBatchKg = roundWeightKg(totalBatchKg + ln.weightKg);
      }
      totalBatchRevenue = roundCurrencyBrl(totalBatchRevenue + rev);
      totalBatchProfit = Number((totalBatchProfit + profit).toFixed(2));

      if (syncToPdvCash && onSyncFinancialEventToPDV && pdvSaleEventId && rev > 0) {
        onSyncFinancialEventToPDV({
          id: pdvSaleEventId,
          type: "entrada",
          amount: rev,
          description: `DESPACHO PÁTIO (BAGS): ${ln.material.name.toUpperCase()} (${lineQtyStr})`,
          paymentMethod,
          category: "venda",
          clientName: batchBuyer,
          items: [
            {
              name: `${ln.material.emoji} ${ln.material.name} (${lineQtyStr})`,
              price: rev,
              quantity: 1,
              unit: "lote"
            }
          ]
        });
      }

      return {
        id: saleId,
        timestamp: nowTs,
        materialId: ln.material.id,
        materialName: ln.material.name,
        emoji: ln.material.emoji,
        unitType: lineUnit,
        weightKg: roundWeightKg(ln.weightKg),
        units: ln.units,
        buyPricePerKgAtSale: boughtKgPart > 0 ? buyPerKg : 0,
        estimatedBuyCost: estCost,
        sellPricePerKgActual: sellPerKgActual,
        revenueReceived: rev,
        profitAmount: profit,
        buyerName: batchBuyer,
        paymentMethod,
        originType: ln.lineOriginMode || originType,
        batchId,
        grossWeightKg: roundWeightKg(ln.grossWeightKg),
        bagTareKg: roundWeightKg(ln.bagTareKg),
        bagsCount: ln.bagsCount,
        boughtWeightKg: boughtKgPart,
        ownWeightKg: ownKgPart,
        ownRevenueAmount: ownRevAmount,
        isYardDispatch: true,
        syncedPdvEventId: pdvSaleEventId
      };
    });

    setScrapSalesHistory((prev) => [...newSaleRecords, ...prev].slice(0, 150));
    setShowCarrocinhaSaleModal(false);
    playScannerBeep(2300, 0.14);

    if (voiceAnnouncerEnabled) {
      const batchSpokenParts: string[] = [];
      if (totalBatchKg > 0) batchSpokenParts.push(formatWeightKgForSpeech(totalBatchKg));
      if (totalBatchLiters > 0) batchSpokenParts.push(`${totalBatchLiters.toFixed(3).replace(".", ",")} litros de óleo`);
      speakYardAnnouncement(
        `Baixa do dia registrada na carrocinha. ${batchSpokenParts.join(" e ")}. Total recebido: ${formatCurrencyPtBrForSpeech(totalBatchRevenue)}.`
      );
    }
    if (showNotification) {
      const batchQtyParts: string[] = [];
      if (totalBatchKg > 0) batchQtyParts.push(`-${formatWeightKgDetailed(totalBatchKg)} kg`);
      if (totalBatchLiters > 0) batchQtyParts.push(`-${formatWeightKgDetailed(totalBatchLiters)} L óleo`);
      showNotification(
        `Baixa da Carrocinha salva! ${lines.length} material(is) · ${batchQtyParts.join(" + ")} · Entrou R$ ${formatBrl(totalBatchRevenue)} (Lucro: R$ ${formatBrl(totalBatchProfit)})${clearEntireYard ? " · Pátio zerado p/ recomeçar! 🧹" : ""} 🚚✅`,
        "success"
      );
    }
  };

  const handleCreateCustomScrapMaterial = () => {
    const cleanName = newScrapName.trim();
    if (!cleanName) {
      if (showNotification) showNotification("Digite o nome do novo material do ferro velho.", "warning");
      return;
    }
    const created: OtherScrapMaterial = {
      id: `scrap_custom_${Date.now()}`,
      name: cleanName,
      emoji: newScrapEmoji || (newScrapUnitType === "L" ? "🛢️" : "♻️"),
      categoryGroup: newScrapGroup,
      unitType: newScrapUnitType,
      stockKg: 0,
      stockUnits: 0,
      trackUnits: newScrapTrackUnits,
      buyPricePerKg: 0,
      sellPricePerKg: 0,
      notes: newScrapNotes.trim() || "Sem preço definido ainda",
      isCustom: true
    };
    markLocalYardMutation();
    setOtherScrapMaterials((prev) => [...prev, created]);
    setScaleSelectedMaterialId(created.id);
    setScrapCategoryFilter("todos");
    setNewScrapName("");
    setNewScrapNotes("");
    setNewScrapUnitType("kg");
    setNewScrapTrackUnits(false);
    setShowAddCustomScrapForm(false);
    if (showNotification) {
      showNotification(`${created.emoji} ${created.name} configurado (sem preço definido ainda)! ✅`, "success");
    }
  };

  // Totais do Estoque no Pátio (SOMENTE VIDROS DA RECICLAGEM — fonte única!)
  const yardTotals = useMemo(() => {
    const core = computeGlassCatalogSummary(catalog, sellPricePerKg);

    // Meta configurável (padrão 3.000 kg para o caminhão do Victor) e Carga Cheia 5.000 kg
    const minTonTargetKg = Math.max(100, yardGoalKg || 3000);
    const idealTonTargetKg = Math.max(minTonTargetKg, 5000);
    const kgMissingForMin = Math.max(0, minTonTargetKg - core.totalWeightKg);
    const kgMissingForIdeal = Math.max(0, idealTonTargetKg - core.totalWeightKg);
    const progressMinPct = Math.min(100, (core.totalWeightKg / minTonTargetKg) * 100);
    const progressIdealPct = Math.min(100, (core.totalWeightKg / idealTonTargetKg) * 100);

    return {
      ...core,
      minTonTargetKg,
      idealTonTargetKg,
      kgMissingForMin,
      kgMissingForIdeal,
      progressMinPct,
      progressIdealPct
    };
  }, [catalog, sellPricePerKg, yardGoalKg]);

  useEffect(() => {
    if (onYardSummaryChange) {
      onYardSummaryChange({
        totalUnits: yardTotals.totalUnits,
        totalWeightKg: yardTotals.totalWeightKg,
        totalWeightTon: yardTotals.totalWeightTon,
        grossRevenueTon: yardTotals.grossRevenueTon,
        estimatedAcquisitionCost: yardTotals.estimatedAcquisitionCost,
        netProfit: yardTotals.netProfit,
        profitMarginPct: yardTotals.profitMarginPct
      });
    }
  }, [yardTotals, onYardSummaryChange]);

  // Conferência automática: Estoque atual de Vidros vs Soma real dos Recibos Ativos
  const ticketReconciliation = useMemo(
    () => reconcileGlassCatalogFromActiveTickets(catalog, purchaseHistory, truckShipments),
    [catalog, purchaseHistory, truckShipments]
  );

  const hasGlassStockTicketMismatch =
    ticketReconciliation.matchedTicketsCount > 0 &&
    (yardTotals.totalUnits !== ticketReconciliation.expectedUnits ||
      Math.abs(yardTotals.totalWeightKg - ticketReconciliation.expectedWeightKg) >= 0.05);

  const handleReconcileGlassStockFromTickets = () => {
    markLocalYardMutation();
    setCatalog(ticketReconciliation.reconciledCatalog);
    try {
      localStorage.setItem("pdv_dw_glass_catalog_v10", JSON.stringify(ticketReconciliation.reconciledCatalog));
      window.dispatchEvent(new CustomEvent("dw_glass_catalog_updated", { detail: ticketReconciliation.reconciledCatalog }));
    } catch {}
    if (showNotification) {
      showNotification(
        `✅ Pátio de Vidros sincronizado pelos recibos ativos: ${ticketReconciliation.expectedUnits} garrafas (${formatWeightKgDetailed(ticketReconciliation.expectedWeightKg)} kg)!`,
        "success"
      );
    }
  };

  // Resumo Financeiro Geral dos Colaboradores da Reciclagem
  const caderninhoTotals = useMemo(() => {
    let totalPendingAll = 0;
    let totalPaidAll = 0;
    let totalEarnedAll = 0;
    let founderSelfSaved = 0; // O quanto a empresa economizou com coleta própria

    collaborators.forEach((c) => {
      if (c.isFounder) {
        founderSelfSaved += c.totalEarned;
      } else {
        totalPendingAll += c.balancePending;
        totalPaidAll += c.totalPaid;
        totalEarnedAll += c.totalEarned;
      }
    });

    return {
      totalPendingAll,
      totalPaidAll,
      totalEarnedAll,
      founderSelfSaved
    };
  }, [collaborators]);

  // Pastas organizadas automaticamente por Colaborador — com separação estrita entre PÁTIO DE VIDROS e RECICLAGEM / FERRO VELHO
  const collaboratorFolders = useMemo(() => {
    interface FolderEntry {
      key: string;
      name: string;
      collaborator?: CollaboratorAccount;
      isFounder: boolean;
      tickets: CompletedPurchaseTicket[];
      payments: CollaboratorPaymentReceipt[];
      totalBoughtAmount: number;
      totalWeightKg: number;
      totalPaidDirectAmount: number;
      totalPaidSettlementAmount: number;
      totalPendingDebtAmount: number;
      activeCount: number;
      cancelledCount: number;
      sectorBreakdown: FolderSectorBreakdown;
    }

    const emptyBreakdown: FolderSectorBreakdown = computeFolderSectorBreakdown([]);
    const folderMap = new Map<string, FolderEntry>();
    const normalizeNameKey = (raw: string) =>
      String(raw || "Sem Nome / Balcão")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");

    collaborators.forEach((c) => {
      const key = `collab:${c.id}`;
      folderMap.set(key, {
        key,
        name: c.name,
        collaborator: c,
        isFounder: Boolean(c.isFounder),
        tickets: [],
        payments: [],
        totalBoughtAmount: 0,
        totalWeightKg: 0,
        totalPaidDirectAmount: 0,
        totalPaidSettlementAmount: 0,
        totalPendingDebtAmount: 0,
        activeCount: 0,
        cancelledCount: 0,
        sectorBreakdown: emptyBreakdown
      });
    });

    const resolveFolderForNameAndId = (collabId?: string, rawName?: string): FolderEntry => {
      if (collabId) {
        const direct = folderMap.get(`collab:${collabId}`);
        if (direct) return direct;
      }
      const norm = normalizeNameKey(rawName || "Sem Nome / Balcão");
      for (const entry of folderMap.values()) {
        if (normalizeNameKey(entry.name) === norm) {
          return entry;
        }
      }
      const customKey = `name:${norm}`;
      let existing = folderMap.get(customKey);
      if (!existing) {
        existing = {
          key: customKey,
          name: rawName?.trim() || "Sem Nome / Balcão",
          isFounder: false,
          tickets: [],
          payments: [],
          totalBoughtAmount: 0,
          totalWeightKg: 0,
          totalPaidDirectAmount: 0,
          totalPaidSettlementAmount: 0,
          totalPendingDebtAmount: 0,
          activeCount: 0,
          cancelledCount: 0,
          sectorBreakdown: emptyBreakdown
        };
        folderMap.set(customKey, existing);
      }
      return existing;
    };

    purchaseHistory.forEach((tk) => {
      const folder = resolveFolderForNameAndId(tk.collaboratorId, tk.collectorName);
      folder.tickets.push(tk);
      if (tk.isCancelled) {
        folder.cancelledCount += 1;
      } else {
        folder.activeCount += 1;
        folder.totalWeightKg = roundWeightKg(folder.totalWeightKg + (tk.totalWeightKg || 0));
        if (!tk.isFounder) {
          folder.totalBoughtAmount = roundCurrencyBrl(folder.totalBoughtAmount + (tk.totalPaid || 0));
          const paidNow = getTicketPaidNowAmount(tk);
          if (paidNow > 0) {
            folder.totalPaidDirectAmount = roundCurrencyBrl(folder.totalPaidDirectAmount + paidNow);
          }
        }
      }
    });

    paymentHistory.forEach((pay) => {
      const folder = resolveFolderForNameAndId(pay.collaboratorId, pay.collaboratorName);
      folder.payments.push(pay);
      if (pay.isCancelled) {
        folder.cancelledCount += 1;
      } else {
        folder.activeCount += 1;
        folder.totalPaidSettlementAmount = roundCurrencyBrl(folder.totalPaidSettlementAmount + (pay.amountPaid || 0));
      }
    });

    // Sincroniza separação estrita Vidros vs Ferro Velho + saldo oficial do Caderninho
    folderMap.forEach((entry) => {
      entry.sectorBreakdown = computeFolderSectorBreakdown(entry.tickets);
      if (entry.isFounder) {
        entry.totalBoughtAmount = 0;
        entry.totalPaidDirectAmount = 0;
        entry.totalPaidSettlementAmount = 0;
        entry.totalPendingDebtAmount = 0;
      } else if (entry.collaborator) {
        const activeTicketsCount = entry.sectorBreakdown.all.activeCount;
        const activePaymentsCount = entry.payments.filter((p) => !p.isCancelled).length;
        if (activeTicketsCount === 0 && activePaymentsCount === 0) {
          entry.totalBoughtAmount = 0;
          entry.totalWeightKg = 0;
          entry.totalPendingDebtAmount = 0;
        } else {
          entry.totalBoughtAmount = Math.max(entry.totalBoughtAmount, entry.collaborator.totalEarned || 0);
          entry.totalWeightKg = Math.max(entry.totalWeightKg, entry.collaborator.totalWeightKg || 0);
          entry.totalPendingDebtAmount = entry.collaborator.balancePending || 0;
        }
      } else {
        entry.totalPendingDebtAmount = 0;
      }
    });

    return Array.from(folderMap.values()).sort((a, b) => {
      const aScore = (a.totalPendingDebtAmount > 0 ? 100000 : 0) + a.activeCount * 100 + a.tickets.length + a.payments.length;
      const bScore = (b.totalPendingDebtAmount > 0 ? 100000 : 0) + b.activeCount * 100 + b.tickets.length + b.payments.length;
      if (bScore !== aScore) return bScore - aScore;
      return a.name.localeCompare(b.name, "pt-BR");
    });
  }, [collaborators, purchaseHistory, paymentHistory]);

  // Totais do Carrinho Atual (com arredondamento exato para bater centavo por centavo com a Notinha!)
  const cartTotals = useMemo(() => {
    let totalBottles = 0;
    let totalWeightKg = 0;
    let totalBuyCost = 0;

    cart.forEach((c) => {
      totalBottles += Math.max(0, Math.round(c.quantity || 0));
      totalWeightKg = roundWeightKg(totalWeightKg + Math.max(0, c.totalWeightKg || 0));
      totalBuyCost = roundCurrencyBrl(totalBuyCost + roundCurrencyBrl(c.totalBuyCost || 0));
    });

    const totalRevenue = roundCurrencyBrl(totalWeightKg * sellPricePerKg);

    // Se for coleta própria da empresa, o custo de compra de terceiros é R$ 0,
    // e o valor que seria pago é pura ECONOMIA financeira!
    const isFounder = !!activeCollab?.isFounder;
    const actualBuyCostToThirdParties = isFounder ? 0 : totalBuyCost;
    const founderSavedAmount = isFounder ? totalBuyCost : 0;
    const netProfit = roundCurrencyBrl(totalRevenue - actualBuyCostToThirdParties);
    const marginPct = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

    return {
      totalBottles,
      totalWeightKg,
      totalBuyCost,
      actualBuyCostToThirdParties,
      founderSavedAmount,
      totalRevenue,
      netProfit,
      marginPct,
      isFounder
    };
  }, [cart, activeCollab, sellPricePerKg]);

  // Câmera Scanner (Otimizada para celulares simples e garrafas transparentes)
  const stopCameraSafely = () => {
    if (contrastLoopStopRef.current) {
      try {
        contrastLoopStopRef.current();
      } catch {}
      contrastLoopStopRef.current = null;
    }
    try {
      applyCameraTorch("mobile-glass-scanner-viewport", false);
    } catch {}
    setCameraTorchOn(false);
    setCameraTrackStatus(null);
    if (html5QrcodeRef.current) {
      try {
        html5QrcodeRef.current
          .stop()
          .then(() => {
            html5QrcodeRef.current?.clear();
            html5QrcodeRef.current = null;
          })
          .catch(() => {
            html5QrcodeRef.current = null;
          });
      } catch {
        html5QrcodeRef.current = null;
      }
    }
  };

  const handleToggleCameraTorch = async () => {
    const next = !cameraTorchOn;
    const ok = await applyCameraTorch("mobile-glass-scanner-viewport", next);
    if (ok) {
      setCameraTorchOn(next);
      setCameraTrackStatus((prev) => (prev ? { ...prev, torchOn: next } : prev));
    } else if (showNotification) {
      showNotification("Este navegador/câmera não liberou o controle direto da lanterna.", "info");
    }
  };

  const handleSelectCameraZoom = async (targetZoom: number) => {
    const applied = await applyCameraZoom("mobile-glass-scanner-viewport", targetZoom);
    if (applied !== null) {
      setCameraZoom(applied);
      setCameraTrackStatus((prev) => (prev ? { ...prev, currentZoom: applied } : prev));
    }
  };

  const handleTriggerCameraRefocus = async () => {
    setRefocusFeedback("🎯 Focando câmera...");
    await triggerCameraRefocus("mobile-glass-scanner-viewport");
    setTimeout(() => setRefocusFeedback(null), 1100);
  };

  const handlePhotoBarcodeFallback = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setIsScanningPhoto(true);
    setCameraError(null);
    try {
      const code = await scanBarcodeFromPhotoFile(file, html5QrcodeRef.current);
      if (code) {
        playScannerBeep(2150, 0.1);
        const isTargetSearch = cameraTargetFieldRef.current === "search";
        if (isTargetSearch && continuousBeepModeRef.current) {
          handleProcessBarcodeRef.current(code, true);
        } else {
          handleProcessBarcodeRef.current(code, false);
          setShowCameraModal(false);
        }
      } else {
        setCameraError("Não foi possível identificar as barras na foto. Aproxime mais, ligue a lanterna ou toque na garrafa abaixo.");
      }
    } catch {
      setCameraError("Erro ao analisar a foto do código. Tente novamente ou selecione a garrafa manualmente.");
    } finally {
      setIsScanningPhoto(false);
    }
  };

  useEffect(() => {
    let isCancelled = false;

    if (showCameraModal) {
      setCameraError(null);
      setCameraTorchOn(false);
      setRefocusFeedback(null);

      const handleDecodedCameraBarcode = (decodedText: string) => {
        if (isCancelled) return;
        const trimmed = decodedText.trim();
        if (!trimmed) return;
        const now = Date.now();
        const isTargetSearch = cameraTargetFieldRef.current === "search";

        // Cooldown curto para não duplicar entre motor nativo e Html5Qrcode
        if (
          lastScannedCooldownRef.current &&
          lastScannedCooldownRef.current.code === trimmed &&
          now - lastScannedCooldownRef.current.at < (isTargetSearch && continuousBeepModeRef.current ? 1400 : 1200)
        ) {
          return;
        }
        lastScannedCooldownRef.current = { code: trimmed, at: now };

        if (isTargetSearch && continuousBeepModeRef.current) {
          playScannerBeep(2150, 0.08);
          handleProcessBarcodeRef.current(trimmed, true);
          return;
        }
        playScannerBeep(2100, 0.09);
        handleProcessBarcodeRef.current(trimmed, false);
        setShowCameraModal(false);
      };

      const timer = setTimeout(() => {
        if (isCancelled) return;
        const viewport = document.getElementById("mobile-glass-scanner-viewport");
        if (!viewport) return;

        try {
          const scanner = new Html5Qrcode("mobile-glass-scanner-viewport", {
            formatsToSupport: [
              Html5QrcodeSupportedFormats.EAN_13,
              Html5QrcodeSupportedFormats.EAN_8,
              Html5QrcodeSupportedFormats.UPC_A,
              Html5QrcodeSupportedFormats.UPC_E,
              Html5QrcodeSupportedFormats.CODE_128,
              Html5QrcodeSupportedFormats.CODE_39,
              Html5QrcodeSupportedFormats.ITF
            ],
            experimentalFeatures: {
              useBarCodeDetectorIfSupported: true
            },
            verbose: false
          });

          html5QrcodeRef.current = scanner;

          scanner
            .start(
              { facingMode: "environment" },
              {
                fps: 18,
                qrbox: { width: 290, height: 150 },
                videoConstraints: {
                  facingMode: { ideal: "environment" },
                  width: { ideal: 1280 },
                  height: { ideal: 720 }
                }
              },
              (decodedText) => handleDecodedCameraBarcode(decodedText),
              () => {}
            )
            .then(async () => {
              if (isCancelled) {
                try {
                  await scanner.stop();
                  scanner.clear();
                } catch {}
                return;
              }
              // Aguarda stream estabilizar e aplica zoom inicial 1.5x (permite afastar a garrafa p/ câmera simples focar melhor) + foco contínuo
              setTimeout(async () => {
                if (isCancelled) return;
                const status = inspectCameraTrackStatus("mobile-glass-scanner-viewport", false);
                if (status.hasZoom) {
                  const targetZoom = Math.min(status.maxZoom, Math.max(status.minZoom, 1.5));
                  const applied = await applyCameraZoom("mobile-glass-scanner-viewport", targetZoom);
                  if (applied !== null) {
                    status.currentZoom = applied;
                    setCameraZoom(applied);
                  }
                }
                setCameraTrackStatus(status);
                triggerCameraRefocus("mobile-glass-scanner-viewport");

                // Loop auxiliar de alto contraste + inversão (crítico para código branco em garrafa transparente!)
                contrastLoopStopRef.current = startTransparentBottleContrastLoop({
                  viewportId: "mobile-glass-scanner-viewport",
                  isEnhancedEnabled: () => transparentBottleBoostRef.current,
                  onDetected: (code) => handleDecodedCameraBarcode(code),
                  intervalMs: 210
                });
              }, 350);
            })
            .catch((err) => {
              if (isCancelled) return;
              console.warn("Erro ao iniciar câmera:", err);
              setCameraError("Câmera não disponível ao vivo. Use 'Ler por Foto' ou toque na garrafa abaixo.");
            });
        } catch {
          setCameraError("Erro ao inicializar câmera. Use 'Ler por Foto' ou digite o código.");
        }
      }, 280);

      return () => {
        isCancelled = true;
        clearTimeout(timer);
        stopCameraSafely();
      };
    } else {
      stopCameraSafely();
    }
  }, [showCameraModal]);

  const handleProcessBarcodeRef = useRef<(code: string, fromContinuousCamera?: boolean) => void>(() => {});

  // Vincular código bipado a um grupo/garrafa já cadastrado (preenchendo slot 1..5 automaticamente)
  const handleLinkBarcodeToBottle = (bottleId: string, rawCode: string) => {
    const clean = rawCode.replace(/[\r\n\t\s]+/g, "").trim();
    if (!clean) return;
    let updatedBottle: CatalogBottleItem | null = null;
    markLocalYardMutation();
    setCatalog((prev) =>
      prev.map((b) => {
        if (b.id !== bottleId) return b;
        const primary = (b.barcode || "").trim();
        const extras = Array.isArray(b.additionalBarcodes) ? [...b.additionalBarcodes.filter(Boolean)] : [];
        if (primary === clean || extras.includes(clean)) {
          updatedBottle = b;
          return b;
        }
        if (!primary) {
          updatedBottle = { ...b, barcode: clean, additionalBarcodes: extras };
        } else if (extras.length < 4) {
          updatedBottle = { ...b, additionalBarcodes: [...extras, clean] };
        } else {
          // Substitui o 5º código caso já tenha 4 extras
          updatedBottle = { ...b, additionalBarcodes: [...extras.slice(0, 3), clean] };
        }
        return updatedBottle;
      })
    );
    setUnmatchedBarcodePrompt(null);
    playScannerBeep(2300, 0.12);
    if (updatedBottle) {
      const matchedItem = updatedBottle as CatalogBottleItem;
      setLastMatchedBottleId(matchedItem.id);
      if (continuousBeepModeRef.current) {
        const qtyToAdd = Math.max(1, continuousBatchQtyRef.current || 1);
        handleAddBottleToCart(matchedItem, qtyToAdd);
        setLastBeepHud({
          bottleId: matchedItem.id,
          bottleName: matchedItem.name,
          emoji: matchedItem.emoji,
          code: clean,
          addedQty: qtyToAdd,
          unitGrams: matchedItem.unitWeightGrams,
          timestamp: Date.now()
        });
      } else {
        const safeLot = getVictorSafeLotUnits(matchedItem.category, sellPricePerKg, matchedItem.unitWeightGrams);
        setScannedPrompt({ bottle: matchedItem, matchedCode: clean });
        setScannedPromptQtyStr(String(safeLot || 1));
      }
      if (showNotification) {
        showNotification(`Código ${clean} vinculado em "${matchedItem.name}"! 🔗✅`, "success");
      }
    }
  };

  // Bipagem de Código de Barras (Suporta 1 a 5 códigos por garrafa + Modo Só Bipar Contínuo + Vinculador Inteligente)
  const handleProcessBarcode = (code: string, fromContinuousCamera = false) => {
    if (!code) return;
    const clean = code.replace(/[\r\n\t\s]+/g, "").trim();
    if (!clean) return;

    // Caso a câmera tenha sido aberta para preencher um dos 5 campos dentro do modal Editar/Cadastrar Garrafa:
    if (cameraTargetField !== "search" && editingBottle) {
      if (cameraTargetField === "primary") {
        setEditingBottle((prev) => (prev ? { ...prev, barcode: clean } : null));
        if (showNotification) showNotification(`Código Principal lido: ${clean} ✅`, "success");
      } else if (typeof cameraTargetField === "number") {
        const slotIdx = cameraTargetField;
        setEditingBottle((prev) => {
          if (!prev) return null;
          const nextArr = [
            prev.additionalBarcodes?.[0] || "",
            prev.additionalBarcodes?.[1] || "",
            prev.additionalBarcodes?.[2] || "",
            prev.additionalBarcodes?.[3] || ""
          ];
          nextArr[slotIdx] = clean;
          return { ...prev, additionalBarcodes: nextArr };
        });
        if (showNotification) showNotification(`Código Extra ${slotIdx + 2} lido: ${clean} ✅`, "success");
      }
      setCameraTargetField("search");
      return;
    }

    setBarcodeInput("");
    const normalizedTyped = clean.replace(/^0+/, "");

    const matchesCode = (candidate?: string) => {
      if (!candidate) return false;
      const cTrim = candidate.trim();
      if (!cTrim) return false;
      if (cTrim === clean) return true;
      return normalizedTyped.length >= 3 && cTrim.replace(/^0+/, "") === normalizedTyped;
    };

    const matched = catalog.find(
      (c) =>
        matchesCode(c.barcode) ||
        (Array.isArray(c.additionalBarcodes) && c.additionalBarcodes.some((extra) => matchesCode(extra)))
    );

    if (matched) {
      setLastMatchedBottleId(matched.id);
      if (continuousBeepModeRef.current) {
        const qtyToAdd = Math.max(1, continuousBatchQtyRef.current || 1);
        handleAddBottleToCart(matched, qtyToAdd);
        setLastBeepHud({
          bottleId: matched.id,
          bottleName: matched.name,
          emoji: matched.emoji,
          code: clean,
          addedQty: qtyToAdd,
          unitGrams: matched.unitWeightGrams,
          timestamp: Date.now()
        });
        if (showNotification) {
          showNotification(`⚡ +${qtyToAdd} un ${matched.name} (${matched.unitWeightGrams}g) no carrinho!`, "success");
        }
      } else {
        const safeLot = getVictorSafeLotUnits(matched.category, sellPricePerKg, matched.unitWeightGrams);
        setScannedPrompt({ bottle: matched, matchedCode: clean });
        setScannedPromptQtyStr(String(safeLot || 1));
        if (showNotification) {
          showNotification(`Identificado: ${matched.name}! Digite ou confirme a quantidade. 🏷️🍾`, "success");
        }
      }
    } else {
      if (fromContinuousCamera) {
        setShowCameraModal(false);
      }
      setUnmatchedBarcodePrompt({ code: clean });
      if (showNotification) {
        showNotification(`Código ${clean} novo! Vincule a uma garrafa já cadastrada ou crie uma nova. 🔗`, "info");
      }
    }
  };
  handleProcessBarcodeRef.current = handleProcessBarcode;

  // Adicionar garrafa ao carrinho (permite misturar tipos diferentes — tudo calculado conforme o peso!)
  const handleAddBottleToCart = (bottle: CatalogBottleItem, qty: number) => {
    if (qty <= 0) return;
    playScannerBeep(1800, 0.05);

    setCart((prev) => {
      const idx = prev.findIndex((c) => c.catalogId === bottle.id);
      if (idx >= 0) {
        const updated = [...prev];
        const existing = updated[idx];
        const newQty = existing.quantity + qty;
        const totalWeightKg = roundWeightKg((newQty * bottle.unitWeightGrams) / 1000);
        const totalBuyCost = existing.isCustomCost
          ? roundCurrencyBrl(
              existing.quantity > 0 ? (newQty / existing.quantity) * existing.totalBuyCost : existing.totalBuyCost
            )
          : calculateGlassBuyCost(
              bottle.category,
              newQty,
              bottle.buyPricePerUnit,
              sellPricePerKg,
              bottle.unitWeightGrams
            );
        const totalRevenue = roundCurrencyBrl(totalWeightKg * sellPricePerKg);
        const profit = roundCurrencyBrl(totalRevenue - totalBuyCost);

        updated[idx] = {
          ...existing,
          quantity: newQty,
          totalWeightKg,
          totalBuyCost,
          sellPriceUnitOrWeight: (bottle.unitWeightGrams / 1000) * sellPricePerKg,
          totalRevenue,
          profit
        };
        return updated;
      } else {
        const totalWeightKg = roundWeightKg((qty * bottle.unitWeightGrams) / 1000);
        const totalBuyCost = calculateGlassBuyCost(
          bottle.category,
          qty,
          bottle.buyPricePerUnit,
          sellPricePerKg,
          bottle.unitWeightGrams
        );
        const totalRevenue = roundCurrencyBrl(totalWeightKg * sellPricePerKg);
        const profit = roundCurrencyBrl(totalRevenue - totalBuyCost);

        const newItem: GlassCartItem = {
          id: `cart_${Date.now()}_${Math.random()}`,
          catalogId: bottle.id,
          name: bottle.name,
          volumeMl: bottle.volumeMl,
          barcode: bottle.barcode,
          category: bottle.category,
          emoji: bottle.emoji,
          quantity: qty,
          unitWeightGrams: bottle.unitWeightGrams,
          unitWeightKg: bottle.unitWeightGrams / 1000,
          totalWeightKg,
          buyPricePerUnit: bottle.buyPricePerUnit,
          totalBuyCost,
          sellPriceUnitOrWeight: (bottle.unitWeightGrams / 1000) * sellPricePerKg,
          totalRevenue,
          profit
        };
        return [newItem, ...prev];
      }
    });
  };

  // Alterar quantidade no carrinho
  const handleUpdateCartQuantity = (cartId: string, newQty: number) => {
    if (newQty <= 0) {
      setCart((prev) => prev.filter((c) => c.id !== cartId));
      return;
    }

    setCart((prev) =>
      prev.map((c) => {
        if (c.id === cartId) {
          const totalWeightKg = roundWeightKg((newQty * c.unitWeightGrams) / 1000);
          const totalBuyCost = c.isCustomCost
            ? roundCurrencyBrl(c.quantity > 0 ? (newQty / c.quantity) * c.totalBuyCost : c.totalBuyCost)
            : calculateGlassBuyCost(
                c.category,
                newQty,
                c.buyPricePerUnit,
                sellPricePerKg,
                c.unitWeightGrams
              );
          const totalRevenue = roundCurrencyBrl(totalWeightKg * sellPricePerKg);
          const profit = roundCurrencyBrl(totalRevenue - totalBuyCost);

          return {
            ...c,
            quantity: newQty,
            totalWeightKg,
            totalBuyCost,
            sellPriceUnitOrWeight: (c.unitWeightGrams / 1000) * sellPricePerKg,
            totalRevenue,
            profit
          };
        }
        return c;
      })
    );
  };

  // Ajustar manualmente o valor R$ pago por um item no Carrinho de Vidros (valores diferentes por colaborador)
  const handleUpdateCartItemCustomCost = (cartId: string, rawCost: number | null) => {
    setCart((prev) =>
      prev.map((c) => {
        if (c.id !== cartId) return c;
        const totalWeightKg = roundWeightKg((c.quantity * c.unitWeightGrams) / 1000);
        const totalRevenue = roundCurrencyBrl(totalWeightKg * sellPricePerKg);
        if (rawCost === null) {
          const autoCost = calculateGlassBuyCost(
            c.category,
            c.quantity,
            c.buyPricePerUnit,
            sellPricePerKg,
            c.unitWeightGrams
          );
          return {
            ...c,
            isCustomCost: false,
            totalBuyCost: autoCost,
            profit: roundCurrencyBrl(totalRevenue - autoCost)
          };
        }
        const customCost = roundCurrencyBrl(rawCost);
        return {
          ...c,
          isCustomCost: true,
          totalBuyCost: customCost,
          profit: roundCurrencyBrl(totalRevenue - customCost)
        };
      })
    );
  };

  // Remover item do carrinho
  const handleRemoveCartItem = (cartId: string) => {
    setCart((prev) => prev.filter((c) => c.id !== cartId));
  };

  // Calibrar peso de uma garrafa na balança de cozinha (com casas decimais / precisão de balança digital)
  const handleSaveCalibratedWeight = () => {
    if (!calibratingBottle) return;
    const cleanStr = String(calibratedGramsInput).replace(",", ".");
    const grams = Math.max(0.01, parseFloat(cleanStr) || calibratingBottle.unitWeightGrams || 1);
    const kg = Number((grams / 1000).toFixed(5));

    markLocalYardMutation();
    commitCatalogUpdate((prev) =>
      prev.map((b) =>
        b.id === calibratingBottle.id
          ? { ...b, unitWeightGrams: grams, unitWeightKg: kg }
          : b
      )
    );

    // Atualiza também itens que estejam no carrinho recalculando valor pelo novo peso
    setCart((prev) =>
      prev.map((c) => {
        if (c.catalogId === calibratingBottle.id) {
          const totalWeightKg = roundWeightKg((c.quantity * grams) / 1000);
          const totalBuyCost = calculateGlassBuyCost(
            c.category,
            c.quantity,
            c.buyPricePerUnit,
            sellPricePerKg,
            grams
          );
          const totalRevenue = roundCurrencyBrl(totalWeightKg * sellPricePerKg);
          return {
            ...c,
            unitWeightGrams: grams,
            unitWeightKg: kg,
            totalWeightKg,
            totalBuyCost,
            sellPriceUnitOrWeight: kg * sellPricePerKg,
            totalRevenue,
            profit: roundCurrencyBrl(totalRevenue - totalBuyCost)
          };
        }
        return c;
      })
    );

    setCalibratingBottle(null);
    if (showNotification) {
      showNotification(`Peso de ${calibratingBottle.name} calibrado para ${grams}g (${kg.toFixed(3)}kg)! ⚖️✅`, "success");
    }
  };

  // Alterar diretamente o peso em gramas na balança (com suporte a decimais e atualização imediata)
  const handleUpdateBottleWeightDirect = (bottleId: string, gramsInput: number | string) => {
    const cleanStr = String(gramsInput).replace(",", ".");
    const grams = Math.max(0.01, parseFloat(cleanStr) || 0);
    const kg = Number((grams / 1000).toFixed(5));
    markLocalYardMutation();
    commitCatalogUpdate((prev) =>
      prev.map((b) => (b.id === bottleId ? { ...b, unitWeightGrams: grams, unitWeightKg: kg } : b))
    );

    // Atualizar itens no carrinho por peso real
    setCart((prev) =>
      prev.map((c) => {
        if (c.catalogId === bottleId) {
          const totalWeightKg = roundWeightKg((c.quantity * grams) / 1000);
          const totalBuyCost = calculateGlassBuyCost(
            c.category,
            c.quantity,
            c.buyPricePerUnit,
            sellPricePerKg,
            grams
          );
          const totalRevenue = roundCurrencyBrl(totalWeightKg * sellPricePerKg);
          return {
            ...c,
            unitWeightGrams: grams,
            unitWeightKg: kg,
            totalWeightKg,
            totalBuyCost,
            sellPriceUnitOrWeight: kg * sellPricePerKg,
            totalRevenue,
            profit: roundCurrencyBrl(totalRevenue - totalBuyCost)
          };
        }
        return c;
      })
    );
  };

  // Salvar garrafa ou pote criado / editado (Nome, ML, Peso em Gramas, Código)
  const handleSaveBottle = () => {
    if (!editingBottle) return;
    const name = editingBottle.name.trim();
    if (!name) {
      if (showNotification) showNotification("Digite o nome da garrafa ou pote.", "warning");
      return;
    }
    const cleanGramsStr = String(editingWeightGramsInput).replace(",", ".");
    const grams = Math.max(0.01, parseFloat(cleanGramsStr) || Number(editingBottle.unitWeightGrams) || 100);
    const kg = Number((grams / 1000).toFixed(5));
    const volume = Math.max(10, Number(editingBottle.volumeMl) || 300);

    const cleanAdditional = (editingBottle.additionalBarcodes || [])
      .map((c) => (c || "").trim())
      .filter((c) => c.length > 0 && c !== editingBottle.barcode.trim())
      .slice(0, 4);

    const saved: CatalogBottleItem = {
      ...editingBottle,
      name,
      barcode: (editingBottle.barcode || "").trim(),
      additionalBarcodes: cleanAdditional,
      volumeMl: volume,
      unitWeightGrams: grams,
      unitWeightKg: kg,
      stockUnits: Math.max(0, Math.round(Number(editingBottle.stockUnits) || 0))
    };

    markLocalYardMutation();
    commitCatalogUpdate((prev) => {
      const exists = prev.some((b) => b.id === saved.id);
      return exists ? prev.map((b) => (b.id === saved.id ? saved : b)) : [saved, ...prev];
    });

    removePersistedKey("pdv_dw_bottle_edit_draft_v1");
    setEditingBottle(null);
    setIsRegisteringNew(false);
    setLastMatchedBottleId(saved.id);

    if (showNotification) {
      const totalCodes = (saved.barcode ? 1 : 0) + cleanAdditional.length;
      showNotification(
        `Garrafa/Pote "${saved.name}" salvo! (${grams}g • ${totalCodes} cód. de barra) ⚖️✅`,
        "success"
      );
    }
  };

  // Excluir garrafa ou pote do catálogo
  const handleDeleteBottle = (bottleId: string, bottleName: string) => {
    if (catalogRef.current.length <= 1) {
      if (showNotification) showNotification("Mantenha ao menos 1 item cadastrado no catálogo.", "warning");
      return;
    }
    markLocalYardMutation();
    commitCatalogUpdate((prev) => prev.filter((b) => b.id !== bottleId));
    setEditingBottle(null);
    setIsRegisteringNew(false);
    if (showNotification) {
      showNotification(`"${bottleName}" removido do catálogo. 🗑️`, "info");
    }
  };

  // Duplicar garrafa similar (para cadastrar garrafas parecidas de forma rápida)
  const handleDuplicateSimilar = (baseBottle: CatalogBottleItem) => {
    openEditBottleModal(
      {
        ...baseBottle,
        id: `bottle_${Date.now()}`,
        name: `${baseBottle.name} (Similar)`,
        barcode: "",
        additionalBarcodes: ["", "", "", ""],
        stockUnits: 0
      },
      true
    );
    if (showNotification) {
      showNotification(`Copiados peso (${baseBottle.unitWeightGrams}g) e ${baseBottle.volumeMl}ml. Digite o novo nome e confirme o peso na balança! 📑`, "info");
    }
  };

  // Alterar diretamente a quantidade real que tem no pátio hoje
  const handleUpdateYardStockDirect = (bottleId: string, newQty: number) => {
    const qty = Math.max(0, Math.round(newQty));
    markLocalYardMutation();
    commitCatalogUpdate((prev) =>
      prev.map((b) => (b.id === bottleId ? { ...b, stockUnits: qty } : b))
    );
  };

  // Finalizar compra / entrega do carrinho
  const handleFinalizeTicket = (settlementMode: "pendente_caderninho" | "pago_na_hora" | "parcial") => {
    if (cart.length === 0) {
      if (showNotification) showNotification("O carrinho está vazio! Adicione garrafas.", "warning");
      return;
    }

    const isFounder = !!activeCollab.isFounder;
    const totalBuy = roundCurrencyBrl(cartTotals.totalBuyCost || 0);
    const isPartial = !isFounder && settlementMode === "parcial";
    const clampedPartialPaid = isPartial
      ? Math.min(totalBuy, Math.max(0, roundCurrencyBrl(parseBrlDecimalInput(glassPartialPaidInput))))
      : 0;

    if (isPartial && clampedPartialPaid <= 0 && totalBuy > 0) {
      if (showNotification) {
        showNotification("Digite quanto está pagando agora (ex: R$ 6,00)!", "warning");
      }
      return;
    }

    const effectivePaidNowAmt = isFounder
      ? 0
      : settlementMode === "pago_na_hora"
      ? totalBuy
      : isPartial
      ? clampedPartialPaid
      : 0;
    const effectiveRemainingAmt = isFounder ? 0 : Math.max(0, roundCurrencyBrl(totalBuy - effectivePaidNowAmt));
    const paidFullNow = !isFounder && effectivePaidNowAmt > 0 && effectiveRemainingAmt === 0;
    const paidNowMethodLabel =
      effectivePaidNowAmt <= 0
        ? undefined
        : isPartial
        ? glassPartialNowMethod === "pix"
          ? "Pix"
          : "Dinheiro"
        : glassCheckoutPayMethod === "pix"
        ? "Pix"
        : "Dinheiro";
    const cleanRemainingMethodLabel =
      effectiveRemainingAmt > 0 ? REMAINING_METHOD_LABELS[glassPartialRemainingPref] || "Pix ou Dinheiro" : undefined;
    const cleanGlassDueDate = glassPartialDueDate.trim();

    markLocalYardMutation();

    const paymentStatus: CompletedPurchaseTicket["paymentStatus"] = isFounder
      ? "coleta_propria_empresa"
      : paidFullNow
      ? "pago_na_hora"
      : "pendente_caderninho";

    // 1. Atualizar estoque no pátio geral de forma síncrona (fonte única!)
    commitCatalogUpdate((prev) =>
      prev.map((b) => {
        const inCart = cart.find((c) => c.catalogId === b.id);
        if (inCart) {
          return { ...b, stockUnits: Math.max(0, Math.round((b.stockUnits || 0) + inCart.quantity)) };
        }
        return b;
      })
    );

    if (onAddItemsToYardStock) {
      const yardItems = cart.map((c) => ({
        name: `${c.name} (${c.volumeMl}ml)`,
        quantity: c.quantity,
        weightKg: c.totalWeightKg,
        costPaid: isFounder ? 0 : c.totalBuyCost
      }));
      onAddItemsToYardStock(yardItems);
    }

    // 2. Atualizar Caderninho do Colaborador
    setCollaborators((prev) =>
      prev.map((collab) => {
        if (collab.id === activeCollab.id) {
          const newDeliveries = collab.totalDeliveries + 1;
          const newBottles = collab.totalBottles + cartTotals.totalBottles;
          const newWeight = roundWeightKg(collab.totalWeightKg + cartTotals.totalWeightKg);
          const earnedDelta = collab.isFounder ? cartTotals.totalRevenue : totalBuy;
          const newEarned = roundCurrencyBrl(collab.totalEarned + earnedDelta);

          if (collab.isFounder) {
            // Coleta própria: valor 100% da Usina, sem dívida a terceiros!
            return {
              ...collab,
              totalDeliveries: newDeliveries,
              totalBottles: newBottles,
              totalWeightKg: newWeight,
              totalEarned: newEarned,
              totalPaid: 0,
              balancePending: 0
            };
          } else {
            // Colaborador Parceiro: soma valor pago agora (total ou entrada parcial) e deixa restante no saldo
            const newPaid = roundCurrencyBrl(collab.totalPaid + effectivePaidNowAmt);
            const newPending = roundCurrencyBrl(Math.max(0, newEarned - newPaid));

            return {
              ...collab,
              totalDeliveries: newDeliveries,
              totalBottles: newBottles,
              totalWeightKg: newWeight,
              totalEarned: newEarned,
              totalPaid: newPaid,
              balancePending: Math.max(0, newPending),
              agreedPaymentDate:
                effectiveRemainingAmt > 0 && cleanGlassDueDate ? cleanGlassDueDate : collab.agreedPaymentDate
            };
          }
        }
        return collab;
      })
    );

    // 3. Salvar tíquete no histórico
    const glassTicketId = `ticket_${Date.now()}`;
    const glassPdvEventId = !isFounder && effectivePaidNowAmt > 0
      ? `pdv_fv_buy_${glassTicketId}`
      : undefined;

    const ticket: CompletedPurchaseTicket = {
      id: glassTicketId,
      timestamp: new Date().toLocaleString("pt-BR"),
      collectorName: activeCollab.name,
      collaboratorId: activeCollab.id,
      isFounder,
      syncedPdvEventId: glassPdvEventId,
      items: cart.map((c) => ({
        name: c.name,
        volumeMl: c.volumeMl,
        barcode: c.barcode,
        quantity: c.quantity,
        unitWeightGrams: c.unitWeightGrams,
        totalWeightKg: roundWeightKg(c.totalWeightKg),
        costPaid: roundCurrencyBrl(isFounder ? c.totalRevenue : c.totalBuyCost)
      })),
      totalBottles: cartTotals.totalBottles,
      totalWeightKg: cartTotals.totalWeightKg,
      subtotalAmount: isFounder ? cartTotals.totalRevenue : totalBuy,
      totalPaid: isFounder ? 0 : totalBuy,
      paidNowAmount: isFounder ? 0 : effectivePaidNowAmt,
      paidNowMethodLabel,
      remainingToPay: isFounder ? 0 : effectiveRemainingAmt,
      remainingMethodLabel: cleanRemainingMethodLabel,
      expectedPlantRevenue: cartTotals.totalRevenue,
      netProfit: isFounder ? cartTotals.totalRevenue : cartTotals.netProfit,
      paymentStatus,
      agreedPaymentDateSnapshot:
        paymentStatus === "pendente_caderninho"
          ? cleanGlassDueDate || getCollaboratorAgreedPaymentDate(activeCollab)
          : undefined,
      sellPricePerTonUsed: activeSellPricePerTon
    };

    setPurchaseHistory((prev) => [ticket, ...prev.slice(0, 149)]);
    setLastPurchaseReceipt(ticket);
    setShowCheckoutModal(false);
    setGlassPartialMode(false);
    setGlassPartialPaidInput("");

    // 3.5 Integra pagamento feito na hora no portão (total ou entrada parcial) com Caixa & Relatórios do PDV
    if (syncToPdvCash && onSyncFinancialEventToPDV && glassPdvEventId && effectivePaidNowAmt > 0) {
      const partialNote =
        effectiveRemainingAmt > 0
          ? ` [Entrada R$ ${effectivePaidNowAmt.toFixed(2).replace(".", ",")} / Resta R$ ${effectiveRemainingAmt.toFixed(2).replace(".", ",")}]`
          : "";
      onSyncFinancialEventToPDV({
        id: glassPdvEventId,
        type: "saida",
        amount: effectivePaidNowAmt,
        description: `COMPRA VIDROS PORTÃO: ${activeCollab.name.toUpperCase()} (${ticket.totalBottles} un / ${formatWeightKgDetailed(ticket.totalWeightKg)} kg)${partialNote}`,
        paymentMethod: paidNowMethodLabel === "Pix" ? "pix" : "dinheiro",
        category: "despesa",
        clientName: activeCollab.name
      });
    }

    // 4. Limpar carrinho
    setCart([]);
    playScannerBeep(2400, 0.15);

    if (voiceAnnouncerEnabled) {
      if (isFounder) {
        speakYardAnnouncement(
          `Vidros lançados em coleta própria para ${activeCollab.name}. ${ticket.totalBottles} garrafas, ${formatWeightKgForSpeech(ticket.totalWeightKg)}, economia de ${formatCurrencyPtBrForSpeech(totalBuy)}.`
        );
      } else {
        speakYardAnnouncement(
          paidFullNow
            ? `Compra de vidros paga para ${activeCollab.name}. Total: ${formatCurrencyPtBrForSpeech(effectivePaidNowAmt)}.`
            : effectivePaidNowAmt > 0
            ? `Entrada paga para ${activeCollab.name}: ${formatCurrencyPtBrForSpeech(effectivePaidNowAmt)}. Falta pagar ${formatCurrencyPtBrForSpeech(effectiveRemainingAmt)}.`
            : `Vidros anotados no caderninho de ${activeCollab.name}. Total: ${formatCurrencyPtBrForSpeech(totalBuy)}.`
        );
      }
    }

    if (showNotification) {
      if (isFounder) {
        showNotification(
          `Coleta Própria Registrada! +${cartTotals.totalBottles} garrafas (+${formatWeightKgDetailed(cartTotals.totalWeightKg)}kg) somadas para a carga do caminhão! 👑🚚`,
          "success"
        );
      } else if (paidFullNow) {
        showNotification(
          `Compra paga na hora (${paidNowMethodLabel}): R$ ${effectivePaidNowAmt.toFixed(2).replace(".", ",")} para ${activeCollab.name}! 💵✅`,
          "success"
        );
      } else if (effectivePaidNowAmt > 0) {
        showNotification(
          `Compra registrada! Pago agora R$ ${effectivePaidNowAmt.toFixed(2).replace(".", ",")} (${paidNowMethodLabel}) • Falta pagar R$ ${effectiveRemainingAmt.toFixed(2).replace(".", ",")}! 💸✅`,
          "success"
        );
      } else {
        showNotification(
          `Lançado no Caderninho: R$ ${totalBuy.toFixed(2).replace(".", ",")} a pagar para ${activeCollab.name}! 📖✍️`,
          "info"
        );
      }
    }
  };

  // Registrar pagamento / acerto de colaborador com cálculo automático preciso
  const handleExecuteCollaboratorPayment = () => {
    if (!payingCollab) return;
    const isSplitCashPix = payMethod === "dinheiro_e_pix";
    const cashSplitAmt = isSplitCashPix ? parseBrlDecimalInput(payCashSplitInput) : 0;
    const pixSplitAmt = isSplitCashPix ? parseBrlDecimalInput(payPixSplitInput) : 0;
    const amount = isSplitCashPix
      ? roundCurrencyBrl(cashSplitAmt + pixSplitAmt)
      : parseBrlDecimalInput(payAmountInput);

    if (amount <= 0) {
      if (showNotification) showNotification("Digite um valor válido para pagar agora (ex: R$ 6,00).", "warning");
      return;
    }

    const prevPending = roundCurrencyBrl(payingCollab.balancePending || 0);
    const newPaid = roundCurrencyBrl((payingCollab.totalPaid || 0) + amount);
    const remaining = Math.max(0, roundCurrencyBrl(prevPending - amount));
    const cleanDueDate = payRemainingDueDate.trim();
    const remainingMethodLbl = remaining > 0 ? REMAINING_METHOD_LABELS[payRemainingMethod] : undefined;

    // Atualiza saldo (e data combinada se houver restante com data prevista) no caderninho
    markLocalYardMutation();
    setCollaborators((prev) =>
      prev.map((c) =>
        c.id === payingCollab.id
          ? {
              ...c,
              totalPaid: newPaid,
              balancePending: remaining,
              agreedPaymentDate: remaining > 0 && cleanDueDate ? cleanDueDate : c.agreedPaymentDate
            }
          : c
      )
    );

    const methodLabels: Record<string, string> = {
      bolsa_familia: "📅 Bolsa Família (Dia 30 / NIS 9)",
      caminhao_victor: "🚚 Fechamento Toneladas da Usina",
      dinheiro: "💵 Dinheiro",
      pix: "📱 Pix",
      dinheiro_e_pix: `💵 Dinheiro R$ ${cashSplitAmt.toFixed(2).replace(".", ",")} + 📱 Pix R$ ${pixSplitAmt.toFixed(2).replace(".", ",")}`
    };

    const payId = `pay_${Date.now()}`;
    const payPdvEventId = `pdv_fv_pay_${payId}`;

    // Salva comprovante completo
    const receipt: CollaboratorPaymentReceipt = {
      id: payId,
      timestamp: new Date().toLocaleString("pt-BR"),
      collaboratorId: payingCollab.id,
      collaboratorName: payingCollab.name,
      amountPaid: amount,
      paymentMethod: payMethod,
      methodLabel: methodLabels[payMethod] || payMethod,
      cashAmountPaid:
        payMethod === "dinheiro" ? amount : isSplitCashPix ? cashSplitAmt : undefined,
      pixAmountPaid:
        payMethod === "pix" ? amount : isSplitCashPix ? pixSplitAmt : undefined,
      remainingMethodPreference: remaining > 0 ? payRemainingMethod : undefined,
      remainingMethodLabel: remainingMethodLbl,
      expectedRemainingDate: remaining > 0 && cleanDueDate ? cleanDueDate : undefined,
      notes: payNotes.trim(),
      previousBalance: prevPending,
      remainingBalance: remaining,
      sector:
        folderSectorFilter === "ferro_velho"
          ? "ferro_velho"
          : folderSectorFilter === "vidros"
          ? "vidros"
          : "geral",
      syncedPdvEventId: payPdvEventId
    };

    setPaymentHistory((prev) => [receipt, ...prev.slice(0, 149)]);
    setLatestSettledReceipt(receipt);
    setPayingCollab(null);

    if (syncToPdvCash && onSyncFinancialEventToPDV && amount > 0) {
      const remTag =
        remaining > 0
          ? ` (Resta R$ ${remaining.toFixed(2).replace(".", ",")} via ${remainingMethodLbl})`
          : " (Quitado)";
      onSyncFinancialEventToPDV({
        id: payPdvEventId,
        type: "saida",
        amount,
        description: `ACERTO CADERNINHO: ${payingCollab.name.toUpperCase()}${remTag}`,
        paymentMethod: payMethod === "pix" ? "pix" : "dinheiro",
        category: "despesa",
        clientName: payingCollab.name
      });
    }

    playScannerBeep(2200, 0.12);
    if (voiceAnnouncerEnabled) {
      speakYardAnnouncement(
        remaining > 0
          ? `Acerto registrado para ${payingCollab.name}. Pago agora ${formatCurrencyPtBrForSpeech(amount)}. Falta pagar ${formatCurrencyPtBrForSpeech(remaining)}.`
          : `Acerto quitado para ${payingCollab.name}. Valor pago: ${formatCurrencyPtBrForSpeech(amount)}.`
      );
    }
    if (showNotification) {
      showNotification(
        remaining > 0
          ? `Acerto salvo! Pago R$ ${amount.toFixed(2).replace(".", ",")} (${methodLabels[payMethod]}) • Falta R$ ${remaining.toFixed(2).replace(".", ",")} (${remainingMethodLbl}${cleanDueDate ? ` • Prev: ${cleanDueDate}` : ""})! 🧾✅`
          : `Acerto quitado! Pago R$ ${amount.toFixed(2).replace(".", ",")} para ${payingCollab.name}! 🧾🤝`,
        "success"
      );
    }
  };

  // Despachar Carga para a Usina Parceira de Vidros (Zera estoque para começar a próxima carga!)
  const handleDispatchTruckCargo = () => {
    if (yardTotals.totalUnits === 0) {
      if (showNotification) showNotification("O pátio está vazio! Não há garrafas para despachar.", "warning");
      return;
    }

    const summaryText = catalog
      .filter((b) => b.stockUnits > 0)
      .map((b) => `${b.stockUnits} un ${b.name}`)
      .join(", ");

    const shipment: DispatchedTruckShipment = {
      id: `shipment_${Date.now()}`,
      timestamp: new Date().toLocaleString("pt-BR"),
      buyerName: sanitizeGlassBuyerLabel(buyerName),
      totalBottles: yardTotals.totalUnits,
      totalWeightKg: yardTotals.totalWeightKg,
      totalWeightTon: yardTotals.totalWeightTon,
      grossRevenueReceived: yardTotals.grossRevenueTon,
      summaryText
    };

    markLocalYardMutation();
    setTruckShipments((prev) => [shipment, ...prev]);

    if (syncToPdvCash && onSyncFinancialEventToPDV && shipment.grossRevenueReceived > 0) {
      onSyncFinancialEventToPDV({
        id: `pdv_fv_ship_${shipment.id}`,
        type: "entrada",
        amount: shipment.grossRevenueReceived,
        description: `CARGA DESPACHADA VIDROS: ${shipment.buyerName.toUpperCase()} (${shipment.totalWeightTon.toFixed(2)}t)`,
        paymentMethod: "pix",
        category: "venda",
        clientName: shipment.buyerName,
        items: [
          {
            name: `🚚 Carga de Vidros (${shipment.totalWeightTon.toFixed(2)} Toneladas)`,
            price: shipment.grossRevenueReceived,
            quantity: 1,
            unit: "carga"
          }
        ]
      });
    }

    // Zera o estoque do pátio para recomeçar o ciclo de toneladas
    commitCatalogUpdate((prev) => prev.map((b) => ({ ...b, stockUnits: 0 })), [
      "dw_glass_zero_yard_from_child"
    ]);

    setShowTruckDispatchModal(false);
    playScannerBeep(2600, 0.2);

    if (showNotification) {
      showNotification(
        `🚚 Carga Despachada com Sucesso! ${shipment.totalWeightTon.toFixed(2)} Toneladas (R$ ${shipment.grossRevenueReceived.toFixed(2)}). Estoque zerado para o próximo ciclo! 🎉`,
        "success"
      );
    }
  };

  // Novo Ciclo BI & Auditoria (O Recomeço Seguro — 100% do Estoque Físico e Colaboradores Mantidos!)
  const handleRestartCleanBiCycleKeepStock = () => {
    markLocalYardMutation();
    const now = new Date();
    const freshCycleIso = now.toISOString();
    const currentSnapshot = computeCashCycleHealth({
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
    });

    const archivedClosure: RecyclingCashCycleClosure = {
      id: `cycle_recomeço_${now.getTime()}`,
      closedAtIso: freshCycleIso,
      closedAtLabel: now.toLocaleString("pt-BR"),
      cycleStartedAtIso: currentSnapshot.cycleStartedAtIso,
      openingFloat: currentSnapshot.openingFloat,
      suprimentosTotal: currentSnapshot.suprimentosTotal,
      sangriasFiadoTotal: currentSnapshot.sangriasFiadoTotal,
      resaleCashReturned: currentSnapshot.resaleCashReturned,
      cashPaidOut: currentSnapshot.cashPaidOut,
      collabSpentTotal: currentSnapshot.collabSpentTotal,
      pendingDebtReserved: currentSnapshot.livePendingCaderninhoDebt,
      cashInDrawerBeforeDebt: currentSnapshot.cashInDrawerBeforeDebt,
      cashFreeAfterDebt: currentSnapshot.cashFreeAfterDebt,
      realNetProfit: currentSnapshot.realNetProfit,
      boughtKg: currentSnapshot.boughtKg,
      boughtLiters: currentSnapshot.boughtLiters,
      soldKg: currentSnapshot.soldKg,
      soldLiters: currentSnapshot.soldLiters,
      notes: "Recomeço Ciclo BI & Auditoria (Estoque 100% mantido)"
    };

    setCashCycleClosings((prev) => [archivedClosure, ...prev.slice(0, 59)]);
    setCashCycleStartedAtIso(freshCycleIso);
    setCashCycleOpeningFloat(0);
    setConfirmWipeAllPhysicalStock(false);
    setShowZeroConfirmModal(false);

    try {
      localStorage.setItem("pdv_dw_recycling_cycle_start_v1", freshCycleIso);
      localStorage.setItem("pdv_dw_recycling_opening_float_v1", "0");
      localStorage.removeItem("pdv_dw_cash_drawer_counts_v1");
      localStorage.removeItem("pdv_dw_bags_tare_draft_v1");
      window.dispatchEvent(new CustomEvent("dw_glass_yard_updated"));
    } catch {}

    if (showNotification) {
      showNotification(
        "🌱 Novo Ciclo BI & Auditoria iniciado! O ciclo anterior foi guardado com data no Histórico e 100% do seu Estoque de Vidros, Ferro Velho e Colaboradores foi mantido intacto!",
        "success"
      );
    }
  };

  // Zerar Todos os Testes e Começar do Zero com a Realidade do Pátio (INCLUINDO ESTOQUE FÍSICO)
  const handleResetAllToZeroReal = () => {
    markLocalYardMutation();
    // 1. Zera o estoque de vidros no pátio (mantendo garrafas e códigos cadastrados)
    const zeroedCatalog = catalog.map((b) => ({ ...b, stockUnits: 0 }));
    setCatalog(zeroedCatalog);

    // 2. Zera o carrinho, modais e digitações temporárias
    setCart([]);
    setBottleInputQty({});
    setLastPurchaseReceipt(null);
    setShowCheckoutModal(false);

    // 3. Zera todos os saldos, entregas e contagens de teste do Caderninho (mantendo os nomes dos colaboradores)
    const zeroedCollaborators = collaborators.map((c) => ({
      ...c,
      totalDeliveries: 0,
      totalBottles: 0,
      totalWeightKg: 0,
      totalEarned: 0,
      totalPaid: 0,
      balancePending: 0
    }));
    setCollaborators(zeroedCollaborators);

    // 4. Zera históricos de compras de teste, acertos de teste, despachos, vendas sucata, ciclo de caixa e outros materiais
    setPurchaseHistory([]);
    setPaymentHistory([]);
    setTruckShipments([]);
    setScrapSalesHistory([]);
    setCashAdjustments([]);
    setCashCycleClosings([]);
    setCashCycleOpeningFloat(0);
    const freshCycleIso = new Date().toISOString();
    setCashCycleStartedAtIso(freshCycleIso);
    const zeroedOtherScrap = otherScrapMaterials.map((m) => ({
      ...m,
      stockKg: 0,
      boughtStockKg: 0,
      ownStockKg: 0,
      stockUnits: 0
    }));
    setOtherScrapMaterials(zeroedOtherScrap);

    setConfirmWipeAllPhysicalStock(false);
    setShowZeroConfirmModal(false);
    try {
      localStorage.setItem("pdv_dw_glass_catalog_v10", JSON.stringify(zeroedCatalog));
      localStorage.setItem("pdv_dw_collaborators_accounts_v3", JSON.stringify(zeroedCollaborators));
      localStorage.setItem("pdv_dw_other_scrap_materials_v1", JSON.stringify(zeroedOtherScrap));
      localStorage.removeItem("pdv_glass_items_inventory_v1");
      localStorage.removeItem("pdv_dw_cart_items_v3");
      localStorage.removeItem("pdv_dw_purchase_tickets_v3");
      localStorage.removeItem("pdv_dw_collaborator_payments_v3");
      localStorage.removeItem("pdv_dw_truck_shipments_v3");
      localStorage.removeItem("pdv_dw_scrap_sales_v1");
      localStorage.removeItem("pdv_dw_recycling_cash_adjustments_v1");
      localStorage.removeItem("pdv_dw_recycling_cycle_closings_v1");
      localStorage.removeItem("pdv_dw_recycling_opening_float_v1");
      localStorage.setItem("pdv_dw_recycling_cycle_start_v1", freshCycleIso);
      localStorage.removeItem("pdv_dw_cash_drawer_counts_v1");
      localStorage.removeItem("pdv_dw_bags_tare_draft_v1");
      window.dispatchEvent(new CustomEvent("dw_glass_zero_yard_from_child"));
      window.dispatchEvent(new CustomEvent("dw_glass_zero_yard"));
      window.dispatchEvent(new CustomEvent("dw_glass_catalog_updated", { detail: zeroedCatalog }));
    } catch {}

    if (showNotification) {
      showNotification(
        "🧹 Tudo 100% zerado! Pátio (0 kg), Caixa do Ciclo (R$ 0,00), Caderninho (R$ 0,00) e Históricos limpos. Seus preços e colaboradores foram mantidos para recomeçar!",
        "success"
      );
    }
  };

  // Zerar APENAS o peso físico do Ferro Velho (Outros Materiais), mantendo Vidros, Histórico de Vendas, Preços e Caderninho intactos
  const handleZeroOnlyScrapStock = () => {
    markLocalYardMutation();
    const zeroedOtherScrap = otherScrapMaterials.map((m) => ({
      ...m,
      stockKg: 0,
      stockUnits: 0
    }));
    setOtherScrapMaterials(zeroedOtherScrap);
    setShowZeroOnlyScrapConfirm(false);
    setConfirmWipeAllPhysicalStock(false);
    setShowZeroConfirmModal(false);

    try {
      localStorage.setItem("pdv_dw_other_scrap_materials_v1", JSON.stringify(zeroedOtherScrap));
      window.dispatchEvent(new CustomEvent("dw_glass_yard_updated"));
    } catch {}

    if (showNotification) {
      showNotification(
        "♻️ Peso físico do Ferro Velho zerado para 0,000 kg! Seu estoque contado de Vidros, histórico de vendas, preços e caderninho foram mantidos.",
        "success"
      );
    }
  };

  // Cadastrar Novo Colaborador
  const handleSaveNewCollaborator = async () => {
    const cleanName = newCollabName.trim();
    if (!cleanName) {
      if (showNotification) showNotification("Digite o nome do colaborador da reciclagem.", "warning");
      return;
    }

    const newCollab: CollaboratorAccount = {
      id: `collab_${Date.now()}`,
      name: cleanName,
      phone: newCollabPhone.trim(),
      notes: newCollabNotes.trim(),
      agreedPaymentDate: newCollabPayDate.trim() || caderninhoDefaultPayDate.trim() || DEFAULT_CADERNINHO_PAYMENT_DATE,
      createdAt: new Date().toLocaleDateString("pt-BR"),
      isFounder: false,
      totalDeliveries: 0,
      totalBottles: 0,
      totalWeightKg: 0,
      totalEarned: 0,
      totalPaid: 0,
      balancePending: 0
    };

    const draftsToSave = [...newCollabPhotosDraft];

    markLocalYardMutation();
    setCollaborators((prev) => [...prev, newCollab]);
    setSelectedCollabId(newCollab.id);
    setNewCollabName("");
    setNewCollabPhone("");
    setNewCollabNotes("");
    setNewCollabPayDate("");
    setNewCollabPhotosDraft([]);
    setNewCollabPhotoCaption("");
    setNewCollabPhotoCategory("entrega");
    setShowAddCollabModal(false);

    if (draftsToSave.length > 0) {
      const effectiveUid = activeAuthUid || (userId && userId !== "guest_visitor" ? userId : null);
      let uploadedCount = 0;
      for (const draft of draftsToSave) {
        try {
          const saved = await saveRecyclingMomentPhoto({
            db,
            uid: effectiveUid,
            collaboratorId: newCollab.id,
            collaboratorName: cleanName,
            caption: draft.caption,
            category: draft.category,
            imageDataUrl: draft.dataUrl
          });
          setGalleryPhotos((prev) => {
            const withoutSame = prev.filter((p) => p.id !== saved.id);
            return [saved, ...withoutSame].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
          });
          uploadedCount++;
        } catch {}
      }
      if (showNotification) {
        showNotification(
          `Colaborador "${cleanName}" cadastrado com ${uploadedCount} foto(s) na Galeria da Nuvem!`,
          "success"
        );
      }
      return;
    }

    if (showNotification) {
      showNotification(`Colaborador "${cleanName}" cadastrado no Caderninho! 👤✍️`, "success");
    }
  };

  // Compartilhar Comprovante no WhatsApp
  const handleShareReceiptWhatsApp = (receipt: CollaboratorPaymentReceipt) => {
    const cfg = loadPrinterConfig();
    const prof = loadCompanyProfile();
    const storeTitle = cfg.storeName?.trim() || prof.name?.trim() || "PÁTIO & RECICLAGEM";
    const storeCnpj = cfg.storeCnpjCpf?.trim() || prof.cnpjCpf?.trim() || "";
    const ownerName = prof.ownerName?.trim() || "";
    const matchedCollab = collaborators.find((c) => c.id === receipt.collaboratorId);
    const agreedPayDate =
      receipt.expectedRemainingDate ||
      (matchedCollab ? getCollaboratorAgreedPaymentDate(matchedCollab) : "");
    const cleanMethod = resolveCleanPaymentMethodTag(
      receipt.methodLabel,
      receipt.paymentMethod,
      receipt.cashAmountPaid,
      receipt.pixAmountPaid
    );
    let msg = `🧾 *${storeTitle}*\n`;
    if (storeCnpj || ownerName) {
      msg += `_${[storeCnpj ? `CNPJ/CPF: ${storeCnpj}` : "", ownerName].filter(Boolean).join(" • ")}_\n`;
    }
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `🛡️ *COMPROVANTE DE PAGAMENTO (GARANTIA)*\n`;
    msg += `👤 *Colaborador:* ${receipt.collaboratorName}\n`;
    msg += `📅 *Data/Hora:* ${receipt.timestamp}\n`;
    msg += `📊 *Saldo Anterior:* R$ ${receipt.previousBalance.toFixed(2).replace(".", ",")}\n`;
    msg += `💳 *Forma de Pagamento:* ${cleanMethod}\n`;
    msg += `💰 *VALOR PAGO (${cleanMethod}):* *R$ ${receipt.amountPaid.toFixed(2).replace(".", ",")}*\n`;
    if ((receipt.cashAmountPaid || 0) > 0 && (receipt.pixAmountPaid || 0) > 0) {
      msg += `   • Dinheiro: R$ ${(receipt.cashAmountPaid || 0).toFixed(2).replace(".", ",")} | Pix: R$ ${(receipt.pixAmountPaid || 0).toFixed(2).replace(".", ",")}\n`;
    }
    if (receipt.notes) msg += `📝 *Obs:* ${maskBuyerPrivacyText(receipt.notes)}\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    msg += `📌 *FALTA PAGAR (RESTANTE):* R$ ${receipt.remainingBalance.toFixed(2).replace(".", ",")}\n`;
    if (receipt.remainingBalance > 0) {
      if (receipt.remainingMethodLabel) {
        msg += `🔁 *Restante combinado via:* ${receipt.remainingMethodLabel}\n`;
      }
      if (agreedPayDate) {
        msg += `📆 *Data Prevista:* ${agreedPayDate}\n`;
      }
    } else {
      msg += `✅ *Situação:* Conta quitada (Garantia de Pagamento)\n`;
    }
    msg += `\n_Comprovante válido como garantia de pagamento • ${storeTitle} 🌱_`;

    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank");
  };

  const handleSetReceiptCopiesMode = (copies: 1 | 2) => {
    setReceiptCopiesMode(copies);
    try {
      localStorage.setItem("pdv_dw_receipt_copies_mode", String(copies));
    } catch {}
    const nextCfg: PrinterConfig = {
      ...loadPrinterConfig(),
      ...printerConfigState,
      printTwoCopies: copies === 2
    };
    setPrinterConfigState(nextCfg);
    savePrinterConfig(nextCfg);
  };

  const handleActivateMiniPrintPocket = () => {
    const nextCfg = buildMiniPrintPocketConfig(loadPrinterConfig(), receiptCopiesMode === 2);
    setPrinterConfigState(nextCfg);
    savePrinterConfig(nextCfg);
    if (showNotification) {
      showNotification(
        `MiniPrint PocketTM (57×30mm / Fun Print) ativada para ${receiptCopiesMode === 2 ? "2 Vias (Empresa + Reciclador)" : "1 Via"}! 🐱🖨️`,
        "success"
      );
    }
  };

  const getTicketCollabSnapshot = (ticket: CompletedPurchaseTicket) => {
    const normName = ticket.collectorName.trim().toLowerCase();
    const matched = collaborators.find(
      (c) =>
        (ticket.collaboratorId && c.id === ticket.collaboratorId) ||
        c.name.trim().toLowerCase() === normName
    );
    const isFounder = matched ? Boolean(matched.isFounder) : Boolean(ticket.isFounder);
    const activeCollabTickets = purchaseHistory.filter(
      (t) =>
        !t.isCancelled &&
        ((matched?.id && t.collaboratorId === matched.id) ||
          t.collectorName.trim().toLowerCase() === normName)
    );
    if (!ticket.isCancelled && !activeCollabTickets.some((t) => t.id === ticket.id)) {
      activeCollabTickets.unshift(ticket);
    }

    const sectorTickets = activeCollabTickets.filter((t) =>
      ticket.isScrapPurchase ? Boolean(t.isScrapPurchase) : !t.isScrapPurchase
    );

    const totalBottles = ticket.isScrapPurchase
      ? 0
      : sectorTickets.reduce((sum, t) => {
          const count =
            typeof t.totalBottles === "number" && t.totalBottles > 0
              ? t.totalBottles
              : (t.items || []).reduce((s, it) => s + Math.max(0, Math.round(it.quantity || 0)), 0);
          return sum + count;
        }, 0);

    const totalWeightKg = roundWeightKg(
      sectorTickets.reduce((sum, t) => sum + (Number(t.totalWeightKg) || 0), 0)
    );
    const totalDeliveries = sectorTickets.length;

    const alreadyInHistory = purchaseHistory.some((t) => t.id === ticket.id);
    const ticketVal = ticket.isCancelled ? 0 : getTicketEffectiveMonetaryValue(ticket);

    if (isFounder) {
      const founderSectorEarned = roundCurrencyBrl(
        sectorTickets.reduce((sum, t) => sum + getTicketEffectiveMonetaryValue(t), 0)
      );
      return {
        totalEarned: founderSectorEarned,
        totalPaid: 0,
        balancePending: 0,
        totalWeightKg,
        totalBottles,
        totalDeliveries,
        isFounder: true
      };
    }

    const totalEarned = matched
      ? alreadyInHistory
        ? matched.totalEarned
        : roundCurrencyBrl(matched.totalEarned + ticketVal)
      : roundCurrencyBrl(
          activeCollabTickets.reduce((sum, t) => sum + getTicketEffectiveMonetaryValue(t), 0)
        );

    const totalPaid = matched
      ? alreadyInHistory
        ? matched.totalPaid
        : roundCurrencyBrl(matched.totalPaid + getTicketPaidNowAmount(ticket))
      : roundCurrencyBrl(
          activeCollabTickets.reduce((sum, t) => sum + getTicketPaidNowAmount(t), 0)
        );

    const balancePending = Math.max(0, roundCurrencyBrl(totalEarned - totalPaid));

    return {
      totalEarned,
      totalPaid,
      balancePending,
      totalWeightKg,
      totalBottles,
      totalDeliveries,
      isFounder: false
    };
  };

  const buildTicketReceiptPayload = (
    ticket: CompletedPurchaseTicket,
    copies: 1 | 2
  ): ThermalCanvasReceiptPayload => {
    const cfg = loadPrinterConfig();
    const prof = loadCompanyProfile();
    const resolvedPayDate = resolveTicketAgreedPaymentDate(ticket);
    const compactDateStr = String(ticket.timestamp || "").replace(/:\d{2}$/, "");
    const paidNowAmt = getTicketPaidNowAmount(ticket);
    const ticketTotalVal = ticket.isFounder
      ? getTicketEffectiveMonetaryValue(ticket)
      : roundCurrencyBrl(ticket.totalPaid || 0);
    const ticketRemainingAmt = ticket.isFounder
      ? 0
      : Math.max(0, roundCurrencyBrl(ticketTotalVal - paidNowAmt));
    const isPartialTicket = !ticket.isFounder && paidNowAmt > 0 && ticketRemainingAmt > 0;
    const isPaidFullTicket = !ticket.isFounder && !isPartialTicket && (ticket.paymentStatus === "pago_na_hora" || (paidNowAmt > 0 && ticketRemainingAmt === 0));
    const paidMethodTag = resolveCleanPaymentMethodTag(ticket.paidNowMethodLabel);
    const statusLabel =
      String(ticket.paymentStatus || "").startsWith("coleta_propria")
        ? "COLETA PRÓPRIA (EMPRESA)"
        : isPartialTicket
        ? `PAGO R$ ${paidNowAmt.toFixed(2).replace(".", ",")} (${paidMethodTag}) • FALTA R$ ${ticketRemainingAmt.toFixed(2).replace(".", ",")}`
        : isPaidFullTicket
        ? `PAGO EM ${paidMethodTag}`
        : "CADERNINHO (FALTA PAGAR)";

    const ticketBottlesCount = !ticket.isScrapPurchase
      ? ticket.totalBottles > 0
        ? ticket.totalBottles
        : ticket.items.reduce((s, it) => s + Math.max(0, Math.round(it.quantity || 0)), 0)
      : 0;

    const lines = ticket.items.map((it) => {
      const itUnit = resolveScrapMaterialUnit(it);
      const unitUpper = itUnit === "L" ? "L" : "KG";
      const qtyStr = formatWeightKgDetailed(it.totalWeightKg);
      if (ticket.isScrapPurchase || it.volumeMl <= 0) {
        const cleanName = it.name.trim();
        const hasEmbeddedUnitRate = /\(\s*R\$\s*[\d.,]+/i.test(cleanName);
        const unitRate = it.totalWeightKg > 0 ? it.costPaid / it.totalWeightKg : 0;
        return {
          left: hasEmbeddedUnitRate
            ? `${qtyStr} ${unitUpper} ${cleanName.toUpperCase()}`
            : `${qtyStr} ${unitUpper} ${cleanName.toUpperCase()} (R$ ${unitRate
                .toFixed(2)
                .replace(".", ",")}/${unitUpper})`,
          right: `R$ ${it.costPaid.toFixed(2).replace(".", ",")}`,
          bold: true
        };
      }
      return {
        left: `${it.quantity} UN ${it.name.toUpperCase()} (${qtyStr} KG)`,
        right: `R$ ${it.costPaid.toFixed(2).replace(".", ",")}`,
        bold: true
      };
    });

    const receiptTotalValue = ticket.isFounder
      ? getTicketEffectiveMonetaryValue(ticket)
      : roundCurrencyBrl(ticket.totalPaid || 0);

    const summaryLines: ThermalCanvasReceiptPayload["summaryLines"] = [];
    if (!ticket.isScrapPurchase && ticketBottlesCount > 0) {
      summaryLines.push({ label: "QTD GARRAFAS:", value: `${ticketBottlesCount} UN`, bold: true });
    }
    const { kgTotal, litersTotal } = splitTicketKgAndLiters(ticket.items, ticket.totalWeightKg);
    if (kgTotal > 0 || litersTotal === 0) {
      summaryLines.push({
        label: "PESO TOTAL:",
        value: `${formatWeightKgDetailed(kgTotal)} KG`,
        bold: true
      });
    }
    if (litersTotal > 0) {
      summaryLines.push({
        label: "TOTAL ÓLEO (L):",
        value: `${formatWeightKgDetailed(litersTotal)} L`,
        bold: true
      });
    }
    if ((ticket.bonusAmount || 0) > 0) {
      summaryLines.push({
        label: "(+) ACRÉSCIMO:",
        value: `+R$ ${(ticket.bonusAmount || 0).toFixed(2).replace(".", ",")}`,
        bold: true
      });
    }
    if ((ticket.discountAmount || 0) > 0) {
      summaryLines.push({
        label: "(-) DESCONTO:",
        value: `-R$ ${(ticket.discountAmount || 0).toFixed(2).replace(".", ",")}`,
        bold: true
      });
    }

    if (ticket.isFounder) {
      summaryLines.push({
        label: "COLETA PRÓPRIA (100%):",
        value: `R$ ${receiptTotalValue.toFixed(2).replace(".", ",")}`,
        big: true,
        bold: true,
        strike: Boolean(ticket.isCancelled)
      });
    } else if (isPaidFullTicket) {
      summaryLines.push({
        label: "TOTAL COMPRA:",
        value: `R$ ${receiptTotalValue.toFixed(2).replace(".", ",")}`,
        bold: true,
        strike: Boolean(ticket.isCancelled)
      });
      summaryLines.push({
        label: `PAGO (${paidMethodTag}):`,
        value: `R$ ${paidNowAmt.toFixed(2).replace(".", ",")}`,
        big: true,
        bold: true,
        strike: Boolean(ticket.isCancelled)
      });
      summaryLines.push({
        label: "FALTA PAGAR:",
        value: "R$ 0,00 (QUITADO)",
        bold: true
      });
    } else if (isPartialTicket) {
      summaryLines.push({
        label: "TOTAL COMPRA:",
        value: `R$ ${receiptTotalValue.toFixed(2).replace(".", ",")}`,
        bold: true,
        strike: Boolean(ticket.isCancelled)
      });
      summaryLines.push({
        label: `PAGO (${paidMethodTag}):`,
        value: `R$ ${paidNowAmt.toFixed(2).replace(".", ",")}`,
        big: true,
        bold: true,
        strike: Boolean(ticket.isCancelled)
      });
      summaryLines.push({
        label: "FALTA PAGAR:",
        value: `R$ ${ticketRemainingAmt.toFixed(2).replace(".", ",")}`,
        big: true,
        bold: true
      });
    } else {
      summaryLines.push({
        label: "TOTAL A PAGAR:",
        value: `R$ ${receiptTotalValue.toFixed(2).replace(".", ",")}`,
        big: true,
        bold: true,
        strike: Boolean(ticket.isCancelled)
      });
      summaryLines.push({
        label: "PAGO NA HORA:",
        value: "R$ 0,00 (CADERNINHO)",
        bold: true
      });
    }

    const snap = getTicketCollabSnapshot(ticket);
    if (!ticket.isFounder && snap) {
      if (snap.totalPaid > paidNowAmt + 0.01) {
        summaryLines.push({
          label: "TOTAL JÁ PAGO (PASTA):",
          value: `R$ ${snap.totalPaid.toFixed(2).replace(".", ",")}`,
          bold: true
        });
      }
      if (snap.balancePending > 0 && (!isPartialTicket || snap.balancePending > ticketRemainingAmt + 0.01)) {
        summaryLines.push({
          label: "SALDO CADERNINHO:",
          value: `R$ ${snap.balancePending.toFixed(2).replace(".", ",")}`,
          bold: true
        });
      }
    }

    const extraMeta: string[] = [];
    if (ticket.isFounder) {
      extraMeta.push("MODALIDADE: COLETA PRÓPRIA");
    } else if (isPartialTicket) {
      extraMeta.push(`FORMA PAGTO: ${paidMethodTag}`);
      extraMeta.push(`PAGO AGORA: R$ ${paidNowAmt.toFixed(2).replace(".", ",")} (${paidMethodTag})`);
      if (ticket.remainingMethodLabel) {
        extraMeta.push(`RESTANTE VIA: ${ticket.remainingMethodLabel.toUpperCase()}`);
      }
      if (resolvedPayDate) {
        extraMeta.push(`DATA PREVISTA: ${resolvedPayDate.toUpperCase()}`);
      }
      extraMeta.push("GARANTIA: ENTRADA PAGA E CONFERIDA");
    } else if (isPaidFullTicket) {
      extraMeta.push(`FORMA PAGTO: ${paidMethodTag}`);
      extraMeta.push(`VALOR PAGO: R$ ${paidNowAmt.toFixed(2).replace(".", ",")} (${paidMethodTag})`);
      extraMeta.push("GARANTIA: PAGO INTEGRALMENTE");
    } else {
      extraMeta.push("PAGTO: CADERNINHO (FALTA PAGAR)");
      extraMeta.push("PAGO AGORA: R$ 0,00");
      if (resolvedPayDate) {
        extraMeta.push(`PREVISÃO: ${resolvedPayDate.toUpperCase()}`);
      }
    }

    const footerNoteText = ticket.isFounder
      ? "Coleta própria salva na pasta!"
      : isPaidFullTicket
      ? `GARANTIA DE PAGAMENTO: PAGO R$ ${paidNowAmt.toFixed(2).replace(".", ",")} EM ${paidMethodTag}`
      : isPartialTicket
      ? `GARANTIA: PAGO R$ ${paidNowAmt.toFixed(2).replace(".", ",")} (${paidMethodTag}) • FALTA R$ ${ticketRemainingAmt.toFixed(2).replace(".", ",")}${resolvedPayDate ? ` • PREV: ${resolvedPayDate}` : ""}`
      : resolvedPayDate
      ? `CADERNINHO (FALTA PAGAR) • PREVISÃO: ${resolvedPayDate}`
      : "Pasta do colaborador atualizada com sucesso!";

    return {
      title:
        !ticket.isFounder && (isPaidFullTicket || isPartialTicket)
          ? ticket.isScrapPurchase
            ? "COMPROVANTE DE PAGAMENTO"
            : "COMPROVANTE DE PAGAMENTO (VIDROS)"
          : ticket.isScrapPurchase
          ? "FERRO VELHO / RECICLAGEM"
          : "VIDROS E RECICLAGEM",
      storeName: cfg.storeName?.trim() || prof.name?.trim() || "FERRO VELHO DW",
      storeCnpj: "",
      dateStr: compactDateStr,
      ticketId: ticket.id,
      collaboratorName: ticket.collectorName,
      statusLabel,
      extraMeta,
      isCancelled: ticket.isCancelled,
      cancelReason: ticket.cancelReason,
      cancelledAt: ticket.cancelledAt,
      lines,
      summaryLines,
      compactCleanMode: true,
      singleViaBanner:
        !ticket.isFounder && (isPaidFullTicket || isPartialTicket)
          ? "GARANTIA DE PAGAMENTO"
          : "VIA ÚNICA",
      footerNote: footerNoteText,
      copies
    };
  };

  // Imprimir Notinha / Cupom Térmico de Compra no Portão (MiniPrint 57mm / 58mm / 80mm / A4 - 1 ou 2 vias)
  const handlePrintGlassTicket = (ticket: CompletedPurchaseTicket, copiesOverride?: 1 | 2) => {
    const config = { ...loadPrinterConfig(), ...printerConfigState };
    const copies: 1 | 2 = copiesOverride || receiptCopiesMode || (config.printTwoCopies ? 2 : 1);
    const payload = buildTicketReceiptPayload(ticket, copies);
    const html = buildThermalDocumentHtmlFromPayload(payload, config);
    executeThermalPrint(
      html,
      () => {
        if (showNotification) {
          showNotification(
            `Notinha enviada para impressão em ${copies === 2 ? "2 Vias (Empresa + Reciclador)" : "1 Via"}! 🖨️🧾`,
            "success"
          );
        }
      },
      () => {
        if (showNotification) {
          showNotification("Não foi possível abrir a janela de impressão. Use o botão Fun Print (PNG 57mm).", "warning");
        }
      }
    );
  };

  const handleShareTicketFunPrint = async (ticket: CompletedPurchaseTicket, copiesOverride?: 1 | 2) => {
    const copies: 1 | 2 = copiesOverride || receiptCopiesMode || 1;
    setIsGeneratingFunPrint(true);
    try {
      const payload = buildTicketReceiptPayload(ticket, copies);
      const blob = await generateMiniPrint57mmPngBlob(payload);
      const safeCollab = ticket.collectorName.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 18);
      const result = await shareOrDownloadReceiptPng(
        blob,
        `recibo_${safeCollab}_${copies}vias_57mm.png`,
        `Recibo 57mm - ${ticket.collectorName}`
      );
      if (showNotification) {
        showNotification(
          result === "shared"
            ? `Imagem 57mm (${copies} ${copies === 1 ? "Via" : "Vias"}) pronta! Selecione o app Fun Print para imprimir na MiniPrint PocketTM. 🐱🖨️`
            : `Imagem 57mm salva (${copies} ${copies === 1 ? "Via" : "Vias"})! Abra no app Fun Print -> Imprimir Imagem. 🐱📥`,
          "success"
        );
      }
    } catch (err: any) {
      if (showNotification) {
        showNotification(err?.message || "Erro ao gerar imagem 57mm para Fun Print.", "error");
      }
    } finally {
      setIsGeneratingFunPrint(false);
    }
  };

  const buildPaymentReceiptPayload = (
    receipt: CollaboratorPaymentReceipt,
    copies: 1 | 2
  ): ThermalCanvasReceiptPayload => {
    const cfg = loadPrinterConfig();
    const prof = loadCompanyProfile();
    const matched = collaborators.find((c) => c.id === receipt.collaboratorId);
    const methodShort = resolveCleanPaymentMethodTag(
      receipt.methodLabel,
      receipt.paymentMethod,
      receipt.cashAmountPaid,
      receipt.pixAmountPaid
    );
    const agreedPayDate =
      receipt.expectedRemainingDate ||
      (matched && !matched.isFounder ? getCollaboratorAgreedPaymentDate(matched) : "");
    const compactDateStr = String(receipt.timestamp || "").replace(/:\d{2}$/, "");
    const extraMeta: string[] = [
      `FORMA PAGTO: ${methodShort}`,
      `VALOR PAGO: R$ ${receipt.amountPaid.toFixed(2).replace(".", ",")} (${methodShort})`
    ];
    if ((receipt.cashAmountPaid || 0) > 0 && (receipt.pixAmountPaid || 0) > 0) {
      extraMeta.push(
        `DINHEIRO R$ ${(receipt.cashAmountPaid || 0).toFixed(2).replace(".", ",")} | PIX R$ ${(receipt.pixAmountPaid || 0).toFixed(2).replace(".", ",")}`
      );
    }
    if (receipt.remainingBalance > 0 && receipt.remainingMethodLabel) {
      extraMeta.push(`RESTANTE VIA: ${receipt.remainingMethodLabel.toUpperCase()}`);
    }
    if (agreedPayDate && receipt.remainingBalance > 0) {
      extraMeta.push(`DATA PREVISTA: ${agreedPayDate.toUpperCase()}`);
    }
    extraMeta.push("GARANTIA: PAGAMENTO CONFERIDO");
    if (receipt.notes) extraMeta.push(`OBS: ${maskBuyerPrivacyText(receipt.notes)}`);

    const summaryLines: ThermalCanvasReceiptPayload["summaryLines"] = [
      {
        label: "SALDO ANTERIOR:",
        value: `R$ ${receipt.previousBalance.toFixed(2).replace(".", ",")}`,
        bold: true
      },
      {
        label: `PAGO (${methodShort}):`,
        value: `R$ ${receipt.amountPaid.toFixed(2).replace(".", ",")}`,
        big: true,
        bold: true
      }
    ];
    if ((receipt.cashAmountPaid || 0) > 0 && (receipt.pixAmountPaid || 0) > 0) {
      summaryLines.push({
        label: "• EM DINHEIRO:",
        value: `R$ ${(receipt.cashAmountPaid || 0).toFixed(2).replace(".", ",")}`,
        bold: true
      });
      summaryLines.push({
        label: "• NO PIX:",
        value: `R$ ${(receipt.pixAmountPaid || 0).toFixed(2).replace(".", ",")}`,
        bold: true
      });
    }
    summaryLines.push({
      label: receipt.remainingBalance > 0 ? "FALTA PAGAR:" : "FALTA PAGAR (QUITADO):",
      value: `R$ ${receipt.remainingBalance.toFixed(2).replace(".", ",")}`,
      big: true,
      bold: true
    });

    const paidAmtStr = receipt.amountPaid.toFixed(2).replace(".", ",");
    const remAmtStr = receipt.remainingBalance.toFixed(2).replace(".", ",");

    return {
      title: "COMPROVANTE DE PAGAMENTO",
      storeName: cfg.storeName?.trim() || prof.name?.trim() || "FERRO VELHO DW",
      storeCnpj: "",
      dateStr: compactDateStr,
      ticketId: receipt.id,
      collaboratorName: receipt.collaboratorName,
      statusLabel:
        receipt.remainingBalance > 0
          ? `PAGO R$ ${paidAmtStr} (${methodShort}) • FALTA R$ ${remAmtStr}`
          : `QUITADO EM ${methodShort} (R$ ${paidAmtStr})`,
      extraMeta,
      lines: [],
      summaryLines,
      compactCleanMode: true,
      hideItemHeader: true,
      footerNote:
        receipt.remainingBalance > 0
          ? `GARANTIA: PAGO R$ ${paidAmtStr} (${methodShort}) • FALTA R$ ${remAmtStr} (${(receipt.remainingMethodLabel || "PIX OU DINHEIRO").toUpperCase()})${agreedPayDate ? ` • PREV: ${agreedPayDate}` : ""}`
          : `GARANTIA DE PAGAMENTO: QUITADO EM ${methodShort} (R$ ${paidAmtStr})`,
      singleViaBanner: "GARANTIA DE PAGAMENTO",
      copies
    };
  };

  const handlePrintPaymentReceipt = (receipt: CollaboratorPaymentReceipt, copiesOverride?: 1 | 2) => {
    const config = { ...loadPrinterConfig(), ...printerConfigState };
    const copies: 1 | 2 = copiesOverride || receiptCopiesMode || (config.printTwoCopies ? 2 : 1);
    const payload = buildPaymentReceiptPayload(receipt, copies);
    const html = buildThermalDocumentHtmlFromPayload(payload, config);
    executeThermalPrint(
      html,
      () => {
        if (showNotification) {
          showNotification(`Recibo de acerto enviado em ${copies === 2 ? "2 Vias" : "1 Via"}! 🖨️🧾`, "success");
        }
      },
      () => {
        if (showNotification) {
          showNotification("Use o botão Baixar PNG / Fun Print (57mm) para imprimir pelo app iBleem ou Fun Print.", "warning");
        }
      }
    );
  };

  const handleSharePaymentFunPrint = async (receipt: CollaboratorPaymentReceipt, copiesOverride?: 1 | 2) => {
    const copies: 1 | 2 = copiesOverride || receiptCopiesMode || 1;
    setIsGeneratingFunPrint(true);
    try {
      const payload = buildPaymentReceiptPayload(receipt, copies);
      const blob = await generateMiniPrint57mmPngBlob(payload);
      const safeCollab = receipt.collaboratorName.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 18);
      const res = await shareOrDownloadReceiptPng(
        blob,
        `acerto_${safeCollab}_${copies}vias_57mm.png`,
        `Recibo Pagamento - ${receipt.collaboratorName}`
      );
      if (showNotification) {
        showNotification(
          res === "shared"
            ? `Recibo de acerto 57mm (${copies} ${copies === 1 ? "Via" : "Vias"}) pronto para Fun Print / iBleem! 🐱🖨️`
            : `Recibo de acerto 57mm salvo nos Downloads (${copies} ${copies === 1 ? "Via" : "Vias"})! Abra no app iBleem ou Fun Print -> Imprimir Imagem. 🐱📥`,
          "success"
        );
      }
    } catch (err: any) {
      if (showNotification) showNotification(err?.message || "Erro ao gerar imagem 57mm.", "error");
    } finally {
      setIsGeneratingFunPrint(false);
    }
  };

  const buildFolderSummaryPayload = (
    folder: (typeof collaboratorFolders)[number],
    copies: 1 | 2,
    sectorFilter: "todos" | "ferro_velho" | "vidros" = folderSectorFilter
  ): ThermalCanvasReceiptPayload => {
    const cfg = loadPrinterConfig();
    const prof = loadCompanyProfile();
    const allActiveTickets = folder.tickets.filter((t) => !t.isCancelled);
    const filteredActiveTickets = allActiveTickets.filter((t) =>
      sectorFilter === "ferro_velho"
        ? Boolean(t.isScrapPurchase)
        : sectorFilter === "vidros"
        ? !t.isScrapPurchase
        : true
    );
    const filteredSplit = filteredActiveTickets.reduce(
      (acc, tk) => {
        const sp = splitTicketKgAndLiters(tk.items, tk.totalWeightKg);
        return {
          kg: roundWeightKg(acc.kg + sp.kgTotal),
          liters: roundWeightKg(acc.liters + sp.litersTotal)
        };
      },
      { kg: 0, liters: 0 }
    );
    const fvSplit = folder.sectorBreakdown.ferroVelho.tickets
      .filter((t) => !t.isCancelled)
      .reduce(
        (acc, tk) => {
          const sp = splitTicketKgAndLiters(tk.items, tk.totalWeightKg);
          return {
            kg: roundWeightKg(acc.kg + sp.kgTotal),
            liters: roundWeightKg(acc.liters + sp.litersTotal)
          };
        },
        { kg: 0, liters: 0 }
      );
    const filteredTotalValue = filteredActiveTickets.reduce(
      (s, tk) => roundCurrencyBrl(s + getTicketEffectiveMonetaryValue(tk)),
      0
    );

    const activeFolderPayments = folder.payments.filter((p) => !p.isCancelled);
    const lines: ThermalCanvasReceiptPayload["lines"] = [
      ...filteredActiveTickets.slice(0, 18).map((tk) => {
        const val = getTicketEffectiveMonetaryValue(tk);
        const sectorTag = tk.isScrapPurchase ? "[FERRO VELHO]" : "[VIDROS]";
        const tkSp = splitTicketKgAndLiters(tk.items, tk.totalWeightKg);
        const tkQtyParts: string[] = [];
        if (tkSp.kgTotal > 0 || tkSp.litersTotal === 0) {
          tkQtyParts.push(`${formatWeightKgDetailed(tkSp.kgTotal)} kg`);
        }
        if (tkSp.litersTotal > 0) {
          tkQtyParts.push(`${formatWeightKgDetailed(tkSp.litersTotal)} L óleo`);
        }
        const tkPaidNow = getTicketPaidNowAmount(tk);
        const tkRem = tk.isFounder ? 0 : Math.max(0, roundCurrencyBrl((tk.totalPaid || 0) - tkPaidNow));
        const tkMethodTag = resolveCleanPaymentMethodTag(tk.paidNowMethodLabel);
        const tkPayDetail = String(tk.paymentStatus || "").startsWith("coleta_propria")
          ? "Coleta Própria"
          : tkPaidNow > 0 && tkRem > 0
          ? `Pago R$ ${tkPaidNow.toFixed(2).replace(".", ",")} (${tkMethodTag}) • Falta R$ ${tkRem.toFixed(2).replace(".", ",")}`
          : tk.paymentStatus === "pago_na_hora" || (tkPaidNow > 0 && tkRem === 0)
          ? `Pago (${tkMethodTag})`
          : "Caderninho (Falta Pagar)";
        return {
          left: `${sectorTag} ${tk.timestamp.split(",")[0] || tk.timestamp} • ${tk.items.map((i) => i.name).join(" + ")}`,
          right: tk.isFounder
            ? `Própria (R$ ${val.toFixed(2).replace(".", ",")})`
            : `R$ ${val.toFixed(2).replace(".", ",")}`,
          detail: `${tkQtyParts.join(" + ")} • ${tkPayDetail}`,
          bold: true
        };
      }),
      ...activeFolderPayments.slice(0, 10).map((pay) => ({
        left: `ACERTO (${pay.timestamp.split(",")[0] || pay.timestamp})`,
        right: `-R$ ${pay.amountPaid.toFixed(2).replace(".", ",")}`,
        detail: `Pago em ${resolveCleanPaymentMethodTag(pay.methodLabel, pay.paymentMethod, pay.cashAmountPaid, pay.pixAmountPaid)}`,
        bold: true
      }))
    ];
    if (lines.length === 0) {
      lines.push({ left: "Sem lançamentos neste setor ainda", right: "R$ 0,00" });
    }
    const sectorTitleSuffix =
      sectorFilter === "ferro_velho"
        ? " (FERRO VELHO / RECICLAGEM)"
        : sectorFilter === "vidros"
        ? " (PÁTIO DE VIDROS)"
        : " (VIDROS + FERRO VELHO SEPARADOS)";
    const totalPaid = folder.collaborator ? folder.collaborator.totalPaid : folder.totalPaidDirectAmount;
    const pending = folder.collaborator ? folder.collaborator.balancePending : 0;
    const folderAgreedPayDate = folder.collaborator && !folder.isFounder ? getCollaboratorAgreedPaymentDate(folder.collaborator) : "";

    const summaryLines: ThermalCanvasReceiptPayload["summaryLines"] = [];
    if (sectorFilter === "todos") {
      const fvVal = folder.isFounder
        ? folder.sectorBreakdown.ferroVelho.founderSavedAmount
        : folder.sectorBreakdown.ferroVelho.boughtAmount;
      const vidVal = folder.isFounder
        ? folder.sectorBreakdown.vidros.founderSavedAmount
        : folder.sectorBreakdown.vidros.boughtAmount;
      summaryLines.push({
        label: `RECICLAGEM FERRO VELHO (${formatWeightKgDetailed(fvSplit.kg)} kg${
          fvSplit.liters > 0 ? ` + ${formatWeightKgDetailed(fvSplit.liters)} L óleo` : ""
        }):`,
        value: `R$ ${fvVal.toFixed(2).replace(".", ",")}`,
        bold: true
      });
      summaryLines.push({
        label: `PÁTIO DE VIDROS (${formatWeightKgDetailed(folder.sectorBreakdown.vidros.weightKg)} kg):`,
        value: `R$ ${vidVal.toFixed(2).replace(".", ",")}`,
        bold: true
      });
    }
    if (folder.isFounder) {
      summaryLines.push({
        label: "ECONOMIA COLETA PRÓPRIA:",
        value: `R$ ${filteredTotalValue.toFixed(2).replace(".", ",")}`,
        big: true,
        bold: true
      });
      summaryLines.push({ label: "PAGO A TERCEIROS:", value: "R$ 0,00" });
    } else {
      summaryLines.push({
        label: sectorFilter === "todos" ? "TOTAL GERAL COMPRADO:" : "TOTAL DO SETOR:",
        value: `R$ ${filteredTotalValue.toFixed(2).replace(".", ",")}`,
        bold: true
      });
      summaryLines.push({ label: "TOTAL JÁ PAGO:", value: `R$ ${totalPaid.toFixed(2).replace(".", ",")}`, bold: true });
      summaryLines.push({ label: "SALDO A ACERTAR:", value: `R$ ${pending.toFixed(2).replace(".", ",")}`, big: true, bold: true });
    }

    const folderExtraMeta = [
      `COMPRAS DO SETOR: ${filteredActiveTickets.length} | ACERTOS: ${activeFolderPayments.length}`,
      `PESO DO SETOR: ${formatWeightKgDetailed(filteredSplit.kg)} kg`
    ];
    if (filteredSplit.liters > 0) {
      folderExtraMeta.push(`ÓLEO DO SETOR: ${formatWeightKgDetailed(filteredSplit.liters)} L`);
    }
    if (folderAgreedPayDate) {
      folderExtraMeta.push(`PREVISÃO PAGTO: ${folderAgreedPayDate.toUpperCase()}`);
    }

    return {
      title: `EXTRATO DA PASTA${sectorTitleSuffix}`,
      subtitle: "CONFERÊNCIA DE CADERNINHO & RECIBOS",
      storeName: cfg.storeName?.trim() || prof.name?.trim() || "PÁTIO & RECICLAGEM",
      storeCnpj: cfg.storeCnpjCpf?.trim() || prof.cnpjCpf?.trim() || "",
      dateStr: new Date().toLocaleString("pt-BR"),
      ticketId: folder.key,
      collaboratorName: folder.name,
      statusLabel: folder.isFounder
        ? "COLETA PRÓPRIA (ECONOMIA EMPRESA)"
        : pending > 0
        ? `DEVENDO R$ ${pending.toFixed(2).replace(".", ",")}`
        : "CONTAS EM DIA",
      extraMeta: folderExtraMeta,
      lines,
      summaryLines,
      caderninhoBox: folder.collaborator
        ? {
            totalEarned: folder.isFounder ? filteredTotalValue : folder.collaborator.totalEarned,
            totalPaid: folder.isFounder ? 0 : folder.collaborator.totalPaid,
            balancePending: folder.isFounder ? 0 : folder.collaborator.balancePending,
            totalWeightKg: filteredSplit.kg,
            totalBottles: filteredActiveTickets.reduce(
              (s, tk) =>
                s +
                (tk.isScrapPurchase
                  ? 0
                  : tk.totalBottles > 0
                  ? tk.totalBottles
                  : (tk.items || []).reduce((acc, it) => acc + Math.max(0, Math.round(it.quantity || 0)), 0)),
              0
            ),
            totalDeliveries: filteredActiveTickets.length,
            isFounder: folder.isFounder
          }
        : undefined,
      footerNote: folderAgreedPayDate
        ? `PREVISÃO PAGTO: ${folderAgreedPayDate}`
        : "Grampear este extrato junto aos recibinhos da pasta!",
      copies
    };
  };

  const handlePrintFolderSummary = (folder: (typeof collaboratorFolders)[number], copiesOverride?: 1 | 2) => {
    const config = { ...loadPrinterConfig(), ...printerConfigState };
    const copies: 1 | 2 = copiesOverride || receiptCopiesMode || (config.printTwoCopies ? 2 : 1);
    const payload = buildFolderSummaryPayload(folder, copies, folderSectorFilter);
    const html = buildThermalDocumentHtmlFromPayload(payload, config);
    executeThermalPrint(
      html,
      () => {
        if (showNotification) {
          showNotification(`Extrato da pasta "${folder.name}" enviado em ${copies === 2 ? "2 Vias" : "1 Via"}! 🖨️📁`, "success");
        }
      },
      () => {
        if (showNotification) {
          showNotification("Use o botão Fun Print (PNG 57mm) para imprimir no celular.", "warning");
        }
      }
    );
  };

  const handleShareFolderFunPrint = async (folder: (typeof collaboratorFolders)[number], copiesOverride?: 1 | 2) => {
    const copies: 1 | 2 = copiesOverride || receiptCopiesMode || 1;
    setIsGeneratingFunPrint(true);
    try {
      const payload = buildFolderSummaryPayload(folder, copies, folderSectorFilter);
      const blob = await generateMiniPrint57mmPngBlob(payload);
      const safeName = folder.name.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 18);
      const res = await shareOrDownloadReceiptPng(
        blob,
        `pasta_${safeName}_${copies}vias_57mm.png`,
        `Extrato Pasta - ${folder.name}`
      );
      if (showNotification) {
        showNotification(
          res === "shared"
            ? `Extrato da pasta 57mm (${copies} ${copies === 1 ? "Via" : "Vias"}) enviado ao compartilhamento para Fun Print / iBleem! 🐱🖨️`
            : `Extrato da pasta 57mm salvo! Abra no app iBleem ou Fun Print para imprimir. 🐱📥`,
          "success"
        );
      }
    } catch (err: any) {
      if (showNotification) showNotification(err?.message || "Erro ao gerar extrato 57mm.", "error");
    } finally {
      setIsGeneratingFunPrint(false);
    }
  };

  const convertReceiptUrlToJpgBlob = async (srcUrl: string, fallbackBlob: Blob): Promise<Blob> => {
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Falha ao carregar imagem para JPG."));
        img.src = srcUrl;
      });
      const c = document.createElement("canvas");
      c.width = img.naturalWidth || 576;
      c.height = img.naturalHeight || 800;
      const ctx = c.getContext("2d");
      if (!ctx) return fallbackBlob;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0);
      return await new Promise<Blob>((resolve) => {
        c.toBlob((b) => resolve(b || fallbackBlob), "image/jpeg", 0.96);
      });
    } catch {
      return fallbackBlob;
    }
  };

  const openFullReceiptPngPreviewAndDownload = async (opts: {
    title: string;
    subtitle: string;
    copies: 1 | 2;
    buildForCopies: (copies: 1 | 2) => Promise<{ blob: Blob; filename: string }>;
  }) => {
    setIsGeneratingFunPrint(true);
    try {
      const { blob, filename } = await opts.buildForCopies(opts.copies);
      downloadReceiptPngDirect(blob, filename);
      const url = URL.createObjectURL(blob);
      setFullReceiptPngModal((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return {
          url,
          blob,
          filename,
          title: opts.title,
          subtitle: opts.subtitle,
          copies: opts.copies,
          buildForCopies: opts.buildForCopies
        };
      });
      if (showNotification) {
        showNotification(
          `Imagem inteira baixada (${filename})! Abra no app iBleem ou Fun Print -> Imprimir Imagem. 🖼️📥`,
          "success"
        );
      }
    } catch (err: any) {
      if (showNotification) {
        showNotification(err?.message || "Erro ao gerar imagem PNG inteira da notinha.", "error");
      }
    } finally {
      setIsGeneratingFunPrint(false);
    }
  };

  const handleDownloadTicketPng = (ticket: CompletedPurchaseTicket, copiesOverride?: 1 | 2) => {
    const copies: 1 | 2 = copiesOverride || receiptCopiesMode || 1;
    const safeCollab = ticket.collectorName.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 18);
    void openFullReceiptPngPreviewAndDownload({
      title: `Notinha Inteira — ${ticket.collectorName}`,
      subtitle: `${ticket.isScrapPurchase ? "Ferro Velho" : "Pátio de Vidros"} • ${ticket.timestamp}`,
      copies,
      buildForCopies: async (c) => {
        const payload = buildTicketReceiptPayload(ticket, c);
        const blob = await generateMiniPrint57mmPngBlob(payload);
        return { blob, filename: `notinha_${safeCollab}_${c}vias_57mm.png` };
      }
    });
  };

  const handleDownloadPaymentPng = (receipt: CollaboratorPaymentReceipt, copiesOverride?: 1 | 2) => {
    const copies: 1 | 2 = copiesOverride || receiptCopiesMode || 1;
    const safeCollab = receipt.collaboratorName.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 18);
    void openFullReceiptPngPreviewAndDownload({
      title: `Recibo de Pagamento — ${receipt.collaboratorName}`,
      subtitle: `Acerto R$ ${receipt.amountPaid.toFixed(2).replace(".", ",")} • ${receipt.timestamp}`,
      copies,
      buildForCopies: async (c) => {
        const payload = buildPaymentReceiptPayload(receipt, c);
        const blob = await generateMiniPrint57mmPngBlob(payload);
        return { blob, filename: `recibo_pagamento_${safeCollab}_${c}vias_57mm.png` };
      }
    });
  };

  const handleDownloadFolderPng = (folder: (typeof collaboratorFolders)[number], copiesOverride?: 1 | 2) => {
    const copies: 1 | 2 = copiesOverride || receiptCopiesMode || 1;
    const safeName = folder.name.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 18);
    void openFullReceiptPngPreviewAndDownload({
      title: `Extrato da Pasta — ${folder.name}`,
      subtitle: `Conferência completa • ${copies} ${copies === 1 ? "Via" : "Vias"}`,
      copies,
      buildForCopies: async (c) => {
        const payload = buildFolderSummaryPayload(folder, c, folderSectorFilter);
        const blob = await generateMiniPrint57mmPngBlob(payload);
        return { blob, filename: `extrato_pasta_${safeName}_${c}vias_57mm.png` };
      }
    });
  };

  const handleShareFolderWhatsApp = (folder: (typeof collaboratorFolders)[number]) => {
    const allActiveTickets = folder.tickets.filter((t) => !t.isCancelled);
    const activeTickets = allActiveTickets.filter((t) =>
      folderSectorFilter === "ferro_velho"
        ? Boolean(t.isScrapPurchase)
        : folderSectorFilter === "vidros"
        ? !t.isScrapPurchase
        : true
    );
    const sectorSplit = activeTickets.reduce(
      (acc, tk) => {
        const sp = splitTicketKgAndLiters(tk.items, tk.totalWeightKg);
        return {
          kg: roundWeightKg(acc.kg + sp.kgTotal),
          liters: roundWeightKg(acc.liters + sp.litersTotal)
        };
      },
      { kg: 0, liters: 0 }
    );
    const fvSplit = folder.sectorBreakdown.ferroVelho.tickets
      .filter((t) => !t.isCancelled)
      .reduce(
        (acc, tk) => {
          const sp = splitTicketKgAndLiters(tk.items, tk.totalWeightKg);
          return {
            kg: roundWeightKg(acc.kg + sp.kgTotal),
            liters: roundWeightKg(acc.liters + sp.litersTotal)
          };
        },
        { kg: 0, liters: 0 }
      );
    const sectorValue = activeTickets.reduce((s, tk) => roundCurrencyBrl(s + getTicketEffectiveMonetaryValue(tk)), 0);
    const totalPaid = folder.collaborator ? folder.collaborator.totalPaid : folder.totalPaidDirectAmount;
    const pending = folder.collaborator ? folder.collaborator.balancePending : 0;
    const agreedPayDate = folder.collaborator && !folder.isFounder ? getCollaboratorAgreedPaymentDate(folder.collaborator) : "";
    const cfg = loadPrinterConfig();
    const prof = loadCompanyProfile();
    const storeTitle = cfg.storeName?.trim() || prof.name?.trim() || "PÁTIO & RECICLAGEM";
    const sectorHeaderLabel =
      folderSectorFilter === "ferro_velho"
        ? "♻️ FERRO VELHO / RECICLAGEM"
        : folderSectorFilter === "vidros"
        ? "🍾 PÁTIO DE VIDROS"
        : "📦 VIDROS + FERRO VELHO SEPARADOS";
    let msg = `📁 *PASTA DE RECIBOS — ${storeTitle}*\n`;
    msg += `🏷️ *Setor:* ${sectorHeaderLabel}\n`;
    msg += `👤 *Colaborador:* ${folder.name}\n`;
    if (agreedPayDate) {
      msg += `📆 *Data Combinada Pagto:* ${agreedPayDate}\n`;
    }
    msg += `⚖️ *Peso do Setor:* ${formatWeightKgDetailed(sectorSplit.kg)} kg\n`;
    if (sectorSplit.liters > 0) {
      msg += `🛢️ *Óleo do Setor:* ${formatWeightKgDetailed(sectorSplit.liters)} L\n`;
    }
    msg += `🛒 *Compras Registradas:* ${activeTickets.length}\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    activeTickets.slice(0, 12).forEach((tk) => {
      const val = getTicketEffectiveMonetaryValue(tk);
      const tag = tk.isScrapPurchase ? "♻️ FV" : "🍾 VIDRO";
      msg += `• [${tag}] ${tk.timestamp.split(",")[0]} — ${tk.items
        .map((i) => `${i.name} (${formatQuantityDetailed(i.totalWeightKg, resolveScrapMaterialUnit(i))})`)
        .join(", ")} = R$ ${val.toFixed(2)}\n`;
    });
    const activeFolderPayments = folder.payments.filter((p) => !p.isCancelled);
    if (activeFolderPayments.length > 0) {
      msg += `\n🤝 *ACERTOS / PAGAMENTOS FEITOS:*\n`;
      activeFolderPayments.slice(0, 8).forEach((p) => {
        const cleanPayMethod = resolveCleanPaymentMethodTag(p.methodLabel, p.paymentMethod, p.cashAmountPaid, p.pixAmountPaid);
        msg += `• ${p.timestamp.split(",")[0]} — R$ ${p.amountPaid.toFixed(2)} (${cleanPayMethod})\n`;
      });
    }
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    if (folderSectorFilter === "todos") {
      const fvVal = folder.isFounder ? folder.sectorBreakdown.ferroVelho.founderSavedAmount : folder.sectorBreakdown.ferroVelho.boughtAmount;
      const vidVal = folder.isFounder ? folder.sectorBreakdown.vidros.founderSavedAmount : folder.sectorBreakdown.vidros.boughtAmount;
      msg += `♻️ *Ferro Velho:* ${formatWeightKgDetailed(fvSplit.kg)} kg${
        fvSplit.liters > 0 ? ` + ${formatWeightKgDetailed(fvSplit.liters)} L óleo` : ""
      } • R$ ${fvVal.toFixed(2)}\n`;
      msg += `🍾 *Pátio de Vidros:* ${formatWeightKgDetailed(folder.sectorBreakdown.vidros.weightKg)} kg • R$ ${vidVal.toFixed(2)}\n`;
    }
    if (folder.isFounder) {
      msg += `👑 *Economia Coleta Própria:* R$ ${sectorValue.toFixed(2)}\n`;
    } else {
      msg += `💰 *Total do Setor:* R$ ${sectorValue.toFixed(2)}\n`;
      msg += `✅ *Total Já Pago:* R$ ${totalPaid.toFixed(2)}\n`;
      msg += `📓 *SALDO A ACERTAR:* *R$ ${pending.toFixed(2)}*\n`;
    }
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, "_blank");
  };

  // Cancelar / Estornar compra de reciclagem após lançamento (Ferro Velho + Estoque + Caderninho + PDV)
  const handleCancelPurchaseTicket = (ticket: CompletedPurchaseTicket, reason?: string, skipPdvCallback?: boolean) => {
    if (!ticket || ticket.isCancelled) return;
    const cleanReason = reason?.trim() || "Cancelamento / imprevisto";
    const cancelledAt = new Date().toLocaleString("pt-BR");

    markLocalYardMutation();

    // 1. Estornar estoque (Ferro Velho materiais ou Vidros do Pátio)
    if (ticket.isScrapPurchase) {
      setOtherScrapMaterials((prev) =>
        prev.map((m) => {
          const matchedItems = ticket.items.filter((it) => {
            if (it.addedToStock === false) return false;
            if (it.materialId) return it.materialId === m.id;
            return it.name.toLowerCase().includes(m.name.toLowerCase());
          });
          if (matchedItems.length === 0) return m;
          const deductKg = matchedItems.reduce((s, it) => s + Math.max(0, it.totalWeightKg || 0), 0);
          const deductUn = matchedItems.reduce((s, it) => s + Math.max(0, it.stockUnitsAdded || 0), 0);
          return {
            ...m,
            stockKg: Math.max(0, Number((m.stockKg - deductKg).toFixed(3))),
            stockUnits: Math.max(0, (m.stockUnits || 0) - deductUn)
          };
        })
      );
    } else {
      commitCatalogUpdate((prev) =>
        prev.map((b) => {
          const matchedItems = ticket.items.filter(
            (it) =>
              (it.barcode && it.barcode !== "BALANCA" && (b.barcode === it.barcode || b.additionalBarcodes?.includes(it.barcode))) ||
              (b.name === it.name && b.volumeMl === it.volumeMl)
          );
          if (matchedItems.length === 0) return b;
          const deductUnits = matchedItems.reduce((s, it) => s + Math.max(0, it.quantity || 0), 0);
          return {
            ...b,
            stockUnits: Math.max(0, b.stockUnits - deductUnits)
          };
        })
      );
    }

    // 2. Estornar saldo/histórico no Caderninho do Colaborador
    const hasOtherActivePaymentsForTicketCollab = paymentHistory.some(
      (p) => !p.isCancelled && ((ticket.collaboratorId && p.collaboratorId === ticket.collaboratorId) || (!ticket.collaboratorId && p.collaboratorName.toLowerCase() === ticket.collectorName.toLowerCase()))
    );
    const hasOtherActiveTicketsForTicketCollab = purchaseHistory.some(
      (t) =>
        t.id !== ticket.id &&
        !t.isCancelled &&
        ((ticket.collaboratorId && t.collaboratorId === ticket.collaboratorId) ||
          (!ticket.collaboratorId && t.collectorName.toLowerCase() === ticket.collectorName.toLowerCase()))
    );

    setCollaborators((prev) =>
      prev.map((c) => {
        const matches =
          (ticket.collaboratorId && c.id === ticket.collaboratorId) ||
          (!ticket.collaboratorId && c.name.toLowerCase() === ticket.collectorName.toLowerCase());
        if (!matches) return c;

        const founderBase = ticket.items.reduce((s, it) => s + (it.costPaid || 0), 0);
        const founderEquiv = Math.max(0, founderBase + (ticket.bonusAmount || 0) - (ticket.discountAmount || 0));
        const revertEarnedAmt = c.isFounder ? founderEquiv : ticket.totalPaid;
        const newDeliveries = Math.max(0, c.totalDeliveries - 1);
        const newBottles = Math.max(0, c.totalBottles - (ticket.totalBottles || 0));
        const newWeight = Math.max(0, Number((c.totalWeightKg - (ticket.totalWeightKg || 0)).toFixed(3)));
        const newEarned = Math.max(0, Number((c.totalEarned - revertEarnedAmt).toFixed(2)));

        if (c.isFounder) {
          return {
            ...c,
            totalDeliveries: newDeliveries,
            totalBottles: newBottles,
            totalWeightKg: newWeight,
            totalEarned: newEarned,
            totalPaid: 0,
            balancePending: 0
          };
        }

        const revertPaidAmt = getTicketPaidNowAmount(ticket);
        let newPaid = Math.max(0, roundCurrencyBrl(c.totalPaid - revertPaidAmt));
        if (!hasOtherActiveTicketsForTicketCollab && !hasOtherActivePaymentsForTicketCollab && newEarned === 0) {
          newPaid = 0;
        }
        const newPending = Math.max(0, roundCurrencyBrl(newEarned - newPaid));
        return {
          ...c,
          totalDeliveries: newDeliveries,
          totalBottles: newBottles,
          totalWeightKg: newWeight,
          totalEarned: newEarned,
          totalPaid: newPaid,
          balancePending: newPending
        };
      })
    );

    // 3. Marcar o recibo como CANCELADO / ESTORNADO no histórico
    setPurchaseHistory((prev) =>
      prev.map((t) =>
        t.id === ticket.id
          ? { ...t, isCancelled: true, cancelledAt, cancelReason: cleanReason }
          : t
      )
    );
    if (lastPurchaseReceipt?.id === ticket.id) {
      setLastPurchaseReceipt((prev) =>
        prev ? { ...prev, isCancelled: true, cancelledAt, cancelReason: cleanReason } : null
      );
    }

    // 4. Estornar o lançamento correspondente no Caixa / Relatórios do PDV
    const targetPdvEventId =
      ticket.syncedPdvEventId ||
      (ticket.isScrapPurchase ? `pdv_fv_scrap_${ticket.id}` : `pdv_fv_buy_${ticket.id}`);
    if (!skipPdvCallback && onCancelSyncedFinancialEventFromPDV) {
      onCancelSyncedFinancialEventFromPDV(targetPdvEventId, cleanReason);
    }

    setCancellingTicketId(null);
    setCancelTicketReasonDraft("");
    setRecentCancelledTicketId(ticket.id);
    playScannerBeep(520, 0.12);

    if (showNotification) {
      const { kgTotal: cancelKgTotal, litersTotal: cancelLitersTotal } = splitTicketKgAndLiters(ticket.items, ticket.totalWeightKg);
      const cancelQtyParts: string[] = [];
      if (cancelKgTotal > 0 || cancelLitersTotal === 0) {
        cancelQtyParts.push(`-${formatWeightKgDetailed(cancelKgTotal)} kg`);
      }
      if (cancelLitersTotal > 0) {
        cancelQtyParts.push(`-${formatWeightKgDetailed(cancelLitersTotal)} L óleo`);
      }
      showNotification(
        `Compra cancelada e estornada! Estoque (${cancelQtyParts.join(" / ")}), Caderninho e Caixa do PDV revertidos. Caso tenha sido por engano, clique em "Voltar Atrás" na notinha. 🚫✅`,
        "info"
      );
    }
  };

  // Voltar atrás / Restaurar uma compra cancelada por engano (devolve Estoque + Caderninho + PDV)
  const handleRestoreCancelledPurchaseTicket = (ticket: CompletedPurchaseTicket) => {
    if (!ticket || !ticket.isCancelled) return;

    markLocalYardMutation();

    // 1. Devolver estoque (Ferro Velho materiais ou Vidros do Pátio)
    if (ticket.isScrapPurchase) {
      setOtherScrapMaterials((prev) =>
        prev.map((m) => {
          const matchedItems = ticket.items.filter((it) => {
            if (it.addedToStock === false) return false;
            if (it.materialId) return it.materialId === m.id;
            return it.name.toLowerCase().includes(m.name.toLowerCase());
          });
          if (matchedItems.length === 0) return m;
          const addKg = matchedItems.reduce((s, it) => s + Math.max(0, it.totalWeightKg || 0), 0);
          const addUn = matchedItems.reduce((s, it) => s + Math.max(0, it.stockUnitsAdded || 0), 0);
          return {
            ...m,
            stockKg: Number((m.stockKg + addKg).toFixed(3)),
            stockUnits: (m.stockUnits || 0) + addUn
          };
        })
      );
    } else {
      commitCatalogUpdate((prev) =>
        prev.map((b) => {
          const matchedItems = ticket.items.filter(
            (it) =>
              (it.barcode && it.barcode !== "BALANCA" && (b.barcode === it.barcode || b.additionalBarcodes?.includes(it.barcode))) ||
              (b.name === it.name && b.volumeMl === it.volumeMl)
          );
          if (matchedItems.length === 0) return b;
          const addUnits = matchedItems.reduce((s, it) => s + Math.max(0, it.quantity || 0), 0);
          return {
            ...b,
            stockUnits: b.stockUnits + addUnits
          };
        })
      );
    }

    // 2. Restaurar saldo/histórico no Caderninho do Colaborador
    setCollaborators((prev) =>
      prev.map((c) => {
        const matches =
          (ticket.collaboratorId && c.id === ticket.collaboratorId) ||
          (!ticket.collaboratorId && c.name.toLowerCase() === ticket.collectorName.toLowerCase());
        if (!matches) return c;

        const founderBase = ticket.items.reduce((s, it) => s + (it.costPaid || 0), 0);
        const founderEquiv = Math.max(0, founderBase + (ticket.bonusAmount || 0) - (ticket.discountAmount || 0));
        const addEarnedAmt = c.isFounder ? founderEquiv : ticket.totalPaid;
        const newDeliveries = c.totalDeliveries + 1;
        const newBottles = c.totalBottles + (ticket.totalBottles || 0);
        const newWeight = roundWeightKg(c.totalWeightKg + (ticket.totalWeightKg || 0));
        const newEarned = roundCurrencyBrl(c.totalEarned + addEarnedAmt);

        if (c.isFounder) {
          return {
            ...c,
            totalDeliveries: newDeliveries,
            totalBottles: newBottles,
            totalWeightKg: newWeight,
            totalEarned: newEarned,
            totalPaid: 0,
            balancePending: 0
          };
        }

        const addPaidAmt = getTicketPaidNowAmount(ticket);
        const newPaid = roundCurrencyBrl(c.totalPaid + addPaidAmt);
        const newPending = Math.max(0, roundCurrencyBrl(newEarned - newPaid));
        return {
          ...c,
          totalDeliveries: newDeliveries,
          totalBottles: newBottles,
          totalWeightKg: newWeight,
          totalEarned: newEarned,
          totalPaid: newPaid,
          balancePending: newPending
        };
      })
    );

    // 3. Reativar a notinha no histórico e no comprovante em tela
    setPurchaseHistory((prev) =>
      prev.map((t) =>
        t.id === ticket.id
          ? { ...t, isCancelled: false, cancelledAt: undefined, cancelReason: undefined }
          : t
      )
    );
    if (lastPurchaseReceipt?.id === ticket.id) {
      setLastPurchaseReceipt((prev) =>
        prev ? { ...prev, isCancelled: false, cancelledAt: undefined, cancelReason: undefined } : null
      );
    }

    // 4. Re-sincronizar saída no Caixa / Relatórios do PDV (valor pago na hora: total ou entrada parcial)
    const restorePaidNow = getTicketPaidNowAmount(ticket);
    const targetPdvEventId =
      ticket.syncedPdvEventId ||
      (ticket.isScrapPurchase ? `pdv_fv_scrap_${ticket.id}` : `pdv_fv_buy_${ticket.id}`);
    if (
      syncToPdvCash &&
      onSyncFinancialEventToPDV &&
      !ticket.isFounder &&
      restorePaidNow > 0
    ) {
      if (ticket.isScrapPurchase) {
        const itemsSummary = ticket.items
          .map((it) => `${it.name} (${formatQuantityDetailed(it.totalWeightKg, resolveScrapMaterialUnit(it))})`)
          .join(" + ");
        onSyncFinancialEventToPDV({
          id: targetPdvEventId,
          type: "saida",
          amount: restorePaidNow,
          description: `COMPRA RECICLAGEM: ${ticket.collectorName.toUpperCase()} — ${itemsSummary}`,
          paymentMethod: ticket.paidNowMethodLabel === "Pix" ? "pix" : "dinheiro",
          category: "despesa",
          clientName: ticket.collectorName
        });
      } else {
        onSyncFinancialEventToPDV({
          id: targetPdvEventId,
          type: "saida",
          amount: restorePaidNow,
          description: `COMPRA VIDROS PORTÃO: ${ticket.collectorName.toUpperCase()} (${ticket.totalBottles} un / ${formatWeightKgDetailed(ticket.totalWeightKg)} kg)`,
          paymentMethod: ticket.paidNowMethodLabel === "Pix" ? "pix" : "dinheiro",
          category: "despesa",
          clientName: ticket.collectorName
        });
      }
    }

    setRestoringTicketId(null);
    if (recentCancelledTicketId === ticket.id) {
      setRecentCancelledTicketId(null);
    }
    playScannerBeep(2100, 0.14);

    if (voiceAnnouncerEnabled) {
      speakYardAnnouncement(`Compra de ${ticket.collectorName} restaurada com sucesso.`);
    }

    if (showNotification) {
      const { kgTotal: restoreKgTotal, litersTotal: restoreLitersTotal } = splitTicketKgAndLiters(ticket.items, ticket.totalWeightKg);
      const restoreQtyParts: string[] = [];
      if (restoreKgTotal > 0 || restoreLitersTotal === 0) {
        restoreQtyParts.push(`+${formatWeightKgDetailed(restoreKgTotal)} kg`);
      }
      if (restoreLitersTotal > 0) {
        restoreQtyParts.push(`+${formatWeightKgDetailed(restoreLitersTotal)} L óleo`);
      }
      showNotification(
        `Compra restaurada! Estoque (${restoreQtyParts.join(" / ")}), Caderninho e Caixa do PDV voltaram ao normal. ↩️✅`,
        "success"
      );
    }
  };

  // Estornar / Cancelar um Acerto/Pagamento do Caderninho
  const handleCancelPaymentReceipt = (
    receipt: CollaboratorPaymentReceipt,
    reason?: string,
    skipPdvCallback?: boolean
  ) => {
    if (!receipt || receipt.isCancelled) return;
    const cleanReason = reason?.trim() || "Estorno de pagamento de teste/imprevisto";
    const cancelledAt = new Date().toLocaleString("pt-BR");

    markLocalYardMutation();

    setCollaborators((prev) =>
      prev.map((c) => {
        if (c.id !== receipt.collaboratorId) return c;
        const newPaid = Math.max(0, Number((c.totalPaid - (receipt.amountPaid || 0)).toFixed(2)));
        const newPending = c.isFounder ? 0 : Math.max(0, Number((c.totalEarned - newPaid).toFixed(2)));
        return {
          ...c,
          totalPaid: c.isFounder ? 0 : newPaid,
          balancePending: newPending
        };
      })
    );

    setPaymentHistory((prev) =>
      prev.map((p) =>
        p.id === receipt.id ? { ...p, isCancelled: true, cancelledAt, cancelReason: cleanReason } : p
      )
    );
    if (latestSettledReceipt?.id === receipt.id) {
      setLatestSettledReceipt(null);
    }

    const targetPdvEventId = receipt.syncedPdvEventId || `pdv_fv_pay_${receipt.id}`;
    if (!skipPdvCallback && onCancelSyncedFinancialEventFromPDV) {
      onCancelSyncedFinancialEventFromPDV(targetPdvEventId, cleanReason);
    }

    setCancellingPaymentId(null);
    playScannerBeep(520, 0.12);
    if (showNotification) {
      showNotification(
        `Acerto de R$ ${receipt.amountPaid.toFixed(2)} estornado do Caderninho e do Caixa do PDV! 🚫✅`,
        "info"
      );
    }
  };

  // Voltar atrás / Restaurar um Acerto/Pagamento estornado por engano
  const handleRestoreCancelledPaymentReceipt = (receipt: CollaboratorPaymentReceipt) => {
    if (!receipt || !receipt.isCancelled) return;
    markLocalYardMutation();

    setCollaborators((prev) =>
      prev.map((c) => {
        if (c.id !== receipt.collaboratorId) return c;
        const newPaid = Number((c.totalPaid + (receipt.amountPaid || 0)).toFixed(2));
        const newPending = c.isFounder ? 0 : Math.max(0, Number((c.totalEarned - newPaid).toFixed(2)));
        return {
          ...c,
          totalPaid: c.isFounder ? 0 : newPaid,
          balancePending: newPending
        };
      })
    );

    setPaymentHistory((prev) =>
      prev.map((p) =>
        p.id === receipt.id ? { ...p, isCancelled: false, cancelledAt: undefined, cancelReason: undefined } : p
      )
    );

    const targetPdvEventId = receipt.syncedPdvEventId || `pdv_fv_pay_${receipt.id}`;
    if (syncToPdvCash && onSyncFinancialEventToPDV && receipt.amountPaid > 0) {
      onSyncFinancialEventToPDV({
        id: targetPdvEventId,
        type: "saida",
        amount: receipt.amountPaid,
        description: `ACERTO CADERNINHO RECICLAGEM: ${receipt.collaboratorName.toUpperCase()}`,
        paymentMethod: receipt.methodLabel?.toLowerCase().includes("pix") ? "pix" : "dinheiro",
        category: "despesa",
        clientName: receipt.collaboratorName
      });
    }

    setRestoringPaymentId(null);
    playScannerBeep(2100, 0.14);
    if (showNotification) {
      showNotification(
        `Acerto de R$ ${receipt.amountPaid.toFixed(2)} restaurado no Caderninho e no Caixa do PDV! ↩️✅`,
        "success"
      );
    }
  };

  // Estornar / Cancelar uma Venda/Baixa do Centro de Reciclagem (Ferro Velho) devolvendo o kg para o estoque
  const handleCancelScrapSale = (
    sale: ScrapSaleRecord,
    reason?: string,
    skipPdvCallback?: boolean
  ) => {
    if (!sale || sale.isCancelled) return;
    const cleanReason = reason?.trim() || "Estorno de venda/devolução";
    const cancelledAt = new Date().toLocaleString("pt-BR");

    markLocalYardMutation();

    setOtherScrapMaterials((prev) =>
      prev.map((m) =>
        m.id === sale.materialId
          ? {
              ...m,
              stockKg: Number((m.stockKg + Math.max(0, sale.weightKg || 0)).toFixed(3)),
              boughtStockKg: Number(
                ((typeof m.boughtStockKg === "number" ? m.boughtStockKg : m.stockKg) +
                  Math.max(0, typeof sale.boughtWeightKg === "number" ? sale.boughtWeightKg : sale.originType === "coleta_propria" ? 0 : sale.weightKg || 0)
                ).toFixed(3)
              ),
              ownStockKg: Number(
                ((typeof m.ownStockKg === "number" ? m.ownStockKg : 0) +
                  Math.max(0, typeof sale.ownWeightKg === "number" ? sale.ownWeightKg : sale.originType === "coleta_propria" ? sale.weightKg || 0 : 0)
                ).toFixed(3)
              ),
              stockUnits: (m.stockUnits || 0) + Math.max(0, sale.units || 0)
            }
          : m
      )
    );

    setScrapSalesHistory((prev) =>
      prev.map((s) =>
        s.id === sale.id ? { ...s, isCancelled: true, cancelledAt, cancelReason: cleanReason } : s
      )
    );

    const targetPdvEventId = sale.syncedPdvEventId || `pdv_fv_sale_${sale.id}`;
    if (!skipPdvCallback && onCancelSyncedFinancialEventFromPDV) {
      onCancelSyncedFinancialEventFromPDV(targetPdvEventId, cleanReason);
    }

    setCancellingScrapSaleId(null);
    playScannerBeep(520, 0.12);
    if (showNotification) {
      const saleUnit = resolveScrapMaterialUnit({ unitType: sale.unitType, id: sale.materialId, name: sale.materialName });
      showNotification(
        `Venda de ${sale.materialName} estornada! +${formatQuantityDetailed(sale.weightKg, saleUnit)} devolvido ao estoque do Ferro Velho. 🚫✅`,
        "info"
      );
    }
  };

  // Voltar atrás / Restaurar uma Venda/Baixa estornada por engano
  const handleRestoreCancelledScrapSale = (sale: ScrapSaleRecord) => {
    if (!sale || !sale.isCancelled) return;
    markLocalYardMutation();

    setOtherScrapMaterials((prev) =>
      prev.map((m) =>
        m.id === sale.materialId
          ? {
              ...m,
              stockKg: Math.max(0, Number((m.stockKg - Math.max(0, sale.weightKg || 0)).toFixed(3))),
              boughtStockKg: Math.max(
                0,
                Number(
                  ((typeof m.boughtStockKg === "number" ? m.boughtStockKg : m.stockKg) -
                    Math.max(0, typeof sale.boughtWeightKg === "number" ? sale.boughtWeightKg : sale.originType === "coleta_propria" ? 0 : sale.weightKg || 0)
                  ).toFixed(3)
                )
              ),
              ownStockKg: Math.max(
                0,
                Number(
                  ((typeof m.ownStockKg === "number" ? m.ownStockKg : 0) -
                    Math.max(0, typeof sale.ownWeightKg === "number" ? sale.ownWeightKg : sale.originType === "coleta_propria" ? sale.weightKg || 0 : 0)
                  ).toFixed(3)
                )
              ),
              stockUnits: Math.max(0, (m.stockUnits || 0) - Math.max(0, sale.units || 0))
            }
          : m
      )
    );

    setScrapSalesHistory((prev) =>
      prev.map((s) =>
        s.id === sale.id ? { ...s, isCancelled: false, cancelledAt: undefined, cancelReason: undefined } : s
      )
    );

    const saleUnit = resolveScrapMaterialUnit({ unitType: sale.unitType, id: sale.materialId, name: sale.materialName });
    const saleQtyFormatted = formatQuantityDetailed(sale.weightKg, saleUnit);
    const targetPdvEventId = sale.syncedPdvEventId || `pdv_fv_sale_${sale.id}`;
    if (syncToPdvCash && onSyncFinancialEventToPDV && sale.revenueReceived > 0) {
      onSyncFinancialEventToPDV({
        id: targetPdvEventId,
        type: "entrada",
        amount: sale.revenueReceived,
        description: `VENDA RECICLAGEM: ${sale.materialName.toUpperCase()} (${saleQtyFormatted}${sale.units > 0 ? ` / ${sale.units} un` : ""})`,
        paymentMethod: sale.paymentMethod || "dinheiro",
        category: "venda",
        clientName: sale.buyerName || "Centro de Reciclagem",
        items: [
          {
            name: `${sale.emoji} ${sale.materialName} (${saleQtyFormatted})`,
            price: sale.revenueReceived,
            quantity: 1,
            unit: "lote"
          }
        ]
      });
    }

    setRestoringScrapSaleId(null);
    playScannerBeep(2100, 0.14);
    if (showNotification) {
      showNotification(
        `Venda de ${sale.materialName} restaurada! Estoque e Caixa do PDV atualizados. ↩️✅`,
        "success"
      );
    }
  };

  // Limpar recibos já cancelados da lista / pasta
  const handleClearCancelledReceipts = (folderCollabId?: string, folderName?: string) => {
    markLocalYardMutation();
    const matchesTarget = (collabId?: string, name?: string) => {
      if (!folderCollabId && !folderName) return true;
      if (folderCollabId && collabId === folderCollabId) return true;
      if (folderName && String(name || "").trim().toLowerCase() === folderName.trim().toLowerCase()) return true;
      return false;
    };
    setPurchaseHistory((prev) => prev.filter((t) => !(t.isCancelled && matchesTarget(t.collaboratorId, t.collectorName))));
    setPaymentHistory((prev) => prev.filter((p) => !(p.isCancelled && matchesTarget(p.collaboratorId, p.collaboratorName))));
    if (showNotification) {
      showNotification("Recibos cancelados/de teste removidos da visualização da pasta! 🧹✅", "info");
    }
  };

  // Se o lançamento for cancelado direto no Caixa/Devolução do PDV, espelha o estorno aqui também
  const purchaseHistoryRef = useRef<CompletedPurchaseTicket[]>(purchaseHistory);
  purchaseHistoryRef.current = purchaseHistory;
  const paymentHistoryRef = useRef<CollaboratorPaymentReceipt[]>(paymentHistory);
  paymentHistoryRef.current = paymentHistory;
  const scrapSalesHistoryRef = useRef<ScrapSaleRecord[]>(scrapSalesHistory);
  scrapSalesHistoryRef.current = scrapSalesHistory;
  const pdvVoidHandlersRef = useRef({
    handleCancelPurchaseTicket,
    handleCancelPaymentReceipt,
    handleCancelScrapSale
  });
  pdvVoidHandlersRef.current = {
    handleCancelPurchaseTicket,
    handleCancelPaymentReceipt,
    handleCancelScrapSale
  };

  useEffect(() => {
    const onPdvVoidEvent = (ev: Event) => {
      const customEv = ev as CustomEvent<{ eventId?: string; reason?: string; handled?: boolean }>;
      const eventId = customEv?.detail?.eventId;
      if (!eventId) return;
      const reason = customEv?.detail?.reason || "Estornado pelo Caixa do PDV";

      const foundPurchase = purchaseHistoryRef.current.find(
        (t) =>
          !t.isCancelled &&
          (t.syncedPdvEventId === eventId ||
            `pdv_fv_scrap_${t.id}` === eventId ||
            `pdv_fv_buy_${t.id}` === eventId)
      );
      if (foundPurchase) {
        pdvVoidHandlersRef.current.handleCancelPurchaseTicket(foundPurchase, reason, true);
        if (customEv.detail) customEv.detail.handled = true;
        return;
      }

      const foundPayment = paymentHistoryRef.current.find(
        (p) => !p.isCancelled && (p.syncedPdvEventId === eventId || `pdv_fv_pay_${p.id}` === eventId)
      );
      if (foundPayment) {
        pdvVoidHandlersRef.current.handleCancelPaymentReceipt(foundPayment, reason, true);
        if (customEv.detail) customEv.detail.handled = true;
        return;
      }

      const foundSale = scrapSalesHistoryRef.current.find(
        (s) => !s.isCancelled && (s.syncedPdvEventId === eventId || `pdv_fv_sale_${s.id}` === eventId)
      );
      if (foundSale) {
        pdvVoidHandlersRef.current.handleCancelScrapSale(foundSale, reason, true);
        if (customEv.detail) customEv.detail.handled = true;
      }
    };
    window.addEventListener("dw_fv_cancel_ticket_from_pdv", onPdvVoidEvent as EventListener);
    return () => window.removeEventListener("dw_fv_cancel_ticket_from_pdv", onPdvVoidEvent as EventListener);
  }, []);

  // Enviar Notinha de Compra no WhatsApp
  const handleShareGlassTicketWhatsApp = (ticket: CompletedPurchaseTicket) => {
    const cfg = loadPrinterConfig();
    const prof = loadCompanyProfile();
    const storeTitle = cfg.storeName?.trim() || prof.name?.trim() || "PÁTIO & RECICLAGEM";
    const storeCnpj = cfg.storeCnpjCpf?.trim() || prof.cnpjCpf?.trim() || "";
    const waPaidNow = getTicketPaidNowAmount(ticket);
    const waTotalVal = ticket.isFounder ? getTicketEffectiveMonetaryValue(ticket) : roundCurrencyBrl(ticket.totalPaid || 0);
    const waRemaining = ticket.isFounder ? 0 : Math.max(0, roundCurrencyBrl(waTotalVal - waPaidNow));
    const waIsPartial = !ticket.isFounder && waPaidNow > 0 && waRemaining > 0;
    const waIsPaidFull = !ticket.isFounder && !waIsPartial && (ticket.paymentStatus === "pago_na_hora" || (waPaidNow > 0 && waRemaining === 0));
    const waPaidMethodTag = resolveCleanPaymentMethodTag(ticket.paidNowMethodLabel);
    const statusLabel = ticket.isCancelled
      ? "🚫 COMPRA CANCELADA / ESTORNADA"
      : String(ticket.paymentStatus || "").startsWith("coleta_propria")
      ? "👑 Coleta Própria (100% Empresa)"
      : waIsPartial
      ? `💸 Entrada R$ ${waPaidNow.toFixed(2).replace(".", ",")} (${waPaidMethodTag}) • Falta R$ ${waRemaining.toFixed(2).replace(".", ",")}`
      : waIsPaidFull
      ? `🛡️ Pago na Hora em ${waPaidMethodTag} (Garantia de Pagamento)`
      : "📓 Caderninho (Falta Pagar)";

    let msg = `🧾 *${storeTitle}*\n`;
    msg += storeCnpj
      ? `_CNPJ/CPF: ${storeCnpj} • ${!ticket.isFounder && (waIsPaidFull || waIsPartial) ? "Comprovante / Garantia de Pagamento" : "Compra no Portão"}_\n`
      : `_${!ticket.isFounder && (waIsPaidFull || waIsPartial) ? "Comprovante / Garantia de Pagamento" : "Recibo de Compra no Portão"}_\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    if (ticket.isCancelled) {
      msg += `🚫 *COMPRA CANCELADA / ESTORNADA*\n`;
      if (ticket.cancelledAt) msg += `🕒 *Cancelado em:* ${ticket.cancelledAt}\n`;
      if (ticket.cancelReason) msg += `📝 *Motivo:* ${ticket.cancelReason}\n`;
      msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    }
    const resolvedPayDate = resolveTicketAgreedPaymentDate(ticket);
    const math = getGlassTicketMathSummary(ticket, activeSellPricePerTon);
    msg += `👤 *Colaborador:* ${ticket.collectorName}\n`;
    msg += `📅 *Data:* ${ticket.timestamp}\n`;
    msg += `📌 *Status:* ${statusLabel}\n`;
    if (resolvedPayDate) {
      msg += `📆 *Previsão de Pagto:* ${resolvedPayDate}\n`;
    }
    if (!ticket.isScrapPurchase) {
      msg += `💵 *Tarifa Portão (62%):* R$ ${math.buyPerKg.toFixed(3).replace(".", ",")}/kg\n`;
      if (ticket.isFounder) {
        msg += `📊 *Cotação Usina (100%):* R$ ${math.sellPerTon}/t (R$ ${math.sellPerKg.toFixed(2).replace(".", ",")}/kg)\n`;
      }
    }
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    ticket.items.forEach((it) => {
      const itUnit = resolveScrapMaterialUnit(it);
      msg += `• *${it.quantity}×* ${it.name} (${formatQuantityDetailed(it.totalWeightKg, itUnit)}) — R$ ${it.costPaid.toFixed(2).replace(".", ",")}\n`;
    });
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    const ticketBottlesCount = !ticket.isScrapPurchase
      ? ticket.totalBottles > 0
        ? ticket.totalBottles
        : ticket.items.reduce((s, it) => s + Math.max(0, Math.round(it.quantity || 0)), 0)
      : 0;
    if (!ticket.isScrapPurchase && ticketBottlesCount > 0) {
      msg += `🍾 *Qtd Total Garrafas:* ${ticketBottlesCount} un\n`;
    }
    const { kgTotal: waKgTotal, litersTotal: waLitersTotal } = splitTicketKgAndLiters(ticket.items, ticket.totalWeightKg);
    if (waKgTotal > 0 || waLitersTotal === 0) {
      msg += `⚖️ *Peso Total:* +${formatWeightKgDetailed(waKgTotal)} kg\n`;
    }
    if (waLitersTotal > 0) {
      msg += `🛢️ *Óleo Total:* +${formatWeightKgDetailed(waLitersTotal)} L\n`;
    }
    if (((ticket.bonusAmount || 0) > 0 || (ticket.discountAmount || 0) > 0) && typeof ticket.subtotalAmount === "number") {
      msg += `🧮 *Subtotal Materiais:* R$ ${ticket.subtotalAmount.toFixed(2).replace(".", ",")}\n`;
    }
    if ((ticket.bonusAmount || 0) > 0) {
      msg += `➕ *Acréscimo${ticket.bonusReason ? ` (${ticket.bonusReason})` : ""}:* +R$ ${(ticket.bonusAmount || 0).toFixed(2).replace(".", ",")}\n`;
    }
    if ((ticket.discountAmount || 0) > 0) {
      msg += `➖ *Desconto/Dívida${ticket.discountReason ? ` (${ticket.discountReason})` : ""}:* -R$ ${(ticket.discountAmount || 0).toFixed(2).replace(".", ",")}\n`;
    }
    if (ticket.isFounder) {
      msg += `👑 *Economia Portão (${ticket.isScrapPurchase ? "Compra" : "62%"}):* R$ ${math.itemsSum.toFixed(2).replace(".", ",")}\n`;
      if (!ticket.isScrapPurchase) {
        msg += `🏭 *Valor Bruto Usina (100%):* R$ ${math.plantGrossValue.toFixed(2).replace(".", ",")}\n`;
      }
      msg += `💰 *VALOR COLETA PRÓPRIA:* R$ ${waTotalVal.toFixed(2).replace(".", ",")}\n`;
    } else {
      msg += `💰 *TOTAL DA COMPRA:* R$ ${waTotalVal.toFixed(2).replace(".", ",")}\n`;
      if (waIsPartial) {
        msg += `💳 *Forma de Pagto:* ${waPaidMethodTag}\n`;
        msg += `✅ *PAGO AGORA (${waPaidMethodTag}):* *R$ ${waPaidNow.toFixed(2).replace(".", ",")}*\n`;
        msg += `📌 *FALTA PAGAR:* *R$ ${waRemaining.toFixed(2).replace(".", ",")}*${ticket.remainingMethodLabel ? ` (${ticket.remainingMethodLabel})` : ""}\n`;
      } else if (waIsPaidFull) {
        msg += `💳 *Forma de Pagto:* ${waPaidMethodTag}\n`;
        msg += `✅ *PAGO (${waPaidMethodTag}):* *R$ ${waPaidNow.toFixed(2).replace(".", ",")}*\n`;
        msg += `🛡️ *FALTA PAGAR:* R$ 0,00 (Quitado — Garantia de Pagamento)\n`;
      } else {
        msg += `✅ *PAGO AGORA:* R$ 0,00\n`;
        msg += `📌 *FALTA PAGAR (CADERNINHO):* *R$ ${waTotalVal.toFixed(2).replace(".", ",")}*\n`;
      }
    }
    const snap = getTicketCollabSnapshot(ticket);
    if (snap) {
      msg += `━━━━━━━━━━━━━━━━━━━━\n`;
      msg += `📊 *Acumulado de ${ticket.collectorName} (${ticket.isScrapPurchase ? "Ferro Velho" : "Vidros"}):*\n`;
      if (!ticket.isScrapPurchase && snap.totalBottles > 0) {
        msg += `🍾 *Garrafas Acumuladas:* ${snap.totalBottles} un\n`;
      }
      msg += `⚖️ *Peso Acumulado:* ${formatWeightKgDetailed(snap.totalWeightKg)} kg (${snap.totalDeliveries} ${snap.totalDeliveries === 1 ? "entrega" : "entregas"})\n`;
      if (snap.isFounder) {
        msg += `👑 *Economia Acumulada:* R$ ${snap.totalEarned.toFixed(2).replace(".", ",")}\n`;
      } else {
        msg += `📓 *Pasta:* Comprado R$ ${snap.totalEarned.toFixed(2).replace(".", ",")} | Já Pago R$ ${snap.totalPaid.toFixed(2).replace(".", ",")} | Falta Pagar R$ ${snap.balancePending.toFixed(2).replace(".", ",")}\n`;
      }
    }
    if (!ticket.isScrapPurchase) {
      msg += `🚛 *Pátio Atual:* ${formatWeightKgDetailed(yardTotals.totalWeightKg)} kg / ${yardTotals.minTonTargetKg.toLocaleString("pt-BR")} kg\n`;
    }

    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    const opened = window.open(url, "_blank");
    if (!opened && navigator.clipboard) {
      navigator.clipboard.writeText(msg).catch(() => {});
      if (showNotification) {
        showNotification("Comprovante copiado para colar no WhatsApp! 📋💬", "info");
      }
    }
  };

  const companyProf = loadCompanyProfile();
  const displayStoreName = (printerConfigState.storeName || companyProf.name || "PÁTIO DE VIDROS & RECICLAGEM").trim();
  const displayStoreCnpj = (printerConfigState.storeCnpjCpf || companyProf.cnpjCpf || "").trim();
  const displayOwnerName = (companyProf.ownerName || "").trim();

  const handleRunHardwareAudioTest = async () => {
    const ok = await speakYardAnnouncement(
      "Teste da caixa de som do Ferro Velho ativado! Pesagem conferida: 7 quilos e 100 gramas, total de 14 reais e 60 centavos.",
      { force: true }
    );
    appendHardwareLog(
      ok
        ? "Locutor IA falou na caixa de som (pulso Bluetooth + voz PT-BR)."
        : "Navegador sem suporte a síntese de voz; use o Chrome no Android para falar na caixa Bluetooth.",
      ok ? "ok" : "warn"
    );
  };

  const handleLoadLiveScaleBasketTest = () => {
    const pet = otherScrapMaterials.find((m) => m.id === "scrap_pet") || otherScrapMaterials[0];
    const plastic = otherScrapMaterials.find((m) => m.id === "scrap_plastico_duro") || otherScrapMaterials[1] || pet;
    const lata = otherScrapMaterials.find((m) => m.id === "scrap_latinha") || otherScrapMaterials[2] || pet;
    const testItems = [
      { id: `test_b_1_${Date.now()}`, materialId: pet.id, materialName: pet.name, emoji: pet.emoji, weightKg: 3.2, units: 0, pricePerKg: 2.2, addToStock: true },
      { id: `test_b_2_${Date.now()}`, materialId: plastic.id, materialName: plastic.name, emoji: plastic.emoji, weightKg: 3.4, units: 0, pricePerKg: 0.9, addToStock: true },
      { id: `test_b_3_${Date.now()}`, materialId: lata.id, materialName: lata.name, emoji: lata.emoji, weightKg: 0.5, units: 0, pricePerKg: 9.0, addToStock: true }
    ];
    setScrapBasket(testItems);
    setActiveSector("reciclagem");
    setYardControlFilter("outros");
    setActiveTab("estoque");
    appendHardwareLog("Exemplo 3,200kg PET + 3,400kg Plástico + 0,500kg Latinha = R$ 14,60 carregado no Recibo Único (não grava no estoque até fechar).", "ok");
    if (voiceAnnouncerEnabled) {
      speakYardAnnouncement("Recibo de teste carregado: 7 quilos e 100 gramas, total exato de 14 reais e 60 centavos.");
    }
    setTimeout(() => {
      scrapBasketPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
  };

  const handleGenerateFunPrintTestReceipt = async (andShare: boolean) => {
    setIsGeneratingFunPrint(true);
    try {
      const cfg = loadPrinterConfig();
      const prof = loadCompanyProfile();
      const testPayload: ThermalCanvasReceiptPayload = {
        title: "VIDROS E RECICLAGEM",
        storeName: cfg.storeName?.trim() || prof.name?.trim() || "FERRO VELHO DW",
        storeCnpj: "",
        dateStr: new Date().toLocaleString("pt-BR").replace(/:\d{2}$/, ""),
        ticketId: "TESTE_57MM",
        collaboratorName: "COLETOR (TESTE)",
        statusLabel: "PAGO NA HORA",
        lines: [
          { left: "3,200 KG PET (R$ 2,20)", right: "R$ 7,04", bold: true },
          { left: "3,400 KG PLAS.DURO (R$ 0,90)", right: "R$ 3,06", bold: true },
          { left: "0,500 KG LATINHA (R$ 9,00)", right: "R$ 4,50", bold: true }
        ],
        summaryLines: [
          { label: "PESO TOTAL:", value: "7,100 KG", bold: true },
          { label: "TOTAL A PAGAR:", value: "R$ 14,60", big: true, bold: true }
        ],
        compactCleanMode: true,
        singleViaBanner: "VIA ÚNICA",
        footerNote: "Pasta do colaborador atualizada com sucesso!",
        copies: receiptCopiesMode
      };

      const blob = await generateMiniPrint57mmPngBlob(testPayload);
      const nextUrl = URL.createObjectURL(blob);
      setFunPrintTestPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      appendHardwareLog(`Cupom de teste Fun Print 57mm (${receiptCopiesMode} via${receiptCopiesMode > 1 ? "s" : ""}) gerado com R$ 14,60.`, "ok");

      if (andShare) {
        const res = await shareOrDownloadReceiptPng(
          blob,
          `teste_funprint_57mm_${receiptCopiesMode}vias.png`,
          "Cupom Teste Fun Print 57mm"
        );
        if (showNotification) {
          showNotification(
            res === "shared"
              ? "Cupom de teste enviado! Escolha o app Fun Print no Android para imprimir na bobina 57mm. 🐱🖨️"
              : "Cupom de teste 57mm baixado! Abra no app Fun Print -> Imprimir Imagem. 🐱📥",
            "success"
          );
        }
      }
    } catch (err: any) {
      appendHardwareLog(err?.message || "Erro ao gerar cupom de teste Fun Print.", "warn");
    } finally {
      setIsGeneratingFunPrint(false);
    }
  };

  const renderHardwareTestSuiteCard = () => {
    if (!showHardwareTestSuite) return null;
    return (
      <div className="p-4 sm:p-5 bg-gradient-to-br from-indigo-950/60 via-slate-900 to-slate-950 border-2 border-indigo-400/50 rounded-3xl shadow-2xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <span className="text-[10px] font-black uppercase text-indigo-300 tracking-wider block">
              🧪 Diagnóstico Real de Portão — Sem Alterar Seu Caixa nem Estoque
            </span>
            <h4 className="text-base sm:text-lg font-black text-white flex items-center gap-2 mt-0.5">
              <FlaskConical className="w-5 h-5 text-indigo-400" />
              Testar Tudo Agora (Balança de Gancho + Caixa de Som + Fun Print)
            </h4>
          </div>
          <button
            type="button"
            onClick={() => setShowHardwareTestSuite(false)}
            className="min-h-[38px] px-3 bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs font-bold rounded-xl border border-white/15 cursor-pointer self-start sm:self-center"
          >
            Fechar Teste
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {/* Bloco 1: Caixa de Som + Locutor IA */}
          <div className="p-3.5 bg-slate-950/90 border border-emerald-500/35 rounded-2xl space-y-2.5">
            <div className="font-black text-emerald-300 flex items-center gap-1.5">
              <Volume2 className="w-4 h-4" />
              <span>1. Caixa de Som (Locutor IA)</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Ligue a caixa de som no Bluetooth do celular e clique abaixo. O app envia um pulso sonoro antes da fala para não cortar o começo!
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={handleRunHardwareAudioTest}
                className="flex-1 min-h-[42px] px-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl cursor-pointer touch-manipulation active:scale-95"
              >
                🔊 Testar Som na Caixa
              </button>
              <button
                type="button"
                onClick={handleToggleVoiceAnnouncer}
                className={`min-h-[42px] px-2.5 py-2 font-black text-[11px] rounded-xl border cursor-pointer ${
                  voiceAnnouncerEnabled
                    ? "bg-emerald-950/60 text-emerald-300 border-emerald-500/40"
                    : "bg-slate-900 text-slate-400 border-white/15"
                }`}
              >
                {voiceAnnouncerEnabled ? "Voz: ON" : "Voz: OFF"}
              </button>
            </div>
          </div>

          {/* Bloco 2: Balança de Gancho Digital */}
          <div className="p-3.5 bg-slate-950/90 border border-cyan-500/35 rounded-2xl space-y-2.5">
            <div className="font-black text-cyan-300 flex items-center gap-1.5">
              <Scale className="w-4 h-4" />
              <span>2. Balança de Gancho + Soma</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Se sua balança tiver Bluetooth, pareie no Chrome. Se for visor comum, dite pelo microfone ou teste a conta exata de <strong>R$ 14,60</strong>.
            </p>
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={bleConnected ? handleDisconnectBluetoothScale : handleConnectBluetoothScale}
                  className="min-h-[40px] px-2.5 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-[11px] rounded-xl cursor-pointer touch-manipulation"
                >
                  {bleConnected ? "📡 Desconectar" : "📡 Parear BLE"}
                </button>
                <button
                  type="button"
                  onClick={handleToggleVoiceWeight}
                  className={`min-h-[40px] px-2.5 py-1.5 font-black text-[11px] rounded-xl border cursor-pointer touch-manipulation ${
                    isVoiceListening
                      ? "bg-rose-500 text-white border-rose-400 animate-pulse"
                      : "bg-slate-900 hover:bg-slate-800 text-cyan-200 border-cyan-500/40"
                  }`}
                >
                  {isVoiceListening ? "🎤 Ouvindo..." : "🎤 Falar Peso"}
                </button>
              </div>
              <button
                type="button"
                onClick={handleLoadLiveScaleBasketTest}
                className="min-h-[40px] px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] rounded-xl cursor-pointer touch-manipulation"
              >
                ⚖️ Testar Conta 7,100kg = R$ 14,60
              </button>
            </div>
          </div>

          {/* Bloco 3: Impressora Fun Print / iBleem 57mm */}
          <div className="p-3.5 bg-slate-950/90 border border-pink-500/35 rounded-2xl space-y-2.5">
            <div className="font-black text-pink-300 flex items-center gap-1.5">
              <Printer className="w-4 h-4" />
              <span>3. Impressora Fun Print / iBleem 57mm</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Baixe a imagem inteira em PNG para abrir no <strong>iBleem</strong> ou envie direto ao app <strong>Fun Print</strong> do celular.
            </p>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  await handleGenerateFunPrintTestReceipt(false);
                  const cfg = loadPrinterConfig();
                  const prof = loadCompanyProfile();
                  const blob = await generateMiniPrint57mmPngBlob({
                    title: "VIDROS E RECICLAGEM",
                    storeName: cfg.storeName?.trim() || prof.name?.trim() || "FERRO VELHO DW",
                    storeCnpj: "",
                    dateStr: new Date().toLocaleString("pt-BR").replace(/:\d{2}$/, ""),
                    ticketId: "TESTE_57MM",
                    collaboratorName: "COLETOR (TESTE)",
                    statusLabel: "PAGO NA HORA",
                    lines: [
                      { left: "3,200 KG PET (R$ 2,20)", right: "R$ 7,04", bold: true },
                      { left: "3,400 KG PLAS.DURO (R$ 0,90)", right: "R$ 3,06", bold: true },
                      { left: "0,500 KG LATINHA (R$ 9,00)", right: "R$ 4,50", bold: true }
                    ],
                    summaryLines: [
                      { label: "PESO TOTAL:", value: "7,100 KG", bold: true },
                      { label: "TOTAL A PAGAR:", value: "R$ 14,60", big: true, bold: true }
                    ],
                    compactCleanMode: true,
                    singleViaBanner: "VIA ÚNICA",
                    footerNote: "Pasta do colaborador atualizada com sucesso!",
                    copies: receiptCopiesMode
                  });
                  downloadReceiptPngDirect(blob, `teste_ibleem_funprint_57mm_${receiptCopiesMode}vias.png`);
                  if (showNotification) {
                    showNotification("Imagem teste 57mm baixada nos Downloads! Abra no iBleem -> Imprimir Imagem. 📥", "success");
                  }
                }}
                disabled={isGeneratingFunPrint}
                className="min-h-[42px] px-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl cursor-pointer touch-manipulation active:scale-95 flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Baixar Imagem Teste PNG (iBleem / Fun Print)</span>
              </button>
              <button
                type="button"
                onClick={() => handleGenerateFunPrintTestReceipt(true)}
                disabled={isGeneratingFunPrint}
                className="min-h-[40px] px-3 py-2 bg-pink-500 hover:bg-pink-400 text-slate-950 font-black text-xs rounded-xl cursor-pointer touch-manipulation active:scale-95"
              >
                🐱 Enviar Direto (Fun Print)
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleGenerateFunPrintTestReceipt(false)}
                  disabled={isGeneratingFunPrint}
                  className="min-h-[36px] px-2 py-1 bg-slate-900 hover:bg-slate-800 text-pink-200 font-bold text-[10.5px] rounded-xl border border-pink-500/35 cursor-pointer"
                >
                  👁️ Só Pré-Visualizar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      if (!isBluetoothPrintSupported()) {
                        appendHardwareLog("Impressora ESC/POS Bluetooth direta indisponível neste navegador; use o botão Fun Print acima.", "warn");
                        return;
                      }
                      await printViaBluetoothEscPos(
                        {
                          id: "TESTE_PORTAO",
                          type: "saida",
                          description: "Teste Impressao Portao Ferro Velho",
                          category: "despesa",
                          amount: 14.6,
                          paymentMethod: "dinheiro",
                          date: new Date().toLocaleString("pt-BR"),
                          timestamp: Date.now(),
                          clientName: "TESTE PORTAO FERRO VELHO",
                          items: [
                            { name: "PET 3.200kg", price: 7.04, quantity: 1, unit: "lote" },
                            { name: "PLASTICO 3.400kg", price: 3.06, quantity: 1, unit: "lote" },
                            { name: "LATINHA 0.500kg", price: 4.5, quantity: 1, unit: "lote" }
                          ]
                        },
                        printerConfigState,
                        (s) => appendHardwareLog(s, "info")
                      );
                      appendHardwareLog("Impressão ESC/POS Bluetooth enviada!", "ok");
                    } catch (e: any) {
                      appendHardwareLog(e?.message || "Use o botão Fun Print PNG para modelos MiniPrint Cat.", "warn");
                    }
                  }}
                  className="min-h-[36px] px-2 py-1 bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold text-[10.5px] rounded-xl border border-white/15 cursor-pointer"
                >
                  📡 Teste ESC/POS
                </button>
              </div>
            </div>
          </div>
        </div>

        {funPrintTestPreviewUrl && (
          <div className="p-3 bg-slate-950 border border-pink-500/35 rounded-2xl flex flex-col sm:flex-row items-center gap-3">
            <img
              src={funPrintTestPreviewUrl}
              alt="Pré-visualização cupom 57mm Fun Print"
              className="w-48 sm:w-56 rounded-xl border-2 border-white bg-white shadow-lg"
            />
            <div className="space-y-1.5 text-xs text-slate-200">
              <strong className="text-pink-300 block">✅ Cupom 57×30mm pronto para bobina térmica!</strong>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Confira os valores alinhados: PET (R$ 7,04) + Plástico (R$ 3,06) + Latinha (R$ 4,50) = <strong>R$ 14,60</strong>. No Android, toque em <strong>Testar Impressão Fun Print</strong> e selecione <strong>Fun Print</strong> na janela Compartilhar.
              </p>
            </div>
          </div>
        )}

        {hardwareTestLogs.length > 0 && (
          <div className="p-2.5 bg-slate-950/90 border border-white/10 rounded-xl space-y-1 max-h-32 overflow-y-auto text-[11px]">
            {hardwareTestLogs.map((log) => (
              <div
                key={log.id}
                className={
                  log.status === "ok"
                    ? "text-emerald-300"
                    : log.status === "warn"
                    ? "text-amber-300"
                    : "text-cyan-200"
                }
              >
                <span className="font-mono text-slate-500 mr-1.5">[{log.time}]</span>
                <span>{log.msg}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`space-y-4 text-left font-sans overflow-x-hidden max-w-full ${cart.length > 0 ? "pb-28" : ""}`}>
      {/* CABEÇALHO COMPACTO NAS ABAS OPERACIONAIS (COMPRA RÁPIDA, BALANÇA, VIDROS) OU COMPLETO QUANDO EXPANDIDO / RELATÓRIOS */}
      {activeTab === "compra_rapida" || ((activeTab === "estoque" || activeTab === "carrinho") && !showYardDetailsHeader) ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-white truncate">
              {activeTab === "carrinho"
                ? "🍾 Pátio de Vidros · Bipar & Comprar"
                : activeTab === "estoque"
                ? "⚖️ Balança Digital & Pátio Ferro Velho"
                : "♻️ Ferro Velho · Compra Rápida (Portão)"}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400 font-mono tabular-nums truncate">
              {activeTab === "carrinho"
                ? `Vidros: ${yardTotals.totalUnits} un (${formatWeightKgDetailed(yardTotals.totalWeightKg)} kg)`
                : `Pátio: ${formatWeightKgDetailed(recyclingProfitAccounting.totals.stockKg)} kg · Investido: R$ ${recyclingProfitAccounting.totals.stockInvestedAmount.toFixed(2).replace(".", ",")} · Revenda Est.: R$ ${recyclingProfitAccounting.totals.stockResaleValue.toFixed(2).replace(".", ",")}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {activeTab !== "carrinho" && (
              <button
                type="button"
                onClick={() => {
                  setActiveSector("vidros");
                  setYardControlFilter("vidro");
                  setActiveTab("carrinho");
                }}
                className="min-h-[40px] px-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-emerald-300 cursor-pointer whitespace-nowrap"
              >
                🍾 Vidros
              </button>
            )}
            {activeTab !== "estoque" && (
              <button
                type="button"
                onClick={() => {
                  setActiveSector("reciclagem");
                  setYardControlFilter("outros");
                  setActiveTab("estoque");
                }}
                className="min-h-[40px] px-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                ⚖️ Balança Completa
              </button>
            )}
            {(activeTab === "estoque" || activeTab === "carrinho") && (
              <button
                type="button"
                onClick={() => setShowYardDetailsHeader(true)}
                className="min-h-[40px] px-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-purple-500/30 text-xs font-semibold text-purple-300 cursor-pointer whitespace-nowrap"
              >
                📊 Resumo &amp; Metas
              </button>
            )}
            <button
              type="button"
              onClick={() => handleOpenRefNotesPhotosModal()}
              className="min-h-[40px] px-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-amber-300 cursor-pointer whitespace-nowrap"
            >
              📝 Notas
            </button>
          </div>
        </div>
      ) : (
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 border-2 border-emerald-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl relative overflow-hidden">
        {(activeTab === "estoque" || activeTab === "carrinho") && showYardDetailsHeader && (
          <div className="mb-3 flex justify-end">
            <button
              type="button"
              onClick={() => setShowYardDetailsHeader(false)}
              className="min-h-[36px] px-3 py-1 bg-slate-900 hover:bg-slate-800 border border-white/15 rounded-xl text-[11px] font-bold text-slate-200 cursor-pointer"
            >
              ✕ Recolher Resumo
            </button>
          </div>
        )}
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 border border-emerald-500/40 shadow-sm">
                <Crown className="w-4 h-4 text-amber-400" />
                {displayStoreName}
              </span>
              {displayStoreCnpj && (
                <span className="text-[11px] bg-amber-500/20 text-amber-300 font-mono font-bold px-2.5 py-1 rounded-lg border border-amber-500/40 shadow-sm">
                  CNPJ/CPF: {displayStoreCnpj}
                </span>
              )}
              {displayOwnerName && (
                <span className="text-[11px] bg-slate-800 text-slate-200 font-bold px-2.5 py-1 rounded-lg border border-white/10">
                  {displayOwnerName}
                </span>
              )}
              <span className="text-[11px] bg-amber-500/20 text-amber-300 font-bold px-2.5 py-1 rounded-lg border border-amber-500/30">
                Cotação: R$ {activeSellPricePerTon.toFixed(2)}/t (R$ {sellPricePerKg.toFixed(2)}/kg)
              </span>
              {onSyncFinancialEventToPDV && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !syncToPdvCash;
                    setSyncToPdvCash(next);
                    if (showNotification) {
                      showNotification(
                        next
                          ? "Integração com Caixa, Estoque e Relatórios/BI do PDV ATIVADA! 🔗✅"
                          : "Modo isolado ativado: lançamentos não entram no Caixa do PDV.",
                        "info"
                      );
                    }
                  }}
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border flex items-center gap-1 cursor-pointer touch-manipulation select-none active:scale-95 ${
                    syncToPdvCash
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
                      : "bg-slate-800 text-slate-300 border-white/10"
                  }`}
                  title="Sincronizar automaticamente pagamentos no portão, acertos e cargas despachadas com o Caixa e Relatórios do PDV"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>{syncToPdvCash ? "🔗 Integrado ao PDV / Gestões" : "PDV Isolado (Clique p/ Integrar)"}</span>
                </button>
              )}
              {activeAuthUid ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSmartCloudSync}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border flex items-center gap-1 cursor-pointer touch-manipulation ${
                      cloudSyncStatus === "synced"
                        ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/25"
                        : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                    }`}
                    title="Sincronizar automaticamente Pátio de Vidros e Reciclagem entre IA Google Studio e Chrome App"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    <span>{cloudSyncStatus === "syncing" ? "Sincronizando..." : "☁️ Sincronizar Pátios"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleManualCloudPull}
                    className="text-[10.5px] font-black px-2 py-1 rounded-lg border bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25 flex items-center gap-1 cursor-pointer touch-manipulation"
                    title="Puxar contagem de garrafas, pesos e caderninho da nuvem para este aparelho"
                  >
                    <Download className="w-3 h-3" />
                    <span>Puxar Nuvem</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => pushYardDataToCloud(Date.now(), true)}
                    className="text-[10.5px] font-black px-2 py-1 rounded-lg border bg-indigo-500/15 text-indigo-300 border-indigo-500/35 hover:bg-indigo-500/25 flex items-center gap-1 cursor-pointer touch-manipulation"
                    title="Enviar contagem atual deste aparelho para a nuvem"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Enviar Nuvem</span>
                  </button>
                </div>
              ) : (
                <span className="text-[10.5px] bg-slate-800/80 text-slate-300 font-bold px-2.5 py-1 rounded-lg border border-white/10">
                  📱 Salvo neste aparelho (Entre na sua conta para sincronizar o Pátio no app instalado)
                </span>
              )}
              <span
                className="text-[10.5px] bg-emerald-500/15 text-emerald-300 font-black px-2.5 py-1 rounded-lg border border-emerald-500/35 inline-flex items-center gap-1"
                title="Sua tela, modais e rascunhos em digitação ficam fixados automaticamente mesmo ao trocar de aplicativo"
              >
                <Pin className="w-3 h-3 text-emerald-400" />
                <span>Tela &amp; Rascunhos Fixados</span>
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
              <Scale className="w-6 h-6 text-emerald-400" />
              {activeSector === "vidros"
                ? "🍾 Pátio de Vidros — Garrafas, Balança & Carga da Usina"
                : "♻️ Centro de Reciclagem (Ferro Velho) — Compras, Revenda & Lucros"}
            </h2>

            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
              {activeSector === "vidros" ? (
                <>
                  Setor exclusivo de <strong>Vidros (Carga Fechada da Usina • Meta {yardTotals.minTonTargetKg.toLocaleString("pt-BR")} kg)</strong>. Bipe garrafas misturadas, confira gramas e controle o pátio sem misturar com o Ferro Velho!
                </>
              ) : (
                <>
                  Setor exclusivo de <strong>Centro de Reciclagem / Ferro Velho</strong> (PET, Latinhas, Plásticos, Metais, Eletrônicos e Papelão), com <strong>contabilidade completa de quanto você pagou × quanto vão te pagar × seu lucro em cada material!</strong>
                </>
              )}
            </p>
          </div>

          {/* BOTÕES DE GESTÃO DO SETOR ATIVO */}
          <div className="flex flex-wrap items-center gap-2">
            {activeSector === "vidros" ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowStrategicGuideModal(true)}
                  className="min-h-[48px] px-3.5 py-2.5 bg-gradient-to-r from-amber-500/20 to-orange-500/20 hover:from-amber-500/30 hover:to-orange-500/30 text-amber-300 hover:text-white font-black text-xs uppercase rounded-xl border border-amber-500/40 transition-all flex items-center gap-1.5 cursor-pointer touch-manipulation shadow-md"
                  title="Ver análise completa de margens dos 8 itens e veredito da tabela de vidros"
                >
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>Análise dos 8 Itens & Veredito 📋</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowTruckDispatchModal(true)}
                  className="min-h-[48px] px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/30 touch-manipulation"
                >
                  <Truck className="w-4 h-4" />
                  <span>Despachar Carga para Usina 🚚</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setYardControlFilter("outros");
                    setActiveTab("estoque");
                    setTimeout(() => {
                      digitalScalePanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }, 60);
                  }}
                  className="min-h-[48px] px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/25 touch-manipulation"
                >
                  <Scale className="w-4 h-4" />
                  <span>Pesar na Balança &amp; Lucros ⚖️</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCarrocinhaSaleModal(true)}
                  className="min-h-[48px] px-4 py-2.5 bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center gap-2 cursor-pointer shadow-lg shadow-amber-500/20 touch-manipulation"
                >
                  <Truck className="w-4 h-4" />
                  <span>Baixa / Venda do Dia (Carrocinha)</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => handleOpenRefNotesPhotosModal()}
              className="min-h-[48px] px-3.5 py-2.5 bg-gradient-to-r from-indigo-500/25 to-purple-500/25 hover:from-indigo-500/35 hover:to-purple-500/35 text-indigo-200 hover:text-white font-black text-xs uppercase rounded-xl border border-indigo-400/50 transition-all flex items-center gap-1.5 cursor-pointer touch-manipulation shadow-md"
              title="Ver suas anotações e fotos da galeria aqui dentro sem sair do Estoque ou Compras"
            >
              <StickyNote className="w-4 h-4 text-amber-300" />
              <span>Notas &amp; Fotos</span>
              {(pinnedRefPhotos.length > 0 || yardQuickNotes.trim().length > 0) && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px]">
                  {pinnedRefPhotos.length > 0 ? pinnedRefPhotos.length : "1"}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowZeroConfirmModal(true)}
              className="min-h-[48px] px-3.5 py-2.5 bg-slate-950 hover:bg-slate-800 text-rose-300 hover:text-white font-bold text-xs uppercase rounded-xl border border-rose-500/30 hover:border-rose-400 transition-all flex items-center gap-1.5 cursor-pointer touch-manipulation"
              title="Zerar dados de teste e começar contagem real do zero"
            >
              <Eraser className="w-4 h-4 text-rose-400" />
              <span>Zerar Testes 🧹</span>
            </button>
          </div>
        </div>

        {hasRestoredWorkspaceDraft && !restoredDraftBannerDismissed && (
          <div className="mt-3 p-3 bg-emerald-950/75 border border-emerald-400/50 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-start gap-2 text-emerald-100">
              <Pin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="font-black text-emerald-300">Sua tela e rascunhos em aberto foram restaurados!</strong>
                <span className="block text-[11px] text-slate-200 mt-0.5">
                  Use o botão <strong>Notas &amp; Fotos</strong> aqui dentro para consultar pesos, quantidades e imagens da galeria sem sair do Estoque/Compras.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenRefNotesPhotosModal()}
                className="min-h-[38px] px-3 py-1.5 bg-indigo-500 hover:bg-indigo-400 text-white font-black text-[11px] rounded-xl cursor-pointer touch-manipulation"
              >
                📝 Abrir Notas &amp; Fotos
              </button>
              <button
                type="button"
                onClick={() => setRestoredDraftBannerDismissed(true)}
                className="min-h-[38px] px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-[11px] rounded-xl border border-white/10 cursor-pointer touch-manipulation"
              >
                OK
              </button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* SELETOR PRINCIPAL: PÁTIO DE VIDROS VS CENTRO DE RECICLAGEM */}
        {/* ========================================================= */}
        <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setActiveSector("vidros");
              setYardControlFilter("vidro");
              if (activeTab === "guia_plasticos" || (activeTab === "estoque" && yardControlFilter === "outros")) {
                setActiveTab("carrinho");
              }
            }}
            className={`min-h-[58px] px-4 py-3 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer touch-manipulation select-none active:scale-[0.99] ${
              activeSector === "vidros"
                ? "bg-gradient-to-r from-emerald-500/25 to-teal-500/20 border-emerald-400 shadow-lg shadow-emerald-500/20"
                : "bg-slate-950/80 border-white/10 hover:border-emerald-500/40"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-2xl p-2 rounded-xl bg-slate-900 border border-emerald-500/30 shrink-0">🍾</span>
              <div className="min-w-0">
                <span className={`text-[10px] font-black uppercase tracking-wider block ${activeSector === "vidros" ? "text-emerald-300" : "text-slate-400"}`}>
                  Setor 1 • Carga da Usina
                </span>
                <strong className="text-sm sm:text-base font-black text-white block truncate">
                  Pátio de Vidros
                </strong>
                <span className="text-[11px] text-slate-300 block">
                  {yardTotals.totalUnits.toLocaleString("pt-BR")} garrafas • Meta {yardTotals.minTonTargetKg.toLocaleString("pt-BR")} kg
                </span>
              </div>
            </div>
            <div className="text-right shrink-0 font-mono">
              <strong className="text-base sm:text-lg font-black text-emerald-300 block">
                {formatWeightKgDetailed(yardTotals.totalWeightKg)} kg
              </strong>
              <span className="text-[10px] text-amber-300 font-bold block">
                R$ {formatBrl(yardTotals.grossRevenueTon)}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSector("reciclagem");
              setYardControlFilter("outros");
              if (activeTab === "carrinho") {
                setActiveTab("compra_rapida");
              }
            }}
            className={`min-h-[58px] px-4 py-3 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer touch-manipulation select-none active:scale-[0.99] ${
              activeSector === "reciclagem"
                ? "bg-gradient-to-r from-cyan-500/25 to-sky-500/20 border-cyan-400 shadow-lg shadow-cyan-500/20"
                : "bg-slate-950/80 border-white/10 hover:border-cyan-500/40"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-2xl p-2 rounded-xl bg-slate-900 border border-cyan-500/30 shrink-0">♻️</span>
              <div className="min-w-0">
                <span className={`text-[10px] font-black uppercase tracking-wider block ${activeSector === "reciclagem" ? "text-cyan-300" : "text-slate-400"}`}>
                  Setor 2 • Ferro Velho Separado
                </span>
                <strong className="text-sm sm:text-base font-black text-white block truncate">
                  Centro de Reciclagem
                </strong>
                <span className="text-[11px] text-slate-300 block">
                  PET, Latinhas, Plásticos, Metais & Lucros
                </span>
              </div>
            </div>
            <div className="text-right shrink-0 font-mono">
              <strong className="text-base sm:text-lg font-black text-cyan-300 block">
                {formatWeightKgDetailed(otherMaterialsTotalKg)} kg
              </strong>
              {otherMaterialsTotalLiters > 0 && (
                <span className="text-[11px] font-black text-amber-300 block">
                  + {formatWeightKgDetailed(otherMaterialsTotalLiters)} L óleo
                </span>
              )}
              <span className="text-[10px] text-emerald-300 font-bold block">
                Lucro Est: {recyclingProfitAccounting.totals.stockExpectedProfit >= 0 ? "+" : ""}R$ {recyclingProfitAccounting.totals.stockExpectedProfit.toFixed(2).replace(".", ",")}
              </span>
            </div>
          </button>
        </div>

        {/* PAINEL EXCLUSIVO DO SETOR ATIVO */}
        {activeSector === "vidros" ? (
        <div className="mt-4 pt-4 border-t border-white/10 space-y-3">
          {hasGlassStockTicketMismatch && (
            <div className="p-3.5 bg-amber-950/60 border-2 border-amber-400/70 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-lg">
              <div className="space-y-1">
                <strong className="text-amber-300 font-black flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Diferença entre Estoque de Vidros e Recibos Ativos!</span>
                </strong>
                <p className="text-[11px] text-slate-200 leading-relaxed">
                  Catálogo marca <strong>{yardTotals.totalUnits} garrafas ({formatWeightKgDetailed(yardTotals.totalWeightKg)} kg)</strong>, mas seus recibos ativos de Vidros somam{" "}
                  <strong className="text-emerald-300">
                    {ticketReconciliation.expectedUnits} garrafas ({formatWeightKgDetailed(ticketReconciliation.expectedWeightKg)} kg)
                  </strong>
                  {ticketReconciliation.breakdownLabels.length > 0 && (
                    <span className="text-slate-300 block mt-0.5">
                      ({ticketReconciliation.breakdownLabels.join(" + ")})
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={handleReconcileGlassStockFromTickets}
                className="min-h-[44px] px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl cursor-pointer touch-manipulation active:scale-95 shrink-0 shadow-md"
              >
                🔄 Sincronizar Pátio ({ticketReconciliation.expectedUnits} un • {formatWeightKgDetailed(ticketReconciliation.expectedWeightKg)} kg)
              </button>
            </div>
          )}

          {/* Card Central com Destaque Máximo — SOMENTE VIDROS */}
          <div className="p-4 bg-gradient-to-r from-slate-950 via-emerald-950/50 to-slate-950 rounded-2xl border-2 border-emerald-500/50 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  🍾 PÁTIO DE VIDROS (KG) • CARGA DA USINA
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setGoalInputDraft(String(yardGoalKg));
                    setShowGoalEditor((v) => !v);
                  }}
                  className="min-h-[36px] px-3 py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-black text-[10.5px] flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95 transition-all"
                  title="Alterar a meta em quilos para a coleta do caminhão"
                >
                  <Sliders className="w-3.5 h-3.5 text-amber-400" />
                  <span>Meta: {yardTotals.minTonTargetKg.toLocaleString("pt-BR")} kg (Editar)</span>
                </button>
              </div>

              {showGoalEditor && (
                <div className="p-3 bg-slate-900/95 border border-amber-500/40 rounded-2xl flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[10.5px] font-black uppercase text-amber-300">Nova Meta (kg):</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={goalInputDraft}
                    onChange={(e) => setGoalInputDraft(e.target.value.replace(/\D/g, ""))}
                    className="w-24 min-h-[44px] bg-slate-950 border border-amber-400/60 rounded-xl px-3 text-center text-white font-mono font-black text-sm outline-none"
                    placeholder="3000"
                  />
                  {[3000, 5000, 10000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        markLocalYardMutation();
                        setYardGoalKg(preset);
                        setGoalInputDraft(String(preset));
                        setShowGoalEditor(false);
                        if (showNotification) showNotification(`Meta do Pátio definida em ${preset.toLocaleString("pt-BR")} kg! 🎯`, "success");
                      }}
                      className="min-h-[44px] px-3 bg-slate-950 hover:bg-amber-500 hover:text-slate-950 text-amber-200 border border-white/10 rounded-xl font-mono font-black text-xs cursor-pointer touch-manipulation select-none active:scale-95"
                    >
                      {(preset / 1000).toFixed(0)}t ({preset.toLocaleString("pt-BR")} kg)
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const val = Math.max(100, parseInt(goalInputDraft || "3000", 10) || 3000);
                      markLocalYardMutation();
                      setYardGoalKg(val);
                      setShowGoalEditor(false);
                      if (showNotification) showNotification(`Meta do Pátio atualizada para ${val.toLocaleString("pt-BR")} kg! 🎯`, "success");
                    }}
                    className="min-h-[44px] px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black uppercase text-xs rounded-xl cursor-pointer touch-manipulation select-none active:scale-95"
                  >
                    Salvar Meta ✅
                  </button>
                </div>
              )}

              <h3 className="text-2xl sm:text-3xl font-black font-mono text-white flex items-center gap-2 flex-wrap">
                <span>
                  [ {formatWeightKgDetailed(yardTotals.totalWeightKg)} kg / {yardTotals.minTonTargetKg.toLocaleString("pt-BR")} kg ]
                </span>
                <span className={`text-base font-bold ${yardTotals.totalWeightKg >= yardTotals.minTonTargetKg ? "text-emerald-400" : "text-amber-400"}`}>
                  ({yardTotals.progressMinPct.toFixed(1)}%)
                </span>
              </h3>
              <p className="text-xs text-slate-300">
                {yardTotals.kgMissingForMin > 0 ? (
                  <span>
                    Faltam <strong className="text-amber-300 font-mono text-sm">{formatWeightKgDetailed(yardTotals.kgMissingForMin)} kg</strong> para bater a meta configurada de {yardTotals.minTonTargetKg.toLocaleString("pt-BR")} kg para coleta da Usina!
                  </span>
                ) : (
                  <span className="text-emerald-300 font-black">
                    🎉 Meta de {yardTotals.minTonTargetKg.toLocaleString("pt-BR")} kg Atingida! O caminhão já pode carregar no seu pátio!
                  </span>
                )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs min-w-[230px]">
              <div className="p-2.5 bg-slate-900/90 rounded-xl border border-emerald-500/25 space-y-0.5">
                <span className="text-[9px] uppercase font-bold text-emerald-400 block">Vidros no Pátio:</span>
                <strong className="text-base sm:text-lg font-mono text-white font-black">
                  {yardTotals.totalUnits.toLocaleString("pt-BR")} <span className="text-[10px] text-slate-400 font-normal">un</span>
                </strong>
                <span className="text-[9px] text-emerald-400 block font-bold">= {yardTotals.totalWeightTon.toFixed(3)} Ton</span>
              </div>
              <div className="p-2.5 bg-slate-900/90 rounded-xl border border-amber-500/25 space-y-0.5">
                <span className="text-[9px] uppercase font-bold text-amber-400 block">Faturamento Bruto:</span>
                <strong className="text-base sm:text-lg font-mono text-amber-400 font-black">
                  R$ {yardTotals.grossRevenueTon.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
                <span className="text-[9px] text-slate-400 block">A R$ {activeSellPricePerTon}/t</span>
              </div>
            </div>
          </div>

          {/* Barra Visual de Progresso Rumo à Meta do Caminhão */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-[10.5px] font-mono font-bold text-slate-400">
              <span>0 kg</span>
              <span className={yardTotals.totalWeightKg >= yardTotals.minTonTargetKg / 2 ? "text-emerald-300 font-bold" : ""}>
                {(yardTotals.minTonTargetKg / 2).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} kg (50%)
              </span>
              <span className={yardTotals.totalWeightKg >= yardTotals.minTonTargetKg ? "text-emerald-400 font-black" : "text-amber-400 font-black"}>
                🎯 Meta: {yardTotals.minTonTargetKg.toLocaleString("pt-BR")} kg ({(yardTotals.minTonTargetKg / 1000).toFixed(1)}t)
              </span>
              <span className={yardTotals.totalWeightKg >= yardTotals.idealTonTargetKg ? "text-teal-400 font-black" : ""}>
                ⭐ Carga Cheia: {yardTotals.idealTonTargetKg.toLocaleString("pt-BR")} kg
              </span>
            </div>
            <div className="h-4 w-full bg-slate-950 rounded-full overflow-hidden border border-emerald-500/40 p-0.5 shadow-inner">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 rounded-full transition-all duration-500 flex items-center justify-end pr-1.5 text-[9px] font-black text-slate-950"
                style={{ width: `${Math.min(100, Math.max(3, yardTotals.progressMinPct))}%` }}
              >
                {yardTotals.progressMinPct >= 12 ? `${yardTotals.progressMinPct.toFixed(0)}%` : ""}
              </div>
            </div>
          </div>
        </div>
        ) : (
        <div className="mt-4 pt-4 border-t border-white/10">
          {/* Card Exclusivo do Centro de Reciclagem / Ferro Velho */}
          <div className="p-4 bg-gradient-to-r from-slate-950 via-cyan-950/45 to-slate-950 rounded-2xl border-2 border-cyan-500/50 shadow-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 inline-block">
                  ♻️ CENTRO DE RECICLAGEM (FERRO VELHO) • CONTABILIDADE DE LUCROS
                </span>
                <p className="text-xs text-slate-300 mt-1.5">
                  Aqui fica separado do Pátio de Vidros: controle quanto você <strong>pagou</strong> em cada reciclagem, quanto <strong>vão te pagar na revenda</strong> e qual foi o <strong>seu lucro</strong>!
                </p>
              </div>
              <div className="text-right shrink-0 space-y-1">
                <span className="text-[10px] uppercase font-bold text-cyan-300 block">Estoque no Ferro Velho:</span>
                <strong className="text-xl sm:text-2xl font-mono font-black text-white block">
                  {formatWeightKgDetailed(recyclingProfitAccounting.totals.stockKg)} kg
                </strong>
                {recyclingProfitAccounting.totals.stockLiters > 0 && (
                  <strong className="text-sm sm:text-base font-mono font-black text-amber-300 block">
                    + {formatWeightKgDetailed(recyclingProfitAccounting.totals.stockLiters)} L óleo
                  </strong>
                )}
                <span className="text-[11px] font-bold text-emerald-300 block">
                  Peso Acumulado (Compras/Coletas):{" "}
                  <strong className="font-mono">
                    {formatWeightKgDetailed(
                      Math.max(
                        recyclingProfitAccounting.totals.stockKg,
                        recyclingProfitAccounting.totals.realizedBoughtKg
                      )
                    )}{" "}
                    kg
                    {(recyclingProfitAccounting.totals.stockLiters > 0 || recyclingProfitAccounting.totals.realizedBoughtLiters > 0) &&
                      ` • ${formatWeightKgDetailed(
                        Math.max(
                          recyclingProfitAccounting.totals.stockLiters,
                          recyclingProfitAccounting.totals.realizedBoughtLiters
                        )
                      )} L óleo`}
                  </strong>
                </span>
                {otherMaterialsTotalUnits > 0 && (
                  <span className="text-[11px] font-bold text-amber-300 block">
                    + {otherMaterialsTotalUnits} aparelhos / un
                  </span>
                )}
                {(recyclingProfitAccounting.totals.stockKg > 0 || recyclingProfitAccounting.totals.stockLiters > 0 || otherMaterialsTotalUnits > 0) && (
                  <div className="pt-1">
                    {showZeroOnlyScrapConfirm ? (
                      <div className="inline-flex items-center gap-1.5 bg-slate-950 border border-rose-500/50 rounded-xl px-2.5 py-1.5">
                        <span className="text-[10px] font-black text-rose-200">Zerar Ferro Velho?</span>
                        <button
                          type="button"
                          onClick={handleZeroOnlyScrapStock}
                          className="min-h-[32px] px-2.5 bg-rose-600 hover:bg-rose-500 text-white font-black text-[10.5px] rounded-lg cursor-pointer"
                        >
                          Sim, Zerar
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowZeroOnlyScrapConfirm(false)}
                          className="min-h-[32px] px-2 bg-slate-800 text-slate-200 font-bold text-[10.5px] rounded-lg cursor-pointer"
                        >
                          Não
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowZeroOnlyScrapConfirm(true)}
                        className="min-h-[34px] px-3 py-1 bg-rose-950/70 hover:bg-rose-600 text-rose-200 hover:text-white font-black text-[10.5px] uppercase rounded-xl border border-rose-500/40 inline-flex items-center gap-1 cursor-pointer touch-manipulation"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                        <span>Zerar Estoque Ferro Velho (0 kg)</span>
                      </button>
                    )}
                  </div>
                )}
                {(recyclingProfitAccounting.totals.stockKg > 0 || recyclingProfitAccounting.totals.stockLiters > 0) && recyclingProfitAccounting.totals.realizedPaidTotal === 0 && (
                  <span className="text-[10px] text-amber-300/90 block max-w-[230px] ml-auto">
                    Sem recibos ativos (peso lançado direto nos cartões / Só Estoque)
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              <div className="p-3 bg-slate-900/90 rounded-xl border border-amber-500/30 space-y-0.5">
                <span className="text-[9.5px] uppercase font-black text-amber-300 block">💸 Quanto Paguei (Estoque):</span>
                <strong className="text-base sm:text-lg font-mono font-black text-white">
                  R$ {recyclingProfitAccounting.totals.stockInvestedAmount.toFixed(2).replace(".", ",")}
                </strong>
                <span className="text-[10px] text-slate-400 block">
                  Compras já lançadas: R$ {recyclingProfitAccounting.totals.realizedPaidTotal.toFixed(2).replace(".", ",")}
                </span>
              </div>

              <div className="p-3 bg-slate-900/90 rounded-xl border border-cyan-500/30 space-y-0.5">
                <span className="text-[9.5px] uppercase font-black text-cyan-300 block">🏦 Vão Me Pagar (Revenda):</span>
                <strong className="text-base sm:text-lg font-mono font-black text-cyan-200">
                  R$ {recyclingProfitAccounting.totals.stockResaleValue.toFixed(2).replace(".", ",")}
                </strong>
                <span className="text-[10px] text-slate-400 block">
                  Com base nos preços de revenda
                </span>
              </div>

              <div className="p-3 bg-slate-900/90 rounded-xl border border-emerald-500/35 space-y-0.5">
                <span className="text-[9.5px] uppercase font-black text-emerald-300 block">📈 Meu Lucro Previsto (Estoque):</span>
                <strong
                  className={`text-base sm:text-lg font-mono font-black ${
                    recyclingProfitAccounting.totals.stockExpectedProfit >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {recyclingProfitAccounting.totals.stockExpectedProfit >= 0 ? "+" : ""}R${" "}
                  {recyclingProfitAccounting.totals.stockExpectedProfit.toFixed(2).replace(".", ",")}
                </strong>
                <span className="text-[10px] text-slate-400 block">
                  {recyclingProfitAccounting.totals.stockInvestedAmount > 0 && recyclingProfitAccounting.totals.stockResaleValue > 0
                    ? `Margem: ${(((recyclingProfitAccounting.totals.stockResaleValue - recyclingProfitAccounting.totals.stockInvestedAmount) / recyclingProfitAccounting.totals.stockInvestedAmount) * 100).toFixed(1)}%`
                    : "Defina preço pago e revenda"}
                </span>
              </div>

              <div className="p-3 bg-slate-900/90 rounded-xl border border-purple-500/30 space-y-0.5">
                <span className="text-[9.5px] uppercase font-black text-purple-300 block">✅ Lucro Realizado (Vendas):</span>
                <strong
                  className={`text-base sm:text-lg font-mono font-black ${
                    recyclingProfitAccounting.totals.realizedProfitTotal >= 0 ? "text-purple-200" : "text-rose-400"
                  }`}
                >
                  {recyclingProfitAccounting.totals.realizedProfitTotal >= 0 ? "+" : ""}R${" "}
                  {recyclingProfitAccounting.totals.realizedProfitTotal.toFixed(2).replace(".", ",")}
                </strong>
                <span className="text-[10px] text-slate-400 block">
                  Vendido: {formatWeightKgDetailed(recyclingProfitAccounting.totals.realizedSoldKg)} kg{recyclingProfitAccounting.totals.realizedSoldLiters > 0 ? ` • ${formatWeightKgDetailed(recyclingProfitAccounting.totals.realizedSoldLiters)} L` : ""} (R$ {recyclingProfitAccounting.totals.realizedRevenueTotal.toFixed(2).replace(".", ",")})
                </span>
              </div>
            </div>
          </div>
        </div>
        )}
      </div>
      )}

      {/* ABAS DO SISTEMA PÁTIO DE VIDROS & FERRO VELHO */}
      <div className="flex items-center gap-1.5 p-1.5 bg-slate-900 border border-white/10 rounded-2xl overflow-x-auto">
        {(activeSector === "vidros"
          ? [
              { id: "carrinho", label: "🛒 Bipar & Comprar Vidros", badge: cart.length > 0 ? `${cart.length}` : null },
              { id: "estoque", label: "🍾 Estoque de Vidros (Pátio)", badge: `${yardTotals.totalUnits}` },
              { id: "caderninho", label: "📖 Caderninho dos Colaboradores", badge: caderninhoTotals.totalPendingAll > 0 ? `R$ ${caderninhoTotals.totalPendingAll.toFixed(0)}` : null },
              { id: "cargas", label: "📁 Pastas, Recibos & Cargas Usina", badge: purchaseHistory.filter((t) => !t.isCancelled).length > 0 ? `${purchaseHistory.filter((t) => !t.isCancelled).length}` : null },
              { id: "relatorios", label: "📊 Relatórios & Baixa do Dia", badge: null }
            ]
          : [
              { id: "compra_rapida", label: "⚡ Compra Rápida (Portão)", badge: scrapBasket.length > 0 ? `${scrapBasket.length}` : null },
              { id: "estoque", label: "⚖️ Balança, Compras & Lucros (Ferro Velho)", badge: `${formatWeightKgDetailed(otherMaterialsTotalKg)} kg${otherMaterialsTotalLiters > 0 ? ` • ${formatWeightKgDetailed(otherMaterialsTotalLiters)} L` : ""}` },
              { id: "relatorios", label: "📊 Relatórios & Baixa do Dia", badge: scrapSalesHistory.filter((s) => !s.isCancelled).length > 0 ? `${scrapSalesHistory.filter((s) => !s.isCancelled).length}` : null },
              { id: "caderninho", label: "📖 Caderninho dos Colaboradores", badge: caderninhoTotals.totalPendingAll > 0 ? `R$ ${caderninhoTotals.totalPendingAll.toFixed(0)}` : null },
              { id: "cargas", label: "📁 Pastas & Recibos Salvos", badge: purchaseHistory.filter((t) => !t.isCancelled).length > 0 ? `${purchaseHistory.filter((t) => !t.isCancelled).length}` : null },
              { id: "guia_plasticos", label: "📘 Guia Plásticos (PET / Duro / PS)", badge: "Tabela" }
            ]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              const targetTab = tab.id as "compra_rapida" | "carrinho" | "caderninho" | "estoque" | "cargas" | "guia_plasticos" | "relatorios";
              setActiveTab(targetTab);
              if (targetTab === "compra_rapida") {
                setActiveSector("reciclagem");
                setYardControlFilter("outros");
              } else if (targetTab === "estoque") {
                setYardControlFilter(activeSector === "reciclagem" ? "outros" : "vidro");
              } else if (targetTab === "carrinho") {
                setActiveSector("vidros");
                setYardControlFilter("vidro");
              } else if (targetTab === "guia_plasticos") {
                setActiveSector("reciclagem");
                setYardControlFilter("outros");
              }
            }}
            className={`min-h-[48px] px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer touch-manipulation ${
              activeTab === tab.id
                ? activeSector === "reciclagem"
                  ? "bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/30 scale-[1.02]"
                  : "bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/30 scale-[1.02]"
                : "bg-slate-950 text-slate-300 hover:text-white hover:bg-slate-800"
            }`}
          >
            <span>{tab.label}</span>
            {tab.badge && (
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-black ${
                  activeTab === tab.id ? "bg-slate-950 text-emerald-300" : "bg-emerald-500/20 text-emerald-300"
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ========================================================= */}
      {/* ABA RÁPIDA: COMPRA NO PORTÃO (FERRO VELHO LIMPO & DIRETO) */}
      {/* ========================================================= */}
      {activeTab === "compra_rapida" && (
        <ScrapQuickBuyPanel
          materials={otherScrapMaterials}
          collaborators={collaborators}
          selectedCollabId={selectedCollabId}
          onSelectCollabId={setSelectedCollabId}
          collabMode={scrapCollabMode}
          onChangeCollabMode={setScrapCollabMode}
          customCollabName={scrapCustomCollabName}
          onChangeCustomCollabName={setScrapCustomCollabName}
          scrapBasket={scrapBasket}
          onAddItemToBasket={handleAddItemToScrapBasket}
          onRemoveBasketItem={(id) => setScrapBasket((prev) => prev.filter((item) => item.id !== id))}
          onClearBasket={() => setScrapBasket([])}
          onCommitPurchase={commitScrapItemsWithAdjustments}
          recentPurchases={purchaseHistory}
          onOpenReceipt={(ticket) => setLastPurchaseReceipt(ticket)}
          onSwitchToFullScale={() => {
            setActiveSector("reciclagem");
            setYardControlFilter("outros");
            setActiveTab("estoque");
          }}
          onOpenAddCollaborator={() => setShowAddCollabModal(true)}
          onOpenCaderninho={() => setActiveTab("caderninho")}
          onOpenReports={() => setActiveTab("relatorios")}
          onOpenDispatchModal={() => setShowCarrocinhaSaleModal(true)}
          onUpdateMaterialPrices={(materialId, buyPricePerKg, sellPricePerKg) => {
            markLocalYardMutation();
            setOtherScrapMaterials((prev) =>
              prev.map((m) =>
                m.id === materialId
                  ? {
                      ...m,
                      buyPricePerKg: buyPricePerKg >= 0 ? buyPricePerKg : m.buyPricePerKg,
                      sellPricePerKg: sellPricePerKg >= 0 ? sellPricePerKg : m.sellPricePerKg
                    }
                  : m
              )
            );
          }}
          showNotification={showNotification}
        />
      )}

      {/* ========================================================= */}
      {/* ABA 1: CARRINHO & BIPAR GARRAFAS MISTURADAS               */}
      {/* ========================================================= */}
      {activeTab === "carrinho" && (
        <div className="space-y-5">
          {/* 🛡️ ESCUDO ANTI-PREJUÍZO & TABELA OFICIAL DO VICTOR (RJ) */}
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border-2 border-indigo-500/40 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-indigo-500/20 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 font-bold text-xl shrink-0 shadow-inner">
                  🛡️
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      Escudo Anti-Prejuízo Automático
                    </span>
                    <span className="text-[10px] font-bold text-emerald-400">
                      Lucro Protegido 38% a 45%
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-white mt-0.5 flex items-center gap-2">
                    Tabela da Usina Parceira & Cotação Ativa
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowVictorRules(!showVictorRules)}
                className="px-3.5 py-1.5 bg-indigo-500/15 hover:bg-indigo-500/25 active:scale-95 text-indigo-300 font-bold text-xs rounded-xl border border-indigo-500/30 transition-all flex items-center gap-1.5 cursor-pointer touch-manipulation self-start sm:self-auto"
              >
                <span>{showVictorRules ? "Ocultar Regras de Carga ✕" : "📋 Ver Regras de Carga"}</span>
              </button>
            </div>

            {/* SELETOR DOS 4 NÍVEIS DA TABELA DA USINA */}
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <span className="text-slate-300 font-bold">
                  Clique na cotação que será paga pela sua carga fechada:
                </span>
                <span className="font-mono text-emerald-400 font-black">
                  Usina: R$ {activeSellPricePerTon}/t (R$ {sellPricePerKg.toFixed(2).replace(".", ",")}/kg) • Portão (62%): R$ {getExactGlassBuyRatePerKg(sellPricePerKg).toFixed(3).replace(".", ",")}/kg
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  {
                    label: "R$ 150/ton",
                    sub: "> 5t (Máxima)",
                    ton: 150,
                    desc: "Carga pesada > 5t fechada"
                  },
                  {
                    label: "R$ 100/ton",
                    sub: "3t a 5t (Mínimo)",
                    ton: 100,
                    desc: "Carga entre 3t e 5t"
                  },
                  {
                    label: "R$ 80/ton",
                    sub: "< 2,5t (Impureza)",
                    ton: 80,
                    desc: "Carga < 2,5t ou desconto"
                  },
                  {
                    label: "R$ 200/ton",
                    sub: "Vidro Limpo",
                    ton: 200,
                    desc: "Vidro puro sem impurezas"
                  }
                ].map((tier) => {
                  const isSelected = activeSellPricePerTon === tier.ton;
                  return (
                    <button
                      key={tier.ton}
                      type="button"
                      onClick={() => {
                        markLocalYardMutation();
                        activeSetSellPricePerTon(tier.ton);
                      }}
                      className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer touch-manipulation ${
                        isSelected
                          ? "bg-gradient-to-br from-indigo-600 to-indigo-700 text-white border-white shadow-lg shadow-indigo-900/50 scale-[1.02] ring-2 ring-indigo-400"
                          : "bg-slate-950/80 text-slate-300 border-white/10 hover:border-indigo-400/50 hover:bg-slate-900"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-black text-sm">{tier.label}</span>
                        {isSelected && <span className="text-xs">✔️</span>}
                      </div>
                      <div className="text-[10px] font-bold opacity-90 mt-0.5">{tier.sub}</div>
                      <div className="text-[9px] opacity-75 truncate mt-0.5">{tier.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* REGRAS COMERCIAIS DE COLETA DA USINA (EXPANSÍVEL) */}
            {showVictorRules && (
              <div className="p-4 bg-slate-950 rounded-2xl border border-indigo-500/30 text-xs space-y-3">
                <div className="font-black text-amber-300 flex items-center gap-2">
                  <span>📋 Regras Comerciais da Usina Parceira (Meta Carga Fechada):</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-300 text-[11px] leading-relaxed">
                  <div className="p-2.5 rounded-xl bg-slate-900/80 border border-white/5 space-y-1">
                    <strong className="text-white block">🚛 1. Coleta Mínima do Caminhão:</strong>
                    <span>A partir de <strong>3.000 kg (3 Toneladas)</strong>. Mediante envio prévio de fotos e vídeos de todo o material no pátio para validação.</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/80 border border-white/5 space-y-1">
                    <strong className="text-white block">👷 2. Ajudante & Carregamento:</strong>
                    <span>Carregamento é organizado no pátio e a transportadora fornece <strong>1 ajudante</strong> para auxiliar no embarque da carga.</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/80 border border-white/5 space-y-1">
                    <strong className="text-white block">🚫 3. Proibido Contaminantes:</strong>
                    <span><strong>NÃO aceita porcelana, louças, pedras nem cerâmica</strong>! Se tiver na carga, há corte forte de preço (R$ 80/t) ou recusa.</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/80 border border-white/5 space-y-1">
                    <strong className="text-white block">📍 4. Agendamento Regional:</strong>
                    <span>Coleta programada diretamente no pátio quando atingir a tonelagem mínima fechada.</span>
                  </div>
                </div>
              </div>
            )}

            {/* DEMONSTRATIVO DINÂMICO DE SEGURANÇA POR PESO */}
            <div className="p-3 bg-slate-950/90 rounded-2xl border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <span className="text-slate-400 text-[10.5px]">
                  Proteção ativa por peso na cotação de R$ {activeSellPricePerTon}/t (R$ {sellPricePerKg.toFixed(2)}/kg):
                </span>
                <div className="font-bold text-white flex items-center gap-2 flex-wrap text-[11px]">
                  <span>Longneck (182g): <strong className="text-emerald-400">{getVictorSafeLotUnits("longneck", sellPricePerKg, 182)} un = R$ 0,50</strong></span>
                  <span>•</span>
                  <span>600ml (450g): <strong className="text-emerald-400">{getVictorSafeLotUnits("cerveja600", sellPricePerKg, 450)} un = R$ 0,50</strong></span>
                  <span>•</span>
                  <span>51/Dreher (500g): <strong className="text-emerald-400">{getVictorSafeLotUnits("900ml", sellPricePerKg, 500)} un = R$ 0,50</strong></span>
                  <span>•</span>
                  <span>Litrão (700g): <strong className="text-emerald-400">{getVictorSafeLotUnits("litrao", sellPricePerKg, 700)} un = R$ 0,50</strong></span>
                </div>
              </div>
              <div className="shrink-0 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black text-xs font-mono text-center">
                Lucro Protegido ~38% por Peso!
              </div>
            </div>
          </div>

          {/* SELETOR DO COLABORADOR DA RECICLAGEM */}
          <div className="bg-slate-900 border border-white/10 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-white/10 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider block">
                  Quem está entregando as garrafas agora:
                </span>
                <h3 className="text-base font-black text-white flex items-center gap-2 mt-0.5">
                  <User className="w-4 h-4 text-emerald-400" />
                  Colaborador da Reciclagem Selecionado
                </h3>
              </div>

              <button
                type="button"
                onClick={() => {
                  setNewCollabPayDate((prev) => prev || caderninhoDefaultPayDate);
                  setShowAddCollabModal(true);
                }}
                className="min-h-[44px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs uppercase rounded-xl transition-all flex items-center gap-1.5 cursor-pointer touch-manipulation"
              >
                <UserPlus className="w-4 h-4" />
                <span>+ Cadastrar Novo Colaborador</span>
              </button>
            </div>

            {/* CHIPS DE SELEÇÃO RÁPIDA DE COLABORADOR (COLABORADORES PRIMEIRO, COLETA PRÓPRIA SEPARADA) */}
            <div className="flex flex-wrap items-center gap-2">
              {[...collaborators.filter((c) => !c.isFounder), ...collaborators.filter((c) => c.isFounder)].map((collab) => {
                const isSelected = selectedCollabId === collab.id;
                return (
                  <button
                    key={collab.id}
                    type="button"
                    onClick={() => setSelectedCollabId(collab.id)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer touch-manipulation border ${
                      isSelected
                        ? collab.isFounder
                          ? "bg-amber-400 text-slate-950 border-amber-300 font-black shadow-lg shadow-amber-400/30 scale-105"
                          : "bg-emerald-500 text-slate-950 border-emerald-400 font-black shadow-lg shadow-emerald-500/30 scale-105"
                        : collab.isFounder
                        ? "bg-amber-950/40 text-amber-200 border-amber-500/40 hover:border-amber-400"
                        : "bg-slate-950 text-slate-300 border-white/10 hover:border-white/30"
                    }`}
                  >
                    {collab.isFounder ? <Crown className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                    <span>{collab.isFounder ? "Minha Coleta Própria (100%)" : collab.name}</span>
                    {collab.balancePending > 0 && !collab.isFounder && (
                      <span className="text-[10px] px-1.5 py-0.5 bg-rose-500/20 text-rose-300 rounded font-black">
                        Devo R$ {collab.balancePending.toFixed(2)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* BANNER DE AVISO SE FOR COLETA PRÓPRIA (EVITAR USAR PARA TERCEIROS POR ENGANO) */}
            {activeCollab.isFounder && (
              <div className="p-3.5 bg-amber-950/50 border-2 border-amber-400/60 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-200">
                <div className="flex items-start gap-2.5">
                  <Crown className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-white block font-black">
                      ⚠️ Modo COLETA PRÓPRIA Ativo (Você recebe 100% na Usina)
                    </strong>
                    <span>
                      Não use este modo se estiver comprando de outro reciclador! Neste modo cada garrafa é calculada com{" "}
                      <strong className="text-amber-300">100% do valor da Usina</strong>.
                    </span>
                  </div>
                </div>
                {firstNonFounderCollab && !firstNonFounderCollab.isFounder && (
                  <button
                    type="button"
                    onClick={() => setSelectedCollabId(firstNonFounderCollab.id)}
                    className="min-h-[40px] px-3 py-1.5 bg-slate-950 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 font-black text-[11px] rounded-xl border border-emerald-500/40 shrink-0 cursor-pointer touch-manipulation"
                  >
                    Trocar p/ Colaborador
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ÁREA DE BIPAGEM & ENTRADA RÁPIDA DE CÓDIGO DE BARRAS */}
          <div className="bg-slate-900 border border-emerald-500/30 rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase text-emerald-400 tracking-wider block">
                  Modo Tecnológico • Bipar Garrafas (1 a 5 Códigos por Grupo)
                </span>
                <h3 className="text-base font-black text-white flex items-center gap-2 mt-0.5">
                  <Barcode className="w-5 h-5 text-emerald-400" />
                  Leitor Inteligente de Códigos de Barras (Só Bipar!)
                </h3>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setContinuousBeepMode((v) => !v)}
                  className={`min-h-[48px] px-3.5 py-2 font-black text-xs uppercase rounded-xl border transition-all flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95 ${
                    continuousBeepMode
                      ? "bg-amber-400 text-slate-950 border-amber-300 shadow-lg shadow-amber-400/25"
                      : "bg-slate-950 text-amber-300 border-amber-500/40 hover:bg-slate-800"
                  }`}
                  title="Ativar Modo Só Bipar Contínuo: cada bip soma direto no carrinho sem fechar a câmera!"
                >
                  <Zap className="w-4 h-4" />
                  <span>{continuousBeepMode ? "⚡ Só Bipar Direto (ON)" : "🔢 Bipar & Digitar Lote"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    openEditBottleModal({
                      id: `bottle_${Date.now()}`,
                      name: "",
                      volumeMl: 330,
                      barcode: "",
                      additionalBarcodes: ["", "", "", ""],
                      unitWeightGrams: 182,
                      unitWeightKg: 0.182,
                      category: "longneck",
                      buyPricePerUnit: 0.50 / 30,
                      emoji: "🍾",
                      stockUnits: 0,
                      quickPresets: [10, 30, 50, 100]
                    }, true);
                  }}
                  className="min-h-[48px] px-3.5 py-2 bg-slate-950 hover:bg-slate-800 active:scale-95 text-emerald-300 font-black text-xs uppercase rounded-xl border border-emerald-500/40 transition-all flex items-center gap-1.5 cursor-pointer touch-manipulation select-none"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nova Garrafa (1-5 códs) ⚖️</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCameraTargetField("search");
                    setShowCameraModal(true);
                  }}
                  className="min-h-[48px] px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 active:scale-95 text-slate-950 font-black text-xs uppercase rounded-xl transition-all flex items-center gap-2 cursor-pointer touch-manipulation select-none shadow-lg shadow-emerald-500/25"
                >
                  <Camera className="w-4 h-4" />
                  <span>Bipar Câmera 📷</span>
                </button>
              </div>
            </div>

            {/* BARRA DO MODO SÓ BIPAR CONTÍNUO + LOTE POR BIP */}
            {continuousBeepMode && (
              <div className="p-3 bg-amber-950/35 border border-amber-400/40 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="text-amber-200 font-bold">
                    Modo Só Bipar Contínuo ativo: bipa na câmera ou no leitor e já contabiliza na hora!
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] font-black uppercase text-amber-300">Cada bip soma:</span>
                  {[1, 6, 10, 30].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setContinuousBatchQty(q)}
                      className={`min-h-[36px] px-2.5 rounded-lg font-mono font-black text-xs border cursor-pointer touch-manipulation ${
                        continuousBatchQty === q
                          ? "bg-amber-400 text-slate-950 border-amber-300"
                          : "bg-slate-950 text-amber-200 border-amber-500/30 hover:bg-slate-800"
                      }`}
                    >
                      +{q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* FEEDBACK AO VIVO DO ÚLTIMO ITEM BIPADO */}
            {lastBeepHud && (
              <div className="p-3 bg-emerald-950/60 border-2 border-emerald-400/60 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl">{lastBeepHud.emoji}</span>
                  <div>
                    <div className="text-emerald-300 font-black uppercase text-[10px]">
                      ⚡ Bipado &amp; Contabilizado ({lastBeepHud.code})
                    </div>
                    <div className="text-white font-black text-sm">
                      +{lastBeepHud.addedQty}× {lastBeepHud.bottleName} ({formatWeightKgDetailed((lastBeepHud.addedQty * lastBeepHud.unitGrams) / 1000)} kg)
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const inCart = cart.find((c) => c.catalogId === lastBeepHud.bottleId);
                      if (inCart) {
                        handleUpdateCartQuantity(inCart.id, Math.max(0, inCart.quantity - lastBeepHud.addedQty));
                      }
                      setLastBeepHud(null);
                    }}
                    className="min-h-[38px] px-3 py-1 bg-slate-950 hover:bg-rose-950/60 text-rose-300 font-bold rounded-xl border border-rose-500/30 cursor-pointer touch-manipulation"
                  >
                    Desfazer
                  </button>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowCheckoutModal(true)}
                      className="min-h-[38px] px-3.5 py-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black uppercase rounded-xl cursor-pointer touch-manipulation"
                    >
                      Pagar &amp; Pátio ➔
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* CAMPO DE TEXTO DO LEITOR USB / DIGITAÇÃO */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleProcessBarcode(barcodeInput);
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <input
                  type="text"
                  value={barcodeInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBarcodeInput(val);
                    if (val.trim().length === 8 || val.trim().length === 13) {
                      setTimeout(() => handleProcessBarcode(val), 250);
                    }
                  }}
                  placeholder="Bipe qualquer código (Heineken, Império, Stella, 51, Dreher) ou digite..."
                  className="w-full min-h-[50px] bg-slate-950 border border-emerald-500/40 focus:border-emerald-400 rounded-2xl px-4 py-2.5 text-sm sm:text-base font-mono font-bold text-white outline-none placeholder:text-slate-500"
                />
              </div>

              <button
                type="submit"
                className="min-h-[50px] px-5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-2xl transition-all flex items-center gap-1.5 cursor-pointer touch-manipulation"
              >
                <Zap className="w-4 h-4" />
                <span>Bipar ⚡</span>
              </button>
            </form>

            {/* BUSCA RÁPIDA OPCIONAL + BOTÕES DE 1 TOQUE PARA QUALQUER GARRAFA CATALOGADA */}
            <div className="space-y-2.5 pt-2 border-t border-white/5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[10px] uppercase font-black text-amber-400 block tracking-wider">
                  Ou toque no item abaixo (Todos aceitam de 1 a 5 Códigos de Barras):
                </span>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={catalogSearchQuery}
                    onChange={(e) => setCatalogSearchQuery(e.target.value)}
                    placeholder="Filtrar nome ou código..."
                    className="w-full min-h-[38px] bg-slate-950 border border-white/10 focus:border-emerald-400 rounded-xl pl-8 pr-7 text-xs text-white outline-none placeholder:text-slate-500"
                  />
                  {catalogSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setCatalogSearchQuery("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {catalog
                  .filter((bottle) => {
                    const q = catalogSearchQuery.trim().toLowerCase();
                    if (!q) return true;
                    const codes = [bottle.barcode, ...(bottle.additionalBarcodes || [])].filter(Boolean).join(" ").toLowerCase();
                    return bottle.name.toLowerCase().includes(q) || codes.includes(q) || String(bottle.volumeMl).includes(q);
                  })
                  .map((bottle) => {
                  const safeLot = getVictorSafeLotUnits(bottle.category, sellPricePerKg, bottle.unitWeightGrams);
                  const rawPresets =
                    bottle.category === "caco"
                      ? [2, 3, 5, 10]
                      : bottle.category === "longneck"
                      ? [10, safeLot, safeLot * 2, 50, 100]
                      : [2, safeLot, safeLot * 2, 24, 50];
                  const presetsToShow = Array.from(new Set(rawPresets.filter((n) => n > 1))).sort((a, b) => a - b);
                  const inCartItem = cart.find((c) => c.catalogId === bottle.id);
                  const typedQtyNum = parseInt(bottleInputQty[bottle.id] || "0", 10);
                  const activeActionQty = !isNaN(typedQtyNum) && typedQtyNum > 0 ? typedQtyNum : (safeLot || 1);
                  const allBottleCodes = [bottle.barcode, ...(bottle.additionalBarcodes || [])].map((c) => (c || "").trim()).filter(Boolean);
                  const isJustScanned = lastMatchedBottleId === bottle.id;

                  return (
                    <div
                      key={bottle.id}
                      className={`p-3 bg-slate-950 rounded-2xl border transition-all flex flex-col justify-between space-y-2 ${
                        isJustScanned
                          ? "border-cyan-400 ring-2 ring-cyan-400/50 shadow-xl shadow-cyan-950/50"
                          : inCartItem
                          ? "border-emerald-400/80 ring-1 ring-emerald-500/35 shadow-lg shadow-emerald-950/40"
                          : "border-white/10 hover:border-emerald-500/40"
                      }`}
                    >
                      <div>
                        {isJustScanned && (
                          <div className="mb-1.5 px-2 py-0.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 text-[9.5px] font-black uppercase tracking-wider flex items-center gap-1">
                            <Zap className="w-3 h-3 text-cyan-300" />
                            <span>Identificado pelo Leitor!</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-2xl p-1 bg-slate-900 rounded-lg">{bottle.emoji}</span>
                          <button
                            type="button"
                            onClick={() => openCalibrateBottleModal(bottle)}
                            className="min-h-[44px] px-3 py-1 bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 rounded-xl text-[11px] font-black font-mono flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 touch-manipulation select-none shadow-sm"
                            title="Ajustar ou pesar esta garrafa na sua balança de cozinha"
                          >
                            <Scale className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{bottle.unitWeightGrams}g</span>
                            <Edit3 className="w-3 h-3 text-slate-400" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-1.5 mt-1.5">
                          <div className="font-black text-white text-xs truncate flex-1" title={bottle.name}>
                            {bottle.name}
                          </div>
                          <button
                            type="button"
                            onClick={() => openEditBottleModal(bottle, false)}
                            className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-900 hover:bg-slate-800 text-cyan-300 hover:text-white rounded-xl border border-cyan-500/30 transition-all cursor-pointer touch-manipulation select-none active:scale-95 shrink-0"
                            title="Editar cadastro completo (Nome, Peso e 1 a 5 Códigos de Barras)"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono flex items-center justify-between gap-1 mt-1 flex-wrap">
                          <span>{bottle.volumeMl}ml</span>
                          {allBottleCodes.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => openEditBottleModal(bottle, false)}
                              className="px-2 py-0.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-bold text-[9.5px] flex items-center gap-1 cursor-pointer touch-manipulation"
                              title={`Códigos vinculados: ${allBottleCodes.join(", ")}`}
                            >
                              <Barcode className="w-3 h-3" />
                              <span>{allBottleCodes.length}/5 códs ({allBottleCodes[0]})</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                openEditBottleModal(bottle, false);
                                setCameraTargetField("primary");
                                setShowCameraModal(true);
                              }}
                              className="px-2 py-0.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-300 font-black text-[9.5px] flex items-center gap-1 cursor-pointer touch-manipulation animate-pulse"
                              title="Clique para bipar o código desta garrafa com a câmera"
                            >
                              <Camera className="w-3 h-3" />
                              <span>Bipar Cód. 📷</span>
                            </button>
                          )}
                        </div>
                        <div className="text-[10px] font-bold text-amber-300 font-mono leading-tight mt-1 bg-amber-500/10 border border-amber-500/20 px-2 py-1 rounded-lg">
                          {getBottleCentavosLabel(bottle.category, bottle.buyPricePerUnit, sellPricePerKg, bottle.unitWeightGrams)}
                        </div>
                      </div>

                      {/* Feedback instantâneo visível direto no card se já está no carrinho */}
                      {inCartItem && (
                        <div className="p-2 bg-emerald-950/60 border border-emerald-500/50 rounded-xl flex items-center justify-between gap-2 text-[10.5px]">
                          <div className="min-w-0">
                            <span className="text-emerald-300 font-black block">
                              ✓ No Carrinho: {inCartItem.quantity} un
                            </span>
                            <span className="text-slate-200 font-mono">
                              {formatWeightKgDetailed(inCartItem.totalWeightKg)} kg • R$ {inCartItem.totalBuyCost.toFixed(2)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowCheckoutModal(true)}
                            className="min-h-[38px] px-2.5 py-1 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-[10px] uppercase rounded-lg cursor-pointer touch-manipulation select-none shrink-0"
                          >
                            Pagar / Pátio ➔
                          </button>
                        </div>
                      )}

                      {/* Digitação Direta no Teclado (ex: 55 garrafas) */}
                      <div className="pt-2 border-t border-white/10 space-y-2">
                        <div className="bg-slate-900/90 p-2 rounded-xl border border-white/10 space-y-2">
                          <div className="flex items-center justify-between text-[10px] text-slate-300 font-bold">
                            <span>Digitar quantidade:</span>
                            <span className="text-emerald-400 font-mono text-[9.5px]">
                              {(() => {
                                const rawVal = bottleInputQty[bottle.id];
                                const val = parseInt(rawVal || "0", 10);
                                if (val > 0) {
                                  const calcKg = formatWeightKgDetailed((val * bottle.unitWeightGrams) / 1000);
                                  const cost = calculateGlassBuyCost(
                                    bottle.category,
                                    val,
                                    bottle.buyPricePerUnit,
                                    sellPricePerKg,
                                    bottle.unitWeightGrams
                                  );
                                  return `= ${calcKg} kg • R$ ${cost.toFixed(2)}`;
                                }
                                return `Balança: ${bottle.unitWeightGrams}g`;
                              })()}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              placeholder="Ex: 55"
                              value={bottleInputQty[bottle.id] ?? ""}
                              onChange={(e) => {
                                const cleaned = e.target.value.replace(/\D/g, "");
                                setBottleInputQty((prev) => ({ ...prev, [bottle.id]: cleaned }));
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleAddDirectQuantity(bottle, true);
                                }
                              }}
                              className="w-20 min-h-[46px] bg-slate-950 border-2 border-emerald-500/50 focus:border-emerald-400 rounded-xl px-2 text-center text-white font-mono font-black text-base outline-none shadow-inner"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddDirectQuantity(bottle, false)}
                              className="flex-1 min-h-[46px] px-3 bg-slate-800 hover:bg-slate-700 active:scale-95 text-emerald-300 border border-emerald-500/40 font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer touch-manipulation select-none shadow-sm"
                              title="Adicionar ao carrinho para continuar lançando outras garrafas"
                            >
                              <Plus className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">Carrinho ({activeActionQty} un)</span>
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAddDirectQuantity(bottle, true)}
                            className="w-full min-h-[46px] px-3 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 active:scale-95 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation select-none shadow-md shadow-emerald-500/25"
                            title="Lança a quantidade e já abre a tela para Pagar, Caderninho e Somar no Pátio"
                          >
                            <Zap className="w-4 h-4 shrink-0" />
                            <span className="truncate">
                              Lançar {activeActionQty} un &amp; Pagar / Pátio ➔
                            </span>
                          </button>
                        </div>

                        {/* Botões de Presets rápidos (+1, +safeLot, +50, +100) com Touch Alargado (min-h-[44px]) */}
                        <div className="space-y-1">
                          {bottle.category !== "caco" && (
                            <div className="text-[9px] text-emerald-400 font-black flex items-center justify-between px-0.5">
                              <span>Lote R$ 0,50: {safeLot} un</span>
                              <span className="text-[8.5px] text-slate-400">({formatWeightKgDetailed((safeLot * bottle.unitWeightGrams) / 1000)}kg)</span>
                            </div>
                          )}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleAddBottleToCart(bottle, 1)}
                              className="min-h-[44px] px-3 py-1 bg-slate-900 hover:bg-slate-800 active:scale-95 text-slate-200 font-mono font-black text-xs rounded-xl transition-all border border-white/10 cursor-pointer touch-manipulation select-none flex items-center justify-center shadow-sm"
                              title="Adicionar 1 unidade"
                            >
                              +1
                            </button>
                            {presetsToShow.map((qty) => (
                              <button
                                key={qty}
                                type="button"
                                onClick={() => handleAddBottleToCart(bottle, qty)}
                                className={`min-h-[44px] flex-1 min-w-[42px] py-1 font-mono text-xs rounded-xl transition-all border flex items-center justify-center cursor-pointer touch-manipulation select-none active:scale-95 ${
                                  qty === safeLot
                                    ? "bg-amber-400 text-slate-950 font-black border-amber-300 shadow-md shadow-amber-400/25 ring-1 ring-amber-300"
                                    : "bg-slate-900 hover:bg-emerald-600 hover:text-slate-950 active:bg-emerald-500 text-white font-black border-white/10 shadow-sm"
                                }`}
                                title={`Adicionar lote de ${qty} unidades (${formatWeightKgDetailed((qty * bottle.unitWeightGrams) / 1000)} kg)`}
                              >
                                +{qty}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ITENS DO CARRINHO MISTURADO */}
          <div className="bg-slate-900 border border-white/10 rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider block">
                  Entrega Atual de Vidros
                </span>
                <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-amber-400" />
                  Garrafas no Carrinho ({cartTotals.totalBottles} unidades • {formatWeightKgDetailed(cartTotals.totalWeightKg)} kg)
                </h3>
              </div>

              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="min-h-[40px] px-3 py-1.5 bg-slate-950 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300 text-xs font-bold rounded-xl border border-white/10 transition-all flex items-center gap-1 cursor-pointer touch-manipulation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Limpar Carrinho</span>
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="py-8 text-center space-y-2 text-slate-400">
                <Wine className="w-10 h-10 mx-auto text-slate-600 opacity-60" />
                <p className="text-sm font-bold text-slate-300">O carrinho está vazio no momento.</p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Bipe o código de barras ou clique nos botões acima para lançar as garrafas trazidas pelo colaborador!
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 bg-slate-950 rounded-2xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl p-2 bg-slate-900 rounded-xl border border-white/5">{item.emoji}</span>
                      <div>
                        <div className="font-black text-white text-sm flex items-center gap-2">
                          <span>{item.name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 bg-slate-800 text-slate-300 rounded font-mono font-bold">
                            {item.volumeMl}ml
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 font-mono mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>{item.quantity} un ×</span>
                          <button
                            type="button"
                            onClick={() => {
                              const match = catalog.find((b) => b.id === item.catalogId);
                              if (match) openCalibrateBottleModal(match);
                            }}
                            className="px-1.5 py-0.5 bg-slate-900 hover:bg-slate-800 text-emerald-400 font-bold border border-emerald-500/30 rounded flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                            title="Calibrar ou alterar peso na balança"
                          >
                            <Scale className="w-3 h-3 text-emerald-400" />
                            <span>{item.unitWeightGrams}g</span>
                            <Edit3 className="w-2.5 h-2.5 text-slate-400" />
                          </button>
                          <span>=</span>
                          <strong className="text-emerald-400 font-black">{formatWeightKgDetailed(item.totalWeightKg)} kg</strong>
                        </div>
                        <div className="text-[10px] font-bold text-amber-300 font-mono mt-0.5">
                          {getBottleCentavosLabel(item.category, item.buyPricePerUnit, sellPricePerKg, item.unitWeightGrams)}
                        </div>
                        {item.warningAlert && (
                          <div className="mt-1 px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-[10px] text-rose-300 font-bold max-w-md leading-tight flex items-start gap-1">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                            <span>{item.warningAlert}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/5 flex-wrap sm:flex-nowrap">
                      {/* Ajuste de Quantidade com Digitação Direta no Teclado e Botões de Lote Rápido */}
                      <div className="flex flex-col gap-1.5 items-start sm:items-end">
                        <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-white/10 shadow-inner">
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQuantity(item.id, item.quantity - 1)}
                            className="w-10 h-10 min-h-[40px] min-w-[40px] rounded-lg bg-slate-950 hover:bg-slate-800 active:scale-95 text-white font-bold text-base flex items-center justify-center cursor-pointer touch-manipulation border border-white/10"
                            title="Diminuir 1 garrafa"
                          >
                            -
                          </button>
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={item.quantity === 0 ? "" : item.quantity}
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/\D/g, "");
                              handleUpdateCartQuantity(item.id, cleaned === "" ? 0 : parseInt(cleaned, 10));
                            }}
                            className="w-16 min-h-[40px] text-center bg-slate-950 border border-emerald-500/40 rounded-lg text-white font-mono font-black text-sm outline-none focus:border-emerald-400"
                            placeholder="0"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQuantity(item.id, item.quantity + 1)}
                            className="w-10 h-10 min-h-[40px] min-w-[40px] rounded-lg bg-slate-950 hover:bg-slate-800 active:scale-95 text-white font-bold text-base flex items-center justify-center cursor-pointer touch-manipulation border border-white/10"
                            title="Aumentar 1 garrafa"
                          >
                            +
                          </button>
                        </div>
                        <div className="flex items-center gap-1">
                          {[10, 30, 50, 100].map((add) => (
                            <button
                              key={add}
                              type="button"
                              onClick={() => handleUpdateCartQuantity(item.id, item.quantity + add)}
                              className="min-h-[32px] px-2 py-0.5 bg-slate-900 hover:bg-emerald-600 hover:text-slate-950 active:scale-95 text-slate-300 font-mono font-bold text-[10px] rounded-lg border border-white/10 cursor-pointer touch-manipulation"
                              title={`Somar +${add} unidades`}
                            >
                              +{add}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Valores (100% Usina se Coleta Própria; Editável por Colaborador se Terceiro) */}
                      <div className="text-right min-w-[130px] space-y-1">
                        {activeCollab.isFounder ? (
                          <>
                            <span className="text-[10px] uppercase font-bold text-amber-300 block">
                              Recebo 100% (Usina):
                            </span>
                            <div className="text-sm font-mono font-black text-amber-300">
                              R$ {item.totalRevenue.toFixed(2).replace(".", ",")}
                            </div>
                          </>
                        ) : (
                          <>
                            <span className="text-[10px] uppercase font-bold text-slate-400 block">
                              Pagar ao Colaborador:
                            </span>
                            <div className="flex items-center justify-end gap-1">
                              <span className="text-[10px] font-bold text-amber-400">R$</span>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={Number(item.totalBuyCost.toFixed(2))}
                                onChange={(e) => {
                                  const v = parseFloat(e.target.value);
                                  handleUpdateCartItemCustomCost(item.id, Number.isFinite(v) && v >= 0 ? v : 0);
                                }}
                                className="w-20 min-h-[32px] bg-slate-900 border border-amber-500/40 rounded-lg px-1.5 text-right font-mono font-black text-xs text-amber-300 outline-none"
                                title="Ajustar valor R$ pago por este item para o colaborador"
                              />
                              {item.isCustomCost && (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateCartItemCustomCost(item.id, null)}
                                  className="px-1.5 py-1 text-[9px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 rounded cursor-pointer"
                                  title="Voltar para preço automático 62%"
                                >
                                  Auto
                                </button>
                              )}
                            </div>
                            <span className="text-[10px] text-emerald-400 block font-mono">
                              Usina (100%): R$ {item.totalRevenue.toFixed(2).replace(".", ",")}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Remover */}
                      <button
                        type="button"
                        onClick={() => handleRemoveCartItem(item.id)}
                        className="p-2 text-slate-600 hover:text-rose-400 transition-all cursor-pointer"
                        title="Remover garrafa"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}

                {/* TOTAIS DO CARRINHO */}
                <div className="mt-4 p-4 bg-slate-950/90 rounded-2xl border-2 border-emerald-500/30 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Total de Garrafas:</span>
                    <strong className="text-xl font-mono text-white font-black">{cartTotals.totalBottles} un</strong>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Peso Total Somado:</span>
                    <strong className="text-xl font-mono text-emerald-400 font-black">
                      {formatWeightKgDetailed(cartTotals.totalWeightKg)} kg
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-amber-400 block">
                      {activeCollab.isFounder ? "Minha Coleta (100%):" : "Valor a Pagar:"}
                    </span>
                    <strong className="text-xl font-mono text-amber-400 font-black">
                      R$ {(activeCollab.isFounder ? cartTotals.totalRevenue : cartTotals.totalBuyCost).toFixed(2).replace(".", ",")}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-teal-400 block">Valor na Usina (R$ {sellPricePerKg.toFixed(2).replace(".", ",")}/kg):</span>
                    <strong className="text-xl font-mono text-teal-300 font-black">
                      R$ {cartTotals.totalRevenue.toFixed(2).replace(".", ",")}
                    </strong>
                  </div>
                </div>

                {/* BOTÕES PARA FINALIZAR TÍQUETE */}
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-end gap-2.5">
                  {activeCollab.isFounder ? (
                    <button
                      type="button"
                      onClick={() => handleFinalizeTicket("coleta_propria_empresa" as any)}
                      className="w-full sm:w-auto min-h-[50px] px-6 py-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-sm uppercase tracking-wider rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-amber-400/30 touch-manipulation"
                    >
                      <Crown className="w-5 h-5" />
                      <span>Lançar Coleta Própria (100% Usina: R$ {cartTotals.totalRevenue.toFixed(2).replace(".", ",")}) 👑</span>
                    </button>
                  ) : (
                    <div className="w-full space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-slate-400 font-bold px-1 gap-1">
                        <span className="flex items-center gap-1.5 text-emerald-400">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>
                            Converte automaticamente para <strong className="text-white font-mono">{formatWeightKgDetailed(cartTotals.totalWeightKg)} kg</strong> no Pátio rumo à meta de toneladas!
                          </span>
                        </span>
                        <span className="text-amber-300 font-mono">
                          Colaborador: <strong className="text-white">{activeCollab.name}</strong> (R$ {cartTotals.totalBuyCost.toFixed(2)})
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleFinalizeTicket("pendente_caderninho")}
                          className="w-full sm:flex-1 min-h-[52px] px-4 py-2.5 bg-slate-950 hover:bg-slate-800 active:scale-95 text-amber-300 font-black text-xs uppercase rounded-2xl border-2 border-amber-500/50 transition-all flex items-center justify-center gap-2.5 cursor-pointer touch-manipulation shadow-lg shadow-amber-950/40"
                          title="Acumular no Caderninho com data combinada impressa na notinha"
                        >
                          <Calendar className="w-5 h-5 text-amber-400 shrink-0" />
                          <div className="text-left leading-tight">
                            <span className="block font-black text-xs">📓 Lançar no Caderninho</span>
                            <span className="block text-[10px] text-amber-200/85 font-normal">
                              Pagto: {getCollaboratorAgreedPaymentDate(activeCollab)}
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleFinalizeTicket("pago_na_hora")}
                          className="w-full sm:flex-1 min-h-[52px] px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 active:scale-95 text-slate-950 font-black text-xs uppercase tracking-wider rounded-2xl transition-all flex items-center justify-center gap-2.5 cursor-pointer shadow-lg shadow-emerald-500/30 touch-manipulation"
                          title="Pagar agora em dinheiro ou PIX na hora da entrega"
                        >
                          <Check className="w-5 h-5 shrink-0" />
                          <div className="text-left leading-tight">
                            <span className="block font-black text-xs">💵 Pagar Agora no Portão</span>
                            <span className="block text-[10px] text-slate-900 font-bold">R$ {cartTotals.totalBuyCost.toFixed(2)} pago ao colaborador</span>
                          </div>
                        </button>
                      </div>

                      <div className="p-2 bg-slate-950/80 border border-white/5 rounded-xl text-[10px] text-slate-400 flex items-center gap-2">
                        <span className="text-emerald-400 text-xs">ℹ️</span>
                        <span>
                          <strong>Caderninho dos Colaboradores:</strong> Este registro fica exclusivo para os recicladores parceiros do pátio. O fiado de clientes da loja continua 100% separado no módulo Fiado!
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 2: CADERNINHO FINANCEIRO DOS COLABORADORES DA RECICLAGEM */}
      {/* ========================================================= */}
      {activeTab === "caderninho" && (
        <div className="space-y-5">
          {/* BANNER DO CADERNINHO */}
          <div className="bg-slate-900 border border-white/10 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider block">
                  Livro Caixa & Contas dos Colaboradores
                </span>
                <h3 className="text-lg font-black text-white flex items-center gap-2 mt-0.5">
                  <Users className="w-5 h-5 text-emerald-400" />
                  Caderninho de Cada Colaborador da Reciclagem
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  Acompanhe quanto cada parceiro trouxe e defina a <strong>data combinada de pagamento</strong> (ex: <strong>Bolsa Família Dia 30 / NIS 9</strong> ou <strong>ao fechar Toneladas da Usina</strong>) — ela já sai impressa na notinha!
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setGalleryModalState({ isOpen: true, collaboratorId: "todos", openPhotoId: null })}
                  className="min-h-[48px] px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs uppercase rounded-xl transition-all flex items-center gap-1.5 cursor-pointer touch-manipulation shadow-md"
                >
                  <Camera className="w-4 h-4" />
                  <span>Galeria na Nuvem ({galleryPhotos.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewCollabPayDate((prev) => prev || caderninhoDefaultPayDate);
                    setShowAddCollabModal(true);
                  }}
                  className="min-h-[48px] px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs uppercase rounded-xl transition-all flex items-center gap-1.5 cursor-pointer touch-manipulation shadow-md"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>+ Novo Colaborador</span>
                </button>
              </div>
            </div>

            {/* EDITOR GLOBAL DE DATA / ACORDO COMBINADO NO CADERNINHO */}
            <div className="p-4 bg-amber-950/25 border-2 border-amber-500/40 rounded-2xl space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase text-amber-300 tracking-wider flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-400" />
                    <span>📅 Data / Acordo de Pagamento Mensal (Sai Impressa nas Notinhas!)</span>
                  </span>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Edite a previsão padrão abaixo (ou personalize em cada colaborador) para que os parceiros vejam na notinha impressa quando será o acerto.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleApplyDefaultPayDateToAll}
                  className="min-h-[40px] px-3 py-1.5 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-black text-[11px] uppercase rounded-xl cursor-pointer touch-manipulation shrink-0 shadow-sm"
                >
                  Aplicar em Todos ✓
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  value={caderninhoDefaultPayDate}
                  onChange={(e) => {
                    markLocalYardMutation();
                    setCaderninhoDefaultPayDate(e.target.value);
                  }}
                  placeholder="Ex: Dia 30/11/2026 (Bolsa Família) ou NIS 9"
                  className="flex-1 min-h-[44px] bg-slate-950 border border-amber-400/50 focus:border-amber-300 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none"
                />
                <label className="min-h-[44px] px-3 py-2 bg-slate-950 hover:bg-slate-800 border border-white/15 rounded-xl text-[11px] font-bold text-amber-200 flex items-center gap-1.5 cursor-pointer shrink-0">
                  <Calendar className="w-3.5 h-3.5 text-amber-400" />
                  <span>Escolher Data:</span>
                  <input
                    type="date"
                    onChange={(e) => {
                      if (!e.target.value) return;
                      markLocalYardMutation();
                      setCaderninhoDefaultPayDate(`Dia ${formatDateIsoToBr(e.target.value)} (Acerto Mensal)`);
                    }}
                    className="bg-transparent text-white text-xs font-mono outline-none cursor-pointer"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CADERNINHO_PAYMENT_DATE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      markLocalYardMutation();
                      setCaderninhoDefaultPayDate(preset);
                    }}
                    className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[10.5px] font-bold border transition-all cursor-pointer touch-manipulation ${
                      caderninhoDefaultPayDate.trim() === preset
                        ? "bg-amber-400 text-slate-950 border-amber-300 font-black"
                        : "bg-slate-950 text-slate-300 border-white/10 hover:border-amber-400/50"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* RESUMO GERAL DAS DÍVIDAS E ECONOMIAS */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-4 bg-slate-950 rounded-2xl border border-rose-500/30 space-y-1">
                <span className="text-[10px] uppercase font-bold text-rose-400 block">Total Pendente a Pagar:</span>
                <strong className="text-2xl font-mono text-rose-300 font-black">
                  R$ {caderninhoTotals.totalPendingAll.toFixed(2)}
                </strong>
                <span className="text-[10px] text-slate-400 block">
                  Acerto Dia 30 / NIS 9 ou ao fechar toneladas na Usina
                </span>
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-emerald-500/30 space-y-1">
                <span className="text-[10px] uppercase font-bold text-emerald-400 block">Total Já Pago aos Parceiros:</span>
                <strong className="text-2xl font-mono text-emerald-400 font-black">
                  R$ {caderninhoTotals.totalPaidAll.toFixed(2)}
                </strong>
                <span className="text-[10px] text-slate-400 block">
                  Histórico de acertos cumpridos
                </span>
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-amber-500/30 space-y-1">
                <span className="text-[10px] uppercase font-bold text-amber-400 block">
                  👑 Economia Coleta Própria:
                </span>
                <strong className="text-2xl font-mono text-amber-300 font-black">
                  R$ {caderninhoTotals.founderSelfSaved.toFixed(2)}
                </strong>
                <span className="text-[10px] text-slate-400 block">
                  Coleta própria: lucro 100% da sua empresa!
                </span>
              </div>
            </div>

            {/* RECIBO DO ACERTO RECÉM-PAGO (IMPRIMIR 1x/2x OU FUN PRINT) */}
            {latestSettledReceipt && (
              <div className="p-4 bg-emerald-950/40 border-2 border-emerald-500/50 rounded-2xl space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase text-emerald-300 block">
                      ✅ Acerto Registrado — Imprima para Grampear ou Entregar!
                    </span>
                    <div className="text-sm font-black text-white mt-0.5">
                      🤝 {latestSettledReceipt.collaboratorName} — Pago Agora R${" "}
                      {latestSettledReceipt.amountPaid.toFixed(2).replace(".", ",")} ({maskBuyerPrivacyText(latestSettledReceipt.methodLabel)})
                    </div>
                    <div className="text-[11px] text-slate-300 flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5 font-bold">
                      <span>Saldo Anterior: R$ {latestSettledReceipt.previousBalance.toFixed(2).replace(".", ",")}</span>
                      <span className={latestSettledReceipt.remainingBalance > 0 ? "text-amber-300" : "text-emerald-300"}>
                        {latestSettledReceipt.remainingBalance > 0
                          ? `Falta Pagar: R$ ${latestSettledReceipt.remainingBalance.toFixed(2).replace(".", ",")}`
                          : "Quitado: R$ 0,00 ✅"}
                      </span>
                      {latestSettledReceipt.remainingBalance > 0 && latestSettledReceipt.remainingMethodLabel && (
                        <span className="text-cyan-300">Restante via: {latestSettledReceipt.remainingMethodLabel}</span>
                      )}
                      {latestSettledReceipt.remainingBalance > 0 && latestSettledReceipt.expectedRemainingDate && (
                        <span className="text-amber-200">Data Prevista: {latestSettledReceipt.expectedRemainingDate}</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLatestSettledReceipt(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handlePrintPaymentReceipt(latestSettledReceipt, 1)}
                    className="min-h-[42px] px-3 py-1.5 bg-slate-950 hover:bg-slate-800 text-white font-black text-xs rounded-xl border border-white/15 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Imprimir 1 Via</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrintPaymentReceipt(latestSettledReceipt, 2)}
                    className="min-h-[42px] px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Imprimir 2 Vias (Empresa + Reciclador)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPaymentPng(latestSettledReceipt, receiptCopiesMode)}
                    disabled={isGeneratingFunPrint}
                    className="min-h-[42px] px-3 py-1.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar Imagem PNG Inteira (iBleem)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSharePaymentFunPrint(latestSettledReceipt, receiptCopiesMode)}
                    disabled={isGeneratingFunPrint}
                    className="min-h-[42px] px-3 py-1.5 bg-pink-500 hover:bg-pink-400 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>🐱 Fun Print 57mm ({receiptCopiesMode}×)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShareReceiptWhatsApp(latestSettledReceipt)}
                    className="min-h-[42px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-emerald-300 font-black text-xs rounded-xl border border-emerald-500/40 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </button>
                </div>
              </div>
            )}

            {/* LISTA DE FICHAS DOS COLABORADORES */}
            <div className="space-y-3 pt-2">
              {collaborators.map((collab) => {
                const matchedFolder = collaboratorFolders.find((f) => f.collaborator?.id === collab.id);
                const folderReceiptsCount = matchedFolder
                  ? matchedFolder.tickets.filter((t) => !t.isCancelled).length + matchedFolder.payments.filter((p) => !p.isCancelled).length
                  : 0;
                const collabPhotos = galleryPhotos.filter((p) => p.collaboratorId === collab.id);
                return (
                <div
                  key={collab.id}
                  className={`p-4 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                    collab.isFounder
                      ? "bg-amber-950/20 border-amber-500/40"
                      : collab.balancePending > 0
                      ? "bg-slate-950 border-rose-500/30 hover:border-rose-400"
                      : "bg-slate-950 border-white/10"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {collab.isFounder ? (
                        <Crown className="w-5 h-5 text-amber-400" />
                      ) : (
                        <User className="w-5 h-5 text-emerald-400" />
                      )}
                      <strong className="text-white text-base font-black">{collab.name}</strong>
                      {collab.isFounder && (
                        <span className="px-2 py-0.5 bg-amber-400 text-slate-950 text-[10px] font-black rounded uppercase">
                          Equipe Própria
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 flex items-center gap-3 flex-wrap">
                      <span>📦 {collab.totalDeliveries} entregas</span>
                      <span>🍾 {collab.totalBottles} garrafas</span>
                      <span>⚖️ {formatWeightKgDetailed(collab.totalWeightKg)} kg</span>
                      {collab.notes && <span className="text-slate-500">• {collab.notes}</span>}
                    </div>

                    {!collab.isFounder && (
                      <div className="pt-1.5 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-200 text-[11px] font-bold">
                            <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span>Pagto combinado: <strong>{getCollaboratorAgreedPaymentDate(collab)}</strong></span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (editingCollabPayDateId === collab.id) {
                                setEditingCollabPayDateId(null);
                              } else {
                                setEditingCollabPayDateId(collab.id);
                                setEditingCollabPayDateDraft(getCollaboratorAgreedPaymentDate(collab));
                              }
                            }}
                            className="min-h-[34px] px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-amber-300 text-[11px] font-black cursor-pointer touch-manipulation"
                          >
                            {editingCollabPayDateId === collab.id ? "Fechar ✕" : "✏️ Editar Data Pagto"}
                          </button>
                        </div>

                        {editingCollabPayDateId === collab.id && (
                          <div className="p-3 bg-slate-900 border border-amber-500/45 rounded-xl space-y-2 text-xs">
                            <span className="text-[10px] font-black uppercase text-amber-300 block">
                              Data / Regra Combinada com {collab.name} (sai na notinha):
                            </span>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={editingCollabPayDateDraft}
                                onChange={(e) => setEditingCollabPayDateDraft(e.target.value)}
                                placeholder="Ex: Dia 30/11/2026 ou NIS 9"
                                className="flex-1 min-h-[42px] bg-slate-950 border border-amber-400/50 rounded-xl px-3 py-1.5 text-xs text-white font-bold outline-none"
                              />
                              <input
                                type="date"
                                onChange={(e) => {
                                  if (!e.target.value) return;
                                  setEditingCollabPayDateDraft(`Dia ${formatDateIsoToBr(e.target.value)} (Acerto Combinado)`);
                                }}
                                className="min-h-[42px] bg-slate-950 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-amber-200 font-mono outline-none cursor-pointer"
                                title="Selecionar data no calendário"
                              />
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {CADERNINHO_PAYMENT_DATE_PRESETS.map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setEditingCollabPayDateDraft(preset)}
                                  className="px-2 py-1 bg-slate-950 hover:bg-amber-400 hover:text-slate-950 text-slate-300 border border-white/10 rounded-lg text-[10px] font-bold cursor-pointer"
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => handleSaveCollaboratorPayDate(collab.id, editingCollabPayDateDraft)}
                                className="min-h-[40px] px-4 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase rounded-xl cursor-pointer touch-manipulation"
                              >
                                Salvar Data ✓
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCollabPayDateId(null);
                                  setEditingCollabPayDateDraft("");
                                }}
                                className="min-h-[40px] px-3 py-1.5 bg-slate-800 text-slate-300 font-bold text-xs rounded-xl cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    <div className="pt-2 flex items-center gap-2 flex-wrap">
                      {collabPhotos.slice(0, 4).map((photo) => (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() =>
                            setGalleryModalState({
                              isOpen: true,
                              collaboratorId: collab.id,
                              openPhotoId: photo.id
                            })
                          }
                          className="w-11 h-11 rounded-xl overflow-hidden border border-white/15 hover:border-cyan-400 cursor-pointer shrink-0 bg-slate-900"
                          title={photo.caption || `Ver foto de ${collab.name}`}
                        >
                          <img
                            src={photo.imageDataUrl}
                            alt={photo.caption || collab.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          setGalleryModalState({
                            isOpen: true,
                            collaboratorId: collab.id,
                            openPhotoId: null
                          })
                        }
                        className="min-h-[44px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-cyan-300 font-bold text-xs rounded-xl border border-cyan-500/35 flex items-center gap-1.5 cursor-pointer touch-manipulation"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>
                          {collabPhotos.length > 0
                            ? `Galeria (${collabPhotos.length})`
                            : "Adicionar Foto na Nuvem"}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-3 flex-wrap pt-3 md:pt-0 border-t md:border-t-0 border-white/5">
                    {collab.isFounder ? (
                      <div className="flex items-center gap-3 flex-wrap">
                        <div className="text-right">
                          <span className="text-[10px] uppercase font-bold text-amber-400 block">
                            Economia Própria Gerada:
                          </span>
                          <div className="text-lg font-mono font-black text-amber-300">
                            R$ {collab.totalEarned.toFixed(2)}
                          </div>
                          <span className="text-[10px] text-emerald-400 block font-bold">100% de margem na carga</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (matchedFolder) setSelectedFolderKey(matchedFolder.key);
                            setActiveTab("cargas");
                          }}
                          className="min-h-[44px] px-3 py-2 bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs rounded-xl border border-amber-500/35 flex items-center gap-1.5 cursor-pointer touch-manipulation"
                        >
                          <FolderOpen className="w-4 h-4" />
                          <span>Pasta ({folderReceiptsCount})</span>
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="text-left md:text-right">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Comprado:</span>
                          <span className="text-xs font-mono font-bold text-slate-300">
                            R$ {collab.totalEarned.toFixed(2)}
                          </span>
                          <span className="text-[10px] text-slate-500 block">
                            Já Pago: R$ {collab.totalPaid.toFixed(2)}
                          </span>
                        </div>

                        <div className="text-right min-w-[110px]">
                          <span className="text-[10px] uppercase font-bold text-rose-400 block">Saldo a Pagar:</span>
                          <strong
                            className={`text-lg font-mono font-black block ${
                              collab.balancePending > 0 ? "text-rose-300" : "text-emerald-400"
                            }`}
                          >
                            R$ {collab.balancePending.toFixed(2)}
                          </strong>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (matchedFolder) setSelectedFolderKey(matchedFolder.key);
                            setActiveTab("cargas");
                          }}
                          className="min-h-[44px] px-3 py-2 bg-slate-900 hover:bg-slate-800 text-cyan-300 font-black text-xs rounded-xl border border-cyan-500/35 flex items-center gap-1.5 cursor-pointer touch-manipulation"
                        >
                          <FolderOpen className="w-4 h-4" />
                          <span>Pasta ({folderReceiptsCount})</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openSettlementModal(collab)}
                          className="min-h-[44px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs uppercase rounded-xl transition-all flex items-center gap-1.5 cursor-pointer touch-manipulation"
                        >
                          <Coins className="w-4 h-4" />
                          <span>Fazer Acerto 💸</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 3: ESTOQUE SEPARADO (VIDROS DA RECICLAGEM VS OUTROS) */}
      {/* ========================================================= */}
      {activeTab === "estoque" && (
        <div className="space-y-5">
          {/* SELETOR DE SEPARAÇÃO ESTRITA: PÁTIO DE VIDROS VS CENTRO DE RECICLAGEM */}
          <div className="flex items-center gap-2 p-1.5 bg-slate-900 border border-white/10 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setActiveSector("vidros");
                setYardControlFilter("vidro");
              }}
              className={`flex-1 min-h-[48px] px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-2 cursor-pointer touch-manipulation select-none active:scale-95 ${
                yardControlFilter === "vidro"
                  ? "bg-emerald-500 text-slate-950 shadow-md"
                  : "bg-slate-950 text-slate-300 hover:text-white"
              }`}
            >
              <Wine className="w-4 h-4" />
              <span>🍾 Pátio de Vidros ({formatWeightKgDetailed(yardTotals.totalWeightKg)} kg)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSector("reciclagem");
                setYardControlFilter("outros");
              }}
              className={`flex-1 min-h-[48px] px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-2 cursor-pointer touch-manipulation select-none active:scale-95 ${
                yardControlFilter === "outros"
                  ? "bg-cyan-500 text-slate-950 shadow-md"
                  : "bg-slate-950 text-slate-300 hover:text-white"
              }`}
            >
              <Package className="w-4 h-4" />
              <span>♻️ Centro de Reciclagem ({formatWeightKgDetailed(otherMaterialsTotalKg)} kg{otherMaterialsTotalLiters > 0 ? ` + ${formatWeightKgDetailed(otherMaterialsTotalLiters)} L` : ""})</span>
            </button>
          </div>

          {yardControlFilter === "outros" ? (
            <div className="bg-slate-900 border border-cyan-500/30 rounded-3xl p-4 sm:p-6 shadow-xl space-y-5">
              {/* CABEÇALHO DO CENTRO DE RECICLAGEM (FERRO VELHO) */}
              <div className="border-b border-white/10 pb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-black uppercase text-cyan-400 tracking-wider">
                      Centro de Reciclagem Isolado • Não Mistura com o Pátio de Vidros
                    </span>
                    <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      Pago × Revenda × Lucro em Cada Material
                    </span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-black text-white flex items-center gap-2 mt-1">
                    <Package className="w-5 h-5 text-cyan-400" />
                    Centro de Reciclagem / Ferro Velho & Contabilidade ({otherScrapMaterials.length} Categorias)
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Defina em cada material quanto você <strong>paga ao reciclador</strong> (ex: PET R$ 3,00/kg, Latinha R$ 9,00/kg) e por quanto você vai <strong>revender</strong> para ver na hora o lucro de cada reciclagem.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2.5">
                    <button
                      type="button"
                      onClick={() => setShowProfitAccountingPanel((v) => !v)}
                      className={`min-h-[40px] px-3.5 py-1.5 font-black text-xs rounded-xl border inline-flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95 transition-all ${
                        showProfitAccountingPanel
                          ? "bg-emerald-500 text-slate-950 border-emerald-400"
                          : "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                      }`}
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>{showProfitAccountingPanel ? "📊 Ocultar Contabilidade & Lucros" : "📊 Ver Contabilidade & Lucros"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCarrocinhaSaleModal(true)}
                      className="min-h-[40px] px-3.5 py-1.5 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950 font-black text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95 transition-all"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>Baixa / Venda do Dia (Carrocinha)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("relatorios")}
                      className="min-h-[40px] px-3.5 py-1.5 bg-indigo-500/20 hover:bg-indigo-500 hover:text-white text-indigo-200 font-black text-xs rounded-xl border border-indigo-400/40 inline-flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95 transition-all"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>Relatórios do Dia &amp; Lucros</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("guia_plasticos")}
                      className="min-h-[40px] px-3.5 py-1.5 bg-sky-500/15 hover:bg-sky-500 hover:text-slate-950 text-sky-300 font-black text-xs rounded-xl border border-sky-500/35 inline-flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95 transition-all"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>📘 Guia PET / Plástico Duro / Alto Impacto</span>
                    </button>
                    {purchaseHistory.some((t) => !t.isCancelled) && (
                      <button
                        type="button"
                        onClick={() => setActiveTab("cargas")}
                        className="min-h-[40px] px-3.5 py-1.5 bg-rose-500/15 hover:bg-rose-500 hover:text-white text-rose-200 font-black text-xs rounded-xl border border-rose-500/35 inline-flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95 transition-all"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>🚫 Ver / Cancelar Compras ({purchaseHistory.filter((t) => !t.isCancelled).length})</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="px-4 py-2.5 bg-slate-950 rounded-2xl border border-cyan-500/30 text-right shrink-0 space-y-0.5">
                  <span className="text-[10px] uppercase font-bold text-cyan-400 block">Estoque Ferro Velho:</span>
                  <strong className="text-xl font-mono font-black text-white block">
                    {formatWeightKgDetailed(otherMaterialsTotalKg)} kg
                  </strong>
                  {otherMaterialsTotalLiters > 0 && (
                    <span className="text-xs font-mono font-black text-amber-300 block">
                      + {formatWeightKgDetailed(otherMaterialsTotalLiters)} L óleo
                    </span>
                  )}
                  <span className="text-[10.5px] font-bold text-emerald-300 block">
                    Peso Acumulado:{" "}
                    {formatWeightKgDetailed(
                      Math.max(
                        otherMaterialsTotalKg,
                        recyclingProfitAccounting.totals.realizedBoughtKg
                      )
                    )}{" "}
                    kg
                    {(otherMaterialsTotalLiters > 0 || recyclingProfitAccounting.totals.realizedBoughtLiters > 0) &&
                      ` • ${formatWeightKgDetailed(
                        Math.max(
                          otherMaterialsTotalLiters,
                          recyclingProfitAccounting.totals.realizedBoughtLiters
                        )
                      )} L óleo`}
                  </span>
                  {otherMaterialsTotalUnits > 0 && (
                    <span className="text-[11px] font-bold text-amber-300 block">
                      + {otherMaterialsTotalUnits} aparelhos / unidades
                    </span>
                  )}
                </div>
              </div>

              {/* ========================================================= */}
              {/* PAINEL DE CONTABILIDADE & LUCROS EM CADA RECICLAGEM       */}
              {/* ========================================================= */}
              {showProfitAccountingPanel && (
                <div className="p-4 sm:p-5 bg-gradient-to-br from-slate-950 via-emerald-950/20 to-slate-950 border-2 border-emerald-500/40 rounded-2xl shadow-lg space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div>
                      <span className="text-[10px] font-black uppercase text-emerald-300 tracking-wider block">
                        📊 Contabilidade Real do Centro de Reciclagem (Ferro Velho)
                      </span>
                      <h4 className="text-base sm:text-lg font-black text-white flex items-center gap-2 mt-0.5">
                        <TrendingUp className="w-5 h-5 text-emerald-400" />
                        Quanto Eu Paguei × Quanto Vão Me Pagar × Meu Lucro em Cada Material
                      </h4>
                    </div>
                  </div>

                  {(() => {
                    const activeRows = recyclingProfitAccounting.byMaterial.filter(
                      (r) =>
                        r.stockKg > 0 ||
                        r.buyPricePerKg > 0 ||
                        r.sellPricePerKg > 0 ||
                        r.realizedBoughtKg > 0 ||
                        r.realizedSoldKg > 0
                    );

                    if (activeRows.length === 0) {
                      return (
                        <div className="p-4 bg-slate-900/90 border border-white/10 rounded-xl text-xs text-slate-300">
                          Ainda não há preços ou compras lançadas no Centro de Reciclagem. Clique em{" "}
                          <strong className="text-amber-300">Editar Compra / Revenda</strong> em qualquer material abaixo (ex: PET Pago R$ 3,00/kg • Revendo R$ 4,50/kg ou Latinhas Pago R$ 9,00/kg) para calcular seus lucros automaticamente!
                        </div>
                      );
                    }

                    return (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {activeRows.map((row) => {
                            const rowUnit = row.unitType || resolveScrapMaterialUnit(row.material);
                            return (
                            <div
                              key={row.material.id}
                              className="p-3 bg-slate-900/95 border border-white/10 rounded-xl space-y-2 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-xl shrink-0">{row.material.emoji}</span>
                                  <strong className="text-white font-black truncate">{row.material.name}</strong>
                                </div>
                                {row.hasBothPrices && (
                                  <span
                                    className={`px-2 py-0.5 rounded-md font-mono font-black text-[10.5px] shrink-0 border ${
                                      row.profitPerKg >= 0
                                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                                        : "bg-rose-500/15 text-rose-300 border-rose-500/35"
                                    }`}
                                  >
                                    {row.profitPerKg >= 0 ? "+" : ""}R$ {row.profitPerKg.toFixed(2).replace(".", ",")}/{rowUnit} ({row.marginPct >= 0 ? "+" : ""}
                                    {row.marginPct.toFixed(0)}%)
                                  </span>
                                )}
                              </div>

                              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono">
                                <div className="p-2 bg-slate-950 rounded-lg border border-amber-500/20">
                                  <span className="text-[9.5px] font-sans uppercase text-amber-300 block">Eu Pago/{rowUnit}</span>
                                  <strong className="text-white font-black">
                                    {row.buyPricePerKg > 0 ? `R$ ${row.buyPricePerKg.toFixed(2).replace(".", ",")}` : "—"}
                                  </strong>
                                </div>
                                <div className="p-2 bg-slate-950 rounded-lg border border-cyan-500/20">
                                  <span className="text-[9.5px] font-sans uppercase text-cyan-300 block">Revendo/{rowUnit}</span>
                                  <strong className="text-cyan-200 font-black">
                                    {row.sellPricePerKg > 0 ? `R$ ${row.sellPricePerKg.toFixed(2).replace(".", ",")}` : "—"}
                                  </strong>
                                </div>
                                <div className="p-2 bg-slate-950 rounded-lg border border-emerald-500/25">
                                  <span className="text-[9.5px] font-sans uppercase text-emerald-300 block">Estoque</span>
                                  <strong className="text-emerald-300 font-black">{formatQuantityDetailed(row.stockKg, rowUnit)}</strong>
                                </div>
                              </div>

                              <div className="p-2 bg-slate-950/90 rounded-lg border border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <span>
                                  Paguei: <strong className="text-amber-300 font-mono">R$ {row.stockInvestedAmount.toFixed(2).replace(".", ",")}</strong>
                                </span>
                                <span>
                                  Vão pagar: <strong className="text-cyan-300 font-mono">R$ {row.stockResaleValue.toFixed(2).replace(".", ",")}</strong>
                                </span>
                                <span>
                                  Meu Lucro:{" "}
                                  <strong className={`font-mono font-black ${row.stockExpectedProfit >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                    {row.stockExpectedProfit >= 0 ? "+" : ""}R$ {row.stockExpectedProfit.toFixed(2).replace(".", ",")}
                                  </strong>
                                </span>
                              </div>

                              {(row.realizedPaidTotal > 0 || row.realizedSoldKg > 0) && (
                                <div className="text-[10.5px] text-slate-300 flex flex-wrap items-center justify-between gap-2 pt-0.5">
                                  <span>
                                    Compras hist: {formatQuantityDetailed(row.realizedBoughtKg, rowUnit)} (R$ {row.realizedPaidTotal.toFixed(2).replace(".", ",")})
                                  </span>
                                  {row.realizedSoldKg > 0 && (
                                    <span className="text-purple-200 font-bold">
                                      Vendido: {formatQuantityDetailed(row.realizedSoldKg, rowUnit)} • Lucro Real:{" "}
                                      <strong className={row.realizedProfitTotal >= 0 ? "text-emerald-300" : "text-rose-300"}>
                                        {row.realizedProfitTotal >= 0 ? "+" : ""}R$ {row.realizedProfitTotal.toFixed(2).replace(".", ",")}
                                      </strong>
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                          })}
                        </div>

                        {scrapSalesHistory.length > 0 && (
                          <details className="pt-2 border-t border-white/10">
                            <summary className="cursor-pointer text-xs font-black text-purple-300 hover:text-purple-200 select-none">
                              📜 Ver Vendas / Revendas Realizadas ({scrapSalesHistory.length}) • Total Recebido: R${" "}
                              {recyclingProfitAccounting.totals.realizedRevenueTotal.toFixed(2).replace(".", ",")} • Lucro: +R${" "}
                              {recyclingProfitAccounting.totals.realizedProfitTotal.toFixed(2).replace(".", ",")}
                            </summary>
                            <div className="mt-2 space-y-1.5 max-h-52 overflow-y-auto">
                              {scrapSalesHistory.slice(0, 15).map((sale) => (
                                <div
                                  key={sale.id}
                                  className="p-2.5 bg-slate-950 rounded-xl border border-purple-500/25 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                                >
                                  <div>
                                    <strong className="text-white">
                                      {sale.emoji} {sale.materialName} ({formatQuantityDetailed(sale.weightKg, resolveScrapMaterialUnit({ unitType: sale.unitType, id: sale.materialId, name: sale.materialName }))})
                                    </strong>
                                    <span className="text-slate-400 ml-2">{sale.timestamp} • {sale.buyerName}</span>
                                  </div>
                                  <div className="flex items-center gap-3 font-mono">
                                    <span className="text-amber-300">Custo: R$ {sale.estimatedBuyCost.toFixed(2).replace(".", ",")}</span>
                                    <span className="text-cyan-300">Recebido: R$ {sale.revenueReceived.toFixed(2).replace(".", ",")}</span>
                                    <strong className={sale.profitAmount >= 0 ? "text-emerald-400" : "text-rose-400"}>
                                      Lucro: {sale.profitAmount >= 0 ? "+" : ""}R$ {sale.profitAmount.toFixed(2).replace(".", ",")}
                                    </strong>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </details>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* ========================================================= */}
              {/* BALANÇA DIGITAL DO FERRO VELHO INTEGRADA AO APP            */}
              {/* ========================================================= */}
              <div
                ref={digitalScalePanelRef}
                className="p-4 sm:p-5 bg-gradient-to-br from-slate-950 via-cyan-950/25 to-slate-950 border-2 border-cyan-500/45 rounded-2xl shadow-lg space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-black uppercase text-cyan-300 tracking-wider block">
                      ⚖️ Pesagem no Portão com Balança Digital + App
                    </span>
                    <h4 className="text-base sm:text-lg font-black text-white flex items-center gap-2 mt-0.5">
                      <Scale className="w-5 h-5 text-cyan-400" />
                      Balança Digital (Peso + Tara + Múltiplas Sacolas)
                    </h4>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleToggleVoiceAnnouncer}
                      className={`min-h-[44px] px-3 py-2 font-black text-xs rounded-xl border flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95 ${
                        voiceAnnouncerEnabled
                          ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/50"
                          : "bg-slate-900 text-slate-400 border-white/15"
                      }`}
                      title="Anunciar cada pesagem e total na caixa de som Bluetooth"
                    >
                      {voiceAnnouncerEnabled ? <Volume2 className="w-4 h-4 text-emerald-300" /> : <VolumeX className="w-4 h-4" />}
                      <span>{voiceAnnouncerEnabled ? "Locutor IA (ON)" : "Locutor IA (OFF)"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={bleConnected ? handleDisconnectBluetoothScale : handleConnectBluetoothScale}
                      className={`min-h-[44px] px-3 py-2 font-black text-xs rounded-xl border flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95 ${
                        bleConnected
                          ? "bg-cyan-500/20 text-cyan-200 border-cyan-400"
                          : "bg-slate-900 hover:bg-slate-800 text-cyan-200 border-cyan-500/35"
                      }`}
                      title="Conectar balança de gancho digital Bluetooth (BLE)"
                    >
                      <Bluetooth className="w-4 h-4 text-cyan-400" />
                      <span>{bleConnected ? `BLE: ${bleDeviceName || "Ativa"}` : "Balança Bluetooth"}</span>
                    </button>

                    {serialConnected ? (
                      <button
                        type="button"
                        onClick={handleDisconnectUsbScale}
                        className="min-h-[44px] px-3 py-2 bg-emerald-500/20 hover:bg-rose-950/60 text-emerald-300 hover:text-rose-200 font-black text-xs rounded-xl border border-emerald-400/40 flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95"
                      >
                        <Usb className="w-4 h-4" />
                        <span>USB Ativa</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleConnectUsbScale}
                        className="min-h-[44px] px-3 py-2 bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold text-xs rounded-xl border border-white/15 flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95"
                        title="Conectar balança digital compatível via cabo USB/Serial no Chrome"
                      >
                        <Usb className="w-4 h-4 text-cyan-400" />
                        <span>USB</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowHardwareTestSuite((v) => !v)}
                      className={`min-h-[44px] px-3 py-2 font-black text-xs rounded-xl border flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95 ${
                        showHardwareTestSuite
                          ? "bg-indigo-500 text-white border-indigo-400"
                          : "bg-indigo-950/60 hover:bg-indigo-900 text-indigo-200 border-indigo-400/40"
                      }`}
                    >
                      <FlaskConical className="w-4 h-4" />
                      <span>🧪 Testar Tudo</span>
                    </button>
                  </div>
                </div>

                {renderHardwareTestSuiteCard()}

                {(serialStatusMsg || bleStatusMsg || voiceTranscriptMsg) && (
                  <div className="space-y-1.5">
                    {bleStatusMsg && (
                      <div className="p-2.5 bg-slate-900/90 border border-cyan-500/35 rounded-xl text-[11.5px] text-cyan-100">
                        📡 {bleStatusMsg}
                      </div>
                    )}
                    {serialStatusMsg && (
                      <div className="p-2.5 bg-slate-900/90 border border-cyan-500/30 rounded-xl text-[11.5px] text-cyan-100">
                        🔌 {serialStatusMsg}
                      </div>
                    )}
                    {voiceTranscriptMsg && (
                      <div className="p-2.5 bg-slate-900/90 border border-emerald-500/35 rounded-xl text-[11.5px] text-emerald-100">
                        {voiceTranscriptMsg}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  {/* Seletor de Material + Unidade (kg ou g) */}
                  <div className="lg:col-span-5 space-y-2">
                    <label className="text-[11px] font-black uppercase text-slate-300 block">
                      1. Escolha o material para pesar na balança:
                    </label>
                    <select
                      value={selectedScaleMaterial?.id || "scrap_pet"}
                      onChange={(e) => setScaleSelectedMaterialId(e.target.value)}
                      className="w-full min-h-[48px] bg-slate-900 border border-cyan-500/40 rounded-xl px-3 text-white font-bold text-sm outline-none"
                    >
                      {otherScrapMaterials.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.emoji} {m.name} ({formatQuantityDetailed(m.stockKg, resolveScrapMaterialUnit(m))}
                          {m.trackUnits || (m.stockUnits || 0) > 0 ? ` • ${m.stockUnits || 0} un` : ""})
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-[11px] font-bold text-slate-400">Visor em:</span>
                      <button
                        type="button"
                        onClick={() => setScaleUnitMode("kg")}
                        className={`min-h-[40px] px-3.5 rounded-xl text-xs font-black border cursor-pointer touch-manipulation select-none active:scale-95 ${
                          scaleUnitMode === "kg"
                            ? "bg-cyan-500 text-slate-950 border-cyan-400"
                            : "bg-slate-900 text-slate-300 border-white/10"
                        }`}
                      >
                        {selectedScaleUnit === "L" ? "Litros (L)" : "Quilos (kg)"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setScaleUnitMode("g")}
                        className={`min-h-[40px] px-3.5 rounded-xl text-xs font-black border cursor-pointer touch-manipulation select-none active:scale-95 ${
                          scaleUnitMode === "g"
                            ? "bg-cyan-500 text-slate-950 border-cyan-400"
                            : "bg-slate-900 text-slate-300 border-white/10"
                        }`}
                      >
                        {selectedScaleUnit === "L" ? "Mililitros (ml)" : "Gramas (g)"}
                      </button>
                    </div>

                    {/* Preço por kg/L direto na Balança Digital (100% Revenda em Coleta Própria ou Valor Compra p/ Colaborador) */}
                    <div
                      className={`p-2.5 bg-slate-900/90 border rounded-xl space-y-1 ${
                        isScrapFounderActive ? "border-amber-400/50" : "border-emerald-500/35"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label
                          className={`text-[11px] font-black uppercase ${
                            isScrapFounderActive ? "text-amber-300" : "text-emerald-300"
                          }`}
                        >
                          {isScrapFounderActive
                            ? `👑 Meu Preço Revenda 100% (R$/${selectedScaleUnit}):`
                            : `💲 Preço Pago ao Colaborador (R$/${selectedScaleUnit}):`}
                        </label>
                        {scaleEffectivePricePerKg > 0 ? (
                          <span
                            className={`text-[10.5px] font-mono font-black ${
                              isScrapFounderActive ? "text-amber-300" : "text-emerald-300"
                            }`}
                          >
                            R$ {scaleEffectivePricePerKg.toFixed(2).replace(".", ",")}/{selectedScaleUnit}
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-amber-300">
                            {isScrapFounderActive ? "Defina valor 100% revenda" : "Opcional (para pagar)"}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-black text-slate-400 shrink-0">R$</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={scalePricePerKgInput}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setScalePricePerKgInput(raw);
                            if (selectedScaleMaterial) {
                              const parsed = parseFloat(raw.replace(",", "."));
                              if (isScrapFounderActive) {
                                const cleanSell =
                                  raw.trim() === ""
                                    ? 0
                                    : Number.isFinite(parsed) && parsed >= 0
                                    ? parsed
                                    : selectedScaleMaterial.sellPricePerKg || 0;
                                setScaleSellPricePerKgInput(raw);
                                markLocalYardMutation();
                                setOtherScrapMaterials((prev) =>
                                  prev.map((m) =>
                                    m.id === selectedScaleMaterial.id ? { ...m, sellPricePerKg: cleanSell } : m
                                  )
                                );
                              } else {
                                const cleanPrice =
                                  raw.trim() === ""
                                    ? 0
                                    : Number.isFinite(parsed) && parsed >= 0
                                    ? parsed
                                    : selectedScaleMaterial.buyPricePerKg;
                                markLocalYardMutation();
                                setOtherScrapMaterials((prev) =>
                                  prev.map((m) =>
                                    m.id === selectedScaleMaterial.id ? { ...m, buyPricePerKg: cleanPrice } : m
                                  )
                                );
                              }
                            }
                          }}
                          placeholder={isScrapFounderActive ? "Ex: 3,50 (100%)" : "Ex: 3,00"}
                          className={`flex-1 min-w-0 w-full min-h-[44px] bg-slate-950 border rounded-xl px-3 text-center font-mono font-black text-base outline-none ${
                            isScrapFounderActive
                              ? "border-amber-400/50 text-amber-200 focus:border-amber-300"
                              : "border-emerald-500/40 text-emerald-300 focus:border-emerald-400"
                          }`}
                        />
                        {scalePricePerKgInput !== "" && (
                          <button
                            type="button"
                            onClick={() => {
                              setScalePricePerKgInput("");
                              if (selectedScaleMaterial) {
                                if (isScrapFounderActive) {
                                  setScaleSellPricePerKgInput("");
                                  handleUpdateScrapPrices(
                                    selectedScaleMaterial.id,
                                    selectedScaleMaterial.buyPricePerKg,
                                    0
                                  );
                                } else {
                                  handleUpdateScrapPricePerKg(selectedScaleMaterial.id, 0);
                                }
                              }
                            }}
                            className="min-h-[44px] px-2.5 bg-slate-950 hover:bg-slate-800 border border-white/10 rounded-xl text-[10px] font-bold text-slate-300 cursor-pointer"
                          >
                            Zerar
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Preço de Revenda por kg direto na Balança Digital */}
                    <div className="p-2.5 bg-slate-900/90 border border-cyan-500/35 rounded-xl space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[11px] font-black uppercase text-cyan-300">
                          📈 Preço de Revenda (R$/{selectedScaleUnit}):
                        </label>
                        {(() => {
                          const sellParsed = parseFloat(scaleSellPricePerKgInput.replace(",", ".")) || 0;
                          const diff = sellParsed > 0 && scaleEffectivePricePerKg > 0 ? sellParsed - scaleEffectivePricePerKg : 0;
                          if (sellParsed > 0 && scaleEffectivePricePerKg > 0) {
                            return (
                              <span className={`text-[10.5px] font-mono font-black ${diff >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                                Lucro: {diff >= 0 ? "+" : ""}R$ {diff.toFixed(2).replace(".", ",")}/{selectedScaleUnit}
                              </span>
                            );
                          }
                          return (
                            <span className="text-[10px] font-bold text-slate-400">
                              Por quanto vou revender
                            </span>
                          );
                        })()}
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-black text-slate-400 shrink-0">R$</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={scaleSellPricePerKgInput}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setScaleSellPricePerKgInput(raw);
                            if (selectedScaleMaterial) {
                              const parsed = parseFloat(raw.replace(",", "."));
                              const cleanSell = raw.trim() === "" ? 0 : Number.isFinite(parsed) && parsed >= 0 ? parsed : selectedScaleMaterial.sellPricePerKg || 0;
                              markLocalYardMutation();
                              setOtherScrapMaterials((prev) =>
                                prev.map((m) => (m.id === selectedScaleMaterial.id ? { ...m, sellPricePerKg: cleanSell } : m))
                              );
                            }
                          }}
                          placeholder="Ex: 4,50 (opcional)"
                          className="flex-1 min-w-0 w-full min-h-[44px] bg-slate-950 border border-cyan-500/40 rounded-xl px-3 text-center text-cyan-200 font-mono font-black text-base outline-none focus:border-cyan-400"
                        />
                        {scaleSellPricePerKgInput !== "" && (
                          <button
                            type="button"
                            onClick={() => {
                              setScaleSellPricePerKgInput("");
                              if (selectedScaleMaterial) {
                                handleUpdateScrapPrices(selectedScaleMaterial.id, selectedScaleMaterial.buyPricePerKg, 0);
                              }
                            }}
                            className="min-h-[44px] px-2.5 bg-slate-950 hover:bg-slate-800 border border-white/10 rounded-xl text-[10px] font-bold text-slate-300 cursor-pointer"
                          >
                            Zerar
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Peso + Tara + Unidades */}
                  <div className="lg:col-span-7 space-y-2.5">
                    {/* Seletor de Modo da Tara: Manter Peso Editado vs Descontar Tara do Bruto */}
                    <div className="p-2.5 bg-slate-900/90 border border-white/10 rounded-xl space-y-1.5">
                      <span className="text-[10.5px] font-black uppercase text-slate-300 block">
                        Como a balança está mostrando o peso?
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setScaleSubtractTare(false)}
                          className={`min-h-[40px] px-3 py-1.5 rounded-xl text-[11px] font-black border text-left transition-all cursor-pointer touch-manipulation select-none active:scale-95 ${
                            !scaleSubtractTare
                              ? "bg-emerald-500/20 text-emerald-200 border-emerald-400"
                              : "bg-slate-950 text-slate-400 border-white/10 hover:text-white"
                          }`}
                        >
                          ✅ Peso Direto (manter o peso digitado)
                        </button>
                        <button
                          type="button"
                          onClick={() => setScaleSubtractTare(true)}
                          className={`min-h-[40px] px-3 py-1.5 rounded-xl text-[11px] font-black border text-left transition-all cursor-pointer touch-manipulation select-none active:scale-95 ${
                            scaleSubtractTare
                              ? "bg-amber-500/20 text-amber-200 border-amber-400"
                              : "bg-slate-950 text-slate-400 border-white/10 hover:text-white"
                          }`}
                        >
                          ➖ Descontar Tara (Visor − Tábua/Caixa)
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-cyan-300 block">
                        {scaleSubtractTare
                          ? `2. ${selectedScaleUnit === "L" ? "Volume c/ Galão/Balde" : "Peso no Visor c/ Saco/Tábua"} (${scaleUnitMode === "kg" ? selectedScaleUnit : selectedScaleUnit === "L" ? "ml" : "g"})`
                          : `2. ${selectedScaleUnit === "L" ? "Litros / Volume" : "Peso na Balança"} (${scaleUnitMode === "kg" ? selectedScaleUnit : selectedScaleUnit === "L" ? "ml" : "g"})`}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={scaleGrossInput}
                          onChange={(e) => setScaleGrossInput(e.target.value)}
                          placeholder={scaleUnitMode === "kg" ? (selectedScaleUnit === "L" ? "Ex: 2,500" : "Ex: 3.100") : selectedScaleUnit === "L" ? "Ex: 900" : "Ex: 850"}
                          className="flex-1 min-w-0 min-h-[48px] bg-slate-900 border-2 border-cyan-400/50 rounded-xl px-2 text-center text-white font-mono font-black text-lg outline-none focus:border-cyan-300"
                        />
                        <button
                          type="button"
                          onClick={handleToggleVoiceWeight}
                          className={`min-h-[48px] min-w-[46px] px-2.5 rounded-xl border flex items-center justify-center cursor-pointer touch-manipulation active:scale-95 ${
                            isVoiceListening
                              ? "bg-rose-500 text-white border-rose-400 animate-pulse"
                              : "bg-slate-900 hover:bg-slate-800 text-emerald-300 border-emerald-500/40"
                          }`}
                          title="Falar o peso da balança de gancho pelo microfone"
                        >
                          {isVoiceListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-black uppercase text-slate-300 block">
                        Tara: {selectedScaleUnit === "L" ? "Galão/Balde/Garrafa" : "Saco/Balde/Tábua"} ({scaleUnitMode === "kg" ? selectedScaleUnit : selectedScaleUnit === "L" ? "ml" : "g"})
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={scaleTareInput}
                        onChange={(e) => setScaleTareInput(e.target.value)}
                        placeholder="0 (opcional)"
                        className="w-full min-h-[48px] bg-slate-900 border border-white/15 rounded-xl px-3 text-center text-amber-200 font-mono font-black text-base outline-none focus:border-amber-400"
                      />
                      <div className="flex items-center gap-1 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            const tareKg = scaleTareKg;
                            try {
                              if (tareKg > 0) {
                                localStorage.setItem("pdv_dw_saved_scale_tare_kg_v1", String(Number(tareKg.toFixed(3))));
                              } else {
                                localStorage.removeItem("pdv_dw_saved_scale_tare_kg_v1");
                              }
                            } catch {}
                            setSavedFixedTareKg(tareKg);
                            if (showNotification) {
                              showNotification(
                                tareKg > 0
                                  ? `Tara da tábua/caixa (${formatWeightKgDetailed(tareKg)} ${selectedScaleUnit}) salva como padrão! 📌⚖️`
                                  : `Tara padrão limpa (0 ${selectedScaleUnit}). ⚖️`,
                                "info"
                              );
                            }
                          }}
                          className="flex-1 min-h-[34px] px-2 py-1 bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/35 rounded-lg text-[10px] font-black text-amber-200 cursor-pointer touch-manipulation select-none active:scale-95"
                          title="Salvar esse peso da tábua/caixa para já abrir preenchido"
                        >
                          📌 Fixar Tábua/Caixa
                        </button>
                        {(scaleTareInput !== "" || savedFixedTareKg > 0) && (
                          <button
                            type="button"
                            onClick={() => {
                              setScaleTareInput("");
                              setSavedFixedTareKg(0);
                              try {
                                localStorage.removeItem("pdv_dw_saved_scale_tare_kg_v1");
                              } catch {}
                            }}
                            className="min-h-[34px] px-2 py-1 bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-lg text-[10px] font-bold text-slate-300 cursor-pointer touch-manipulation select-none"
                          >
                            Zerar
                          </button>
                        )}
                      </div>
                    </div>

                    {selectedScaleMaterial?.trackUnits && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-black uppercase text-amber-300 block">
                          Qtd Aparelhos (un)
                        </label>
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={scaleUnitsInput}
                            onChange={(e) => setScaleUnitsInput(e.target.value.replace(/\D/g, ""))}
                            placeholder="Ex: 1"
                            className="w-full min-h-[48px] bg-slate-900 border border-amber-500/40 rounded-xl px-2 text-center text-white font-mono font-black text-base outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setScaleUnitsInput((prev) => String((parseInt(prev || "0", 10) || 0) + 1))}
                            className="min-h-[48px] px-3 bg-amber-500/20 hover:bg-amber-500 hover:text-slate-950 text-amber-300 font-black text-xs rounded-xl border border-amber-500/40 cursor-pointer touch-manipulation select-none active:scale-95"
                          >
                            +1
                          </button>
                        </div>
                      </div>
                    )}

                    <div
                      className={`p-2.5 bg-slate-900/90 border rounded-xl flex flex-col justify-center text-center ${
                        selectedScaleMaterial?.trackUnits ? "sm:col-span-3" : ""
                      } ${
                        scaleSubtractTare && scaleGrossKg > 0 && scaleTareKg > 0 && scaleGrossKg <= scaleTareKg
                          ? "border-amber-500/60 bg-amber-950/30"
                          : "border-emerald-500/30"
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase text-emerald-300">
                        {selectedScaleUnit === "L" ? "Volume Líquido Agora:" : "Peso Líquido Agora:"}
                      </span>
                      <strong className="text-lg font-mono font-black text-emerald-400">
                        {formatQuantityDetailed(scaleCurrentNetKg, selectedScaleUnit)}
                      </strong>
                      {scaleCurrentNetKg > 0 && (
                        <span className="text-[10px] text-slate-300 font-mono">
                          {Math.floor(scaleCurrentNetKg)} {selectedScaleUnit} e {Math.round((scaleCurrentNetKg - Math.floor(scaleCurrentNetKg)) * 1000)} {selectedScaleUnit === "L" ? "ml" : "g"}
                        </span>
                      )}
                      {scaleEffectivePricePerKg > 0 && (
                        <div className="mt-1.5 pt-1.5 border-t border-emerald-500/20">
                          <span className="text-[10px] font-black uppercase text-amber-300 block">
                            💰 Total a Pagar ({formatQuantityDetailed(scaleCombinedWeightKg, selectedScaleUnit)} × R$ {scaleEffectivePricePerKg.toFixed(2).replace(".", ",")}):
                          </span>
                          <strong className="text-base font-mono font-black text-amber-300">
                            R$ {scaleTotalPayable.toFixed(2).replace(".", ",")}
                          </strong>
                        </div>
                      )}
                      {!scaleSubtractTare && scaleTareKg > 0 && (
                        <span className="text-[10px] text-amber-200 font-mono mt-0.5">
                          Tara {formatQuantityDetailed(scaleTareKg, selectedScaleUnit)} (referência • não descontada)
                          {scaleCurrentNetKg > 0 ? ` • c/ tara: ${formatQuantityDetailed(scaleTareKg + scaleCurrentNetKg, selectedScaleUnit)}` : ""}
                        </span>
                      )}
                      {scaleSubtractTare && scaleTareKg > 0 && scaleGrossKg > scaleTareKg && (
                        <span className="text-[10px] text-cyan-300 font-mono mt-0.5">
                          {formatWeightKgDetailed(scaleGrossKg)} − {formatWeightKgDetailed(scaleTareKg)} = {formatQuantityDetailed(scaleCurrentNetKg, selectedScaleUnit)}
                        </span>
                      )}
                      {scaleSubtractTare && scaleGrossKg > 0 && scaleTareKg > 0 && scaleGrossKg <= scaleTareKg && (
                        <div className="mt-1.5 space-y-1 text-[10.5px] text-amber-200 leading-snug">
                          <span>
                            ⚠️ Visor ({formatQuantityDetailed(scaleGrossKg, selectedScaleUnit)}) menor que a Tara ({formatQuantityDetailed(scaleTareKg, selectedScaleUnit)}).
                          </span>
                          <button
                            type="button"
                            onClick={() => setScaleSubtractTare(false)}
                            className="w-full min-h-[32px] px-2 py-1 bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 rounded-lg text-[10px] font-black text-emerald-100 cursor-pointer touch-manipulation"
                          >
                            Manter {formatQuantityDetailed(scaleGrossKg, selectedScaleUnit)} (Direto)
                          </button>
                        </div>
                      )}
                    </div>
                    </div>
                  </div>
                </div>

                {/* Explicação prática da Tara + Dica para Balança de Gancho Digital & Vidro Temperado */}
                <div className="p-3 bg-amber-950/25 border border-amber-500/30 rounded-xl text-[11.5px] text-slate-200 space-y-1.5 leading-relaxed">
                  <div className="font-black text-amber-300 flex items-center gap-1.5">
                    <span>💡</span>
                    <span>Tara na Balança de Gancho Digital (Big Bag / Saco / Balde) &amp; Vidro:</span>
                  </div>
                  <p>
                    <strong className="text-white">O peso do saco, balde ou tábua vazia se chama TARA!</strong> Pendure o saco vazio na balança de gancho e aperte <strong>TARE</strong> nela para zerar (<span className="font-mono">0.00</span>), OU digite o peso do saco no campo <strong>Tara</strong> acima e ative <strong>➖ Descontar Tara</strong> para o app fazer <span className="font-mono text-emerald-300">Bruto − Tara = Líquido</span>.
                  </p>
                  <p className="text-amber-100/90">
                    🪝 <strong className="text-white">Dica de Portão (Balança de Gancho + Locutor):</strong> ao pendurar o saco e estabilizar o peso, aperte <strong>🎤 Falar Peso</strong> (ou digite) e toque em <strong>+ Somar no Recibo</strong>. O app fala automaticamente cada item e o total na sua caixa de som Bluetooth!
                  </p>
                  <details className="pt-1.5 border-t border-amber-500/20">
                    <summary className="cursor-pointer font-black text-cyan-300 hover:text-cyan-200 select-none">
                      📊 Ver Peso Médio no Ferro Velho (Fogão, Geladeira, Armário de Ferro)
                    </summary>
                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                      <div className="p-2 rounded-lg bg-slate-950/75 border border-white/10">
                        <strong className="text-white block">🔥 Fogão</strong>
                        <span className="text-slate-300 block">• 4 bocas: <strong>22 a 32 kg</strong></span>
                        <span className="text-slate-300 block">• 5/6 bocas: <strong>35 a 50 kg</strong></span>
                        <span className="text-slate-400 block">• Industrial: 45 a 90 kg</span>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950/75 border border-white/10">
                        <strong className="text-white block">❄️ Geladeira</strong>
                        <span className="text-slate-300 block">• Frigobar: <strong>20 a 32 kg</strong></span>
                        <span className="text-slate-300 block">• 1 porta peq.: <strong>35 a 50 kg</strong></span>
                        <span className="text-slate-400 block">• Duplex média: 55 a 80 kg</span>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950/75 border border-white/10">
                        <strong className="text-white block">🗄️ Armário de Ferro</strong>
                        <span className="text-slate-300 block">• Estante aço: <strong>12 a 20 kg</strong></span>
                        <span className="text-slate-300 block">• Médio 2 pts: <strong>22 a 35 kg</strong></span>
                        <span className="text-slate-400 block">• Alto / Arquivo: 35 a 65 kg</span>
                      </div>
                    </div>
                  </details>
                </div>

                {/* Lista Acumulada de Múltiplas Sacolas/Caixas + Botão Lançar */}
                {scaleQueueReadings.length > 0 && (
                  <div className="p-3 bg-slate-900/90 border border-cyan-500/30 rounded-xl space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-black text-cyan-300">
                        🧺 Medições Acumuladas ({scaleQueueReadings.length}): Total {formatQuantityDetailed(scaleQueueTotalNetKg, selectedScaleUnit)} líquido
                      </span>
                      <button
                        type="button"
                        onClick={() => setScaleQueueReadings([])}
                        className="text-rose-300 hover:text-rose-200 font-bold text-xs cursor-pointer"
                      >
                        Limpar Lista
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {scaleQueueReadings.map((r) => (
                        <span
                          key={r.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-950 border border-cyan-500/30 rounded-lg text-[11px] font-mono text-white"
                        >
                          <span>
                            {r.label}: <strong className="text-emerald-300">{formatQuantityDetailed(r.netKg, selectedScaleUnit)}</strong>
                            {r.tareKg > 0 ? ` (tara -${formatWeightKgDetailed(r.tareKg)})` : ""}
                          </span>
                          <button
                            type="button"
                            onClick={() => setScaleQueueReadings((prev) => prev.filter((item) => item.id !== r.id))}
                            className="text-rose-400 hover:text-rose-200 cursor-pointer"
                            title="Remover esta pesada"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Seletor de Colaborador (Com Nome, Sem Nome ou Digitar na Hora) + Forma de Pagamento */}
                <div className="p-3 bg-slate-900/90 border border-emerald-500/30 rounded-xl space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
                    <div className="flex-1 min-w-0 max-w-full space-y-1.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <label className="text-[10.5px] font-black uppercase text-emerald-300">
                          👤 Nome no Recibo / Receber Pagamento:
                        </label>
                        <div className="flex items-center gap-1 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              setScrapCollabMode("cadastrado");
                              if (activeCollab?.isFounder && firstNonFounderCollab && !firstNonFounderCollab.isFounder) {
                                setSelectedCollabId(firstNonFounderCollab.id);
                              }
                            }}
                            className={`min-h-[30px] px-2 rounded-lg text-[10px] font-black border cursor-pointer touch-manipulation ${
                              scrapCollabMode === "cadastrado" && !activeCollab?.isFounder
                                ? "bg-emerald-500 text-slate-950 border-emerald-400"
                                : "bg-slate-950 text-slate-300 border-white/10"
                            }`}
                          >
                            👤 Colaborador
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setScrapCollabMode("sem_nome");
                              if (scaleSettlementMode === "caderninho") setScaleSettlementMode("pago_dinheiro");
                            }}
                            className={`min-h-[30px] px-2 rounded-lg text-[10px] font-black border cursor-pointer touch-manipulation ${
                              scrapCollabMode === "sem_nome"
                                ? "bg-cyan-500 text-slate-950 border-cyan-400"
                                : "bg-slate-950 text-slate-300 border-white/10"
                            }`}
                          >
                            🪪 Sem Nome
                          </button>
                          <button
                            type="button"
                            onClick={() => setScrapCollabMode("nome_avulso")}
                            className={`min-h-[30px] px-2 rounded-lg text-[10px] font-black border cursor-pointer touch-manipulation ${
                              scrapCollabMode === "nome_avulso"
                                ? "bg-amber-400 text-slate-950 border-amber-300"
                                : "bg-slate-950 text-slate-300 border-white/10"
                            }`}
                          >
                            ✍️ Digitar Nome
                          </button>
                          {founderCollab && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCollabId(founderCollab.id);
                                setScrapCollabMode("cadastrado");
                              }}
                              className={`min-h-[30px] px-2 rounded-lg text-[10px] font-black border cursor-pointer touch-manipulation ${
                                isScrapFounderActive
                                  ? "bg-amber-400 text-slate-950 border-amber-300 shadow-sm shadow-amber-400/30"
                                  : "bg-amber-950/50 text-amber-200 border-amber-500/35 hover:border-amber-400"
                              }`}
                            >
                              👑 Minha Coleta (100%)
                            </button>
                          )}
                        </div>
                      </div>

                      {scrapCollabMode === "cadastrado" && !isScrapFounderActive && (
                        <div className="flex items-center gap-2 min-w-0 max-w-full">
                          <select
                            value={activeCollab?.id || selectedCollabId}
                            onChange={(e) => {
                              const v = e.target.value;
                              if (v === "__sem_nome__") {
                                setScrapCollabMode("sem_nome");
                                if (scaleSettlementMode === "caderninho") setScaleSettlementMode("pago_dinheiro");
                              } else if (v === "__digitar_nome__") {
                                setScrapCollabMode("nome_avulso");
                              } else {
                                setSelectedCollabId(v);
                              }
                            }}
                            className="flex-1 min-w-0 w-full max-w-full truncate min-h-[44px] bg-slate-950 border border-emerald-500/35 rounded-xl px-3 text-white font-bold text-xs sm:text-sm outline-none"
                          >
                            <option value="__sem_nome__">🪪 Sem Nome no Recibo (Avulso / Direto)</option>
                            <option value="__digitar_nome__">✍️ Digitar Outro Nome na Hora...</option>
                            {collaborators
                              .filter((c) => !c.isFounder)
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  👤 {c.name}
                                  {c.balancePending > 0 ? ` (Devo R$ ${c.balancePending.toFixed(2)})` : ""}
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setShowAddCollabModal(true)}
                            className="min-h-[44px] px-3 bg-emerald-600/20 hover:bg-emerald-600 hover:text-slate-950 text-emerald-300 font-black text-xs rounded-xl border border-emerald-500/40 flex items-center gap-1 cursor-pointer touch-manipulation select-none shrink-0"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>+ Novo</span>
                          </button>
                        </div>
                      )}

                      {isScrapFounderActive && (
                        <div className="p-2.5 bg-amber-950/50 border-2 border-amber-400/60 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <span className="text-amber-100 font-bold">
                            ⚠️ <strong className="text-amber-300">MODO COLETA PRÓPRIA (100% REVENDA)</strong> — Usando seus preços de revenda (100%). Não use para compras de terceiros!
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setScrapCollabMode("sem_nome");
                              if (firstNonFounderCollab && !firstNonFounderCollab.isFounder) {
                                setSelectedCollabId(firstNonFounderCollab.id);
                              }
                            }}
                            className="min-h-[34px] px-2.5 py-1 bg-slate-950 hover:bg-cyan-500 hover:text-slate-950 text-cyan-300 font-black text-[10.5px] rounded-lg border border-cyan-500/40 shrink-0 cursor-pointer"
                          >
                            Trocar p/ Reciclador
                          </button>
                        </div>
                      )}

                      {scrapCollabMode === "sem_nome" && (
                        <div className="p-2.5 bg-slate-950 border border-cyan-500/35 rounded-xl flex items-center justify-between gap-2 text-xs">
                          <span className="text-cyan-200 font-bold">
                            🪪 Recibo sairá como <strong className="text-white">Reciclador Avulso (Sem Nome)</strong> — Pagamento Direto.
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setScrapCollabMode("cadastrado");
                              if (activeCollab?.isFounder && firstNonFounderCollab && !firstNonFounderCollab.isFounder) {
                                setSelectedCollabId(firstNonFounderCollab.id);
                              }
                            }}
                            className="text-[10.5px] font-black text-emerald-300 underline shrink-0 cursor-pointer"
                          >
                            Escolher Colaborador
                          </button>
                        </div>
                      )}

                      {scrapCollabMode === "nome_avulso" && (
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="text"
                            value={scrapCustomCollabName}
                            onChange={(e) => setScrapCustomCollabName(e.target.value)}
                            placeholder="Digite o nome no recibo (ou deixe vazio p/ Sem Nome)"
                            className="flex-1 min-w-0 w-full min-h-[44px] bg-slate-950 border border-amber-400/50 rounded-xl px-3 text-white font-bold text-xs sm:text-sm outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setScrapCollabMode("cadastrado");
                              if (activeCollab?.isFounder && firstNonFounderCollab && !firstNonFounderCollab.isFounder) {
                                setSelectedCollabId(firstNonFounderCollab.id);
                              }
                            }}
                            className="min-h-[44px] px-3 bg-slate-950 border border-white/15 text-slate-300 font-bold text-xs rounded-xl cursor-pointer shrink-0"
                          >
                            Lista
                          </button>
                        </div>
                      )}
                    </div>

                    {scaleCombinedWeightKg > 0 && scaleEffectivePricePerKg > 0 && (
                      <div className="px-3.5 py-2 bg-slate-950 border border-amber-500/35 rounded-xl text-right shrink-0 space-y-1">
                        <span className="text-[10px] font-bold uppercase text-amber-300 block">
                          {isScrapFounderActive ? "Meu Total 100% (Revenda):" : "Total Só Este Item:"}
                        </span>
                        <strong className="text-lg font-mono font-black text-amber-300 block">
                          R$ {scaleTotalPayable.toFixed(2).replace(".", ",")}
                        </strong>
                        {!isScrapFounderActive &&
                          selectedScaleMaterial &&
                          Math.ceil(scaleTotalPayable) - scaleTotalPayable > 0.009 && (
                            <button
                              type="button"
                              onClick={() => {
                                const targetCeil = Math.ceil(scaleTotalPayable);
                                const roundDiff = roundCurrencyBrl(targetCeil - scaleTotalPayable);
                                handleAddItemToScrapBasket({
                                  material: selectedScaleMaterial,
                                  weightKg: scaleCombinedWeightKg,
                                  units: Math.max(0, parseInt(scaleUnitsInput || "0", 10) || 0),
                                  pricePerKg: scaleEffectivePricePerKg,
                                  addToStock: true
                                });
                                setScrapBasketBonusInput(roundDiff.toFixed(2).replace(".", ","));
                                setScrapBasketBonusReason(`Arredondamento p/ R$ ${targetCeil},00`);
                                setScaleGrossInput("");
                                setScaleUnitsInput("");
                                setScaleQueueReadings([]);
                                setTimeout(() => {
                                  scrapBasketPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                                }, 80);
                              }}
                              className="min-h-[28px] px-2 py-0.5 bg-emerald-500/20 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 font-black text-[10px] rounded-lg border border-emerald-500/40 cursor-pointer"
                              title="Jogar para o recibo já arredondado para facilitar o troco em dinheiro"
                            >
                              🪙 Arredondar p/ R$ {Math.ceil(scaleTotalPayable)},00
                            </button>
                          )}
                      </div>
                    )}
                  </div>

                  {!isScrapFounderActive && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                        {(
                          [
                            { id: "pago_dinheiro", label: "💵 Direto Dinheiro" },
                            { id: "pago_pix", label: "📱 Direto Pix" },
                            { id: "parcial", label: "💸 Entrada + Restante" },
                            { id: "caderninho", label: "📓 Caderninho" },
                            { id: "so_estoque", label: "📦 Só Estoque" }
                          ] as const
                        ).map((opt) => {
                          const disabledCaderninho = opt.id === "caderninho" && scrapCollabMode === "sem_nome";
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={disabledCaderninho}
                              onClick={() => setScaleSettlementMode(opt.id)}
                              className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-[11px] font-black border transition-all touch-manipulation select-none active:scale-95 ${
                                disabledCaderninho
                                  ? "bg-slate-950/50 text-slate-600 border-white/5 cursor-not-allowed"
                                  : scaleSettlementMode === opt.id
                                  ? opt.id === "caderninho"
                                    ? "bg-amber-500 text-slate-950 border-amber-400 cursor-pointer"
                                    : opt.id === "parcial"
                                    ? "bg-violet-400 text-slate-950 border-violet-300 cursor-pointer"
                                    : opt.id === "so_estoque"
                                    ? "bg-cyan-500 text-slate-950 border-cyan-400 cursor-pointer"
                                    : "bg-emerald-500 text-slate-950 border-emerald-400 cursor-pointer"
                                  : "bg-slate-950 text-slate-300 border-white/10 hover:text-white cursor-pointer"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      {scaleSettlementMode === "parcial" && (() => {
                        const refTotal = roundCurrencyBrl(
                          scrapBasket.length > 0 ? scrapBasketStats.netPayable : scaleTotalPayable
                        );
                        const paidNowParsed = parseBrlDecimalInput(scrapPartialPaidInput);
                        const paidClamped = refTotal > 0 ? Math.min(refTotal, paidNowParsed) : paidNowParsed;
                        const remainingCalc = Math.max(0, roundCurrencyBrl(refTotal - paidClamped));
                        return (
                          <div className="p-3 bg-violet-950/35 border border-violet-400/50 rounded-2xl space-y-2.5 text-xs">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[10.5px] font-black uppercase text-violet-200">
                                🧮 Pagamento Parcial (Entrada Agora + Restante Combinado)
                              </span>
                              {scrapCollabMode === "sem_nome" && (
                                <span className="text-[10px] font-black text-amber-300 bg-amber-950/60 px-2 py-0.5 rounded-lg border border-amber-500/40">
                                  ⚠️ Escolha um colaborador ou digite o nome para salvar o restante!
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                              <div className="sm:col-span-5 space-y-1">
                                <label className="text-[10px] font-black uppercase text-emerald-300 block">
                                  Quanto está pagando agora (R$):
                                </label>
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={scrapPartialPaidInput}
                                    onChange={(e) => setScrapPartialPaidInput(e.target.value)}
                                    placeholder="Ex: 6,00"
                                    className="flex-1 min-w-0 w-full min-h-[42px] bg-slate-950 border border-emerald-500/50 rounded-xl px-2.5 text-center text-white font-mono font-black text-base outline-none"
                                  />
                                  {refTotal > 0 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setScrapPartialPaidInput(roundCurrencyBrl(refTotal / 2).toFixed(2).replace(".", ","))
                                      }
                                      className="min-h-[42px] px-2.5 bg-slate-950 hover:bg-violet-400 hover:text-slate-950 text-violet-200 font-black text-[10px] rounded-xl border border-violet-400/40 cursor-pointer shrink-0"
                                    >
                                      50% Metade
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="sm:col-span-3 space-y-1">
                                <span className="text-[10px] font-black uppercase text-slate-300 block">Meio Pago Agora:</span>
                                <div className="grid grid-cols-2 gap-1">
                                  {(
                                    [
                                      { id: "dinheiro", label: "💵 Dinheiro" },
                                      { id: "pix", label: "📱 Pix" }
                                    ] as const
                                  ).map((pm) => (
                                    <button
                                      key={pm.id}
                                      type="button"
                                      onClick={() => setScrapPartialNowMethod(pm.id)}
                                      className={`min-h-[42px] px-1.5 rounded-xl text-[10.5px] font-black border cursor-pointer ${
                                        scrapPartialNowMethod === pm.id
                                          ? "bg-emerald-500 text-slate-950 border-emerald-400"
                                          : "bg-slate-950 text-slate-300 border-white/10"
                                      }`}
                                    >
                                      {pm.label}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="sm:col-span-4 p-2 bg-slate-950 rounded-xl border border-white/10 space-y-0.5 font-mono">
                                <div className="flex justify-between text-[10px] text-slate-400">
                                  <span>Total:</span>
                                  <span>R$ {refTotal.toFixed(2).replace(".", ",")}</span>
                                </div>
                                <div className="flex justify-between text-[10px] text-emerald-300 font-bold">
                                  <span>Pago Agora:</span>
                                  <span>R$ {paidClamped.toFixed(2).replace(".", ",")}</span>
                                </div>
                                <div className="flex justify-between text-xs text-amber-300 font-black border-t border-white/10 pt-0.5">
                                  <span>Falta Pagar:</span>
                                  <span>R$ {remainingCalc.toFixed(2).replace(".", ",")}</span>
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div className="space-y-1">
                                <span className="text-[10px] font-black uppercase text-cyan-300 block">
                                  Como vai pagar o restante (sai na notinha):
                                </span>
                                <div className="flex flex-wrap gap-1">
                                  {(
                                    [
                                      { id: "pix_ou_dinheiro", label: "📱/💵 Pix ou Dinheiro" },
                                      { id: "pix", label: "📱 Só Pix" },
                                      { id: "dinheiro", label: "💵 Só Dinheiro" },
                                      { id: "bolsa_familia", label: "📅 Bolsa Família" }
                                    ] as const
                                  ).map((rm) => (
                                    <button
                                      key={rm.id}
                                      type="button"
                                      onClick={() => setScrapPartialRemainingPref(rm.id)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-black border cursor-pointer ${
                                        scrapPartialRemainingPref === rm.id
                                          ? "bg-cyan-400 text-slate-950 border-cyan-300"
                                          : "bg-slate-950 text-slate-300 border-white/10"
                                      }`}
                                    >
                                      {rm.label}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="space-y-1">
                                <span className="text-[10px] font-black uppercase text-amber-300 block">
                                  Data Prevista (Opcional — sai na notinha):
                                </span>
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <input
                                    type="text"
                                    value={scrapPartialDueDate}
                                    onChange={(e) => setScrapPartialDueDate(e.target.value)}
                                    placeholder="Ex: Amanhã ou 30/11/2026"
                                    className="flex-1 min-w-0 w-full min-h-[36px] bg-slate-950 border border-amber-500/40 rounded-lg px-2 text-xs text-white font-bold outline-none"
                                  />
                                  <input
                                    type="date"
                                    onChange={(e) => {
                                      if (e.target.value) setScrapPartialDueDate(formatDateIsoToBr(e.target.value));
                                    }}
                                    className="min-h-[36px] bg-slate-950 border border-white/15 rounded-lg px-1.5 text-[11px] text-amber-200 font-mono outline-none cursor-pointer"
                                  />
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {[
                                    { label: "Hoje", val: getRelativeBrDateLabel(0) },
                                    { label: "Amanhã", val: getRelativeBrDateLabel(1) },
                                    { label: "Próx. Semana", val: getRelativeBrDateLabel(7) },
                                    { label: "Dia 30 / NIS 9", val: "Dia 30 / NIS 9 (Bolsa Família)" }
                                  ].map((d) => (
                                    <button
                                      key={d.label}
                                      type="button"
                                      onClick={() => setScrapPartialDueDate(d.val)}
                                      className="px-1.5 py-0.5 bg-slate-950 hover:bg-amber-400 hover:text-slate-950 text-slate-300 border border-white/10 rounded text-[9.5px] font-bold cursor-pointer"
                                    >
                                      {d.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>

                {/* Botões da Balança: (1) Mesma sacola, (2) Somar na Lista de Vários Materiais do Dia, (3) Fechar só este item */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleAddReadingToScaleQueue}
                    className="min-h-[48px] px-3 py-2.5 bg-slate-900 hover:bg-slate-800 text-cyan-200 font-black text-xs uppercase rounded-xl border border-cyan-500/40 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95"
                  >
                    <Plus className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>+ Sacola Mesmo Material</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!selectedScaleMaterial) return;
                      if (scaleCombinedWeightKg <= 0) {
                        if (showNotification) showNotification("Digite o peso da balança antes de somar na lista do recibo.", "warning");
                        return;
                      }
                      handleAddItemToScrapBasket({
                        material: selectedScaleMaterial,
                        weightKg: scaleCombinedWeightKg,
                        units: Math.max(0, parseInt(scaleUnitsInput || "0", 10) || 0),
                        pricePerKg: scaleEffectivePricePerKg,
                        addToStock: true
                      });
                      setScaleGrossInput("");
                      setScaleUnitsInput("");
                      setScaleQueueReadings([]);
                    }}
                    className="min-h-[48px] px-3 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase rounded-xl shadow-md shadow-amber-400/20 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95"
                  >
                    <ShoppingCart className="w-4 h-4 shrink-0" />
                    <span>🧺 + Somar no Recibo (PET + Lata...)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCommitDigitalScaleToStock}
                    className="min-h-[50px] px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-black text-xs uppercase rounded-xl shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95"
                  >
                    <Check className="w-4 h-4 shrink-0" />
                    <span>
                      {isScrapFounderActive
                        ? scaleTotalPayable > 0
                          ? `Minha Coleta 100% (R$ ${scaleTotalPayable.toFixed(2).replace(".", ",")})`
                          : `Minha Coleta (${formatQuantityDetailed(scaleCombinedWeightKg, selectedScaleUnit)})`
                        : scaleTotalPayable > 0 && scaleSettlementMode !== "so_estoque"
                        ? scaleSettlementMode === "caderninho"
                          ? `Anotar Só Este (R$ ${scaleTotalPayable.toFixed(2).replace(".", ",")})`
                          : scaleSettlementMode === "parcial"
                          ? `Entrada + Restante (R$ ${scaleTotalPayable.toFixed(2).replace(".", ",")})`
                          : `Pagar Só Este (R$ ${scaleTotalPayable.toFixed(2).replace(".", ",")})`
                        : `Lançar Só Este (${formatQuantityDetailed(scaleCombinedWeightKg, selectedScaleUnit)})`}
                    </span>
                  </button>
                </div>
              </div>

              {/* ========================================================= */}
              {/* RECIBO ÚNICO MULTI-MATERIAIS DO DIA (SOMAR PET + PLÁSTICO + LATINHA + DESCONTO/ACRÉSCIMO) */}
              {/* ========================================================= */}
              <div
                ref={scrapBasketPanelRef}
                className={`p-4 sm:p-5 rounded-2xl border-2 space-y-4 transition-all ${
                  scrapBasket.length > 0
                    ? "bg-gradient-to-br from-emerald-950/50 via-slate-950 to-amber-950/30 border-amber-400/60 shadow-xl"
                    : "bg-slate-950/80 border-white/10"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <span className="text-[10px] font-black uppercase text-amber-300 tracking-wider block">
                      🧾 Somar Todas as Reciclagens do Dia em 1 Recibo Só
                    </span>
                    <h4 className="text-base font-black text-white flex items-center gap-2 mt-0.5">
                      <span>🧺 Recibo Único Multi-Materiais ({scrapBasket.length} {scrapBasket.length === 1 ? "item" : "itens"})</span>
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Junte PET + Plástico Duro + Latinha + Ferro tudo na mesma soma, com os valores que você definir por material!
                    </p>
                  </div>

                  {scrapBasket.length > 0 && (
                    <div className="flex items-center gap-2 flex-wrap self-start sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setScrapBasket((prev) =>
                            prev.map((item) => {
                              const mat = otherScrapMaterials.find((m) => m.id === item.materialId);
                              if (!mat) return item;
                              const nextPrice = isScrapFounderActive
                                ? (mat.sellPricePerKg || 0) > 0
                                  ? mat.sellPricePerKg || 0
                                  : item.pricePerKg
                                : mat.buyPricePerKg > 0
                                ? mat.buyPricePerKg
                                : item.pricePerKg;
                              return { ...item, pricePerKg: nextPrice };
                            })
                          );
                          setScrapBasketPriceDrafts({});
                          if (showNotification) {
                            showNotification(
                              isScrapFounderActive
                                ? "Preços da soma atualizados para seus valores 100% Revenda! 👑"
                                : "Preços da soma atualizados para os valores de Compra (Colaborador)! 👤",
                              "success"
                            );
                          }
                        }}
                        className={`min-h-[38px] px-3 font-black text-xs rounded-xl border cursor-pointer ${
                          isScrapFounderActive
                            ? "bg-amber-400/20 hover:bg-amber-400 hover:text-slate-950 text-amber-200 border-amber-400/50"
                            : "bg-cyan-500/15 hover:bg-cyan-500 hover:text-slate-950 text-cyan-200 border-cyan-500/40"
                        }`}
                      >
                        {isScrapFounderActive ? "👑 Aplicar Preços 100% Revenda" : "👤 Aplicar Preços Compra"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setScrapBasket([])}
                        className="min-h-[38px] px-3 bg-rose-950/60 hover:bg-rose-900 text-rose-200 font-bold text-xs rounded-xl border border-rose-500/30 cursor-pointer"
                      >
                        Limpar Lista
                      </button>
                    </div>
                  )}
                </div>

                {/* Adicionar material direto aqui dentro do Recibo Único */}
                <div className="p-3 bg-slate-900/90 border border-white/10 rounded-xl space-y-2">
                  <span className="text-[10.5px] font-black uppercase text-cyan-300 block">
                    {isScrapFounderActive
                      ? "👑 + Adicionar Material na Soma (Usando Preço 100% Revenda):"
                      : "+ Adicionar Material na Soma do Recibo (Digite Peso & Preço p/ Colaborador):"}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <select
                      value={scrapBasketQuickMatId}
                      onChange={(e) => setScrapBasketQuickMatId(e.target.value)}
                      className="sm:col-span-5 min-h-[44px] bg-slate-950 border border-white/15 rounded-xl px-2.5 text-white font-bold text-xs outline-none"
                    >
                      {otherScrapMaterials.map((m) => {
                        const shownRate = isScrapFounderActive
                          ? (m.sellPricePerKg || 0) > 0
                            ? m.sellPricePerKg || 0
                            : m.buyPricePerKg
                          : m.buyPricePerKg;
                        const mUnit = resolveScrapMaterialUnit(m);
                        return (
                          <option key={m.id} value={m.id}>
                            {m.emoji} {m.name} {shownRate > 0 ? `(R$ ${shownRate.toFixed(2).replace(".", ",")}/${mUnit})` : ""}
                          </option>
                        );
                      })}
                    </select>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={scrapBasketQuickKg}
                      onChange={(e) => setScrapBasketQuickKg(e.target.value)}
                      placeholder={
                        resolveScrapMaterialUnit(otherScrapMaterials.find((x) => x.id === scrapBasketQuickMatId)) === "L"
                          ? "Litros (ex: 2,500)"
                          : "Peso kg (ex: 4,800)"
                      }
                      className="sm:col-span-3 min-h-[44px] bg-slate-950 border border-cyan-500/40 rounded-xl px-2 text-center text-white font-mono font-black text-sm outline-none"
                    />
                    <input
                      type="text"
                      inputMode="decimal"
                      value={scrapBasketQuickPrice}
                      onChange={(e) => setScrapBasketQuickPrice(e.target.value)}
                      placeholder={
                        resolveScrapMaterialUnit(otherScrapMaterials.find((x) => x.id === scrapBasketQuickMatId)) === "L"
                          ? "R$/L (ex: 3,00)"
                          : "R$/kg (ex: 3,00)"
                      }
                      className="sm:col-span-2 min-h-[44px] bg-slate-950 border border-amber-500/40 rounded-xl px-2 text-center text-amber-200 font-mono font-black text-sm outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const m = otherScrapMaterials.find((x) => x.id === scrapBasketQuickMatId);
                        if (!m) return;
                        const w = Math.max(0, parseFloat(scrapBasketQuickKg.replace(",", ".")) || 0);
                        const p = Math.max(0, parseFloat(scrapBasketQuickPrice.replace(",", ".")) || 0);
                        if (w <= 0) {
                          if (showNotification) showNotification("Digite o peso (kg) para adicionar na lista.", "warning");
                          return;
                        }
                        handleAddItemToScrapBasket({
                          material: m,
                          weightKg: w,
                          units: 0,
                          pricePerKg: p,
                          addToStock: true
                        });
                        setScrapBasketQuickKg("");
                      }}
                      className="sm:col-span-2 min-h-[44px] px-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase rounded-xl cursor-pointer touch-manipulation select-none active:scale-95"
                    >
                      + Somar
                    </button>
                  </div>
                </div>

                {/* Lista de materiais somados com edição inline de Peso e Preço */}
                {scrapBasket.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="space-y-2">
                      {scrapBasket.map((item, idx) => {
                        const rowTotal = computeScrapLineTotal(item.weightKg, item.pricePerKg);
                        const bUnit = item.unitLabel || resolveScrapMaterialUnit({ id: item.materialId, name: item.materialName });
                        return (
                          <div
                            key={item.id}
                            className="p-3 bg-slate-900 border border-amber-500/25 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-xl">{item.emoji}</span>
                              <div className="min-w-0">
                                <div className="text-xs font-black text-white truncate">
                                  {idx + 1}. {item.materialName}
                                </div>
                                <div className="text-[10.5px] text-slate-400 font-mono">
                                  {formatQuantityDetailed(item.weightKg, bUnit)} × R$ {item.pricePerKg.toFixed(2).replace(".", ",")} ={" "}
                                  <strong className="text-emerald-300">R$ {rowTotal.toFixed(2).replace(".", ",")}</strong>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              <div className="flex items-center gap-1">
                                <span className="text-[10px] text-slate-400 font-bold">{bUnit}:</span>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={
                                    scrapBasketWeightDrafts[item.id] !== undefined
                                      ? scrapBasketWeightDrafts[item.id]
                                      : String(item.weightKg)
                                  }
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    setScrapBasketWeightDrafts((prev) => ({ ...prev, [item.id]: raw }));
                                    const parsed = parseFloat(raw.replace(",", "."));
                                    if (Number.isFinite(parsed) && parsed >= 0) {
                                      setScrapBasket((prev) =>
                                        prev.map((x) => (x.id === item.id ? { ...x, weightKg: parsed } : x))
                                      );
                                    }
                                  }}
                                  onBlur={() => {
                                    setScrapBasketWeightDrafts((prev) => {
                                      const next = { ...prev };
                                      delete next[item.id];
                                      return next;
                                    });
                                  }}
                                  className="w-20 min-h-[38px] bg-slate-950 border border-cyan-500/40 rounded-lg px-1.5 text-center text-white font-mono font-black text-xs outline-none"
                                />
                              </div>

                              <div className="flex items-center gap-1">
                                <span className="text-[10px] text-slate-400 font-bold">R$/{bUnit}:</span>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={
                                    scrapBasketPriceDrafts[item.id] !== undefined
                                      ? scrapBasketPriceDrafts[item.id]
                                      : String(item.pricePerKg)
                                  }
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    setScrapBasketPriceDrafts((prev) => ({ ...prev, [item.id]: raw }));
                                    const parsed = parseFloat(raw.replace(",", "."));
                                    if (Number.isFinite(parsed) && parsed >= 0) {
                                      setScrapBasket((prev) =>
                                        prev.map((x) => (x.id === item.id ? { ...x, pricePerKg: parsed } : x))
                                      );
                                    }
                                  }}
                                  onBlur={() => {
                                    setScrapBasketPriceDrafts((prev) => {
                                      const next = { ...prev };
                                      delete next[item.id];
                                      return next;
                                    });
                                  }}
                                  className="w-20 min-h-[38px] bg-slate-950 border border-amber-500/40 rounded-lg px-1.5 text-center text-amber-200 font-mono font-black text-xs outline-none"
                                />
                              </div>

                              <span className="px-2 py-1 bg-emerald-500/15 border border-emerald-500/30 rounded-lg text-emerald-300 font-mono font-black text-xs">
                                R$ {rowTotal.toFixed(2).replace(".", ",")}
                              </span>

                              <button
                                type="button"
                                onClick={() => setScrapBasket((prev) => prev.filter((x) => x.id !== item.id))}
                                className="min-h-[38px] min-w-[38px] flex items-center justify-center bg-slate-950 hover:bg-rose-950 text-rose-300 rounded-lg border border-rose-500/25 cursor-pointer"
                                title="Remover item"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Descontos (Dívida / Vale) e Acréscimos (+ Bônus / Extra) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <div className="p-2.5 bg-slate-900 border border-emerald-500/30 rounded-xl space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5 flex-wrap">
                          <label className="text-[10.5px] font-black uppercase text-emerald-300 block">
                            ➕ Acréscimo / Crédito (+ R$):
                          </label>
                          {(() => {
                            const baseBeforeBonus = Math.max(
                              0,
                              roundCurrencyBrl(scrapBasketStats.subtotal - scrapBasketStats.discount)
                            );
                            const nextInt = Math.ceil(baseBeforeBonus);
                            const diff = roundCurrencyBrl(nextInt - baseBeforeBonus);
                            if (baseBeforeBonus <= 0 || diff <= 0.009) return null;
                            return (
                              <button
                                type="button"
                                onClick={() => {
                                  setScrapBasketBonusInput(diff.toFixed(2).replace(".", ","));
                                  if (!scrapBasketBonusReason.trim()) {
                                    setScrapBasketBonusReason(`Arredondamento p/ R$ ${nextInt},00`);
                                  }
                                }}
                                className="px-2 py-0.5 bg-emerald-500/20 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 font-black text-[10px] rounded-lg border border-emerald-500/40 cursor-pointer"
                              >
                                🪙 Arredondar p/ R$ {nextInt},00 (+{diff.toFixed(2).replace(".", ",")})
                              </button>
                            );
                          })()}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={scrapBasketBonusInput}
                            onChange={(e) => setScrapBasketBonusInput(e.target.value)}
                            placeholder="0,00"
                            className="w-24 min-h-[40px] bg-slate-950 border border-emerald-500/40 rounded-lg px-2 text-center text-emerald-300 font-mono font-black text-sm outline-none"
                          />
                          <input
                            type="text"
                            value={scrapBasketBonusReason}
                            onChange={(e) => setScrapBasketBonusReason(e.target.value)}
                            placeholder="Motivo (ex: Arredondamento / Extra)"
                            className="flex-1 min-h-[40px] bg-slate-950 border border-white/10 rounded-lg px-2.5 text-xs text-white outline-none"
                          />
                        </div>
                      </div>

                      <div className="p-2.5 bg-slate-900 border border-rose-500/30 rounded-xl space-y-1.5">
                        <label className="text-[10.5px] font-black uppercase text-rose-300 block">
                          ➖ Desconto / Dívida do Reciclador (− R$):
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={scrapBasketDiscountInput}
                            onChange={(e) => setScrapBasketDiscountInput(e.target.value)}
                            placeholder="0,00"
                            className="w-24 min-h-[40px] bg-slate-950 border border-rose-500/40 rounded-lg px-2 text-center text-rose-300 font-mono font-black text-sm outline-none"
                          />
                          <input
                            type="text"
                            value={scrapBasketDiscountReason}
                            onChange={(e) => setScrapBasketDiscountReason(e.target.value)}
                            placeholder="Motivo (ex: Estava devendo / Vale)"
                            className="flex-1 min-h-[40px] bg-slate-950 border border-white/10 rounded-lg px-2.5 text-xs text-white outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Resumo Matemático Completo + Fechar Recibo Único */}
                    <div className="p-3.5 bg-slate-900 border border-amber-400/40 rounded-xl space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                        {(scrapBasketStats.totalWeightKg > 0 || scrapBasketStats.totalLiters === 0) && (
                          <span>
                            Peso Total: <strong className="text-cyan-300 font-mono">{formatWeightKgDetailed(scrapBasketStats.totalWeightKg)} kg</strong>
                          </span>
                        )}
                        {scrapBasketStats.totalLiters > 0 && (
                          <span>
                            Óleo Total: <strong className="text-amber-300 font-mono">{formatWeightKgDetailed(scrapBasketStats.totalLiters)} L</strong>
                          </span>
                        )}
                        <span>
                          Subtotal Materiais: <strong className="text-white font-mono">R$ {scrapBasketStats.subtotal.toFixed(2).replace(".", ",")}</strong>
                        </span>
                        {scrapBasketStats.bonus > 0 && (
                          <span className="text-emerald-300 font-mono font-bold">
                            + Acréscimo: R$ {scrapBasketStats.bonus.toFixed(2).replace(".", ",")}
                          </span>
                        )}
                        {scrapBasketStats.discount > 0 && (
                          <span className="text-rose-300 font-mono font-bold">
                            − Desconto: R$ {scrapBasketStats.discount.toFixed(2).replace(".", ",")}
                          </span>
                        )}
                      </div>

                      {scrapBasketStats.remainingDebt > 0 && (
                        <div className="text-[11px] font-bold text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-lg px-2.5 py-1.5">
                          ⚠️ O desconto foi maior que o valor das reciclagens: fica R$ 0,00 a pagar agora e ainda restaria R$ {scrapBasketStats.remainingDebt.toFixed(2).replace(".", ",")} de dívida.
                        </div>
                      )}

                      {!(scrapCollabMode === "cadastrado" && activeCollab?.isFounder) &&
                        scaleSettlementMode === "parcial" && (() => {
                          const pPaid = Math.min(
                            scrapBasketStats.netPayable,
                            parseBrlDecimalInput(scrapPartialPaidInput)
                          );
                          const pRem = Math.max(0, roundCurrencyBrl(scrapBasketStats.netPayable - pPaid));
                          return (
                            <div className="p-2.5 bg-violet-950/40 border border-violet-400/40 rounded-xl flex flex-wrap items-center justify-between gap-2 text-[11px] font-black">
                              <span className="text-emerald-300">
                                💸 Pago Agora: R$ {pPaid.toFixed(2).replace(".", ",")} ({scrapPartialNowMethod === "pix" ? "Pix" : "Dinheiro"})
                              </span>
                              <span className="text-amber-300">
                                Falta Pagar: R$ {pRem.toFixed(2).replace(".", ",")} ({REMAINING_METHOD_LABELS[scrapPartialRemainingPref]})
                                {scrapPartialDueDate.trim() ? ` • Prev: ${scrapPartialDueDate.trim()}` : ""}
                              </span>
                            </div>
                          );
                        })()}

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1 border-t border-white/10">
                        <div>
                          <span className="text-[10.5px] font-black uppercase text-amber-300 block">
                            Total Líquido do Recibo Único ({scrapCollabMode === "sem_nome" ? "Sem Nome" : scrapCollabMode === "nome_avulso" ? scrapCustomCollabName.trim() || "Avulso" : activeCollab?.name}):
                          </span>
                          <strong className="text-2xl font-mono font-black text-emerald-400">
                            R$ {scrapBasketStats.netPayable.toFixed(2).replace(".", ",")}
                          </strong>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() =>
                              speakYardAnnouncement(
                                `Resumo do recibo: ${scrapBasket.length} materiais, ${formatWeightKgForSpeech(scrapBasketStats.totalWeightKg)}. Total líquido: ${formatCurrencyPtBrForSpeech(scrapBasketStats.netPayable)}.`,
                                { force: true }
                              )
                            }
                            className="min-h-[50px] px-3.5 py-2.5 bg-slate-950 hover:bg-slate-800 text-emerald-300 font-black text-xs uppercase rounded-xl border border-emerald-500/40 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95"
                            title="Falar total do recibo na caixa de som"
                          >
                            <Volume2 className="w-4 h-4" />
                            <span>Ouvir</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const entries = scrapBasket
                                .map((b) => {
                                  const m = otherScrapMaterials.find((x) => x.id === b.materialId);
                                  if (!m) return null;
                                  return {
                                    material: m,
                                    weightKg: b.weightKg,
                                    units: b.units,
                                    pricePerKg: b.pricePerKg,
                                    addWeightToStock: b.addToStock
                                  };
                                })
                                .filter(Boolean) as {
                                material: OtherScrapMaterial;
                                weightKg: number;
                                units: number;
                                pricePerKg: number;
                                addWeightToStock: boolean;
                              }[];

                              const ok = commitScrapItemsWithAdjustments({
                                entries,
                                collabChoiceId: activeCollab?.id || selectedCollabId,
                                collabMode: scrapCollabMode,
                                customName: scrapCustomCollabName,
                                mode: scaleSettlementMode,
                                bonusAmount: scrapBasketStats.bonus,
                                bonusReason: scrapBasketBonusReason,
                                discountAmount: scrapBasketStats.discount,
                                discountReason: scrapBasketDiscountReason,
                                partialPaidNow: parseBrlDecimalInput(scrapPartialPaidInput),
                                partialNowMethod: scrapPartialNowMethod,
                                partialRemainingPref: scrapPartialRemainingPref,
                                partialDueDate: scrapPartialDueDate
                              });

                              if (ok) {
                                setScrapBasket([]);
                                setScrapBasketBonusInput("");
                                setScrapBasketBonusReason("");
                                setScrapBasketDiscountInput("");
                                setScrapBasketDiscountReason("");
                                if (scaleSettlementMode === "parcial") {
                                  setScrapPartialPaidInput("");
                                }
                              }
                            }}
                            className="min-h-[50px] px-5 py-2.5 bg-gradient-to-r from-amber-400 to-emerald-400 hover:from-amber-300 hover:to-emerald-300 text-slate-950 font-black text-xs sm:text-sm uppercase rounded-xl shadow-lg flex items-center justify-center gap-2 cursor-pointer touch-manipulation select-none active:scale-95"
                          >
                            <CheckCircle2 className="w-5 h-5" />
                            <span>
                              {!(scrapCollabMode === "cadastrado" && activeCollab?.isFounder) && scaleSettlementMode === "caderninho"
                                ? `Fechar Recibo + Caderninho (R$ ${scrapBasketStats.netPayable.toFixed(2).replace(".", ",")})`
                                : !(scrapCollabMode === "cadastrado" && activeCollab?.isFounder) && scaleSettlementMode === "parcial"
                                ? `Fechar Recibo Parcial (R$ ${scrapBasketStats.netPayable.toFixed(2).replace(".", ",")})`
                                : `Fechar Recibo Único (R$ ${scrapBasketStats.netPayable.toFixed(2).replace(".", ",")})`}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* BARRA DE FILTROS POR GRUPO + BUSCA + NOVO MATERIAL */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: "todos", label: `Todos (${otherScrapMaterials.length})` },
                      { id: "plasticos", label: "🧴 Plásticos" },
                      { id: "metais", label: "🔩 Metais" },
                      { id: "eletronicos", label: "📺 Eletrônicos & TVs" },
                      { id: "papeis", label: "📦 Papéis & Papelão" },
                      { id: "outros", label: "🧩 Outros" }
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setScrapCategoryFilter(cat.id)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-black border transition-all cursor-pointer touch-manipulation select-none active:scale-95 ${
                        scrapCategoryFilter === cat.id
                          ? "bg-cyan-500 text-slate-950 border-cyan-400 shadow"
                          : "bg-slate-950 text-slate-300 border-white/10 hover:text-white"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => setShowAddCustomScrapForm((v) => !v)}
                    className="min-h-[44px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs uppercase rounded-xl flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95 ml-auto"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Novo Material</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={scrapSearchQuery}
                      onChange={(e) => setScrapSearchQuery(e.target.value)}
                      placeholder="Buscar PET, Latinha, Plástico Duro, Ferro, Cobre, Celular, TV, Papelão..."
                      className="w-full min-h-[46px] bg-slate-950 border border-white/15 rounded-xl pl-10 pr-9 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                    />
                    {scrapSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setScrapSearchQuery("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {otherScrapMaterials.some((m) => m.buyPricePerKg > 0) && (
                    confirmClearAllScrapPrices ? (
                      <div className="flex items-center gap-1.5 bg-slate-950 border border-amber-500/40 rounded-xl px-3 py-1.5">
                        <span className="text-[11px] font-bold text-amber-200">Zerar todos os preços?</span>
                        <button
                          type="button"
                          onClick={() => {
                            markLocalYardMutation();
                            setOtherScrapMaterials((prev) => prev.map((m) => ({ ...m, buyPricePerKg: 0 })));
                            setConfirmClearAllScrapPrices(false);
                            if (showNotification) showNotification("Todos os materiais voltaram para 'Sem preço definido'.", "info");
                          }}
                          className="min-h-[36px] px-2.5 bg-amber-500 text-slate-950 font-black text-xs rounded-lg cursor-pointer"
                        >
                          Sim
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearAllScrapPrices(false)}
                          className="min-h-[36px] px-2.5 bg-slate-800 text-slate-200 font-bold text-xs rounded-lg cursor-pointer"
                        >
                          Não
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearAllScrapPrices(true)}
                        className="min-h-[46px] px-3.5 py-2 bg-slate-950 hover:bg-slate-800 text-amber-300 font-bold text-xs rounded-xl border border-amber-500/30 flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Deixar Tudo Sem Preço</span>
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => setShowZeroConfirmModal(true)}
                    className="min-h-[46px] px-3.5 py-2 bg-slate-950 hover:bg-rose-950/60 text-rose-300 font-black text-xs uppercase rounded-xl border border-rose-500/35 flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95"
                  >
                    <Eraser className="w-4 h-4 text-rose-400" />
                    <span>Zerar Testes 🧹</span>
                  </button>
                </div>

                {/* FORMULÁRIO INLINE PARA CADASTRAR NOVO MATERIAL */}
                {showAddCustomScrapForm && (
                  <div className="p-4 bg-slate-950 border-2 border-emerald-500/40 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase text-emerald-400">
                        + Cadastrar Novo Material no Ferro Velho (Sem preço inicial)
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAddCustomScrapForm(false)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={newScrapName}
                        onChange={(e) => setNewScrapName(e.target.value)}
                        placeholder="Nome (ex: Inox, Bateria, Motor...)"
                        className="sm:col-span-2 min-h-[46px] bg-slate-900 border border-white/15 rounded-xl px-3 text-sm text-white outline-none focus:border-emerald-400"
                      />
                      <select
                        value={newScrapGroup}
                        onChange={(e) => setNewScrapGroup(e.target.value as ScrapCategoryGroup)}
                        className="min-h-[46px] bg-slate-900 border border-white/15 rounded-xl px-3 text-sm text-white font-bold outline-none"
                      >
                        <option value="plasticos">🧴 Plásticos</option>
                        <option value="metais">🔩 Metais</option>
                        <option value="eletronicos">📺 Eletrônicos & Eletro</option>
                        <option value="papeis">📦 Papéis & Papelão</option>
                        <option value="outros">🧩 Outros</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-400 font-bold">Ícone:</span>
                      {["♻️", "🛢️", "🔋", "🔌", "🖥️", "⚙️", "🪣", "🧴", "📦", "🪙", "📚"].map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setNewScrapEmoji(em)}
                          className={`min-h-[40px] min-w-[40px] rounded-xl text-lg border cursor-pointer touch-manipulation select-none active:scale-95 ${
                            newScrapEmoji === em
                              ? "bg-emerald-500/25 border-emerald-400"
                              : "bg-slate-900 border-white/10"
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                      <div className="flex items-center gap-1.5 ml-auto">
                        <button
                          type="button"
                          onClick={() => setNewScrapUnitType("kg")}
                          className={`min-h-[38px] px-3 rounded-xl text-xs font-black border cursor-pointer ${
                            newScrapUnitType === "kg"
                              ? "bg-cyan-500 text-slate-950 border-cyan-400"
                              : "bg-slate-900 text-slate-300 border-white/15"
                          }`}
                        >
                          ⚖️ Por Quilo (kg)
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewScrapUnitType("L")}
                          className={`min-h-[38px] px-3 rounded-xl text-xs font-black border cursor-pointer ${
                            newScrapUnitType === "L"
                              ? "bg-amber-400 text-slate-950 border-amber-300"
                              : "bg-slate-900 text-slate-300 border-white/15"
                          }`}
                        >
                          🛢️ Por Litro (L) • Óleo
                        </button>
                      </div>
                      <label className="flex items-center gap-2 text-xs text-slate-200 font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newScrapTrackUnits}
                          onChange={(e) => setNewScrapTrackUnits(e.target.checked)}
                          className="w-4 h-4 accent-emerald-500"
                        />
                        <span>Contar também por unidade (un)</span>
                      </label>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={newScrapNotes}
                        onChange={(e) => setNewScrapNotes(e.target.value)}
                        placeholder="Observação opcional (ex: baterias de carro/moto)"
                        className="flex-1 min-h-[44px] bg-slate-900 border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleCreateCustomScrapMaterial}
                        className="min-h-[44px] px-5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase rounded-xl cursor-pointer touch-manipulation select-none active:scale-95"
                      >
                        Salvar Material ✓
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* GRADE DOS MATERIAIS CONFIGURADOS */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredScrapMaterials.map((mat) => {
                  const groupInfo = SCRAP_GROUP_META[mat.categoryGroup || "outros"];
                  const matUnit = resolveScrapMaterialUnit(mat);
                  const isEditingThisPrice = editingScrapPriceId === mat.id;
                  const isSelectedOnScale = selectedScaleMaterial?.id === mat.id;
                  const acct = recyclingProfitAccounting.byMaterialMap.get(mat.id);
                  const sellPrice = Math.max(0, Number(mat.sellPricePerKg) || 0);
                  const profitPerKg = sellPrice > 0 ? sellPrice - mat.buyPricePerKg : 0;
                  const marginPct = mat.buyPricePerKg > 0 && sellPrice > 0 ? (profitPerKg / mat.buyPricePerKg) * 100 : 0;

                  return (
                    <div
                      key={mat.id}
                      className={`p-4 bg-slate-950 rounded-2xl border transition-all space-y-3 ${
                        isSelectedOnScale ? "border-cyan-400 shadow-md shadow-cyan-500/10" : "border-cyan-500/25"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="text-3xl p-2 bg-slate-900 rounded-xl shrink-0">{mat.emoji}</span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-slate-900 text-cyan-300 border border-cyan-500/25">
                                {groupInfo.badge}
                              </span>
                              {mat.buyPricePerKg > 0 ? (
                                <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                  Pago: R$ {mat.buyPricePerKg.toFixed(2).replace(".", ",")}/{matUnit}
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-white/10">
                                  Sem preço pago
                                </span>
                              )}
                              {sellPrice > 0 ? (
                                <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                                  Revendo: R$ {sellPrice.toFixed(2).replace(".", ",")}/{matUnit}
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-900 text-slate-400 border border-white/10">
                                  Sem revenda
                                </span>
                              )}
                              {mat.buyPricePerKg > 0 && sellPrice > 0 && (
                                <span
                                  className={`text-[10px] font-mono font-black px-2 py-0.5 rounded-md border ${
                                    profitPerKg >= 0
                                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                                      : "bg-rose-500/20 text-rose-300 border-rose-500/40"
                                  }`}
                                >
                                  Lucro: {profitPerKg >= 0 ? "+" : ""}R$ {profitPerKg.toFixed(2).replace(".", ",")}/{matUnit} ({marginPct >= 0 ? "+" : ""}
                                  {marginPct.toFixed(0)}%)
                                </span>
                              )}
                            </div>
                            <div className="text-white font-black text-sm mt-1">{mat.name}</div>
                            {mat.notes && (
                              <div className="text-[11px] text-slate-400 mt-0.5">{mat.notes}</div>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <strong className="text-lg font-mono font-black text-cyan-300 block">
                            {formatQuantityDetailed(mat.stockKg, matUnit)}
                          </strong>
                          {(mat.trackUnits || (mat.stockUnits || 0) > 0) && (
                            <span className="text-xs font-mono font-black text-amber-300 block">
                              {mat.stockUnits || 0} un
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Edição dupla de preço: Quanto Eu Pago e Por Quanto Vou Revender */}
                      {isEditingThisPrice && (
                        <div className="p-3 bg-slate-900 border border-amber-500/35 rounded-xl space-y-2.5">
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <label className="text-[10px] font-black uppercase text-amber-300 block">
                                💸 Quanto Eu Pago (R$/{matUnit}):
                              </label>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={editingScrapPriceDraft}
                                onChange={(e) => setEditingScrapPriceDraft(e.target.value)}
                                placeholder="Ex: 3,00"
                                className="w-full min-h-[42px] bg-slate-950 border border-amber-400/50 rounded-lg px-2 text-center text-white font-mono font-black text-sm outline-none"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-black uppercase text-cyan-300 block">
                                📈 Por Quanto Revendo (R$/{matUnit}):
                              </label>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={editingScrapSellPriceDraft}
                                onChange={(e) => setEditingScrapSellPriceDraft(e.target.value)}
                                placeholder="Ex: 4,50"
                                className="w-full min-h-[42px] bg-slate-950 border border-cyan-400/50 rounded-lg px-2 text-center text-cyan-200 font-mono font-black text-sm outline-none"
                              />
                            </div>
                          </div>
                          {(() => {
                            const pBuy = Math.max(0, parseFloat(editingScrapPriceDraft.replace(",", ".")) || 0);
                            const pSell = Math.max(0, parseFloat(editingScrapSellPriceDraft.replace(",", ".")) || 0);
                            if (pBuy > 0 && pSell > 0) {
                              const diff = pSell - pBuy;
                              return (
                                <div className={`text-[11px] font-mono font-black ${diff >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                                  Lucro por {matUnit}: {diff >= 0 ? "+" : ""}R$ {diff.toFixed(2).replace(".", ",")}/{matUnit} ({((diff / pBuy) * 100).toFixed(0)}%)
                                </div>
                              );
                            }
                            return null;
                          })()}
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const parsedBuy = Math.max(0, parseFloat(editingScrapPriceDraft.replace(",", ".")) || 0);
                                const parsedSell = Math.max(0, parseFloat(editingScrapSellPriceDraft.replace(",", ".")) || 0);
                                handleUpdateScrapPrices(mat.id, parsedBuy, parsedSell);
                                setEditingScrapPriceId(null);
                              }}
                              className="min-h-[40px] px-4 bg-emerald-500 text-slate-950 font-black text-xs rounded-lg cursor-pointer"
                            >
                              Salvar Preços ✓
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingScrapPriceId(null)}
                              className="min-h-[40px] px-3 bg-slate-800 text-slate-300 font-bold text-xs rounded-lg cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Controles rápidos de Estoque & Balança */}
                      <div className="space-y-1.5">
                        <span className="text-[10.5px] font-black uppercase text-slate-400 block">
                          {matUnit === "L"
                            ? "🛢️ Editar Litros no Estoque (L — aceita vírgula/ponto ex: 2,500):"
                            : "⚖️ Editar Peso no Estoque (kg — aceita vírgula/ponto ex: 3.100):"}
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={
                              scrapWeightDrafts[mat.id] !== undefined
                                ? scrapWeightDrafts[mat.id]
                                : mat.stockKg === 0
                                ? ""
                                : String(mat.stockKg)
                            }
                            placeholder={matUnit === "L" ? "Ex: 2,500" : "Ex: 3.100"}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setScrapWeightDrafts((prev) => ({ ...prev, [mat.id]: raw }));
                              const parsed = parseFloat(raw.replace(",", "."));
                              if (raw.trim() === "") {
                                markLocalYardMutation();
                                setOtherScrapMaterials((prev) =>
                                  prev.map((m) => (m.id === mat.id ? { ...m, stockKg: 0 } : m))
                                );
                              } else if (Number.isFinite(parsed) && parsed >= 0) {
                                markLocalYardMutation();
                                setOtherScrapMaterials((prev) =>
                                  prev.map((m) => (m.id === mat.id ? { ...m, stockKg: parsed } : m))
                                );
                              }
                            }}
                            onBlur={() => {
                              setScrapWeightDrafts((prev) => {
                                const next = { ...prev };
                                delete next[mat.id];
                                return next;
                              });
                            }}
                            className="w-24 min-h-[44px] bg-slate-900 border border-cyan-500/45 rounded-xl px-2 text-center text-white font-mono font-black text-sm outline-none focus:border-cyan-300"
                          />
                          {[1, 5, 10, 50].map((addKg) => (
                            <button
                              key={addKg}
                              type="button"
                              onClick={() => {
                                markLocalYardMutation();
                                setScrapWeightDrafts((prev) => {
                                  const next = { ...prev };
                                  delete next[mat.id];
                                  return next;
                                });
                                setOtherScrapMaterials((prev) =>
                                  prev.map((m) => (m.id === mat.id ? { ...m, stockKg: Number((m.stockKg + addKg).toFixed(3)) } : m))
                                );
                              }}
                              className="min-h-[44px] px-2.5 bg-slate-900 hover:bg-cyan-500 hover:text-slate-950 text-cyan-200 font-mono font-black text-xs rounded-xl border border-white/10 cursor-pointer touch-manipulation select-none active:scale-95"
                            >
                              +{addKg}{matUnit}
                            </button>
                          ))}
                          {mat.trackUnits && (
                            <button
                              type="button"
                              onClick={() => {
                                markLocalYardMutation();
                                setOtherScrapMaterials((prev) =>
                                  prev.map((m) =>
                                    m.id === mat.id ? { ...m, stockUnits: (m.stockUnits || 0) + 1 } : m
                                  )
                                );
                              }}
                              className="min-h-[44px] px-2.5 bg-amber-500/15 hover:bg-amber-500 hover:text-slate-950 text-amber-300 font-mono font-black text-xs rounded-xl border border-amber-500/35 cursor-pointer touch-manipulation select-none active:scale-95"
                            >
                              +1 un
                            </button>
                          )}
                        </div>

                        {mat.stockKg > 0 && (mat.buyPricePerKg > 0 || sellPrice > 0) && (
                          <div className="p-2.5 bg-slate-900/90 border border-emerald-500/30 rounded-xl space-y-1 text-xs">
                            {mat.buyPricePerKg > 0 && (
                              <div className="flex items-center justify-between">
                                <span className="text-amber-200 font-bold">
                                  💸 Paguei ({formatQuantityDetailed(mat.stockKg, matUnit)} × R$ {mat.buyPricePerKg.toFixed(2).replace(".", ",")}):
                                </span>
                                <strong className="text-amber-300 font-mono font-black">
                                  R$ {(mat.stockKg * mat.buyPricePerKg).toFixed(2).replace(".", ",")}
                                </strong>
                              </div>
                            )}
                            {sellPrice > 0 && (
                              <div className="flex items-center justify-between">
                                <span className="text-cyan-200 font-bold">
                                  🏦 Vão me pagar ({formatQuantityDetailed(mat.stockKg, matUnit)} × R$ {sellPrice.toFixed(2).replace(".", ",")}):
                                </span>
                                <strong className="text-cyan-300 font-mono font-black">
                                  R$ {(mat.stockKg * sellPrice).toFixed(2).replace(".", ",")}
                                </strong>
                              </div>
                            )}
                            {mat.buyPricePerKg > 0 && sellPrice > 0 && (
                              <div className="flex items-center justify-between pt-1 border-t border-white/10">
                                <span className="text-emerald-200 font-black uppercase text-[10.5px]">
                                  📈 Meu Lucro neste Material:
                                </span>
                                <strong className={`font-mono font-black ${profitPerKg >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                  {profitPerKg >= 0 ? "+" : ""}R$ {(mat.stockKg * profitPerKg).toFixed(2).replace(".", ",")}
                                </strong>
                              </div>
                            )}
                          </div>
                        )}
                        {acct && acct.realizedSoldKg > 0 && (
                          <div className="px-2.5 py-1.5 bg-purple-500/10 border border-purple-500/25 rounded-xl flex items-center justify-between text-[11px]">
                            <span className="text-purple-200 font-bold">
                              ✅ Já vendido: {formatQuantityDetailed(acct.realizedSoldKg, matUnit)} (R$ {acct.realizedRevenueTotal.toFixed(2).replace(".", ",")})
                            </span>
                            <strong className={`font-mono font-black ${acct.realizedProfitTotal >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                              Lucro: {acct.realizedProfitTotal >= 0 ? "+" : ""}R$ {acct.realizedProfitTotal.toFixed(2).replace(".", ",")}
                            </strong>
                          </div>
                        )}
                      </div>

                      {/* Painel Inline para Editar Peso/Litros + Preço + Pagar Colaborador direto no card */}
                      {cardPayMatId === mat.id && (
                        <div className="p-3 bg-slate-900 border-2 border-emerald-500/45 rounded-2xl space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-black uppercase text-emerald-300">
                              💸 Pagar / Anotar para Colaborador
                            </span>
                            <button
                              type="button"
                              onClick={() => setCardPayMatId(null)}
                              className="text-slate-400 hover:text-white cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <label className="text-[10px] font-black uppercase text-cyan-300 block">
                                {matUnit === "L" ? "Litros (L):" : "Peso (kg):"}
                              </label>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={cardPayKgDraft}
                                onChange={(e) => setCardPayKgDraft(e.target.value)}
                                placeholder={matUnit === "L" ? "Ex: 2,500" : "Ex: 3.100"}
                                className="w-full min-h-[42px] bg-slate-950 border border-cyan-500/40 rounded-xl px-2 text-center text-white font-mono font-black text-sm outline-none"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-black uppercase text-amber-300 block">
                                Preço (R$/{matUnit}):
                              </label>
                              <input
                                type="text"
                                inputMode="decimal"
                                value={cardPayPriceDraft}
                                onChange={(e) => setCardPayPriceDraft(e.target.value)}
                                placeholder="Ex: 3,00"
                                className="w-full min-h-[42px] bg-slate-950 border border-amber-500/40 rounded-xl px-2 text-center text-amber-200 font-mono font-black text-sm outline-none"
                              />
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-1 flex-wrap">
                              <label className="text-[10px] font-black uppercase text-slate-300">
                                Nome no Recibo:
                              </label>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setScrapCollabMode("cadastrado")}
                                  className={`px-2 py-0.5 rounded text-[9.5px] font-black border cursor-pointer ${
                                    scrapCollabMode === "cadastrado"
                                      ? "bg-emerald-500 text-slate-950 border-emerald-400"
                                      : "bg-slate-950 text-slate-300 border-white/10"
                                  }`}
                                >
                                  Lista
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setScrapCollabMode("sem_nome");
                                    if (cardPayMethod === "caderninho") setCardPayMethod("pago_dinheiro");
                                  }}
                                  className={`px-2 py-0.5 rounded text-[9.5px] font-black border cursor-pointer ${
                                    scrapCollabMode === "sem_nome"
                                      ? "bg-cyan-500 text-slate-950 border-cyan-400"
                                      : "bg-slate-950 text-slate-300 border-white/10"
                                  }`}
                                >
                                  Sem Nome
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setScrapCollabMode("nome_avulso")}
                                  className={`px-2 py-0.5 rounded text-[9.5px] font-black border cursor-pointer ${
                                    scrapCollabMode === "nome_avulso"
                                      ? "bg-amber-400 text-slate-950 border-amber-300"
                                      : "bg-slate-950 text-slate-300 border-white/10"
                                  }`}
                                >
                                  Digitar
                                </button>
                              </div>
                            </div>

                            {scrapCollabMode === "cadastrado" && (
                              <select
                                value={cardPayCollabId || activeCollab?.id || selectedCollabId}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  if (v === "__sem_nome__") {
                                    setScrapCollabMode("sem_nome");
                                    if (cardPayMethod === "caderninho") setCardPayMethod("pago_dinheiro");
                                  } else if (v === "__digitar_nome__") {
                                    setScrapCollabMode("nome_avulso");
                                  } else {
                                    setCardPayCollabId(v);
                                  }
                                }}
                                className="w-full min-h-[42px] bg-slate-950 border border-white/15 rounded-xl px-2.5 text-white font-bold text-xs outline-none"
                              >
                                <option value="__sem_nome__">🪪 Sem Nome no Recibo (Avulso / Direto)</option>
                                <option value="__digitar_nome__">✍️ Digitar Outro Nome na Hora...</option>
                                {collaborators.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.isFounder ? "👑 " : "👤 "}
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                            )}

                            {scrapCollabMode === "sem_nome" && (
                              <div className="px-2.5 py-2 bg-slate-950 border border-cyan-500/30 rounded-xl text-[10.5px] text-cyan-200 font-bold">
                                🪪 Recibo sem nome (Avulso / Direto)
                              </div>
                            )}

                            {scrapCollabMode === "nome_avulso" && (
                              <input
                                type="text"
                                value={scrapCustomCollabName}
                                onChange={(e) => setScrapCustomCollabName(e.target.value)}
                                placeholder="Digite o nome para o recibo..."
                                className="w-full min-h-[42px] bg-slate-950 border border-amber-400/50 rounded-xl px-2.5 text-white font-bold text-xs outline-none"
                              />
                            )}
                          </div>

                          <div className="grid grid-cols-3 gap-1.5">
                            {(
                              [
                                { id: "pago_dinheiro", label: "💵 Dinheiro" },
                                { id: "pago_pix", label: "📱 Pix" },
                                { id: "caderninho", label: "📓 Caderninho" }
                              ] as const
                            ).map((mOpt) => {
                              const dis = mOpt.id === "caderninho" && scrapCollabMode === "sem_nome";
                              return (
                                <button
                                  key={mOpt.id}
                                  type="button"
                                  disabled={dis}
                                  onClick={() => setCardPayMethod(mOpt.id)}
                                  className={`min-h-[38px] px-2 rounded-xl text-[10.5px] font-black border touch-manipulation ${
                                    dis
                                      ? "bg-slate-950/50 text-slate-600 border-white/5 cursor-not-allowed"
                                      : cardPayMethod === mOpt.id
                                      ? mOpt.id === "caderninho"
                                        ? "bg-amber-500 text-slate-950 border-amber-400 cursor-pointer"
                                        : "bg-emerald-500 text-slate-950 border-emerald-400 cursor-pointer"
                                      : "bg-slate-950 text-slate-300 border-white/10 cursor-pointer"
                                  }`}
                                >
                                  {mOpt.label}
                                </button>
                              );
                            })}
                          </div>

                          <label className="flex items-center gap-2 text-[11px] text-slate-300 font-bold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={cardPayAddToStock}
                              onChange={(e) => setCardPayAddToStock(e.target.checked)}
                              className="w-4 h-4 accent-emerald-500"
                            />
                            <span>Somar esse peso no estoque do material ao confirmar</span>
                          </label>

                          {(() => {
                            const w = Math.max(0, parseFloat(cardPayKgDraft.replace(",", ".")) || 0);
                            const p = Math.max(0, parseFloat(cardPayPriceDraft.replace(",", ".")) || 0);
                            const total = Number((w * p).toFixed(2));
                            const targetCollab =
                              scrapCollabMode === "cadastrado"
                                ? collaborators.find((c) => c.id === (cardPayCollabId || activeCollab?.id || selectedCollabId))
                                : null;
                            const targetDisplayName =
                              scrapCollabMode === "sem_nome"
                                ? "Sem Nome"
                                : scrapCollabMode === "nome_avulso"
                                ? scrapCustomCollabName.trim() || "Avulso"
                                : targetCollab?.name || "Colaborador";
                            return (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                      if (w <= 0) {
                                        const uLabel = resolveScrapMaterialUnit(mat) === "L" ? "litros (L)" : "peso (kg)";
                                        if (showNotification) showNotification(`Digite o ${uLabel} antes de somar no recibo.`, "warning");
                                        return;
                                      }
                                      handleAddItemToScrapBasket({
                                        material: mat,
                                        weightKg: w,
                                        units: 0,
                                        pricePerKg: p,
                                        addToStock: cardPayAddToStock
                                      });
                                      setCardPayMatId(null);
                                    }}
                                    className="min-h-[44px] px-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase rounded-xl cursor-pointer touch-manipulation select-none active:scale-95"
                                  >
                                    🧺 + Somar no Recibo
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const uType = resolveScrapMaterialUnit(mat);
                                      if (w <= 0) {
                                        if (showNotification) showNotification(`Digite o ${uType === "L" ? "volume (L)" : "peso (kg)"} para calcular e pagar.`, "warning");
                                        return;
                                      }
                                      if (!targetCollab?.isFounder && p <= 0) {
                                        if (showNotification) showNotification(`Digite o preço (R$/${uType}) para calcular o valor.`, "warning");
                                        return;
                                      }
                                      registerScrapPurchaseForCollaborator({
                                        material: mat,
                                        weightKg: w,
                                        units: 0,
                                        pricePerKg: p,
                                        collabId: targetCollab?.id || selectedCollabId,
                                        collabMode: scrapCollabMode,
                                        customName: scrapCustomCollabName,
                                        mode: cardPayMethod,
                                        addWeightToStock: cardPayAddToStock
                                      });
                                      setCardPayMatId(null);
                                    }}
                                    className="min-h-[44px] px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase rounded-xl cursor-pointer touch-manipulation select-none active:scale-95"
                                  >
                                    {targetCollab?.isFounder
                                      ? `✓ Registrar ${formatQuantityDetailed(w, resolveScrapMaterialUnit(mat))} (Própria)`
                                      : cardPayMethod === "caderninho"
                                      ? `✓ Caderninho (R$ ${total.toFixed(2).replace(".", ",")})`
                                      : `✓ Pagar R$ ${total.toFixed(2).replace(".", ",")} (${targetDisplayName})`}
                                  </button>
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-white/5">
                        <button
                          type="button"
                          onClick={() => handleSelectMaterialForScale(mat.id)}
                          className="min-h-[42px] px-3 bg-cyan-500/15 hover:bg-cyan-500 hover:text-slate-950 text-cyan-300 font-black text-xs rounded-xl border border-cyan-500/35 flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95"
                        >
                          <Scale className="w-3.5 h-3.5" />
                          <span>Pesar na Balança</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingScrapPriceId(isEditingThisPrice ? null : mat.id);
                            setEditingScrapPriceDraft(mat.buyPricePerKg > 0 ? String(mat.buyPricePerKg) : "");
                            setEditingScrapSellPriceDraft((mat.sellPricePerKg || 0) > 0 ? String(mat.sellPricePerKg) : "");
                          }}
                          className="min-h-[42px] px-3 bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-xs rounded-xl border border-white/10 flex items-center gap-1 cursor-pointer touch-manipulation select-none active:scale-95"
                        >
                          <DollarSign className="w-3.5 h-3.5 text-amber-400" />
                          <span>{mat.buyPricePerKg > 0 || sellPrice > 0 ? "Editar Pago / Revenda" : "Definir Pago & Revenda"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (cardPayMatId === mat.id) {
                              setCardPayMatId(null);
                            } else {
                              setCardPayMatId(mat.id);
                              setCardPayKgDraft(mat.stockKg > 0 ? String(mat.stockKg) : "");
                              setCardPayPriceDraft(mat.buyPricePerKg > 0 ? String(mat.buyPricePerKg) : "");
                              setCardPayCollabId(
                                activeCollab?.isFounder
                                  ? firstNonFounderCollab?.id || selectedCollabId
                                  : activeCollab?.id || selectedCollabId
                              );
                              setCardPayAddToStock(mat.stockKg <= 0);
                            }
                          }}
                          className={`min-h-[42px] px-3 font-black text-xs rounded-xl border flex items-center gap-1 cursor-pointer touch-manipulation select-none active:scale-95 ${
                            cardPayMatId === mat.id
                              ? "bg-emerald-500 text-slate-950 border-emerald-400"
                              : "bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 border-emerald-500/35"
                          }`}
                        >
                          <Coins className="w-3.5 h-3.5" />
                          <span>Pagar Colaborador</span>
                        </button>

                        {mat.stockKg > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const pickedPrice =
                                isScrapFounderActive && sellPrice > 0 ? sellPrice : mat.buyPricePerKg || 0;
                              handleAddItemToScrapBasket({
                                material: mat,
                                weightKg: mat.stockKg,
                                units: mat.stockUnits || 0,
                                pricePerKg: pickedPrice,
                                addToStock: false
                              });
                              setTimeout(() => {
                                scrapBasketPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                              }, 60);
                            }}
                            className="min-h-[42px] px-3 bg-amber-400/15 hover:bg-amber-400 hover:text-slate-950 text-amber-300 font-black text-xs rounded-xl border border-amber-400/40 flex items-center gap-1 cursor-pointer touch-manipulation select-none active:scale-95"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" />
                            <span>+ Somar no Recibo</span>
                          </button>
                        )}

                        {(mat.stockKg > 0 || (mat.stockUnits || 0) > 0) && (
                          <button
                            type="button"
                            onClick={() => {
                              setSellingScrapMaterial(mat);
                              setScrapSaleKgDraft(mat.stockKg > 0 ? String(mat.stockKg) : "");
                              setScrapSaleUnitsDraft((mat.stockUnits || 0) > 0 ? String(mat.stockUnits) : "");
                              const estSale = mat.stockKg > 0 && sellPrice > 0 ? (mat.stockKg * sellPrice).toFixed(2) : "";
                              setScrapSaleTotalValueDraft(estSale);
                              setScrapSaleBuyerDraft("");
                            }}
                            className="min-h-[42px] px-3 bg-emerald-500/15 hover:bg-emerald-500 hover:text-slate-950 text-emerald-300 font-black text-xs rounded-xl border border-emerald-500/35 flex items-center gap-1 cursor-pointer touch-manipulation select-none active:scale-95"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>Vender / Baixar</span>
                          </button>
                        )}

                        {mat.isCustom && (
                          confirmDeleteCustomScrapId === mat.id ? (
                            <div className="flex items-center gap-1 ml-auto">
                              <button
                                type="button"
                                onClick={() => {
                                  markLocalYardMutation();
                                  setOtherScrapMaterials((prev) => prev.filter((m) => m.id !== mat.id));
                                  setConfirmDeleteCustomScrapId(null);
                                }}
                                className="min-h-[40px] px-2.5 bg-rose-600 text-white font-black text-xs rounded-lg cursor-pointer"
                              >
                                Excluir
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCustomScrapId(null)}
                                className="min-h-[40px] px-2 bg-slate-800 text-slate-300 font-bold text-xs rounded-lg cursor-pointer"
                              >
                                Não
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCustomScrapId(mat.id)}
                              className="min-h-[42px] px-2.5 bg-slate-900 hover:bg-rose-950/60 text-rose-300 rounded-xl border border-rose-500/20 cursor-pointer ml-auto"
                              title="Excluir material personalizado"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            markLocalYardMutation();
                            setScrapWeightDrafts((prev) => {
                              const next = { ...prev };
                              delete next[mat.id];
                              return next;
                            });
                            setOtherScrapMaterials((prev) =>
                              prev.map((m) => (m.id === mat.id ? { ...m, stockKg: 0, stockUnits: 0 } : m))
                            );
                          }}
                          className={`min-h-[42px] px-3 bg-slate-900 hover:bg-rose-950/60 text-rose-300 font-bold text-xs rounded-xl border border-rose-500/20 cursor-pointer touch-manipulation select-none active:scale-95 ${
                            mat.isCustom ? "" : "ml-auto"
                          }`}
                        >
                          Zerar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredScrapMaterials.length === 0 && (
                <div className="p-6 text-center bg-slate-950 border border-white/10 rounded-2xl text-slate-400 text-sm">
                  Nenhum material encontrado para "{scrapSearchQuery}". Limpe a busca ou clique em{" "}
                  <strong className="text-emerald-400">+ Novo Material</strong> para cadastrar!
                </div>
              )}

              {scrapSalesHistory.length > 0 && (
                <div className="p-4 bg-slate-950/90 border border-purple-500/30 rounded-2xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black uppercase text-purple-300 tracking-wider">
                      🚚 Histórico de Vendas / Baixas do Ferro Velho ({scrapSalesHistory.filter((s) => !s.isCancelled).length} ativas)
                    </span>
                    {scrapSalesHistory.some((s) => s.isCancelled) && (
                      <button
                        type="button"
                        onClick={() => {
                          markLocalYardMutation();
                          setScrapSalesHistory((prev) => prev.filter((s) => !s.isCancelled));
                        }}
                        className="text-[10.5px] font-bold text-slate-400 hover:text-white cursor-pointer"
                      >
                        🧹 Limpar Estornadas
                      </button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {scrapSalesHistory.slice(0, 10).map((sale) => (
                      <div
                        key={sale.id}
                        className={`p-3 bg-slate-900 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                          sale.isCancelled ? "border-rose-500/35 opacity-75" : "border-purple-500/20"
                        }`}
                      >
                        <div>
                          <div className="font-black text-white flex items-center gap-2 flex-wrap">
                            <span className={sale.isCancelled ? "line-through text-slate-400" : ""}>
                              {sale.emoji} {sale.materialName} — {formatQuantityDetailed(sale.weightKg, resolveScrapMaterialUnit({ unitType: sale.unitType, id: sale.materialId, name: sale.materialName }))} • R$ {sale.revenueReceived.toFixed(2)}
                            </span>
                            {sale.isCancelled && (
                              <span className="px-2 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/40 rounded text-[10px] font-black uppercase">
                                🚫 Estornada
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] text-slate-400">
                            {sale.timestamp} • Comprador: {sale.buyerName} • Lucro:{" "}
                            <strong className={sale.profitAmount >= 0 ? "text-emerald-400" : "text-rose-400"}>
                              {sale.profitAmount >= 0 ? "+" : ""}R$ {sale.profitAmount.toFixed(2)}
                            </strong>
                          </div>
                        </div>

                        {!sale.isCancelled ? (
                          cancellingScrapSaleId === sale.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleCancelScrapSale(sale)}
                                className="min-h-[36px] px-3 bg-rose-600 text-white font-black text-[11px] rounded-lg cursor-pointer"
                              >
                                ✓ Confirmar Estorno
                              </button>
                              <button
                                type="button"
                                onClick={() => setCancellingScrapSaleId(null)}
                                className="min-h-[36px] px-2.5 bg-slate-800 text-slate-200 font-bold text-[11px] rounded-lg cursor-pointer"
                              >
                                Voltar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCancellingScrapSaleId(sale.id)}
                              className="min-h-[38px] px-3 bg-rose-950/70 hover:bg-rose-600 text-rose-200 hover:text-white font-black text-[11px] rounded-xl border border-rose-500/40 cursor-pointer shrink-0"
                            >
                              🚫 Estornar Venda
                            </button>
                          )
                        ) : restoringScrapSaleId === sale.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleRestoreCancelledScrapSale(sale)}
                              className="min-h-[36px] px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] rounded-lg cursor-pointer"
                            >
                              ✓ Sim, Voltar Atrás
                            </button>
                            <button
                              type="button"
                              onClick={() => setRestoringScrapSaleId(null)}
                              className="min-h-[36px] px-2.5 bg-slate-800 text-slate-200 font-bold text-[11px] rounded-lg cursor-pointer"
                            >
                              Fechar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setRestoringScrapSaleId(sale.id)}
                            className="min-h-[38px] px-3 bg-emerald-500/20 hover:bg-emerald-500 text-emerald-200 hover:text-slate-950 font-black text-[11px] rounded-xl border border-emerald-400/50 cursor-pointer shrink-0"
                          >
                            ↩️ Voltar Atrás (Restaurar)
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-slate-900 border border-white/10 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <span className="text-[10px] font-black uppercase text-emerald-400 tracking-wider block">
                    Balança de Precisão & Catálogo de Garrafas (1 a 5 Códigos)
                  </span>
                  <h3 className="text-lg font-black text-white flex items-center gap-2 mt-0.5">
                    <Scale className="w-5 h-5 text-emerald-400" />
                    Estoque Real no Pátio — Vidros (ML separado de Gramas)
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">
                    Pese 1 garrafa de amostra na sua balança, cadastre até 5 códigos de barras iguais (ex: Heineken, Stella, Império) e edite a quantidade real do pátio.
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setShowZeroConfirmModal(true)}
                    className="min-h-[48px] px-3.5 py-2 bg-slate-950 hover:bg-rose-950/60 text-rose-300 font-black text-xs uppercase rounded-xl border border-rose-500/30 transition-all flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95"
                  >
                    <Eraser className="w-4 h-4 text-rose-400" />
                    <span>Zerar Tudo 🧹</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      openEditBottleModal({
                        id: `bottle_${Date.now()}`,
                        name: "",
                        volumeMl: 330,
                        barcode: "",
                        additionalBarcodes: ["", "", "", ""],
                        unitWeightGrams: 182,
                        unitWeightKg: 0.182,
                        category: "longneck",
                        buyPricePerUnit: 0.50 / 30,
                        emoji: "🍾",
                        stockUnits: 0,
                        quickPresets: [10, 30, 50, 100]
                      }, true);
                    }}
                    className="min-h-[48px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs uppercase rounded-xl transition-all flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95 shadow-md"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Cadastrar Garrafa (1-5 Códs)</span>
                  </button>
                </div>
              </div>

              {/* TABELA DE GARRAFAS CADASTRADAS (Garrafas com estoque > 0 no topo para conferência imediata) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {[...catalog]
                  .sort((a, b) => ((b.stockUnits || 0) > 0 ? 1 : 0) - ((a.stockUnits || 0) > 0 ? 1 : 0))
                  .map((bottle) => {
                  const totalBottleWeightKg = ((bottle.stockUnits || 0) * bottle.unitWeightGrams) / 1000;
                  const totalValueVictor = totalBottleWeightKg * sellPricePerKg;

                  return (
                    <div
                      key={bottle.id}
                      className={`p-4 bg-slate-950 rounded-2xl border transition-all space-y-3 ${
                        (bottle.stockUnits || 0) > 0
                          ? "border-emerald-400/60 shadow-lg shadow-emerald-950/40"
                          : "border-white/10 hover:border-emerald-500/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="text-3xl p-2 bg-slate-900 rounded-xl border border-white/5">
                            {bottle.emoji}
                          </span>
                          <div>
                            <div className="text-white font-black text-sm">{bottle.name}</div>
                            <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5 flex-wrap">
                              <span className="font-bold text-emerald-400">Volume: {bottle.volumeMl} ml</span>
                              <span>•</span>
                              <span className="font-mono text-slate-300">
                                Cód: {bottle.barcode || "Não cadastrado"}
                                {bottle.additionalBarcodes && bottle.additionalBarcodes.filter(Boolean).length > 0 && (
                                  <span className="ml-1 text-emerald-400 font-bold">
                                    (+{bottle.additionalBarcodes.filter(Boolean).length} extras)
                                  </span>
                                )}
                              </span>
                            </div>
                            <div className="text-[10px] text-amber-300 font-mono font-bold mt-0.5">
                              {getBottleCentavosLabel(bottle.category, bottle.buyPricePerUnit, sellPricePerKg, bottle.unitWeightGrams)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openCalibrateBottleModal(bottle)}
                            className="min-h-[44px] px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 active:scale-95 text-emerald-300 font-bold text-xs rounded-xl border border-emerald-500/40 flex items-center gap-1.5 cursor-pointer touch-manipulation select-none shadow-sm"
                            title="Calibrar peso em gramas na balança digital de cozinha"
                          >
                            <Scale className="w-4 h-4 text-emerald-400" />
                            <span className="font-mono font-black">{bottle.unitWeightGrams}g</span>
                          </button>
                        </div>
                      </div>

                      {/* EDIÇÃO DIRETA DA QUANTIDADE NO PÁTIO */}
                      <div className="p-3 bg-slate-900 rounded-xl border border-white/5 grid grid-cols-2 sm:grid-cols-3 gap-2 items-center text-xs">
                        <div className="space-y-1 col-span-2 sm:col-span-1">
                          <label className="text-[10px] font-black uppercase text-amber-400 block">
                            Unidades no Pátio:
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={bottle.stockUnits === 0 ? "" : String(bottle.stockUnits)}
                            placeholder="0"
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/\D/g, "");
                              handleUpdateYardStockDirect(bottle.id, cleaned === "" ? 0 : parseInt(cleaned, 10));
                            }}
                            className="w-full min-h-[44px] bg-slate-950 border border-amber-500/40 focus:border-amber-400 rounded-xl px-2.5 py-1 text-sm font-mono font-black text-white outline-none"
                          />
                        </div>

                        <div className="space-y-0.5">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">Peso Acumulado:</span>
                          <strong className="text-sm font-mono text-emerald-400 font-black block">
                            {formatWeightKgDetailed(totalBottleWeightKg)} kg
                          </strong>
                          <span className="text-[9px] text-slate-500 block">
                            ({(totalBottleWeightKg / 1000).toFixed(3)} ton)
                          </span>
                        </div>

                        <div className="space-y-0.5 text-right sm:text-left">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">Valor na Usina:</span>
                          <strong className="text-sm font-mono text-white font-bold block">
                            R$ {totalValueVictor.toFixed(2)}
                          </strong>
                          <span className="text-[9px] text-emerald-300 block">a R$ {sellPricePerKg.toFixed(2)}/kg</span>
                        </div>
                      </div>

                      {/* BOTÕES RÁPIDOS DE AJUSTE NO PÁTIO (-10/-1 e +1/+10/+30/+50) */}
                      <div className="flex items-center justify-between text-[11px] pt-1 gap-1.5 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {[
                            { label: "-10", add: -10 },
                            { label: "-1", add: -1 },
                            { label: "+1", add: 1 },
                            { label: "+10", add: 10 },
                            { label: "+30", add: 30 },
                            { label: "+50", add: 50 }
                          ].map((btn) => (
                            <button
                              key={btn.add}
                              type="button"
                              onClick={() => handleUpdateYardStockDirect(bottle.id, (bottle.stockUnits || 0) + btn.add)}
                              className={`min-h-[44px] px-2.5 py-1 active:scale-95 rounded-xl font-mono font-bold border cursor-pointer touch-manipulation select-none ${
                                btn.add < 0
                                  ? "bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border-rose-500/30"
                                  : "bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border-white/10"
                              }`}
                            >
                              {btn.label}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleUpdateYardStockDirect(bottle.id, 0)}
                          className="min-h-[44px] px-3 text-xs text-slate-400 hover:text-rose-400 font-bold transition-all rounded-xl border border-white/5 cursor-pointer touch-manipulation select-none active:scale-95"
                          title="Zerar unidades desta garrafa no pátio"
                        >
                          Zerar
                        </button>
                      </div>

                      {/* LINHA DE AÇÕES: EDITAR DADOS (1-5 CÓDIGOS), CADASTRAR PARECIDA E CALIBRAR BALANÇA */}
                      <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-white/5 text-xs">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => openEditBottleModal(bottle, false)}
                            className="min-h-[44px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 active:scale-95 text-cyan-300 font-bold rounded-xl border border-cyan-500/30 flex items-center gap-1.5 cursor-pointer touch-manipulation select-none"
                            title="Editar nome, ml, peso em gramas ou 1 a 5 códigos"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Editar / Códigos ✍️</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDuplicateSimilar(bottle)}
                            className="min-h-[44px] px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 active:scale-95 text-emerald-300 font-bold rounded-xl border border-emerald-500/30 flex items-center gap-1.5 cursor-pointer touch-manipulation select-none"
                            title="Cadastrar outra garrafa ou pote parecido copiando este peso e ml"
                          >
                            <Copy className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Parecida 📑</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => openCalibrateBottleModal(bottle)}
                          className="min-h-[44px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 active:scale-95 text-amber-300 font-bold rounded-xl border border-amber-500/30 flex items-center gap-1.5 cursor-pointer touch-manipulation select-none"
                          title="Pesar amostra na balança digital de cozinha"
                        >
                          <Scale className="w-3.5 h-3.5 text-amber-400" />
                          <span>Balança ({bottle.unitWeightGrams}g)</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 4: PASTAS POR COLABORADOR, MINIPRINT 57MM & CARGAS    */}
      {/* ========================================================= */}
      {activeTab === "cargas" && (
        <div className="space-y-5">
          {/* BANNER RÁPIDO DE DESFAZER CANCELAMENTO POR ENGANO */}
          {(() => {
            if (!recentCancelledTicketId) return null;
            const recentTicket = purchaseHistory.find((t) => t.id === recentCancelledTicketId && t.isCancelled);
            if (!recentTicket) return null;
            const recentVal = getTicketEffectiveMonetaryValue(recentTicket);
            return (
              <div className="p-4 bg-gradient-to-r from-emerald-950/80 via-slate-900 to-cyan-950/70 border-2 border-emerald-400/60 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
                <div className="text-xs space-y-0.5">
                  <div className="font-black text-emerald-300 text-sm">
                    ↩️ Cancelou por engano? Dá para voltar atrás!
                  </div>
                  <div className="text-slate-200">
                    Compra de <strong>{recentTicket.collectorName}</strong> (
                    <strong className="text-emerald-300 font-mono">R$ {recentVal.toFixed(2).replace(".", ",")}</strong>) cancelada há pouco.
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRestoreCancelledPurchaseTicket(recentTicket)}
                    className="min-h-[42px] px-4 py-2 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs uppercase rounded-xl cursor-pointer touch-manipulation select-none"
                  >
                    ↩️ Voltar Atrás Agora
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecentCancelledTicketId(null)}
                    className="min-h-[42px] px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            );
          })()}

          {/* BARRA DA IMPRESSORA MINIPRINT POCKETTM (57x30MM / FUN PRINT) & CONTROLE DE VIAS */}
          <div className="bg-gradient-to-br from-pink-950/35 via-slate-900 to-slate-900 border-2 border-pink-500/40 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase text-pink-300 tracking-wider block">
                  🐱 Configurador MiniPrint PocketTM (App Fun Print — Bobina 57×30mm)
                </span>
                <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2 mt-0.5">
                  <Printer className="w-5 h-5 text-pink-400" />
                  Impressão 1× ou 2× Vias (Controle Caderninho + Via do Reciclador)
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Escolha <strong>1 Via</strong> (só seu controle para grampear) ou <strong>2 Vias</strong> (1ª Via Empresa + linha de corte ✂️ + 2ª Via Reciclador). Use <strong>Fun Print 57mm</strong> para gerar a imagem nítida do rolinho 57×30mm!
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSetReceiptCopiesMode(1)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl font-black text-xs border transition-all cursor-pointer touch-manipulation ${
                    receiptCopiesMode === 1
                      ? "bg-emerald-500 text-slate-950 border-emerald-400 shadow"
                      : "bg-slate-950 text-slate-300 border-white/15 hover:border-white/30"
                  }`}
                >
                  📄 1 Via (Só Meu Controle)
                </button>
                <button
                  type="button"
                  onClick={() => handleSetReceiptCopiesMode(2)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl font-black text-xs border transition-all cursor-pointer touch-manipulation ${
                    receiptCopiesMode === 2
                      ? "bg-amber-400 text-slate-950 border-amber-300 shadow"
                      : "bg-slate-950 text-slate-300 border-white/15 hover:border-white/30"
                  }`}
                >
                  📄📄 2 Vias (1ª Grampear + 2ª Reciclador)
                </button>
                <button
                  type="button"
                  onClick={handleActivateMiniPrintPocket}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl font-black text-xs border transition-all cursor-pointer touch-manipulation ${
                    printerConfigState.miniPrintPocketMode
                      ? "bg-pink-400 text-slate-950 border-pink-300 shadow"
                      : "bg-pink-950/50 text-pink-200 border-pink-500/40 hover:bg-pink-500 hover:text-slate-950"
                  }`}
                >
                  {printerConfigState.miniPrintPocketMode ? "✓ MiniPrint 57×30mm Ativa" : "🐱 Ativar MiniPrint 57×30mm"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowHardwareTestSuite((v) => !v)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl font-black text-xs border transition-all cursor-pointer touch-manipulation ${
                    showHardwareTestSuite
                      ? "bg-indigo-500 text-white border-indigo-400 shadow"
                      : "bg-indigo-950/60 text-indigo-200 border-indigo-400/40 hover:bg-indigo-500 hover:text-white"
                  }`}
                >
                  🧪 Testar Tudo Agora
                </button>
              </div>
            </div>
          </div>

          {renderHardwareTestSuiteCard()}

          {/* PASTAS PARA SALVAR RECIBOS POR COLABORADOR (SEPARANDO VIDROS VS FERRO VELHO) */}
          <div className="bg-slate-900 border border-cyan-500/35 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase text-cyan-300 tracking-wider block">
                  Arquivo Organizado do Caderninho — Pátio de Vidros &amp; Ferro Velho Separados
                </span>
                <h3 className="text-lg font-black text-white flex items-center gap-2 mt-0.5">
                  <Folder className="w-5 h-5 text-cyan-400" />
                  Pastas de Recibos por Colaborador ({collaboratorFolders.length} pastas)
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Os recibos de <strong>♻️ Ferro Velho / Reciclagem</strong> e <strong>🍾 Pátio de Vidros</strong> ficam separados nos totais para nunca misturar valores!
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={folderSearchQuery}
                  onChange={(e) => setFolderSearchQuery(e.target.value)}
                  placeholder="Buscar pasta/colaborador..."
                  className="w-full min-h-[42px] bg-slate-950 border border-white/15 rounded-xl pl-9 pr-3 text-xs text-white outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            {/* Filtro Estrito de Setor dentro das Pastas */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setFolderSectorFilter("ferro_velho")}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl font-black text-xs border transition-all cursor-pointer touch-manipulation ${
                  folderSectorFilter === "ferro_velho"
                    ? "bg-amber-400 text-slate-950 border-amber-300 shadow"
                    : "bg-slate-950 text-amber-200 border-amber-500/30 hover:border-amber-400"
                }`}
              >
                ♻️ Só Reciclagem / Ferro Velho
              </button>
              <button
                type="button"
                onClick={() => setFolderSectorFilter("vidros")}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl font-black text-xs border transition-all cursor-pointer touch-manipulation ${
                  folderSectorFilter === "vidros"
                    ? "bg-emerald-500 text-slate-950 border-emerald-400 shadow"
                    : "bg-slate-950 text-emerald-200 border-emerald-500/30 hover:border-emerald-400"
                }`}
              >
                🍾 Só Pátio de Vidros
              </button>
              <button
                type="button"
                onClick={() => setFolderSectorFilter("todos")}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl font-black text-xs border transition-all cursor-pointer touch-manipulation ${
                  folderSectorFilter === "todos"
                    ? "bg-cyan-400 text-slate-950 border-cyan-300 shadow"
                    : "bg-slate-950 text-cyan-200 border-cyan-500/30 hover:border-cyan-400"
                }`}
              >
                📦 Ambos (Separados por Setor)
              </button>
            </div>

            {(() => {
              const q = folderSearchQuery.trim().toLowerCase();
              const baseFolders = q
                ? collaboratorFolders.filter((f) => f.name.toLowerCase().includes(q))
                : collaboratorFolders;
              const visibleFolders = baseFolders.filter((f) => {
                if (folderSectorFilter === "todos") return true;
                const sectorActive =
                  folderSectorFilter === "ferro_velho"
                    ? f.sectorBreakdown.ferroVelho.tickets.length
                    : f.sectorBreakdown.vidros.tickets.length;
                // Mantém pastas com recibos do setor selecionado (ou todas quando não há nenhum filtro específico)
                return sectorActive > 0 || (f.tickets.length === 0 && f.payments.length === 0);
              });
              const openFolder = selectedFolderKey
                ? collaboratorFolders.find((f) => f.key === selectedFolderKey) || null
                : null;

              if (openFolder) {
                const fvStats = openFolder.sectorBreakdown.ferroVelho;
                const vidStats = openFolder.sectorBreakdown.vidros;
                const filteredTickets = openFolder.tickets.filter((t) =>
                  folderSectorFilter === "ferro_velho"
                    ? Boolean(t.isScrapPurchase)
                    : folderSectorFilter === "vidros"
                    ? !t.isScrapPurchase
                    : true
                );
                const activeFilteredTickets = filteredTickets.filter((t) => !t.isCancelled);
                const filteredSplit = activeFilteredTickets.reduce(
                  (acc, tk) => {
                    const sp = splitTicketKgAndLiters(tk.items, tk.totalWeightKg);
                    return {
                      kg: roundWeightKg(acc.kg + sp.kgTotal),
                      liters: roundWeightKg(acc.liters + sp.litersTotal)
                    };
                  },
                  { kg: 0, liters: 0 }
                );
                const fvSplit = fvStats.tickets
                  .filter((t) => !t.isCancelled)
                  .reduce(
                    (acc, tk) => {
                      const sp = splitTicketKgAndLiters(tk.items, tk.totalWeightKg);
                      return {
                        kg: roundWeightKg(acc.kg + sp.kgTotal),
                        liters: roundWeightKg(acc.liters + sp.litersTotal)
                      };
                    },
                    { kg: 0, liters: 0 }
                  );
                const filteredPayments = openFolder.payments.filter((p) => {
                  if (folderSectorFilter === "todos" || !p.sector || p.sector === "geral") return true;
                  return p.sector === folderSectorFilter;
                });
                const activeFolderPayments = filteredPayments.filter((p) => !p.isCancelled);

                const sectorBoughtTotal =
                  folderSectorFilter === "ferro_velho"
                    ? fvStats.boughtAmount
                    : folderSectorFilter === "vidros"
                    ? vidStats.boughtAmount
                    : openFolder.sectorBreakdown.all.boughtAmount;
                const sectorFounderSavings =
                  folderSectorFilter === "ferro_velho"
                    ? fvStats.founderSavedAmount
                    : folderSectorFilter === "vidros"
                    ? vidStats.founderSavedAmount
                    : openFolder.sectorBreakdown.all.founderSavedAmount;

                const folderPaidTotal = openFolder.isFounder
                  ? 0
                  : openFolder.sectorBreakdown.all.activeCount === 0 && openFolder.payments.filter((p) => !p.isCancelled).length === 0
                  ? 0
                  : openFolder.collaborator
                  ? openFolder.collaborator.totalPaid
                  : openFolder.totalPaidDirectAmount;
                const folderPending = openFolder.isFounder
                  ? 0
                  : openFolder.sectorBreakdown.all.activeCount === 0 && openFolder.payments.filter((p) => !p.isCancelled).length === 0
                  ? 0
                  : openFolder.collaborator
                  ? openFolder.collaborator.balancePending
                  : 0;

                return (
                  <div className="space-y-4">
                    {/* Cabeçalho da Pasta Aberta */}
                    <div className="p-4 bg-slate-950 border-2 border-cyan-500/45 rounded-2xl space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setSelectedFolderKey(null)}
                            className="min-h-[42px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-200 font-black text-xs rounded-xl border border-white/15 cursor-pointer"
                          >
                            ← Todas as Pastas
                          </button>
                          <div>
                            <div className="text-base font-black text-white flex items-center gap-2 flex-wrap">
                              <FolderOpen className="w-5 h-5 text-cyan-400" />
                              <span>Pasta: {openFolder.name}</span>
                              <span className="px-2 py-0.5 rounded-lg text-[10px] font-black uppercase bg-cyan-500/15 text-cyan-200 border border-cyan-400/30">
                                {folderSectorFilter === "ferro_velho"
                                  ? "♻️ Só Ferro Velho"
                                  : folderSectorFilter === "vidros"
                                  ? "🍾 Só Vidros"
                                  : "📦 Vidros + Ferro Velho Separados"}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400 block">
                              {activeFilteredTickets.length} compra(s) neste setor • {activeFolderPayments.length} acerto(s) •{" "}
                              {openFolder.cancelledCount > 0 ? `${openFolder.cancelledCount} estornado(s) • ` : ""}
                              {formatWeightKgDetailed(filteredSplit.kg)} kg{filteredSplit.liters > 0 ? ` • ${formatWeightKgDetailed(filteredSplit.liters)} L óleo` : ""} neste setor
                            </span>
                            {openFolder.collaborator && !openFolder.isFounder && (
                              <div className="mt-1 flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-200 text-[10.5px] font-bold">
                                  <Calendar className="w-3 h-3 text-amber-400" />
                                  <span>Pagto combinado: <strong>{getCollaboratorAgreedPaymentDate(openFolder.collaborator)}</strong></span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCollabPayDateId(openFolder.collaborator!.id);
                                    setEditingCollabPayDateDraft(getCollaboratorAgreedPaymentDate(openFolder.collaborator!));
                                    setActiveTab("caderninho");
                                  }}
                                  className="text-[10.5px] font-black text-amber-300 hover:text-amber-200 underline cursor-pointer"
                                >
                                  ✏️ Editar Data
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          {openFolder.collaborator && (
                            <button
                              type="button"
                              onClick={() =>
                                setGalleryModalState({
                                  isOpen: true,
                                  collaboratorId: openFolder.collaborator!.id,
                                  openPhotoId: null
                                })
                              }
                              className="min-h-[42px] px-3 py-2 bg-slate-900 hover:bg-slate-800 text-cyan-300 font-black text-xs rounded-xl border border-cyan-500/40 flex items-center gap-1.5 cursor-pointer"
                            >
                              <Camera className="w-4 h-4" />
                              <span>
                                Galeria ({galleryPhotos.filter((p) => p.collaboratorId === openFolder.collaborator!.id).length})
                              </span>
                            </button>
                          )}
                          {openFolder.cancelledCount > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                handleClearCancelledReceipts(openFolder.collaborator?.id, openFolder.name)
                              }
                              className="min-h-[42px] px-3 py-2 bg-rose-950/60 hover:bg-rose-600 text-rose-200 hover:text-white font-black text-xs rounded-xl border border-rose-500/40 flex items-center gap-1.5 cursor-pointer"
                            >
                              <Eraser className="w-3.5 h-3.5" />
                              <span>Limpar Estornados ({openFolder.cancelledCount})</span>
                            </button>
                          )}
                          {openFolder.collaborator && !openFolder.isFounder && (
                            <button
                              type="button"
                              onClick={() => openSettlementModal(openFolder.collaborator!, folderPending > 0 ? folderPending : 10)}
                              className="min-h-[44px] px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Coins className="w-4 h-4" />
                              <span>
                                {folderPending > 0
                                  ? `Acertar Saldo (R$ ${folderPending.toFixed(2)})`
                                  : "Registrar Pagamento"}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Quadro de Separação Transparente: Ferro Velho vs Pátio de Vidros */}
                      {(fvStats.activeCount > 0 || vidStats.activeCount > 0) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div className="p-2.5 bg-amber-950/25 border border-amber-500/35 rounded-xl flex items-center justify-between gap-2">
                            <div>
                              <span className="text-[10px] font-black uppercase text-amber-300 block">
                                ♻️ Reciclagem / Ferro Velho ({fvStats.activeCount})
                              </span>
                              <span className="text-[11px] text-slate-300 font-mono">
                                {formatWeightKgDetailed(fvSplit.kg)} kg
                                {fvSplit.liters > 0 ? ` + ${formatWeightKgDetailed(fvSplit.liters)} L óleo` : ""}
                              </span>
                            </div>
                            <strong className="text-base font-mono font-black text-amber-300">
                              R$ {(openFolder.isFounder ? fvStats.founderSavedAmount : fvStats.boughtAmount).toFixed(2)}
                            </strong>
                          </div>

                          <div className="p-2.5 bg-emerald-950/25 border border-emerald-500/35 rounded-xl flex items-center justify-between gap-2">
                            <div>
                              <span className="text-[10px] font-black uppercase text-emerald-300 block">
                                🍾 Pátio de Vidros ({vidStats.activeCount})
                              </span>
                              <span className="text-[11px] text-slate-300 font-mono">{formatWeightKgDetailed(vidStats.weightKg)} kg</span>
                            </div>
                            <strong className="text-base font-mono font-black text-emerald-300">
                              R$ {(openFolder.isFounder ? vidStats.founderSavedAmount : vidStats.boughtAmount).toFixed(2)}
                            </strong>
                          </div>
                        </div>
                      )}

                      {/* Resumo Financeiro da Pasta */}
                      {openFolder.isFounder ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                          <div className="p-3 bg-slate-900 rounded-xl border border-white/10">
                            <span className="text-[10px] uppercase font-bold text-slate-400 block">Pago a Terceiros:</span>
                            <strong className="text-lg font-mono font-black text-white">R$ 0.00</strong>
                          </div>
                          <div className="p-3 bg-slate-900 rounded-xl border border-amber-500/35">
                            <span className="text-[10px] uppercase font-bold text-amber-300 block">
                              👑 Economia {folderSectorFilter === "ferro_velho" ? "(Só Ferro Velho)" : folderSectorFilter === "vidros" ? "(Só Vidros)" : "(Total Somado)"}:
                            </span>
                            <strong className="text-lg font-mono font-black text-amber-300">
                              R$ {sectorFounderSavings.toFixed(2)}
                            </strong>
                          </div>
                          <div className="p-3 bg-slate-900 rounded-xl border border-emerald-500/25">
                            <span className="text-[10px] uppercase font-bold text-emerald-400 block">Devo no Caderninho:</span>
                            <strong className="text-lg font-mono font-black text-emerald-300">R$ 0.00</strong>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                          <div className="p-3 bg-slate-900 rounded-xl border border-white/10">
                            <span className="text-[10px] uppercase font-bold text-slate-400 block">
                              Comprado {folderSectorFilter === "ferro_velho" ? "(Ferro Velho)" : folderSectorFilter === "vidros" ? "(Vidros)" : "(Total)"}:
                            </span>
                            <strong className="text-lg font-mono font-black text-white">
                              R$ {sectorBoughtTotal.toFixed(2)}
                            </strong>
                          </div>
                          <div className="p-3 bg-slate-900 rounded-xl border border-emerald-500/25">
                            <span className="text-[10px] uppercase font-bold text-emerald-400 block">Total Já Pago / Acertado:</span>
                            <strong className="text-lg font-mono font-black text-emerald-300">
                              R$ {folderPaidTotal.toFixed(2)}
                            </strong>
                          </div>
                          <div className="p-3 bg-slate-900 rounded-xl border border-rose-500/35">
                            <span className="text-[10px] uppercase font-bold text-rose-400 block">Quanto Devo no Caderninho:</span>
                            <strong className="text-lg font-mono font-black text-rose-300">
                              R$ {folderPending.toFixed(2)}
                            </strong>
                          </div>
                        </div>
                      )}

                      {/* Ações de Extrato Consolidado da Pasta (Para Grampear) */}
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handlePrintFolderSummary(openFolder, 1)}
                          className="min-h-[42px] px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-xl border border-cyan-500/40 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Printer className="w-4 h-4 text-cyan-400" />
                          <span>Imprimir Extrato da Pasta (1 Via)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePrintFolderSummary(openFolder, 2)}
                          className="min-h-[42px] px-3 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
                        >
                          <Scissors className="w-4 h-4" />
                          <span>Extrato 2 Vias (Empresa + Reciclador)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadFolderPng(openFolder, receiptCopiesMode)}
                          disabled={isGeneratingFunPrint}
                          className="min-h-[42px] px-3 py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>Baixar Extrato PNG (iBleem)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShareFolderFunPrint(openFolder, receiptCopiesMode)}
                          disabled={isGeneratingFunPrint}
                          className="min-h-[42px] px-3 py-2 bg-pink-500 hover:bg-pink-400 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>🐱 Fun Print 57mm ({receiptCopiesMode}×)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShareFolderWhatsApp(openFolder)}
                          className="min-h-[42px] px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
                        >
                          <Share2 className="w-4 h-4" />
                          <span>Resumo WhatsApp</span>
                        </button>
                      </div>
                    </div>

                    {/* Lista de Recibos de Pagamento / Acertos dentro desta Pasta */}
                    {filteredPayments.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-xs font-black uppercase text-amber-300 tracking-wider">
                          🤝 Recibos de Pagamento / Acerto ({activeFolderPayments.length} ativos)
                        </h4>
                        {filteredPayments.map((rec) => {
                          const isConfirmingCancelPay = cancellingPaymentId === rec.id;
                          return (
                          <div
                            key={rec.id}
                            className={`p-3.5 bg-slate-950 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
                              rec.isCancelled ? "border-rose-500/40 opacity-80" : "border-amber-500/30"
                            }`}
                          >
                            <div>
                              <div className="font-black text-white text-sm flex items-center gap-2 flex-wrap">
                                <span className={rec.isCancelled ? "line-through text-slate-400" : ""}>
                                  💸 Acerto Pago: <span className="text-emerald-400 font-mono">R$ {rec.amountPaid.toFixed(2)}</span>{" "}
                                </span>
                                {rec.isCancelled && (
                                  <span className="px-2 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/40 rounded text-[10px] font-black uppercase">
                                    🚫 Estornado
                                  </span>
                                )}
                                <span className="text-[10px] text-slate-400 font-normal">({rec.timestamp})</span>
                              </div>
                              <div className="text-slate-300 mt-0.5 space-y-0.5">
                                {rec.isCancelled ? (
                                  <span>Estornado em {rec.cancelledAt || "—"}</span>
                                ) : (
                                  <>
                                    <div>
                                      Anterior: R$ {rec.previousBalance.toFixed(2).replace(".", ",")} • Pago Agora: R${" "}
                                      {rec.amountPaid.toFixed(2).replace(".", ",")} ({maskBuyerPrivacyText(rec.methodLabel)}) •{" "}
                                      <strong className={rec.remainingBalance > 0 ? "text-amber-300" : "text-emerald-300"}>
                                        {rec.remainingBalance > 0
                                          ? `Falta: R$ ${rec.remainingBalance.toFixed(2).replace(".", ",")}`
                                          : "Quitado"}
                                      </strong>
                                    </div>
                                    {(rec.remainingBalance > 0 || rec.notes) && (
                                      <div className="text-[10.5px] text-cyan-200 font-bold">
                                        {rec.remainingBalance > 0 && rec.remainingMethodLabel
                                          ? `Restante via: ${rec.remainingMethodLabel}`
                                          : ""}
                                        {rec.remainingBalance > 0 && rec.expectedRemainingDate
                                          ? ` • Prev: ${rec.expectedRemainingDate}`
                                          : ""}
                                        {rec.notes ? ` • Obs: ${rec.notes}` : ""}
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => handlePrintPaymentReceipt(rec, 1)}
                                className="min-h-[40px] px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-black text-[11px] rounded-xl border border-white/15 cursor-pointer"
                              >
                                🖨️ 1 Via
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePrintPaymentReceipt(rec, 2)}
                                className="min-h-[40px] px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] rounded-xl cursor-pointer"
                              >
                                ✂️ 2 Vias
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadPaymentPng(rec, receiptCopiesMode)}
                                disabled={isGeneratingFunPrint}
                                className="min-h-[40px] px-2.5 py-1.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-[11px] rounded-xl flex items-center gap-1 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>PNG Inteira</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSharePaymentFunPrint(rec, receiptCopiesMode)}
                                disabled={isGeneratingFunPrint}
                                className="min-h-[40px] px-2.5 py-1.5 bg-pink-500 hover:bg-pink-400 text-slate-950 font-black text-[11px] rounded-xl cursor-pointer"
                              >
                                🐱 Fun Print
                              </button>
                              <button
                                type="button"
                                onClick={() => handleShareReceiptWhatsApp(rec)}
                                className="min-h-[40px] px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-[11px] rounded-xl cursor-pointer"
                              >
                                WhatsApp
                              </button>
                              {!rec.isCancelled ? (
                                isConfirmingCancelPay ? (
                                  <button
                                    type="button"
                                    onClick={() => handleCancelPaymentReceipt(rec)}
                                    className="min-h-[40px] px-2.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-black text-[11px] rounded-xl cursor-pointer"
                                  >
                                    ✓ Confirmar Estorno
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setCancellingPaymentId(rec.id)}
                                    className="min-h-[40px] px-2.5 py-1.5 bg-rose-950/70 hover:bg-rose-600 text-rose-200 hover:text-white font-black text-[11px] rounded-xl border border-rose-500/40 cursor-pointer"
                                  >
                                    🚫 Estornar
                                  </button>
                                )
                              ) : (
                                <>
                                  {restoringPaymentId === rec.id ? (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleRestoreCancelledPaymentReceipt(rec)}
                                        className="min-h-[40px] px-2.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] rounded-xl cursor-pointer"
                                      >
                                        ✓ Sim, Voltar Atrás
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setRestoringPaymentId(null)}
                                        className="min-h-[40px] px-2 py-1.5 bg-slate-800 text-slate-200 font-bold text-[11px] rounded-xl cursor-pointer"
                                      >
                                        Não
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setRestoringPaymentId(rec.id)}
                                      className="min-h-[40px] px-2.5 py-1.5 bg-emerald-500/20 hover:bg-emerald-500 text-emerald-200 hover:text-slate-950 font-black text-[11px] rounded-xl border border-emerald-400/50 cursor-pointer"
                                    >
                                      ↩️ Voltar Atrás
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      markLocalYardMutation();
                                      setPaymentHistory((prev) => prev.filter((p) => p.id !== rec.id));
                                    }}
                                    className="min-h-[40px] px-2.5 bg-slate-900 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300 rounded-xl border border-white/10 cursor-pointer"
                                    title="Remover estorno da lista"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Lista de Compras / Notinhas dentro desta Pasta */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-black uppercase text-emerald-300 tracking-wider">
                        🧾 Notinhas de Compra Salvas na Pasta ({filteredTickets.length})
                      </h4>
                      {filteredTickets.length === 0 ? (
                        <div className="p-4 bg-slate-950 rounded-2xl border border-white/10 text-xs text-slate-400 text-center">
                          Nenhuma notinha deste setor salva nesta pasta ainda.
                        </div>
                      ) : (
                        filteredTickets.map((ticket) => {
                          const isConfirmingCancel = cancellingTicketId === ticket.id;
                          const ticketMonetaryVal = getTicketEffectiveMonetaryValue(ticket);
                          const tkSplit = splitTicketKgAndLiters(ticket.items, ticket.totalWeightKg);
                          return (
                            <div
                              key={ticket.id}
                              className={`p-3.5 bg-slate-950 rounded-2xl border space-y-2 text-xs ${
                                ticket.isCancelled
                                  ? "border-rose-500/40 opacity-85"
                                  : ticket.isScrapPurchase
                                  ? "border-amber-500/35"
                                  : "border-emerald-500/30"
                              }`}
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                <div className="space-y-1">
                                  <div className="font-black text-white text-sm flex items-center gap-2 flex-wrap">
                                    <span
                                      className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase border ${
                                        ticket.isScrapPurchase
                                          ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                                          : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                                      }`}
                                    >
                                      {ticket.isScrapPurchase ? "♻️ Ferro Velho" : "🍾 Pátio de Vidros"}
                                    </span>
                                    <span className={ticket.isCancelled ? "line-through text-slate-400" : ""}>
                                      <strong className="text-emerald-300 font-mono">
                                        R$ {ticketMonetaryVal.toFixed(2).replace(".", ",")}
                                      </strong>{" "}
                                      • {tkSplit.kgTotal > 0 || tkSplit.litersTotal === 0 ? `${formatWeightKgDetailed(tkSplit.kgTotal)} kg` : ""}
                                      {tkSplit.kgTotal > 0 && tkSplit.litersTotal > 0 ? " • " : ""}
                                      {tkSplit.litersTotal > 0 ? `${formatWeightKgDetailed(tkSplit.litersTotal)} L óleo` : ""}
                                    </span>
                                    {ticket.isCancelled && (
                                      <span className="px-2 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/40 rounded text-[10px] font-black uppercase">
                                        🚫 Cancelada / Estornada
                                      </span>
                                    )}
                                    <span className="text-[10px] text-slate-400 font-normal">{ticket.timestamp}</span>
                                  </div>
                                  <div className="text-slate-300">
                                    {ticket.items.map((it) => `${it.quantity}× ${it.name} (${formatQuantityDetailed(it.totalWeightKg, resolveScrapMaterialUnit(it))})`).join(", ")}
                                  </div>
                                  <div className="text-[10.5px] font-bold text-amber-300">
                                    {(() => {
                                      if (ticket.isCancelled) {
                                        return `Estornado em ${ticket.cancelledAt || "—"}${ticket.cancelReason ? ` • ${ticket.cancelReason}` : ""}`;
                                      }
                                      if (String(ticket.paymentStatus || "").startsWith("coleta_propria")) {
                                        return `👑 Coleta Própria (Equivalente R$ ${ticketMonetaryVal.toFixed(2).replace(".", ",")})`;
                                      }
                                      const tkPaidNow = getTicketPaidNowAmount(ticket);
                                      const tkRemaining = Math.max(0, roundCurrencyBrl((ticket.totalPaid || 0) - tkPaidNow));
                                      if (tkPaidNow > 0 && tkRemaining > 0) {
                                        return `💸 Entrada R$ ${tkPaidNow.toFixed(2).replace(".", ",")} (${ticket.paidNowMethodLabel || "Dinheiro"}) • Falta R$ ${tkRemaining.toFixed(2).replace(".", ",")} (${ticket.remainingMethodLabel || "Pix ou Dinheiro"} • Prev: ${resolveTicketAgreedPaymentDate(ticket)})`;
                                      }
                                      if (ticket.paymentStatus === "pago_na_hora") {
                                        return `💵 Pago na Hora no Portão (${ticket.paidNowMethodLabel || "Dinheiro"})`;
                                      }
                                      return `📓 Lançado no Caderninho • Pagto combinado: ${resolveTicketAgreedPaymentDate(ticket)}`;
                                    })()}
                                  </div>
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handlePrintGlassTicket(ticket, 1)}
                                    className="min-h-[40px] px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-black text-[11px] rounded-xl border border-white/15 cursor-pointer"
                                  >
                                    🖨️ 1 Via
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handlePrintGlassTicket(ticket, 2)}
                                    className="min-h-[40px] px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] rounded-xl cursor-pointer"
                                  >
                                    ✂️ 2 Vias
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadTicketPng(ticket, receiptCopiesMode)}
                                    disabled={isGeneratingFunPrint}
                                    className="min-h-[40px] px-2.5 py-1.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-[11px] rounded-xl flex items-center gap-1 cursor-pointer"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>PNG Inteira</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleShareTicketFunPrint(ticket, receiptCopiesMode)}
                                    disabled={isGeneratingFunPrint}
                                    className="min-h-[40px] px-2.5 py-1.5 bg-pink-500 hover:bg-pink-400 text-slate-950 font-black text-[11px] rounded-xl cursor-pointer"
                                  >
                                    🐱 Fun Print
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleShareGlassTicketWhatsApp(ticket)}
                                    className="min-h-[40px] px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black text-[11px] rounded-xl cursor-pointer"
                                  >
                                    WhatsApp
                                  </button>
                                  {!ticket.isCancelled ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCancellingTicketId(isConfirmingCancel ? null : ticket.id);
                                        setCancelTicketReasonDraft("");
                                      }}
                                      className="min-h-[40px] px-2.5 py-1.5 bg-rose-950/70 hover:bg-rose-600 text-rose-200 hover:text-white font-black text-[11px] rounded-xl border border-rose-500/40 cursor-pointer"
                                    >
                                      🚫 Cancelar
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRestoringTicketId(restoringTicketId === ticket.id ? null : ticket.id)
                                      }
                                      className="min-h-[40px] px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500 active:scale-95 text-emerald-200 hover:text-slate-950 font-black text-[11px] rounded-xl border border-emerald-400/50 cursor-pointer touch-manipulation select-none"
                                    >
                                      ↩️ Voltar Atrás (Restaurar)
                                    </button>
                                  )}
                                </div>
                              </div>

                              {restoringTicketId === ticket.id && ticket.isCancelled && (
                                <div className="p-3 bg-emerald-950/40 border border-emerald-400/50 rounded-xl space-y-2">
                                  <div className="text-[11px] font-black text-emerald-200">
                                    ↩️ Restaurar esta compra cancelada por engano? Vai devolver {tkSplit.kgTotal > 0 ? `${formatWeightKgDetailed(tkSplit.kgTotal)} kg` : ""}{tkSplit.kgTotal > 0 && tkSplit.litersTotal > 0 ? " + " : ""}{tkSplit.litersTotal > 0 ? `${formatWeightKgDetailed(tkSplit.litersTotal)} L óleo` : ""} ao estoque, atualizar o Caderninho e o Caixa do PDV.
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handleRestoreCancelledPurchaseTicket(ticket)}
                                      className="min-h-[40px] px-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl cursor-pointer touch-manipulation select-none"
                                    >
                                      ✓ Sim, Voltar Atrás
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setRestoringTicketId(null)}
                                      className="min-h-[40px] px-3 bg-slate-800 text-slate-200 font-bold text-xs rounded-xl cursor-pointer"
                                    >
                                      Fechar
                                    </button>
                                  </div>
                                </div>
                              )}

                              {isConfirmingCancel && !ticket.isCancelled && (
                                <div className="p-3 bg-rose-950/35 border border-rose-500/40 rounded-xl space-y-2">
                                  <div className="text-[11px] font-black text-rose-200">
                                    ⚠️ Estornar esta compra? Reverte Estoque, Caderninho e PDV.
                                  </div>
                                  <div className="flex flex-col sm:flex-row gap-2">
                                    <input
                                      type="text"
                                      value={cancelTicketReasonDraft}
                                      onChange={(e) => setCancelTicketReasonDraft(e.target.value)}
                                      placeholder="Motivo opcional"
                                      className="flex-1 min-h-[40px] bg-slate-900 border border-rose-500/35 rounded-xl px-3 text-xs text-white outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleCancelPurchaseTicket(ticket, cancelTicketReasonDraft)}
                                      className="min-h-[40px] px-3.5 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs rounded-xl cursor-pointer"
                                    >
                                      ✓ Confirmar
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {visibleFolders.map((folder) => {
                    const fvStats = folder.sectorBreakdown.ferroVelho;
                    const vidStats = folder.sectorBreakdown.vidros;
                    const activeSectorStats =
                      folderSectorFilter === "ferro_velho"
                        ? fvStats
                        : folderSectorFilter === "vidros"
                        ? vidStats
                        : folder.sectorBreakdown.all;
                    const activeFolderPayments = folder.payments.filter((p) => !p.isCancelled);
                    const activeDocs = activeSectorStats.activeCount + activeFolderPayments.length;
                    const fvSplit = fvStats.tickets
                      .filter((t) => !t.isCancelled)
                      .reduce(
                        (acc, tk) => {
                          const sp = splitTicketKgAndLiters(tk.items, tk.totalWeightKg);
                          return { kg: roundWeightKg(acc.kg + sp.kgTotal), liters: roundWeightKg(acc.liters + sp.litersTotal) };
                        },
                        { kg: 0, liters: 0 }
                      );
                    const sectorSplit =
                      folderSectorFilter === "ferro_velho"
                        ? fvSplit
                        : folderSectorFilter === "vidros"
                        ? { kg: roundWeightKg(vidStats.weightKg), liters: 0 }
                        : { kg: roundWeightKg(fvSplit.kg + vidStats.weightKg), liters: fvSplit.liters };
                    const sectorBought = activeSectorStats.boughtAmount;
                    const sectorFounderSaved = activeSectorStats.founderSavedAmount;

                    const folderPaid = folder.isFounder
                      ? 0
                      : folder.sectorBreakdown.all.activeCount === 0 && activeFolderPayments.length === 0
                      ? 0
                      : folder.collaborator
                      ? folder.collaborator.totalPaid
                      : folder.totalPaidDirectAmount;
                    const folderPending = folder.isFounder
                      ? 0
                      : folder.sectorBreakdown.all.activeCount === 0 && activeFolderPayments.length === 0
                      ? 0
                      : folder.collaborator
                      ? folder.collaborator.balancePending
                      : 0;

                    return (
                      <button
                        key={folder.key}
                        type="button"
                        onClick={() => setSelectedFolderKey(folder.key)}
                        className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer touch-manipulation active:scale-[0.99] space-y-2.5 ${
                          folderPending > 0
                            ? "bg-slate-950 border-rose-500/45 hover:border-rose-400"
                            : folder.isFounder
                            ? "bg-amber-950/15 border-amber-500/35 hover:border-amber-400"
                            : "bg-slate-950 border-cyan-500/25 hover:border-cyan-400"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Folder className={`w-6 h-6 shrink-0 ${folder.isFounder ? "text-amber-400" : folderPending > 0 ? "text-rose-400" : "text-cyan-400"}`} />
                            <div className="min-w-0">
                              <strong className="text-sm font-black text-white truncate block">{folder.name}</strong>
                              <span className="text-[10.5px] text-slate-400 block">
                                {activeDocs} {activeDocs === 1 ? "recibo ativo" : "recibos ativos"} • {formatWeightKgDetailed(sectorSplit.kg)} kg{sectorSplit.liters > 0 ? ` + ${formatWeightKgDetailed(sectorSplit.liters)} L` : ""}
                                {folder.cancelledCount > 0 ? ` (${folder.cancelledCount} estornado${folder.cancelledCount > 1 ? "s" : ""})` : ""}
                              </span>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                        </div>

                        {/* Resumo separado Vidros vs Ferro Velho dentro do card da pasta */}
                        {(fvStats.activeCount > 0 || vidStats.activeCount > 0) && (
                          <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                            <div className="px-2 py-1 rounded-lg bg-amber-950/35 border border-amber-500/30 text-amber-200 truncate">
                              ♻️ FV: R$ {(folder.isFounder ? fvStats.founderSavedAmount : fvStats.boughtAmount).toFixed(2)} ({formatWeightKgDetailed(fvSplit.kg)}kg{fvSplit.liters > 0 ? ` + ${formatWeightKgDetailed(fvSplit.liters)}L` : ""})
                            </div>
                            <div className="px-2 py-1 rounded-lg bg-emerald-950/35 border border-emerald-500/30 text-emerald-200 truncate">
                              🍾 Vidro: R$ {(folder.isFounder ? vidStats.founderSavedAmount : vidStats.boughtAmount).toFixed(2)} ({formatWeightKgDetailed(vidStats.weightKg)}kg)
                            </div>
                          </div>
                        )}

                        {folder.isFounder ? (
                          <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-white/10 text-[10.5px]">
                            <div>
                              <span className="text-slate-400 block">
                                {folderSectorFilter === "ferro_velho" ? "Só Ferro Velho" : folderSectorFilter === "vidros" ? "Só Vidros" : "Coleta Própria"}
                              </span>
                              <strong className="font-mono text-amber-300">R$ {sectorFounderSaved.toFixed(2)}</strong>
                            </div>
                            <div>
                              <span className="text-emerald-400 block">Pago</span>
                              <strong className="font-mono text-emerald-300">R$ 0.00</strong>
                            </div>
                            <div className="text-right">
                              <span className="text-slate-400 block">Devo</span>
                              <strong className="font-mono text-emerald-400">R$ 0.00</strong>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-white/10 text-[10.5px]">
                            <div>
                              <span className="text-slate-400 block">
                                {folderSectorFilter === "ferro_velho" ? "Comprei FV" : folderSectorFilter === "vidros" ? "Comprei Vidro" : "Comprei"}
                              </span>
                              <strong className="font-mono text-white">R$ {sectorBought.toFixed(2)}</strong>
                            </div>
                            <div>
                              <span className="text-emerald-400 block">Pago</span>
                              <strong className="font-mono text-emerald-300">R$ {folderPaid.toFixed(2)}</strong>
                            </div>
                            <div className="text-right">
                              <span className="text-rose-400 block">Devo</span>
                              <strong className={`font-mono ${folderPending > 0 ? "text-rose-300" : "text-emerald-400"}`}>
                                R$ {folderPending.toFixed(2)}
                              </strong>
                            </div>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {/* HISTÓRICO DE NOTINHAS / TÍQUETES DE COMPRA NO PORTÃO */}
          <div className="bg-slate-900 border border-white/10 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="border-b border-white/10 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase text-emerald-400 tracking-wider block">
                  Comprovantes &amp; Cupons — {folderSectorFilter === "ferro_velho" ? "♻️ Só Ferro Velho" : folderSectorFilter === "vidros" ? "🍾 Só Vidros" : "📦 Vidros & Ferro Velho"}
                </span>
                <h3 className="text-lg font-black text-white flex items-center gap-2 mt-0.5">
                  <Printer className="w-5 h-5 text-emerald-400" />
                  Histórico Geral de Notinhas ({
                    purchaseHistory.filter((t) =>
                      folderSectorFilter === "ferro_velho"
                        ? Boolean(t.isScrapPurchase)
                        : folderSectorFilter === "vidros"
                        ? !t.isScrapPurchase
                        : true
                    ).length
                  })
                </h3>
              </div>
            </div>

            {purchaseHistory.filter((t) =>
              folderSectorFilter === "ferro_velho"
                ? Boolean(t.isScrapPurchase)
                : folderSectorFilter === "vidros"
                ? !t.isScrapPurchase
                : true
            ).length === 0 ? (
              <div className="py-6 text-center text-slate-400 text-xs">
                Nenhuma compra finalizada neste setor ainda. Ao finalizar na aba "Bipar &amp; Comprar" ou na Balança Digital, o recibo aparecerá aqui e na Pasta do Colaborador!
              </div>
            ) : (
              <div className="space-y-2.5">
                {purchaseHistory
                  .filter((t) =>
                    folderSectorFilter === "ferro_velho"
                      ? Boolean(t.isScrapPurchase)
                      : folderSectorFilter === "vidros"
                      ? !t.isScrapPurchase
                      : true
                  )
                  .map((ticket) => {
                  const isConfirmingCancel = cancellingTicketId === ticket.id;
                  const ticketVal = getTicketEffectiveMonetaryValue(ticket);
                  const tkSplit = splitTicketKgAndLiters(ticket.items, ticket.totalWeightKg);
                  return (
                    <div
                      key={ticket.id}
                      className={`p-4 bg-slate-950 rounded-2xl border space-y-2.5 text-xs ${
                        ticket.isCancelled ? "border-rose-500/40 opacity-85" : ticket.isScrapPurchase ? "border-amber-500/30" : "border-emerald-500/20"
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="font-black text-white text-sm flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase border ${
                                ticket.isScrapPurchase
                                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                                  : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                              }`}
                            >
                              {ticket.isScrapPurchase ? "♻️ Ferro Velho" : "🍾 Vidros"}
                            </span>
                            <span className={ticket.isCancelled ? "line-through text-slate-400" : ""}>
                              🧾 {ticket.collectorName} • <strong className="text-emerald-300 font-mono">R$ {ticketVal.toFixed(2).replace(".", ",")}</strong>
                            </span>
                            {ticket.isCancelled && (
                              <span className="px-2 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/40 rounded-md text-[10px] font-black uppercase">
                                🚫 Cancelada / Estornada
                              </span>
                            )}
                            <span className="text-[10px] text-slate-400 font-normal">{ticket.timestamp}</span>
                          </div>
                          <div className="text-slate-300">
                            {!ticket.isScrapPurchase && (
                              <strong className="text-emerald-400 font-mono">{ticket.totalBottles} un </strong>
                            )}
                            ({tkSplit.kgTotal > 0 || tkSplit.litersTotal === 0 ? `${formatWeightKgDetailed(tkSplit.kgTotal)} kg` : ""}
                            {tkSplit.kgTotal > 0 && tkSplit.litersTotal > 0 ? " + " : ""}
                            {tkSplit.litersTotal > 0 ? `${formatWeightKgDetailed(tkSplit.litersTotal)} L óleo` : ""}) •{" "}
                            {ticket.items.map((it) => `${it.quantity}× ${it.name}`).join(", ")}
                          </div>
                          <div className="text-[10.5px] font-bold text-amber-300">
                            {(() => {
                              if (ticket.isCancelled) {
                                return (
                                  <span className="text-rose-300">
                                    Estornado em {ticket.cancelledAt || "—"}
                                    {ticket.cancelReason ? ` • Motivo: ${ticket.cancelReason}` : ""} (Estoque, Caderninho & PDV revertidos)
                                  </span>
                                );
                              }
                              if (String(ticket.paymentStatus || "").startsWith("coleta_propria")) {
                                return `👑 Coleta Própria (Equivalente R$ ${ticketVal.toFixed(2).replace(".", ",")})`;
                              }
                              const tkPaidNow = getTicketPaidNowAmount(ticket);
                              const tkRemaining = Math.max(0, roundCurrencyBrl((ticket.totalPaid || 0) - tkPaidNow));
                              if (tkPaidNow > 0 && tkRemaining > 0) {
                                return `💸 Entrada R$ ${tkPaidNow.toFixed(2).replace(".", ",")} (${ticket.paidNowMethodLabel || "Dinheiro"}) • Falta R$ ${tkRemaining.toFixed(2).replace(".", ",")} (${ticket.remainingMethodLabel || "Pix ou Dinheiro"})`;
                              }
                              if (ticket.paymentStatus === "pago_na_hora") {
                                return `💵 Pago na Hora (${ticket.paidNowMethodLabel || "Dinheiro"}): R$ ${ticketVal.toFixed(2).replace(".", ",")}`;
                              }
                              return `📓 Lançado no Caderninho: R$ ${ticketVal.toFixed(2).replace(".", ",")}`;
                            })()}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handlePrintGlassTicket(ticket, 1)}
                            className="min-h-[42px] px-3 py-2 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-black text-xs rounded-xl border border-emerald-500/40 flex items-center gap-1.5 cursor-pointer touch-manipulation select-none"
                          >
                            <Printer className="w-4 h-4 text-emerald-400" />
                            <span>1 Via</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintGlassTicket(ticket, 2)}
                            className="min-h-[42px] px-3 py-2 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer touch-manipulation select-none"
                          >
                            <Scissors className="w-4 h-4" />
                            <span>2 Vias</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadTicketPng(ticket, receiptCopiesMode)}
                            disabled={isGeneratingFunPrint}
                            className="min-h-[42px] px-3 py-2 bg-cyan-400 hover:bg-cyan-300 active:scale-95 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer touch-manipulation select-none"
                          >
                            <Download className="w-4 h-4" />
                            <span>PNG Inteira</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShareTicketFunPrint(ticket, receiptCopiesMode)}
                            disabled={isGeneratingFunPrint}
                            className="min-h-[42px] px-3 py-2 bg-pink-500 hover:bg-pink-400 active:scale-95 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer touch-manipulation select-none"
                          >
                            <span>🐱 Fun Print</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShareGlassTicketWhatsApp(ticket)}
                            className="min-h-[42px] px-3 py-2 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 cursor-pointer touch-manipulation select-none"
                          >
                            <Share2 className="w-4 h-4" />
                            <span>WhatsApp</span>
                          </button>
                          {!ticket.isCancelled ? (
                            <button
                              type="button"
                              onClick={() => {
                                setCancellingTicketId(isConfirmingCancel ? null : ticket.id);
                                setCancelTicketReasonDraft("");
                              }}
                              className="min-h-[42px] px-3 py-2 bg-rose-950/70 hover:bg-rose-600 text-rose-200 hover:text-white font-black text-xs rounded-xl border border-rose-500/40 flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95"
                            >
                              <RotateCcw className="w-4 h-4" />
                              <span>Cancelar Compra</span>
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setRestoringTicketId(restoringTicketId === ticket.id ? null : ticket.id)
                                }
                                className="min-h-[42px] px-3 py-2 bg-emerald-500/20 hover:bg-emerald-500 active:scale-95 text-emerald-200 hover:text-slate-950 font-black text-xs rounded-xl border border-emerald-400/50 flex items-center gap-1.5 cursor-pointer touch-manipulation select-none"
                              >
                                <RotateCcw className="w-4 h-4" />
                                <span>↩️ Voltar Atrás (Restaurar)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  markLocalYardMutation();
                                  setPurchaseHistory((prev) => prev.filter((t) => t.id !== ticket.id));
                                }}
                                className="min-h-[42px] px-3 bg-slate-900 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300 font-bold text-xs rounded-xl border border-white/10 flex items-center gap-1 cursor-pointer"
                                title="Remover registro cancelado da lista"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {restoringTicketId === ticket.id && ticket.isCancelled && (
                        <div className="p-3 bg-emerald-950/40 border border-emerald-400/50 rounded-xl space-y-2">
                          <div className="text-[11px] font-black text-emerald-200">
                            ↩️ Restaurar esta compra cancelada por engano? Vai devolver {tkSplit.kgTotal > 0 ? `${formatWeightKgDetailed(tkSplit.kgTotal)} kg` : ""}{tkSplit.kgTotal > 0 && tkSplit.litersTotal > 0 ? " + " : ""}{tkSplit.litersTotal > 0 ? `${formatWeightKgDetailed(tkSplit.litersTotal)} L óleo` : ""} ao estoque, atualizar o Caderninho e restaurar o lançamento no PDV.
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleRestoreCancelledPurchaseTicket(ticket)}
                              className="min-h-[42px] px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase rounded-xl cursor-pointer touch-manipulation select-none"
                            >
                              ✓ Sim, Voltar Atrás
                            </button>
                            <button
                              type="button"
                              onClick={() => setRestoringTicketId(null)}
                              className="min-h-[42px] px-3 bg-slate-800 text-slate-200 font-bold text-xs rounded-xl cursor-pointer"
                            >
                              Fechar
                            </button>
                          </div>
                        </div>
                      )}

                      {isConfirmingCancel && !ticket.isCancelled && (
                        <div className="p-3 bg-rose-950/35 border border-rose-500/40 rounded-xl space-y-2">
                          <div className="text-[11px] font-black text-rose-200">
                            ⚠️ Estornar esta compra? Vai retirar {tkSplit.kgTotal > 0 ? `${formatWeightKgDetailed(tkSplit.kgTotal)} kg` : ""}{tkSplit.kgTotal > 0 && tkSplit.litersTotal > 0 ? " + " : ""}{tkSplit.litersTotal > 0 ? `${formatWeightKgDetailed(tkSplit.litersTotal)} L óleo` : ""} do estoque, reverter o Caderninho e cancelar a saída de R$ {ticket.totalPaid.toFixed(2)} no PDV.
                          </div>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={cancelTicketReasonDraft}
                              onChange={(e) => setCancelTicketReasonDraft(e.target.value)}
                              placeholder="Motivo opcional (ex: Desistência, erro de peso, troca de material)"
                              className="flex-1 min-h-[42px] bg-slate-900 border border-rose-500/35 rounded-xl px-3 text-xs text-white outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleCancelPurchaseTicket(ticket, cancelTicketReasonDraft)}
                              className="min-h-[42px] px-4 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase rounded-xl cursor-pointer touch-manipulation select-none"
                            >
                              ✓ Confirmar Cancelamento
                            </button>
                            <button
                              type="button"
                              onClick={() => setCancellingTicketId(null)}
                              className="min-h-[42px] px-3 bg-slate-800 text-slate-200 font-bold text-xs rounded-xl cursor-pointer"
                            >
                              Voltar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* CARGAS DESPACHADAS PARA O CAMINHÃO DO VICTOR */}
          <div className="bg-slate-900 border border-white/10 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="border-b border-white/10 pb-3">
              <span className="text-[10px] font-black uppercase text-emerald-400 tracking-wider block">
                Grandes Entregas para a Empresa de Vidros
              </span>
              <h3 className="text-lg font-black text-white flex items-center gap-2 mt-0.5">
                <Truck className="w-5 h-5 text-emerald-400" />
                Histórico de Cargas Despachadas para a Usina de Vidros
              </h3>
            </div>

            {truckShipments.length === 0 ? (
              <div className="py-6 text-center text-slate-400 text-xs">
                Nenhuma grande carga despachada ainda. Ao juntar as toneladas, clique em "Despachar Carga para Usina" para arquivar o lote e zerar o pátio para o próximo ciclo!
              </div>
            ) : (
              <div className="space-y-2.5">
                {truckShipments.map((ship) => (
                  <div
                    key={ship.id}
                    className="p-4 bg-slate-950 rounded-2xl border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-black text-white text-sm flex items-center gap-2">
                        <span>🚚 {sanitizeGlassBuyerLabel(ship.buyerName)}</span>
                        <span className="text-[10px] text-slate-400 font-normal">{ship.timestamp}</span>
                      </div>
                      <div className="text-slate-400 mt-1">
                        Garrafas: <strong>{ship.totalBottles} unidades</strong> • Detalhes: {ship.summaryText}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-emerald-400 font-mono font-black text-base">
                        {ship.totalWeightTon.toFixed(2)} Toneladas ({formatWeightKgDetailed(ship.totalWeightKg)} kg)
                      </div>
                      <div className="text-amber-400 font-mono font-bold">
                        Recebido: R$ {ship.grossRevenueReceived.toFixed(2)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* HISTÓRICO DE RECIBOS DE PAGAMENTO AOS COLABORADORES */}
          <div className="bg-slate-900 border border-white/10 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="border-b border-white/10 pb-3">
              <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider block">
                Pagamentos Realizados
              </span>
              <h3 className="text-lg font-black text-white flex items-center gap-2 mt-0.5">
                <FileText className="w-5 h-5 text-amber-400" />
                Recibos de Acertos com Colaboradores (Bolsa Família / Caminhão)
              </h3>
            </div>

            {paymentHistory.length === 0 ? (
              <div className="py-6 text-center text-slate-400 text-xs">
                Nenhum pagamento registrado ainda. Quando fizer o acerto de um colaborador, o recibo aparecerá aqui e na Pasta dele!
              </div>
            ) : (
              <div className="space-y-2.5">
                {paymentHistory.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-4 bg-slate-950 rounded-2xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-black text-white text-sm flex items-center gap-2">
                        <span>🤝 {rec.collaboratorName}</span>
                        <span className="text-[10px] text-slate-400 font-normal">{rec.timestamp}</span>
                      </div>
                      <div className="text-slate-300 mt-0.5">
                        Anterior: R$ {rec.previousBalance.toFixed(2).replace(".", ",")} • Forma:{" "}
                        <strong className="text-amber-400">{maskBuyerPrivacyText(rec.methodLabel)}</strong>
                        {rec.remainingBalance > 0 && rec.remainingMethodLabel && (
                          <span className="text-cyan-300 font-bold"> • Restante via {rec.remainingMethodLabel}</span>
                        )}
                        {rec.remainingBalance > 0 && rec.expectedRemainingDate && (
                          <span className="text-amber-200 font-bold"> • Prev: {rec.expectedRemainingDate}</span>
                        )}
                        {rec.notes && ` • Obs: ${rec.notes}`}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap justify-between sm:justify-end">
                      <div className="text-right mr-1">
                        <div className="text-emerald-400 font-mono font-black text-sm">
                          Pago: R$ {rec.amountPaid.toFixed(2).replace(".", ",")}
                        </div>
                        <span className={`text-[10px] font-bold block ${rec.remainingBalance > 0 ? "text-amber-300" : "text-slate-400"}`}>
                          {rec.remainingBalance > 0
                            ? `Falta: R$ ${rec.remainingBalance.toFixed(2).replace(".", ",")}`
                            : "Quitado (R$ 0,00)"}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handlePrintPaymentReceipt(rec, 1)}
                        className="min-h-[38px] px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-black text-[11px] rounded-xl border border-white/15 cursor-pointer"
                      >
                        🖨️ 1 Via
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePrintPaymentReceipt(rec, 2)}
                        className="min-h-[38px] px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] rounded-xl cursor-pointer"
                      >
                        ✂️ 2 Vias
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadPaymentPng(rec, receiptCopiesMode)}
                        disabled={isGeneratingFunPrint}
                        className="min-h-[38px] px-2.5 py-1.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-[11px] rounded-xl flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>PNG Inteira</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSharePaymentFunPrint(rec, receiptCopiesMode)}
                        disabled={isGeneratingFunPrint}
                        className="min-h-[38px] px-2.5 py-1.5 bg-pink-500 hover:bg-pink-400 text-slate-950 font-black text-[11px] rounded-xl cursor-pointer"
                      >
                        🐱 Fun Print
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShareReceiptWhatsApp(rec)}
                        className="min-h-[38px] px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs rounded-xl transition-all flex items-center gap-1 cursor-pointer touch-manipulation"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 5: GUIA DE PLÁSTICOS & PRODUTOS DO MERCADO            */}
      {/* ========================================================= */}
      {activeTab === "guia_plasticos" && (
        <PlasticRecyclingGuidePanel
          onJumpToScaleCategory={(matId) => handleSelectMaterialForScale(matId)}
        />
      )}

      {/* ========================================================= */}
      {/* ABA 6: RELATÓRIOS DIÁRIOS, ACUMULADOS & BAIXA CARROCINHA  */}
      {/* ========================================================= */}
      {activeTab === "relatorios" && (
        <RecyclingReportsPanel
          purchaseHistory={purchaseHistory}
          scrapSalesHistory={scrapSalesHistory}
          paymentHistory={paymentHistory}
          truckShipments={truckShipments}
          catalog={catalog}
          otherScrapMaterials={otherScrapMaterials}
          collaborators={collaborators}
          scrapBuyers={scrapBuyers}
          cashCycleOpeningFloat={cashCycleOpeningFloat}
          cashCycleStartedAtIso={cashCycleStartedAtIso}
          cashCycleClosings={cashCycleClosings}
          cashAdjustments={cashAdjustments}
          sellPricePerKg={sellPricePerKg}
          storeName={loadPrinterConfig().storeName?.trim() || loadCompanyProfile().name?.trim() || "FERRO VELHO DW"}
          storeCnpj={loadPrinterConfig().storeCnpjCpf?.trim() || loadCompanyProfile().cnpjCpf?.trim() || ""}
          isGeneratingFunPrint={isGeneratingFunPrint}
          onSaveScrapBuyers={(nextBuyers) => {
            markLocalYardMutation();
            setScrapBuyers(nextBuyers);
          }}
          onUpdateOpeningFloat={(nextFloat) => {
            markLocalYardMutation();
            setCashCycleOpeningFloat(nextFloat);
          }}
          onAddCashAdjustment={({ kind, amount, description, paymentMethod }) => {
            const nowMs = Date.now();
            const adjId = `fv_cash_adj_${nowMs}_${Math.random().toString(36).slice(2, 5)}`;
            const pdvEventId = syncToPdvCash && onSyncFinancialEventToPDV ? `pdv_${adjId}` : undefined;
            const entry: RecyclingCashAdjustment = {
              id: adjId,
              timestamp: new Date(nowMs).toLocaleString("pt-BR"),
              kind,
              amount,
              description,
              paymentMethod,
              syncedPdvEventId: pdvEventId
            };
            markLocalYardMutation();
            setCashAdjustments((prev) => [entry, ...prev.slice(0, 99)]);
            if (pdvEventId && onSyncFinancialEventToPDV) {
              onSyncFinancialEventToPDV({
                id: pdvEventId,
                type: kind === "suprimento" ? "entrada" : "saida",
                amount,
                description: `${kind === "suprimento" ? "[SUPRIMENTO FV]" : "[SANGRIA / FIADO FV]"} ${description}`,
                paymentMethod,
                category: kind === "suprimento" ? "suprimento" : "sangria",
                clientName: "Caixa Ferro Velho"
              });
            }
            if (showNotification) {
              showNotification(
                kind === "suprimento"
                  ? `Suprimento de +R$ ${amount.toFixed(2).replace(".", ",")} lançado no caixa! 💵✅`
                  : `Sangria / Fiado de −R$ ${amount.toFixed(2).replace(".", ",")} descontada do caixa! 🧾✅`,
                "success"
              );
            }
          }}
          onRemoveCashAdjustment={(adjId) => {
            const target = cashAdjustments.find((a) => a.id === adjId);
            markLocalYardMutation();
            setCashAdjustments((prev) => prev.filter((a) => a.id !== adjId));
            if (target?.syncedPdvEventId && onCancelSyncedFinancialEventFromPDV) {
              onCancelSyncedFinancialEventFromPDV(target.syncedPdvEventId, "Desfeito no Raio-X Reciclagem");
            }
            if (showNotification) {
              showNotification("Lançamento removido do ciclo do caixa!", "info");
            }
          }}
          onCloseCashCycle={(closure, nextOpeningFloat) => {
            markLocalYardMutation();
            setCashCycleClosings((prev) => [closure, ...prev.slice(0, 59)]);
            setCashCycleOpeningFloat(nextOpeningFloat);
            setCashCycleStartedAtIso(new Date().toISOString());
            if (showNotification) {
              showNotification(
                `Caixa do ciclo fechado! Sobrou R$ ${closure.cashFreeAfterDebt.toFixed(2).replace(".", ",")} livres • Novo ciclo aberto com R$ ${nextOpeningFloat.toFixed(2).replace(".", ",")}. 🔒✅`,
                "success"
              );
            }
          }}
          onOpenCarrocinhaBatchSaleModal={(buyerId) => {
            setCarrocinhaPreselectedBuyerId(buyerId || null);
            setShowCarrocinhaSaleModal(true);
          }}
          onOpenSingleScrapSaleModal={(matId) => {
            const mat = otherScrapMaterials.find((m) => m.id === matId);
            if (!mat) return;
            const sellP = Math.max(0, Number(mat.sellPricePerKg) || 0);
            setSellingScrapMaterial(mat);
            setScrapSaleKgDraft(mat.stockKg > 0 ? String(mat.stockKg) : "");
            setScrapSaleUnitsDraft((mat.stockUnits || 0) > 0 ? String(mat.stockUnits) : "");
            setScrapSaleTotalValueDraft(mat.stockKg > 0 && sellP > 0 ? (mat.stockKg * sellP).toFixed(2) : "");
            setScrapSaleBuyerDraft("");
            setScrapSaleOriginType("compra");
          }}
          onOpenGlassDispatchModal={() => setShowTruckDispatchModal(true)}
          onPrintReport57mm={(payload) => {
            const config = { ...loadPrinterConfig(), ...printerConfigState };
            const html = buildThermalDocumentHtmlFromPayload(payload, config);
            executeThermalPrint(
              html,
              () => {
                if (showNotification) showNotification("Relatório do dia enviado para impressão 57mm! 🖨️", "success");
              },
              () => {
                if (showNotification) showNotification("Use o botão PNG Inteira para abrir no app iBleem / Fun Print.", "warning");
              }
            );
          }}
          onDownloadReportPng={async (payload, dateTag) => {
            await openFullReceiptPngPreviewAndDownload({
              title: payload.title || "Balanço / Relatório do Dia",
              subtitle: payload.subtitle || "Ferro Velho & Reciclagem",
              copies: 1,
              buildForCopies: async (copies) => {
                const blob = await generateMiniPrint57mmPngBlob({ ...payload, copies }, "image/jpeg");
                return { blob, filename: `${dateTag}_57mm_galeria.jpg` };
              }
            });
          }}
          onShareFunPrint57mm={async (payload, dateTag) => {
            setIsGeneratingFunPrint(true);
            try {
              const blob = await generateMiniPrint57mmPngBlob({ ...payload, copies: 1 }, "image/jpeg");
              const res = await shareOrDownloadReceiptPng(
                blob,
                `${dateTag}_57mm_galeria.jpg`,
                payload.title || "Balanço do Dia 57mm"
              );
              if (showNotification) {
                showNotification(
                  res === "shared"
                    ? "Notinha 57mm enviada! Escolha Fun Print ou iBleem para imprimir. 🐱🖨️"
                    : "Notinha 57mm salva nos Downloads! Abra no app Fun Print -> Imprimir Imagem. 🐱📥",
                  "success"
                );
              }
            } catch (err: any) {
              if (showNotification) showNotification(err?.message || "Erro ao gerar notinha 57mm para Fun Print.", "error");
            } finally {
              setIsGeneratingFunPrint(false);
            }
          }}
          onShareReportWhatsApp={(text) => {
            const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
            window.open(url, "_blank");
          }}
          onFixTicketAsPaid={(ticketId, method) => {
            const targetTicket = purchaseHistory.find((t) => t.id === ticketId);
            if (
              !targetTicket ||
              targetTicket.isCancelled ||
              targetTicket.isFounder ||
              targetTicket.paymentStatus !== "pendente_caderninho"
            ) {
              return;
            }
            const fullPaid = roundCurrencyBrl(targetTicket.totalPaid || 0);
            const prevPaidNow = roundCurrencyBrl(targetTicket.paidNowAmount || 0);
            const deltaPaid = Math.max(0, roundCurrencyBrl(fullPaid - prevPaidNow));
            const prevRemaining = Math.max(0, roundCurrencyBrl(targetTicket.remainingToPay ?? deltaPaid));
            const methodLabel = method === "pix" ? "Pix" : "Dinheiro";

            markLocalYardMutation();
            setPurchaseHistory((prev) =>
              prev.map((t) =>
                t.id === ticketId
                  ? {
                      ...t,
                      paymentStatus: "pago_na_hora",
                      paidNowAmount: fullPaid,
                      remainingToPay: 0,
                      paidNowMethodLabel: methodLabel,
                      remainingMethodLabel: undefined
                    }
                  : t
              )
            );
            setCollaborators((prev) =>
              prev.map((c) => {
                if (c.isFounder) return c;
                const matchesById = targetTicket.collaboratorId && c.id === targetTicket.collaboratorId;
                const matchesByName =
                  !targetTicket.collaboratorId &&
                  c.name.trim().toLowerCase() === targetTicket.collectorName.trim().toLowerCase();
                if (!matchesById && !matchesByName) return c;
                const nextPaid = roundCurrencyBrl((c.totalPaid || 0) + deltaPaid);
                const nextPending = Math.max(0, roundCurrencyBrl((c.balancePending || 0) - prevRemaining));
                return {
                  ...c,
                  totalPaid: nextPaid,
                  balancePending: nextPending
                };
              })
            );
            if (syncToPdvCash && onSyncFinancialEventToPDV && deltaPaid > 0) {
              onSyncFinancialEventToPDV({
                id: `pdv_fv_fix_${ticketId}_${Date.now()}`,
                type: "saida",
                amount: deltaPaid,
                description: `CORREÇÃO CADERNINHO -> PAGO (${methodLabel}): ${targetTicket.collectorName}`,
                paymentMethod: method,
                category: "despesa",
                clientName: targetTicket.collectorName
              });
            }
            if (showNotification) {
              showNotification(
                `Cupom de ${targetTicket.collectorName} corrigido para Pago na Hora (${methodLabel} · R$ ${formatBrl(fullPaid)}) e retirado do Caderninho! ✅`,
                "success"
              );
            }
          }}
          onOpenZeroYardModal={() => {
            setConfirmWipeAllPhysicalStock(false);
            setShowZeroConfirmModal(true);
          }}
          onRestartBiCycleKeepStock={handleRestartCleanBiCycleKeepStock}
        />
      )}

      {/* MODAL: BAIXA / VENDA DIÁRIA DA CARROCINHA AMBULANTE (VÁRIOS MATERIAIS) */}
      <CarrocinhaDailySaleModal
        isOpen={showCarrocinhaSaleModal}
        materials={otherScrapMaterials}
        buyers={scrapBuyers}
        preselectedBuyerId={carrocinhaPreselectedBuyerId}
        onClose={() => {
          setShowCarrocinhaSaleModal(false);
          setCarrocinhaPreselectedBuyerId(null);
        }}
        onConfirmBatchSale={handleConfirmCarrocinhaBatchSale}
      />

      {/* MODAL: VENDER / DAR BAIXA DE LOTE DE OUTROS MATERIAIS (INTEGRADO AO PDV) */}
      {sellingScrapMaterial && (
        <div className="fixed inset-0 z-[75] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-5 sm:p-6 max-w-md w-full space-y-4 shadow-2xl text-left my-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl p-2 bg-slate-950 rounded-xl">{sellingScrapMaterial.emoji}</span>
                <div>
                  <h3 className="text-base font-black text-white">Vender / Dar Baixa no Lote</h3>
                  <span className="text-xs text-cyan-300 font-bold block">{sellingScrapMaterial.name}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSellingScrapMaterial(null)}
                className="p-2 rounded-xl bg-slate-950 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-slate-300 block">
                  {resolveScrapMaterialUnit(sellingScrapMaterial) === "L" ? "Litros vendidos (L)" : "Peso vendido (kg)"}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={scrapSaleKgDraft}
                  onChange={(e) => setScrapSaleKgDraft(e.target.value)}
                  placeholder="0.000"
                  className="w-full min-h-[44px] bg-slate-950 border border-cyan-500/40 rounded-xl px-3 text-center text-white font-mono font-black text-base outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase text-slate-300 block">
                  Unidades (opcional)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={scrapSaleUnitsDraft}
                  onChange={(e) => setScrapSaleUnitsDraft(e.target.value.replace(/\D/g, ""))}
                  placeholder="0"
                  className="w-full min-h-[44px] bg-slate-950 border border-white/15 rounded-xl px-3 text-center text-white font-mono font-black text-base outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black uppercase text-emerald-300 block">
                Valor recebido pela venda R$ (entra no Caixa & Lucros do PDV)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={scrapSaleTotalValueDraft}
                onChange={(e) => setScrapSaleTotalValueDraft(e.target.value)}
                placeholder="Ex: 180.00 (ou deixe vazio para só baixar estoque)"
                className="w-full min-h-[46px] bg-slate-950 border border-emerald-500/40 rounded-xl px-3 text-white font-mono font-black text-base outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setScrapSaleOriginType("compra")}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl font-black text-[11px] border cursor-pointer transition-colors ${
                  scrapSaleOriginType === "compra"
                    ? "bg-emerald-500 text-slate-950 border-emerald-400"
                    : "bg-slate-950 text-slate-300 border-white/15"
                }`}
              >
                Material Comprado
              </button>
              <button
                type="button"
                onClick={() => setScrapSaleOriginType("coleta_propria")}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl font-black text-[11px] border cursor-pointer transition-colors ${
                  scrapSaleOriginType === "coleta_propria"
                    ? "bg-amber-400 text-slate-950 border-amber-300"
                    : "bg-slate-950 text-amber-200 border-amber-500/35"
                }`}
              >
                👑 Coleta Própria (100% Lucro)
              </button>
            </div>

            {(() => {
              const kgSale = Math.max(0, parseFloat(scrapSaleKgDraft.replace(",", ".")) || 0);
              const valSale = Math.max(0, parseFloat(scrapSaleTotalValueDraft.replace(",", ".")) || 0);
              const isOwn100 = scrapSaleOriginType === "coleta_propria";
              const buyPrice = isOwn100 ? 0 : Math.max(0, Number(sellingScrapMaterial.buyPricePerKg) || 0);
              const estCost = isOwn100 ? 0 : Number((kgSale * buyPrice).toFixed(2));
              const profit = Number((valSale - estCost).toFixed(2));
              if (kgSale <= 0 && valSale <= 0) return null;
              return (
                <div className="p-3 bg-slate-950 border border-white/10 rounded-xl space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">
                      {isOwn100 ? "Custo (Coleta Própria):" : "Quanto paguei (aprox.):"}
                    </span>
                    <strong className="font-mono text-amber-300">R$ {estCost.toFixed(2).replace(".", ",")}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Valor que vou receber:</span>
                    <strong className="font-mono text-cyan-300">R$ {valSale.toFixed(2).replace(".", ",")}</strong>
                  </div>
                  {valSale > 0 && (
                    <div className="flex items-center justify-between pt-1 border-t border-white/10">
                      <span className="font-black text-emerald-300">
                        {isOwn100 ? "Lucro 100% Nesta Venda:" : "Meu Lucro nesta Venda:"}
                      </span>
                      <strong className={`font-mono font-black ${profit >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        {profit >= 0 ? "+" : ""}R$ {profit.toFixed(2).replace(".", ",")}
                      </strong>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={scrapSaleBuyerDraft}
                onChange={(e) => setScrapSaleBuyerDraft(e.target.value)}
                placeholder="Comprador (opcional)"
                className="min-h-[44px] bg-slate-950 border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
              />
              <select
                value={scrapSaleMethod}
                onChange={(e) => setScrapSaleMethod(e.target.value as any)}
                className="min-h-[44px] bg-slate-950 border border-white/15 rounded-xl px-3 text-xs text-white font-bold outline-none"
              >
                <option value="pix">Pix</option>
                <option value="dinheiro">Dinheiro</option>
                <option value="cartao_debito">Cartão Débito</option>
                <option value="cartao_credito">Cartão Crédito</option>
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSellingScrapMaterial(null)}
                className="min-h-[44px] px-4 bg-slate-800 text-slate-300 font-bold text-xs rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmScrapSale}
                className="min-h-[44px] px-5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase rounded-xl cursor-pointer touch-manipulation select-none active:scale-95"
              >
                Confirmar Baixa ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: CADASTRO E BALANÇA DE GARRAFAS, POTES & SIMILARES  */}
      {/* ========================================================= */}
      {editingBottle && (
        <div className="fixed inset-0 z-[70] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-5 sm:p-6 max-w-xl w-full space-y-4 shadow-2xl text-left my-auto max-h-[92vh] overflow-y-auto">
            {/* Cabeçalho do Modal */}
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold">
                  <Scale className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white">
                    {isRegisteringNew ? "Cadastrar Garrafa ou Pote de Vidro" : "Editar Garrafa / Pote de Vidro"}
                  </h3>
                  <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider block">
                    Balança Digital • 1 a 5 Códigos de Barras Aceitos
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleOpenRefNotesPhotosModal()}
                  className="min-h-[44px] px-3 py-2 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 hover:text-white border border-indigo-400/40 rounded-xl text-[11px] font-black flex items-center gap-1.5 cursor-pointer touch-manipulation select-none active:scale-95"
                  title="Ver Notas e Fotos da Galeria sem fechar este cadastro"
                >
                  <StickyNote className="w-4 h-4 text-amber-300" />
                  <span>Notas &amp; Fotos</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    removePersistedKey("pdv_dw_bottle_edit_draft_v1");
                    setEditingBottle(null);
                    setIsRegisteringNew(false);
                  }}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-all cursor-pointer touch-manipulation select-none active:scale-95"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* SEÇÃO RÁPIDA: COPIAR DE GARRAFA OU POTE PARECIDO */}
            <div className="p-3 bg-slate-950 rounded-2xl border border-amber-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Cadastrar Parecido (Copiar Medidas e Pesos Prontos):
                </span>
                <span className="text-[9px] text-slate-400">1 toque preenche tudo!</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-1">
                {SIMILAR_GLASS_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setEditingBottle((prev) =>
                        prev
                          ? {
                              ...prev,
                              volumeMl: preset.volumeMl,
                              unitWeightGrams: preset.unitWeightGrams,
                              unitWeightKg: preset.unitWeightGrams / 1000,
                              category: preset.category as any,
                              emoji: preset.emoji,
                              buyPricePerUnit: preset.buyPricePerUnit,
                              quickPresets: preset.quickPresets,
                              name: prev.name ? prev.name : preset.name
                            }
                          : null
                      );
                      setEditingWeightGramsInput(String(preset.unitWeightGrams));
                      if (showNotification) {
                        showNotification(
                          `Medidas copiadas de "${preset.name}": ${preset.unitWeightGrams}g / ${preset.volumeMl}ml ⚖️`,
                          "info"
                        );
                      }
                    }}
                    className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/5 hover:border-amber-400/40 text-left transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-1.5 text-xs">
                      <span>{preset.emoji}</span>
                      <strong className="text-white text-[11px] truncate group-hover:text-amber-300">
                        {preset.name}
                      </strong>
                    </div>
                    <div className="text-[10px] text-emerald-400 font-mono mt-0.5">
                      {preset.unitWeightGrams}g • {preset.volumeMl}ml
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* FORMULÁRIO DE CADASTRO */}
            <div className="space-y-3.5 text-xs">
              {/* NOME DO ITEM E EMOJI */}
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-slate-300 block">
                  Nome da Garrafa ou Pote: *
                </label>
                <div className="flex items-center gap-2 min-w-0">
                  <input
                    type="text"
                    value={editingBottle.name}
                    onChange={(e) => setEditingBottle((prev) => (prev ? { ...prev, name: e.target.value } : null))}
                    placeholder="Ex: Cachaça 51 900ml, Pote de Palmito 500g, Longneck Corona..."
                    className="flex-1 min-w-0 w-full bg-slate-950 border border-white/10 focus:border-emerald-400 rounded-xl px-3 py-2 text-sm font-bold text-white outline-none"
                  />
                  {/* SELETOR DE EMOJI */}
                  <select
                    value={editingBottle.emoji}
                    onChange={(e) => setEditingBottle((prev) => (prev ? { ...prev, emoji: e.target.value } : null))}
                    className="bg-slate-950 border border-white/10 rounded-xl px-2.5 py-2 text-lg outline-none cursor-pointer text-white"
                  >
                    <option value="🍾">🍾 Garrafa 900ml/Vinho</option>
                    <option value="🍺">🍺 Longneck</option>
                    <option value="🍻">🍻 Cerveja 600ml</option>
                    <option value="🫙">🫙 Pote de Vidro</option>
                    <option value="🥃">🥃 Cachaça</option>
                    <option value="🍷">🍷 Vinho</option>
                    <option value="🍶">🍶 Aguardente</option>
                    <option value="🛍️">🛍️ Sacola de Cacos</option>
                    <option value="🪣">🪣 Balde de Cacos</option>
                  </select>
                </div>
              </div>

              {/* VOLUME EM ML E CATEGORIA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-300 block">
                    Volume em Mililitros (ML):
                  </label>
                  <input
                    type="number"
                    min="10"
                    step="5"
                    value={editingBottle.volumeMl}
                    onChange={(e) =>
                      setEditingBottle((prev) => (prev ? { ...prev, volumeMl: Number(e.target.value) || 0 } : null))
                    }
                    placeholder="Ex: 900, 330, 500..."
                    className="w-full bg-slate-950 border border-white/10 focus:border-emerald-400 rounded-xl px-3 py-2 text-sm font-mono font-bold text-white outline-none"
                  />
                  {/* ATALHOS RÁPIDOS DE ML */}
                  <div className="flex items-center gap-1 flex-wrap pt-1">
                    {[210, 275, 330, 355, 500, 600, 750, 900, 1000].map((ml) => (
                      <button
                        key={ml}
                        type="button"
                        onClick={() => setEditingBottle((prev) => (prev ? { ...prev, volumeMl: ml } : null))}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border cursor-pointer ${
                          editingBottle.volumeMl === ml
                            ? "bg-emerald-500 text-slate-950 border-emerald-400"
                            : "bg-slate-950 text-slate-400 border-white/5 hover:text-white"
                        }`}
                      >
                        {ml}ml
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-300 block">
                    Categoria do Vidro:
                  </label>
                  <select
                    value={editingBottle.category}
                    onChange={(e) =>
                      setEditingBottle((prev) => (prev ? { ...prev, category: e.target.value as any } : null))
                    }
                    className="w-full bg-slate-950 border border-white/10 focus:border-emerald-400 rounded-xl px-3 py-2 text-sm font-bold text-white outline-none"
                  >
                    <option value="900ml">🥃 Garrafa 900ml / 1L (Cachaças, Conhaques)</option>
                    <option value="longneck">🍺 Longneck (210ml a 355ml)</option>
                    <option value="cerveja600">🍻 Garrafa 600ml Tradicional (Vidro)</option>
                    <option value="litrao">🍾 Garrafão Litrão 1 Litro (Vidro)</option>
                    <option value="vinho">🍷 Garrafa de Vinho / Espumante (750ml)</option>
                    <option value="pote">🫙 Pote de Conserva (Palmito, Maionese, Azeitona)</option>
                    <option value="caco">🛍️ Cacos de Vidro Quebrados</option>
                    <option value="outro">📦 Outro Tipo de Vidro</option>
                  </select>
                </div>
              </div>

              {/* CAMPO DE PESO NA BALANÇA DIGITAL DE COZINHA (O CORAÇÃO DO CÁLCULO) */}
              <div className="p-4 bg-slate-950 rounded-2xl border-2 border-emerald-500/50 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase text-emerald-400 flex items-center gap-1.5">
                    <Scale className="w-4 h-4 text-emerald-400" />
                    Peso Vazio na Balança Digital (em GRAMAS): *
                  </label>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-bold">
                    Visor da Balança
                  </span>
                </div>

                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative flex-1 min-w-0">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={editingWeightGramsInput}
                      onChange={(e) => {
                        const clean = e.target.value.replace(/[^0-9.,]/g, "");
                        setEditingWeightGramsInput(clean);
                        const parsed = parseFloat(clean.replace(",", ".")) || 0;
                        setEditingBottle((prev) =>
                          prev
                            ? {
                                ...prev,
                                unitWeightGrams: parsed,
                                unitWeightKg: parsed / 1000
                              }
                            : null
                        );
                      }}
                      className="w-full bg-slate-900 border-2 border-emerald-500/60 focus:border-emerald-400 rounded-xl px-4 py-2 text-2xl font-mono font-black text-white outline-none"
                      placeholder="Ex: 182"
                    />
                    {editingWeightGramsInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingWeightGramsInput("");
                          setEditingBottle((prev) => (prev ? { ...prev, unitWeightGrams: 0, unitWeightKg: 0 } : null));
                        }}
                        className="absolute right-3 top-3 p-1 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg text-xs cursor-pointer"
                        title="Limpar campo para digitar"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-[10px] text-slate-400 block uppercase">Equivalente em Kg:</span>
                    <strong className="text-lg font-mono text-emerald-400 font-black block">
                      {((parseFloat(String(editingWeightGramsInput).replace(",", ".")) || 0) / 1000).toFixed(3)} kg
                    </strong>
                  </div>
                </div>

                {/* Chips rápidos de referência da balança de cozinha */}
                <div className="pt-2 border-t border-white/5 space-y-1">
                  <span className="text-[9.5px] uppercase font-bold text-slate-400 block">
                    Ou clique no peso de referência na balança:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { label: "182g (Heineken)", val: 182 },
                      { label: "150g (Império)", val: 150 },
                      { label: "170g (Ice)", val: 170 },
                      { label: "450g (600ml)", val: 450 },
                      { label: "490g (Dreher)", val: 490 },
                      { label: "500g (51)", val: 500 },
                      { label: "600g (Vinho)", val: 600 },
                      { label: "700g (Litrão)", val: 700 },
                      { label: "280g (Pote)", val: 280 }
                    ].map((chip) => (
                      <button
                        key={chip.val}
                        type="button"
                        onClick={() => {
                          setEditingWeightGramsInput(String(chip.val));
                          setEditingBottle((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  unitWeightGrams: chip.val,
                                  unitWeightKg: chip.val / 1000
                                }
                              : null
                          );
                        }}
                        className="px-2 py-0.5 bg-slate-900 hover:bg-emerald-600 hover:text-slate-950 text-slate-300 font-mono font-bold text-[10px] rounded-md border border-white/5 cursor-pointer touch-manipulation"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Régua de equivalência de peso */}
                {(() => {
                  const g = parseFloat(String(editingWeightGramsInput).replace(",", ".")) || 0;
                  return (
                    <div className="pt-2 border-t border-white/5 grid grid-cols-2 sm:grid-cols-3 gap-2 text-[10px] text-slate-400">
                      <div>
                        <span className="block text-slate-500">Para dar 1 kg:</span>
                        <strong className="text-white font-mono">
                          {g > 0 ? (1000 / g).toFixed(1) : 0} garrafas
                        </strong>
                      </div>
                      <div>
                        <span className="block text-slate-500">Para dar 1 Ton (1.000 kg):</span>
                        <strong className="text-white font-mono">
                          {g > 0 ? Math.ceil(1000000 / g).toLocaleString("pt-BR") : 0} garrafas
                        </strong>
                      </div>
                      <div className="col-span-2 sm:col-span-1 text-emerald-400 font-bold">
                        Valor na Usina: R$ {((g / 1000) * sellPricePerKg).toFixed(3)}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* 1 A 5 CÓDIGOS DE BARRAS ACEITOS PARA ESTE MESMO PESO/PREÇO */}
              <div className="p-3.5 bg-slate-950 rounded-2xl border border-emerald-500/35 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-[10.5px] font-black uppercase text-emerald-400 flex items-center gap-1.5">
                    <Barcode className="w-4 h-4 text-emerald-400" />
                    <span>Códigos de Barras Aceitos (de 1 a 5 códigos neste item):</span>
                  </label>
                  <span className="text-[9.5px] text-slate-400 font-bold">
                    Ex: Heineken + Império + Stella juntas!
                  </span>
                </div>

                {/* Código 1 (Principal) */}
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] font-black text-emerald-300 w-16 shrink-0">Cód. 1:</span>
                  <input
                    type="text"
                    value={editingBottle.barcode}
                    onChange={(e) =>
                      setEditingBottle((prev) => (prev ? { ...prev, barcode: e.target.value.trim() } : null))
                    }
                    placeholder="Principal (ex: 78936683)"
                    className="flex-1 min-w-0 w-full min-h-[44px] bg-slate-900 border border-white/15 focus:border-emerald-400 rounded-xl px-3 py-2 text-sm font-mono font-bold text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCameraTargetField("primary");
                      setShowCameraModal(true);
                    }}
                    className="min-h-[44px] px-3 py-2 bg-slate-900 hover:bg-slate-800 active:scale-95 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer touch-manipulation select-none shrink-0"
                    title="Bipar com a câmera para este campo"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Bipar</span>
                  </button>
                </div>

                {/* Códigos Extras 2 a 5 */}
                {[0, 1, 2, 3].map((slotIdx) => (
                  <div key={slotIdx} className="flex items-center gap-2 min-w-0">
                    <span className="text-[10px] font-black text-slate-400 w-16 shrink-0">Cód. {slotIdx + 2}:</span>
                    <input
                      type="text"
                      value={editingBottle.additionalBarcodes?.[slotIdx] || ""}
                      onChange={(e) => {
                        const val = e.target.value.trim();
                        setEditingBottle((prev) => {
                          if (!prev) return null;
                          const nextArr = [
                            prev.additionalBarcodes?.[0] || "",
                            prev.additionalBarcodes?.[1] || "",
                            prev.additionalBarcodes?.[2] || "",
                            prev.additionalBarcodes?.[3] || ""
                          ];
                          nextArr[slotIdx] = val;
                          return { ...prev, additionalBarcodes: nextArr };
                        });
                      }}
                      placeholder={`Opcional ${slotIdx + 2} (ex: outra marca mesmo peso)`}
                      className="flex-1 min-w-0 w-full min-h-[44px] bg-slate-900 border border-white/10 focus:border-emerald-400 rounded-xl px-3 py-2 text-xs sm:text-sm font-mono font-bold text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setCameraTargetField(slotIdx);
                        setShowCameraModal(true);
                      }}
                      className="min-h-[44px] px-3 py-2 bg-slate-900 hover:bg-slate-800 active:scale-95 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer touch-manipulation select-none shrink-0"
                      title={`Bipar código ${slotIdx + 2} pela câmera`}
                    >
                      <Camera className="w-4 h-4" />
                      <span>Bipar</span>
                    </button>
                  </div>
                ))}
              </div>

              {/* CÁLCULO AUTOMÁTICO POR PESO NA BALANÇA */}
              <div className="p-3 bg-slate-950 rounded-2xl border border-white/10 space-y-2">
                {(() => {
                  const grams = parseFloat(String(editingWeightGramsInput).replace(",", ".")) || editingBottle.unitWeightGrams || 182;
                  const safeLot = getVictorSafeLotUnits(editingBottle.category, sellPricePerKg, grams);
                  const costUnit = getExactGlassUnitBuyPrice(editingBottle.category, editingBottle.buyPricePerUnit, sellPricePerKg, grams);
                  const victorValue = (grams / 1000) * sellPricePerKg;
                  return (
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-black uppercase text-amber-400 block">
                          Compra no Portão (R$ {getExactGlassBuyRatePerKg(sellPricePerKg).toFixed(3).replace(".", ",")}/kg):
                        </span>
                        <strong className="text-sm font-mono font-black text-white block">
                          R$ {costUnit.toFixed(4)} / un
                        </strong>
                        <span className="text-[10px] text-amber-300 font-mono block">
                          Lote ~R$ 0,50: {safeLot} garrafas
                        </span>
                      </div>
                      <div className="space-y-0.5 text-right">
                        <span className="text-[10px] font-black uppercase text-emerald-400 block">
                          Valor na Usina Parceira:
                        </span>
                        <strong className="text-sm font-mono font-black text-emerald-400 block">
                          R$ {victorValue.toFixed(4)} / un
                        </strong>
                        <span className="text-[10px] text-slate-400 block">
                          Cotação R$ {activeSellPricePerTon}/t (~38% lucro)
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* BOTÕES DE AÇÃO DO MODAL */}
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10">
              <div>
                {!isRegisteringNew && (
                  <button
                    type="button"
                    onClick={() => handleDeleteBottle(editingBottle.id, editingBottle.name)}
                    className="min-h-[44px] px-3.5 py-2 bg-rose-500/10 hover:bg-rose-500/20 active:scale-95 text-rose-300 text-xs font-bold rounded-xl border border-rose-500/30 flex items-center gap-1.5 cursor-pointer transition-all touch-manipulation select-none"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Excluir</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingBottle(null);
                    setIsRegisteringNew(false);
                  }}
                  className="min-h-[44px] px-4 py-2 bg-slate-950 hover:bg-slate-800 active:scale-95 text-slate-300 text-xs font-bold rounded-xl border border-white/10 cursor-pointer touch-manipulation select-none"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveBottle}
                  className="min-h-[48px] px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-md shadow-emerald-500/20 flex items-center gap-1.5 cursor-pointer touch-manipulation select-none"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Salvar Garrafa / Pote ⚖️✅</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: CALIBRAR PESO EM GRAMAS NA BALANÇA                 */}
      {/* ========================================================= */}
      {calibratingBottle && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl text-left">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-black text-white">
                  Pesar Garrafa na Balança de Cozinha
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCalibratingBottle(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 cursor-pointer touch-manipulation select-none active:scale-95"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs text-slate-300">
              <p className="text-slate-200">
                Coloque <strong>1 garrafa vazia de amostra</strong> de{" "}
                <strong className="text-white">{calibratingBottle.name} ({calibratingBottle.volumeMl}ml)</strong>{" "}
                em cima da balança digital de cozinha e digite os gramas exatos que marcar no visor (ex: 182, 182.5, 490):
              </p>

              <div className="p-4 bg-slate-950 rounded-2xl border-2 border-emerald-500/50 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase text-emerald-400 flex items-center gap-1.5">
                    <Scale className="w-4 h-4 text-emerald-400" />
                    Visor da Balança Digital (Gramas):
                  </label>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-bold">
                    Aceita vírgula ou ponto
                  </span>
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <div className="relative flex-1 min-w-0">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={calibratedGramsInput}
                      onChange={(e) => {
                        const clean = e.target.value.replace(/[^0-9.,]/g, "");
                        setCalibratedGramsInput(clean);
                      }}
                      className="w-full bg-slate-900 border-2 border-emerald-500/60 focus:border-emerald-400 rounded-2xl px-4 py-3 text-2xl font-mono font-black text-white outline-none"
                      placeholder="Ex: 182"
                      autoFocus
                    />
                    {calibratedGramsInput && (
                      <button
                        type="button"
                        onClick={() => setCalibratedGramsInput("")}
                        className="absolute right-3 top-3.5 p-1 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg text-xs cursor-pointer"
                        title="Limpar campo para digitar"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <span className="text-base font-black text-emerald-400 font-mono shrink-0">
                    gramas (g)
                  </span>
                </div>

                {/* Ajustes rápidos (+1g, -1g, +10g, -10g, +0.1g, -0.1g) */}
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  <span className="text-[10px] text-slate-400 font-bold">Ajuste fino:</span>
                  {[
                    { label: "-10g", delta: -10 },
                    { label: "-1g", delta: -1 },
                    { label: "-0.1g", delta: -0.1 },
                    { label: "+0.1g", delta: 0.1 },
                    { label: "+1g", delta: 1 },
                    { label: "+10g", delta: 10 }
                  ].map((adj) => (
                    <button
                      key={adj.label}
                      type="button"
                      onClick={() => {
                        const cur = parseFloat(String(calibratedGramsInput).replace(",", ".")) || 0;
                        const next = Math.max(0.1, Number((cur + adj.delta).toFixed(1)));
                        setCalibratedGramsInput(String(next));
                      }}
                      className="min-h-[44px] min-w-[48px] px-2.5 py-1 bg-slate-900 hover:bg-slate-800 active:scale-95 text-slate-200 font-mono text-xs font-bold rounded-xl border border-white/10 cursor-pointer touch-manipulation select-none"
                    >
                      {adj.label}
                    </button>
                  ))}
                </div>

                {/* Resumo da conversão exata */}
                {(() => {
                  const g = Math.max(0, parseFloat(String(calibratedGramsInput).replace(",", ".")) || 0);
                  const kg = g / 1000;
                  return (
                    <div className="p-3 bg-slate-900 rounded-xl border border-white/5 space-y-1.5 text-xs font-mono">
                      <div className="flex items-center justify-between text-emerald-400 font-black">
                        <span>Equivalente em Kg:</span>
                        <span className="text-base font-bold">{kg.toFixed(4)} kg</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-300 text-[11px]">
                        <span>100 garrafas pesam:</span>
                        <span className="font-bold text-white">{formatWeightKgDetailed(kg * 100)} kg</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-400 text-[11px]">
                        <span>Para fechar 1 kg na balança:</span>
                        <span className="text-amber-400 font-bold">{g > 0 ? (1000 / g).toFixed(1) : 0} garrafas</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-400 text-[11px]">
                        <span>Para fechar 1 Tonelada (1.000 kg):</span>
                        <span className="text-cyan-300 font-bold">{g > 0 ? Math.ceil(1000000 / g).toLocaleString("pt-BR") : 0} garrafas</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-400 text-[11px] pt-1 border-t border-white/5">
                        <span>Valor na Usina por unidade (a R$ {sellPricePerKg.toFixed(2)}/kg):</span>
                        <strong className="text-emerald-400 font-bold">R$ {(kg * sellPricePerKg).toFixed(4)}</strong>
                      </div>
                    </div>
                  );
                })()}

                {/* Chips rápidos de balança */}
                <div className="pt-2 border-t border-white/5 space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Ou selecione um peso comum pré-medido:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: "182g (Heineken)", val: 182 },
                      { label: "150g (Império)", val: 150 },
                      { label: "170g (Ice)", val: 170 },
                      { label: "450g (600ml)", val: 450 },
                      { label: "490g (Dreher)", val: 490 },
                      { label: "500g (51)", val: 500 },
                      { label: "600g (Vinho)", val: 600 },
                      { label: "700g (Litrão)", val: 700 },
                      { label: "280g (Pote)", val: 280 }
                    ].map((chip) => (
                      <button
                        key={chip.val}
                        type="button"
                        onClick={() => setCalibratedGramsInput(String(chip.val))}
                        className={`px-2.5 py-1 text-slate-300 font-mono font-bold text-[11px] rounded-lg border border-white/5 cursor-pointer touch-manipulation transition-all ${
                          String(calibratedGramsInput).replace(",", ".") === String(chip.val)
                            ? "bg-emerald-500 text-slate-950 font-black shadow-sm"
                            : "bg-slate-900 hover:bg-emerald-600 hover:text-slate-950"
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setCalibratingBottle(null)}
                className="min-h-[44px] px-4 py-2 bg-slate-950 hover:bg-slate-800 active:scale-95 text-slate-300 text-xs font-bold rounded-xl border border-white/10 cursor-pointer touch-manipulation select-none"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveCalibratedWeight}
                className="min-h-[48px] px-5 py-2 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs uppercase rounded-xl transition-all cursor-pointer touch-manipulation select-none"
              >
                Salvar Peso Exato ⚖️✅
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: FAZER ACERTO / PAGAR COLABORADOR (CÁLCULO PRECISO) */}
      {/* ========================================================= */}
      {payingCollab && (() => {
        const prevPendingAmt = roundCurrencyBrl(payingCollab.balancePending || 0);
        const isSplitNow = payMethod === "dinheiro_e_pix";
        const cashSplitNum = isSplitNow ? parseBrlDecimalInput(payCashSplitInput) : 0;
        const pixSplitNum = isSplitNow ? parseBrlDecimalInput(payPixSplitInput) : 0;
        const paidNowAuto = isSplitNow
          ? roundCurrencyBrl(cashSplitNum + pixSplitNum)
          : parseBrlDecimalInput(payAmountInput);
        const remainingAuto = Math.max(0, roundCurrencyBrl(prevPendingAmt - paidNowAuto));
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="bg-slate-900 border-2 border-emerald-500/45 rounded-3xl p-5 sm:p-6 max-w-lg w-full max-h-[92vh] overflow-y-auto space-y-4 shadow-2xl text-left my-auto">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <Coins className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <span className="text-[10px] font-black uppercase text-emerald-400 block">
                      Acerto com Cálculo Automático (Sai na Notinha)
                    </span>
                    <h3 className="text-base font-black text-white">
                      {payingCollab.name}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPayingCollab(null)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3 bg-slate-950 rounded-2xl border border-white/10 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase font-bold">Saldo Devedor Atual:</span>
                    <strong className="text-lg font-mono text-rose-300 font-black">
                      R$ {prevPendingAmt.toFixed(2).replace(".", ",")}
                    </strong>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block uppercase font-bold">Total Acumulado:</span>
                    <span className="text-xs font-mono text-slate-300 font-bold">
                      R$ {payingCollab.totalEarned.toFixed(2).replace(".", ",")}
                    </span>
                  </div>
                </div>

                {/* Meio de Pagamento de Agora */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase text-amber-400 block">
                    Como está pagando AGORA?
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {[
                      { id: "dinheiro", label: "💵 Dinheiro" },
                      { id: "pix", label: "📱 Pix" },
                      { id: "dinheiro_e_pix", label: "💵+📱 Dinheiro + Pix" },
                      { id: "bolsa_familia", label: "📅 Bolsa Família" },
                      { id: "caminhao_victor", label: "🚚 Toneladas Usina" }
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPayMethod(m.id as any)}
                        className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-[11px] font-black border transition-all cursor-pointer text-left touch-manipulation ${
                          payMethod === m.id
                            ? "bg-amber-400 text-slate-950 border-amber-300"
                            : "bg-slate-950 text-slate-300 border-white/10 hover:border-white/25"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Entrada do valor pago agora (único ou dividido Dinheiro + Pix) */}
                {isSplitNow ? (
                  <div className="p-3 bg-slate-950 rounded-2xl border border-amber-500/40 space-y-2">
                    <span className="text-[10px] font-black uppercase text-amber-300 block">
                      Dividir Pago Agora (Dinheiro + Pix — soma automática):
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-emerald-300 block">💵 Em Dinheiro (R$):</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={payCashSplitInput}
                          onChange={(e) => setPayCashSplitInput(e.target.value)}
                          placeholder="0,00"
                          className="w-full min-h-[44px] bg-slate-900 border border-emerald-500/40 rounded-xl px-3 text-center text-lg font-mono font-black text-white outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-cyan-300 block">📱 No Pix (R$):</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={payPixSplitInput}
                          onChange={(e) => setPayPixSplitInput(e.target.value)}
                          placeholder="0,00"
                          className="w-full min-h-[44px] bg-slate-900 border border-cyan-500/40 rounded-xl px-3 text-center text-lg font-mono font-black text-white outline-none"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-amber-400 block">
                      Valor Pago Agora (R$) — digite com vírgula ou ponto:
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={payAmountInput}
                      onChange={(e) => setPayAmountInput(e.target.value)}
                      placeholder="Ex: 6,00"
                      className="w-full min-h-[48px] bg-slate-950 border border-emerald-500/50 focus:border-amber-400 rounded-xl px-3 py-2 text-2xl text-center font-mono font-black text-white outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {prevPendingAmt > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => setPayAmountInput(prevPendingAmt.toFixed(2).replace(".", ","))}
                            className="px-2.5 py-1.5 bg-emerald-500/20 hover:bg-emerald-500 hover:text-slate-950 text-emerald-200 border border-emerald-400/50 rounded-lg text-[10.5px] font-black cursor-pointer"
                          >
                            Tudo (R$ {prevPendingAmt.toFixed(2).replace(".", ",")})
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPayAmountInput(roundCurrencyBrl(prevPendingAmt / 2).toFixed(2).replace(".", ","))
                            }
                            className="px-2.5 py-1.5 bg-violet-500/20 hover:bg-violet-400 hover:text-slate-950 text-violet-200 border border-violet-400/50 rounded-lg text-[10.5px] font-black cursor-pointer"
                          >
                            Metade 50% (R$ {roundCurrencyBrl(prevPendingAmt / 2).toFixed(2).replace(".", ",")})
                          </button>
                        </>
                      )}
                      {[5, 10, 20, 50].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setPayAmountInput(v.toFixed(2).replace(".", ","))}
                          className="px-2.5 py-1.5 bg-slate-950 hover:bg-amber-400 hover:text-slate-950 text-slate-200 border border-white/15 rounded-lg text-[10.5px] font-black cursor-pointer"
                        >
                          R$ {v}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setPayAmountInput("")}
                        className="px-2.5 py-1.5 bg-slate-950 hover:bg-rose-500 hover:text-white text-slate-400 border border-white/10 rounded-lg text-[10.5px] font-bold cursor-pointer"
                      >
                        Limpar
                      </button>
                    </div>
                  </div>
                )}

                {/* Painel Cálculo Automático em Tempo Real */}
                <div className="p-3.5 bg-slate-950 rounded-2xl border-2 border-cyan-500/40 space-y-1.5 font-mono">
                  <div className="text-[10px] font-sans font-black uppercase text-cyan-300 tracking-wider">
                    🧮 Cálculo Automático do Acerto
                  </div>
                  <div className="flex justify-between text-xs text-slate-300">
                    <span>Saldo Anterior:</span>
                    <strong>R$ {prevPendingAmt.toFixed(2).replace(".", ",")}</strong>
                  </div>
                  <div className="flex justify-between text-xs text-emerald-300">
                    <span>(−) Pago Agora:</span>
                    <strong>R$ {paidNowAuto.toFixed(2).replace(".", ",")}</strong>
                  </div>
                  <div className="flex justify-between text-base font-black border-t border-white/15 pt-1.5">
                    <span className={remainingAuto > 0 ? "text-amber-300" : "text-emerald-400"}>
                      {remainingAuto > 0 ? "(=) Falta Pagar:" : "(=) Quitado:"}
                    </span>
                    <span className={remainingAuto > 0 ? "text-amber-300" : "text-emerald-400"}>
                      R$ {remainingAuto.toFixed(2).replace(".", ",")} {remainingAuto === 0 ? "✅" : ""}
                    </span>
                  </div>
                </div>

                {/* Se houver saldo restante, escolher como e quando vai pagar o resto */}
                {remainingAuto > 0 && (
                  <div className="p-3 bg-amber-950/30 border border-amber-400/50 rounded-2xl space-y-2.5">
                    <div className="text-[10.5px] font-black uppercase text-amber-300">
                      Como e quando vai pagar os R$ {remainingAuto.toFixed(2).replace(".", ",")} restantes? (Sai na Notinha)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: "pix_ou_dinheiro", label: "📱/💵 Pix ou Dinheiro" },
                          { id: "pix", label: "📱 Só Pix" },
                          { id: "dinheiro", label: "💵 Só Dinheiro" },
                          { id: "bolsa_familia", label: "📅 Bolsa Família" },
                          { id: "caminhao_victor", label: "🚚 Carga Usina" }
                        ] as const
                      ).map((rm) => (
                        <button
                          key={rm.id}
                          type="button"
                          onClick={() => setPayRemainingMethod(rm.id)}
                          className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-black border cursor-pointer ${
                            payRemainingMethod === rm.id
                              ? "bg-cyan-400 text-slate-950 border-cyan-300"
                              : "bg-slate-950 text-slate-300 border-white/10"
                          }`}
                        >
                          {rm.label}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase text-amber-200 block">
                        Data Prevista do Restante (Opcional):
                      </label>
                      <div className="flex flex-col sm:flex-row gap-1.5">
                        <input
                          type="text"
                          value={payRemainingDueDate}
                          onChange={(e) => setPayRemainingDueDate(e.target.value)}
                          placeholder="Ex: Amanhã, Dia 30/11 ou Sem data fixa"
                          className="flex-1 min-h-[40px] bg-slate-950 border border-amber-500/40 rounded-xl px-2.5 text-xs text-white font-bold outline-none"
                        />
                        <input
                          type="date"
                          onChange={(e) => {
                            if (e.target.value) setPayRemainingDueDate(formatDateIsoToBr(e.target.value));
                          }}
                          className="min-h-[40px] bg-slate-950 border border-white/15 rounded-xl px-2 text-xs text-amber-200 font-mono outline-none cursor-pointer"
                          title="Escolher data no calendário"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {[
                          { label: "Hoje", val: getRelativeBrDateLabel(0) },
                          { label: "Amanhã", val: getRelativeBrDateLabel(1) },
                          { label: "Próx. Semana", val: getRelativeBrDateLabel(7) },
                          { label: "Dia 30 / NIS 9", val: "Dia 30 / NIS 9 (Bolsa Família)" }
                        ].map((d) => (
                          <button
                            key={d.label}
                            type="button"
                            onClick={() => setPayRemainingDueDate(d.val)}
                            className="px-2 py-1 bg-slate-950 hover:bg-amber-400 hover:text-slate-950 text-slate-300 border border-white/10 rounded-lg text-[10px] font-bold cursor-pointer"
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-slate-400 block">
                    Observações do Recibo (Opcional):
                  </label>
                  <input
                    type="text"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Ex: Entrada em dinheiro, resto no Pix amanhã"
                    className="w-full min-h-[40px] bg-slate-950 border border-white/10 focus:border-emerald-400 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setPayingCollab(null)}
                  className="min-h-[44px] px-4 py-2 bg-slate-950 hover:bg-slate-800 active:scale-95 text-slate-300 text-xs font-bold rounded-xl border border-white/10 cursor-pointer touch-manipulation select-none"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleExecuteCollaboratorPayment}
                  className="min-h-[48px] px-5 py-2 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs uppercase rounded-xl transition-all cursor-pointer touch-manipulation select-none"
                >
                  Confirmar Pagamento (R$ {paidNowAuto.toFixed(2).replace(".", ",")}) 🤝💸
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================= */}
      {/* MODAL: CADASTRAR NOVO COLABORADOR                         */}
      {/* ========================================================= */}
      {showAddCollabModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-5 sm:p-6 max-w-lg w-full max-h-[92vh] overflow-y-auto space-y-4 shadow-2xl text-left">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-black text-white">Cadastrar Colaborador da Reciclagem</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddCollabModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-emerald-400 block">
                  Nome do Colaborador:
                </label>
                <input
                  type="text"
                  value={newCollabName}
                  onChange={(e) => setNewCollabName(e.target.value)}
                  placeholder="Ex: João da Carroça, Seu Jorge, Maria..."
                  className="w-full min-h-[42px] bg-slate-950 border border-white/10 focus:border-emerald-400 rounded-xl px-3 py-2 text-sm text-white outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-slate-400 block">
                  Telefone / WhatsApp (Opcional):
                </label>
                <input
                  type="text"
                  value={newCollabPhone}
                  onChange={(e) => setNewCollabPhone(e.target.value)}
                  placeholder="(DDD) 99999-9999"
                  className="w-full min-h-[42px] bg-slate-950 border border-white/10 focus:border-emerald-400 rounded-xl px-3 py-2 text-sm text-white outline-none"
                />
              </div>

              <div className="space-y-1.5 p-3 bg-slate-950 rounded-2xl border border-amber-500/35">
                <label className="text-[10px] font-black uppercase text-amber-300 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-400" />
                  <span>Data / Regra Combinada de Pagamento (Sai na Notinha):</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newCollabPayDate}
                    onChange={(e) => setNewCollabPayDate(e.target.value)}
                    placeholder={caderninhoDefaultPayDate || DEFAULT_CADERNINHO_PAYMENT_DATE}
                    className="flex-1 min-h-[40px] bg-slate-900 border border-white/15 focus:border-amber-400 rounded-xl px-3 py-1.5 text-xs text-white font-bold outline-none"
                  />
                  <input
                    type="date"
                    onChange={(e) => {
                      if (!e.target.value) return;
                      setNewCollabPayDate(`Dia ${formatDateIsoToBr(e.target.value)} (Acerto Combinado)`);
                    }}
                    className="min-h-[40px] bg-slate-900 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-amber-200 font-mono outline-none cursor-pointer"
                    title="Selecionar data no calendário"
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {CADERNINHO_PAYMENT_DATE_PRESETS.slice(0, 4).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNewCollabPayDate(preset)}
                      className="px-2 py-0.5 bg-slate-900 hover:bg-amber-400 hover:text-slate-950 text-slate-300 border border-white/10 rounded-lg text-[10px] font-bold cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-slate-400 block">
                  Observações:
                </label>
                <input
                  type="text"
                  value={newCollabNotes}
                  onChange={(e) => setNewCollabNotes(e.target.value)}
                  placeholder="Ex: Entrega toda semana, pago mensalmente..."
                  className="w-full min-h-[42px] bg-slate-950 border border-white/10 focus:border-emerald-400 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>

              {/* Galeria de Fotos na Nuvem — Momentos da Reciclagem */}
              <div className="space-y-2.5 p-3 bg-slate-950 rounded-2xl border border-cyan-500/35">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase text-cyan-300 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Galeria na Nuvem — Momentos da Reciclagem</span>
                  </span>
                  <span className="text-[10px] text-slate-400 tabular-nums">
                    {newCollabPhotosDraft.length} foto(s)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    aria-label="Momento da foto"
                    value={newCollabPhotoCategory}
                    onChange={(e) => setNewCollabPhotoCategory(e.target.value as RecyclingMomentCategory)}
                    className="min-h-[40px] bg-slate-900 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-white outline-none"
                  >
                    {RECYCLING_MOMENT_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    maxLength={240}
                    value={newCollabPhotoCaption}
                    onChange={(e) => setNewCollabPhotoCaption(e.target.value)}
                    placeholder="Legenda da foto (opcional)"
                    className="min-h-[40px] bg-slate-900 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="min-h-[42px] px-3 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-[11px] rounded-xl flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation">
                    <Camera className="w-3.5 h-3.5 shrink-0" />
                    <span>{isCompressingDraftPhoto ? "Lendo..." : "Tirar Foto"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={async (e) => {
                        const files: File[] = e.target.files ? Array.from(e.target.files) : [];
                        e.target.value = "";
                        if (files.length === 0) return;
                        setIsCompressingDraftPhoto(true);
                        for (const f of files) {
                          try {
                            const dataUrl = await compressRecyclingMomentPhoto(f);
                            setNewCollabPhotosDraft((prev) => [
                              ...prev,
                              {
                                id: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                                dataUrl,
                                category: newCollabPhotoCategory,
                                caption: newCollabPhotoCaption.trim()
                              }
                            ]);
                          } catch (err: any) {
                            showNotification?.(err?.message || "Erro ao ler foto.", "error");
                          }
                        }
                        setIsCompressingDraftPhoto(false);
                      }}
                    />
                  </label>
                  <label className="min-h-[42px] px-3 py-2 bg-slate-900 hover:bg-slate-800 text-cyan-300 font-black text-[11px] rounded-xl border border-cyan-500/35 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation">
                    <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>Escolher Fotos</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={async (e) => {
                        const files: File[] = e.target.files ? Array.from(e.target.files) : [];
                        e.target.value = "";
                        if (files.length === 0) return;
                        setIsCompressingDraftPhoto(true);
                        for (const f of files) {
                          try {
                            const dataUrl = await compressRecyclingMomentPhoto(f);
                            setNewCollabPhotosDraft((prev) => [
                              ...prev,
                              {
                                id: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                                dataUrl,
                                category: newCollabPhotoCategory,
                                caption: newCollabPhotoCaption.trim()
                              }
                            ]);
                          } catch (err: any) {
                            showNotification?.(err?.message || "Erro ao ler foto.", "error");
                          }
                        }
                        setIsCompressingDraftPhoto(false);
                      }}
                    />
                  </label>
                </div>

                {newCollabPhotosDraft.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto pt-1">
                    {newCollabPhotosDraft.map((draft) => (
                      <div
                        key={draft.id}
                        className="relative w-16 h-16 rounded-xl overflow-hidden border border-cyan-400/50 shrink-0 bg-slate-900"
                      >
                        <img
                          src={draft.dataUrl}
                          alt={draft.caption || "Foto selecionada"}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setNewCollabPhotosDraft((prev) => prev.filter((item) => item.id !== draft.id))
                          }
                          aria-label="Remover foto selecionada"
                          className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowAddCollabModal(false)}
                className="min-h-[44px] px-4 py-2 bg-slate-950 hover:bg-slate-800 active:scale-95 text-slate-300 text-xs font-bold rounded-xl border border-white/10 cursor-pointer touch-manipulation select-none"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveNewCollaborator}
                className="min-h-[48px] px-5 py-2 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs uppercase rounded-xl transition-all cursor-pointer touch-manipulation select-none"
              >
                Salvar no Caderninho 👤✍️
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: CONFIRMAR DESPACHO DE CARGA AO CAMINHÃO DO VICTOR  */}
      {/* ========================================================= */}
      {showTruckDispatchModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl text-left">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-black text-white">
                  Despachar Carga para a Usina de Vidros
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTruckDispatchModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-300">
              <p>
                Confira o resumo das garrafas que estão saindo do pátio para o caminhão da empresa de vidros:
              </p>

              <div className="p-4 bg-slate-950 rounded-2xl border border-white/10 space-y-2">
                <div className="flex justify-between">
                  <span>Total de Garrafas:</span>
                  <strong className="text-white font-mono">{yardTotals.totalUnits} un</strong>
                </div>
                <div className="flex justify-between">
                  <span>Peso Total da Carga:</span>
                  <strong className="text-emerald-400 font-mono text-base font-black">
                    {yardTotals.totalWeightTon.toFixed(2)} Toneladas ({formatWeightKgDetailed(yardTotals.totalWeightKg)} kg)
                  </strong>
                </div>
                <div className="flex justify-between pt-1 border-t border-white/5">
                  <span className="text-amber-400 font-bold">Valor Total a Receber (R$ {sellPricePerKg.toFixed(2)}/kg):</span>
                  <strong className="text-amber-400 font-mono text-base font-black">
                    R$ {yardTotals.grossRevenueTon.toFixed(2)}
                  </strong>
                </div>
              </div>

              <div className="p-3 bg-amber-950/30 border border-amber-500/30 rounded-xl text-amber-200 text-[11px]">
                ⚠️ <strong>Atenção:</strong> Ao confirmar o despacho, este lote será salvo no histórico e o estoque do pátio será <strong>zerado para recomeçar o próximo ciclo de toneladas</strong>!
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowTruckDispatchModal(false)}
                className="min-h-[44px] px-4 py-2 bg-slate-950 hover:bg-slate-800 active:scale-95 text-slate-300 text-xs font-bold rounded-xl border border-white/10 cursor-pointer touch-manipulation select-none"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDispatchTruckCargo}
                className="min-h-[48px] px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 active:scale-95 text-slate-950 font-black text-xs uppercase rounded-xl transition-all shadow-lg shadow-emerald-500/30 cursor-pointer touch-manipulation select-none"
              >
                Confirmar Despacho & Zerar Pátio 🚚🎉
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: PROTEÇÃO DE ESTOQUE & OPÇÕES DE RECOMEÇO / ZERAR   */}
      {/* ========================================================= */}
      {showZeroConfirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-5 sm:p-6 max-w-lg w-full space-y-4 shadow-2xl text-left">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Eraser className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-black text-white">Recomeçar Ciclo ou Zerar Pátio</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setConfirmWipeAllPhysicalStock(false);
                  setShowZeroConfirmModal(false);
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {/* OPÇÃO 1 RECOMENDADA: RECOMEÇAR BI & AUDITORIA MANTENDO 100% DO ESTOQUE */}
              <div className="p-3.5 rounded-2xl bg-emerald-950/40 border-2 border-emerald-400/50 space-y-2.5">
                <div className="space-y-1">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 block">
                    Recomendado (Segurança Total para o seu Estoque)
                  </span>
                  <h4 className="text-sm font-black text-white">
                    🌱 Novo Ciclo BI &amp; Auditoria — O Recomeço
                  </h4>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    Arquiva o ciclo atual com data no Histórico e zera apenas as contas de BI, Auditoria e Caixa do turno para recomeçar do zero —{" "}
                    <strong className="text-emerald-300">mantém 100% intacto o seu Estoque contado do Pátio de Vidros</strong>, materiais do Ferro Velho e colaboradores!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRestartCleanBiCycleKeepStock}
                  className="w-full min-h-[46px] px-4 py-2.5 bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 active:scale-[0.98] text-slate-950 font-black text-xs uppercase rounded-xl transition-all shadow-lg cursor-pointer touch-manipulation"
                >
                  🌱 Iniciar Novo Ciclo BI (Manter 100% do Estoque!)
                </button>
              </div>

              {/* OPÇÃO 2: ZERAR APENAS PESO DO FERRO VELHO (MANTÉM VIDROS) */}
              <div className="p-3 rounded-2xl bg-slate-950 border border-amber-500/35 space-y-2">
                <p className="text-xs text-slate-300 leading-relaxed">
                  Esvaziou as bags do Ferro Velho? Zere <strong className="text-amber-300">somente os kg do Ferro Velho</strong> — seu estoque contado do Pátio de Vidros e o histórico de vendas ficam intactos.
                </p>
                <button
                  type="button"
                  onClick={handleZeroOnlyScrapStock}
                  className="w-full min-h-[44px] px-4 py-2 bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-black text-xs uppercase rounded-xl transition-all cursor-pointer touch-manipulation"
                >
                  ♻️ Zerar Só Peso do Ferro Velho (0 kg) — Mantém Vidros
                </button>
              </div>

              {/* OPÇÃO 3: ZONA DE PERIGO PROTEGIDA POR CHECKBOX */}
              <div className="p-3 rounded-2xl bg-rose-950/30 border border-rose-500/35 space-y-2.5">
                <p className="text-[11px] font-bold text-rose-200 leading-relaxed">
                  ⚠️ Zona Crítica: apaga também toda a contagem física de garrafas do Pátio de Vidros, histórico e saldos do Caderninho.
                </p>
                <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={confirmWipeAllPhysicalStock}
                    onChange={(e) => setConfirmWipeAllPhysicalStock(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-rose-500 rounded cursor-pointer shrink-0"
                  />
                  <span>Confirmo que quero apagar também a contagem física do Pátio de Vidros</span>
                </label>
                <button
                  type="button"
                  disabled={!confirmWipeAllPhysicalStock}
                  onClick={handleResetAllToZeroReal}
                  className="w-full min-h-[44px] px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed active:scale-95 text-white font-black text-xs uppercase rounded-xl transition-all cursor-pointer touch-manipulation"
                >
                  ⚠️ Limpeza Total de Fábrica (Apaga Pátio de Vidros)
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-1 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setConfirmWipeAllPhysicalStock(false);
                  setShowZeroConfirmModal(false);
                }}
                className="min-h-[44px] px-5 py-2 bg-slate-950 hover:bg-slate-800 active:scale-95 text-slate-300 text-xs font-bold rounded-xl border border-white/10 cursor-pointer touch-manipulation select-none"
              >
                Voltar sem Alterar Nada
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: CÂMERA DO LEITOR DE CÓDIGO DE BARRAS (z-[80])       */}
      {/* ========================================================= */}
      {showCameraModal && (
        <div className="fixed inset-0 z-[80] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-4 sm:p-5 max-w-sm w-full space-y-3 shadow-2xl text-center my-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5 gap-2">
              <span className="text-xs font-black uppercase text-emerald-400 flex items-center gap-1.5 text-left">
                <Camera className="w-4 h-4 shrink-0" />
                <span>
                  {cameraTargetField === "search"
                    ? continuousBeepMode
                      ? "⚡ Só Bipar Contínuo (ON)"
                      : "Aponte para o Código de Barras"
                    : cameraTargetField === "primary"
                    ? "Bipar Código Principal (1)"
                    : `Bipar Código Extra (${Number(cameraTargetField) + 2})`}
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setCameraTargetField("search");
                  setShowCameraModal(false);
                }}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 cursor-pointer touch-manipulation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {cameraTargetField === "search" && (
              <div className="flex items-center justify-between gap-2 bg-slate-950 p-2 rounded-2xl border border-white/10 text-[10.5px]">
                <button
                  type="button"
                  onClick={() => setContinuousBeepMode((v) => !v)}
                  className={`flex-1 min-h-[38px] px-2.5 py-1 rounded-xl font-black uppercase flex items-center justify-center gap-1 cursor-pointer touch-manipulation ${
                    continuousBeepMode
                      ? "bg-amber-400 text-slate-950"
                      : "bg-slate-900 text-slate-300 border border-white/10"
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{continuousBeepMode ? "Só Bipar Direto (ON)" : "Ativar Só Bipar Contínuo"}</span>
                </button>
                {continuousBeepMode && (
                  <div className="flex items-center gap-1">
                    {[1, 6, 10, 30].map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setContinuousBatchQty(q)}
                        className={`min-h-[36px] px-2 rounded-lg font-mono font-black border cursor-pointer touch-manipulation ${
                          continuousBatchQty === q
                            ? "bg-emerald-500 text-slate-950 border-emerald-400"
                            : "bg-slate-900 text-slate-300 border-white/10"
                        }`}
                      >
                        +{q}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Controles Reais de Hardware para Câmeras Simples & Garrafas Transparentes */}
            <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
              <button
                type="button"
                onClick={handleToggleCameraTorch}
                disabled={cameraTrackStatus ? !cameraTrackStatus.hasTorch : false}
                className={`min-h-[40px] px-2 py-1.5 rounded-xl font-black flex items-center justify-center gap-1 border cursor-pointer touch-manipulation active:scale-95 disabled:opacity-40 ${
                  cameraTorchOn
                    ? "bg-amber-400 text-slate-950 border-amber-300 shadow-md"
                    : "bg-slate-950 text-amber-200 border-amber-500/30 hover:bg-slate-800"
                }`}
                title="Ligar/Desligar lanterna para dar contraste no vidro transparente"
              >
                <Flashlight className="w-3.5 h-3.5 shrink-0" />
                <span>{cameraTorchOn ? "Lanterna ON" : "Lanterna"}</span>
              </button>

              <button
                type="button"
                onClick={handleTriggerCameraRefocus}
                className="min-h-[40px] px-2 py-1.5 rounded-xl font-black flex items-center justify-center gap-1 bg-slate-950 text-cyan-200 border border-cyan-500/35 hover:bg-slate-800 cursor-pointer touch-manipulation active:scale-95"
                title="Forçar câmera a refocar agora"
              >
                <Focus className="w-3.5 h-3.5 shrink-0" />
                <span>Refocar</span>
              </button>

              <button
                type="button"
                onClick={() => setTransparentBottleBoost((v) => !v)}
                className={`min-h-[40px] px-2 py-1.5 rounded-xl font-black flex items-center justify-center gap-1 border cursor-pointer touch-manipulation active:scale-95 ${
                  transparentBottleBoost
                    ? "bg-emerald-500 text-slate-950 border-emerald-400"
                    : "bg-slate-950 text-slate-300 border-white/15"
                }`}
                title="Estica contraste e inverte cores para códigos brancos em garrafas transparentes"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{transparentBottleBoost ? "Vidro Claro ON" : "Vidro Claro"}</span>
              </button>
            </div>

            {cameraTrackStatus?.hasZoom && (
              <div className="flex items-center justify-between gap-1.5 bg-slate-950 px-2.5 py-1.5 rounded-xl border border-white/10 text-[10.5px]">
                <span className="text-slate-300 font-bold flex items-center gap-1 shrink-0">
                  <ZoomIn className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Zoom (afaste ~20cm):</span>
                </span>
                <div className="flex items-center gap-1">
                  {[1, 1.5, 2, 2.5]
                    .filter((z) => z >= cameraTrackStatus.minZoom && z <= cameraTrackStatus.maxZoom + 0.05)
                    .map((z) => (
                      <button
                        key={z}
                        type="button"
                        onClick={() => handleSelectCameraZoom(z)}
                        className={`min-h-[32px] px-2 rounded-lg font-mono font-black border cursor-pointer touch-manipulation ${
                          Math.abs(cameraZoom - z) < 0.2
                            ? "bg-emerald-500 text-slate-950 border-emerald-400"
                            : "bg-slate-900 text-slate-300 border-white/10"
                        }`}
                      >
                        {z.toFixed(1).replace(".0", "")}x
                      </button>
                    ))}
                </div>
              </div>
            )}

            <div
              onClick={handleTriggerCameraRefocus}
              className="w-full aspect-[4/3] bg-black rounded-2xl overflow-hidden relative border-2 border-emerald-500/40 cursor-pointer"
              title="Toque na tela para refocar a câmera"
            >
              <div id="mobile-glass-scanner-viewport" className="w-full h-full" />
              {refocusFeedback && (
                <div className="absolute top-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-950/85 border border-cyan-400 text-cyan-200 text-[11px] font-black pointer-events-none">
                  {refocusFeedback}
                </div>
              )}
            </div>

            <p className="text-[10.5px] text-slate-300 leading-snug bg-slate-950/90 px-2.5 py-2 rounded-xl border border-white/10 text-left">
              💡 <strong className="text-emerald-300">Rótulo branco/transparente:</strong> afaste ~20cm com <strong>Zoom 1.5x</strong>, ligue a <strong>Lanterna</strong> de lado ou coloque a mão/fundo escuro atrás do vidro.
            </p>

            {/* Fallback 1: Tirar Foto com Foco Nativo da Câmera | Fallback 2: Toque Rápido na Garrafa */}
            <div className="grid grid-cols-1 gap-2">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoBarcodeFallback}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={isScanningPhoto}
                className="w-full min-h-[42px] px-3 py-2 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 font-black text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation active:scale-95 disabled:opacity-50"
              >
                <Camera className="w-4 h-4 shrink-0" />
                <span>{isScanningPhoto ? "⏳ Analisando foto com alto contraste..." : "📸 Ler por Foto (Câmera Nítida p/ Foco Difícil)"}</span>
              </button>
            </div>

            {cameraTargetField === "search" && (
              <div className="p-2 bg-slate-950/90 border border-white/10 rounded-xl space-y-1.5 text-left">
                <span className="text-[9.5px] font-black uppercase text-amber-300 block">
                  Código apagado ou não leu? Selecione em 1 toque:
                </span>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {catalog.slice(0, 6).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        if (continuousBeepModeRef.current) {
                          const qty = Math.max(1, continuousBatchQtyRef.current || 1);
                          handleAddBottleToCart(b, qty);
                          playScannerBeep(2150, 0.08);
                          setLastBeepHud({
                            bottleId: b.id,
                            bottleName: b.name,
                            emoji: b.emoji,
                            code: b.barcode || "MANUAL",
                            addedQty: qty,
                            unitGrams: b.unitWeightGrams,
                            timestamp: Date.now()
                          });
                        } else {
                          const safeLot = getVictorSafeLotUnits(b.category, sellPricePerKg, b.unitWeightGrams);
                          setScannedPrompt({ bottle: b, matchedCode: b.barcode || "MANUAL" });
                          setScannedPromptQtyStr(String(safeLot || 1));
                          setShowCameraModal(false);
                        }
                      }}
                      className="min-h-[34px] px-2.5 py-1 bg-slate-900 hover:bg-emerald-950/60 border border-white/15 hover:border-emerald-400 rounded-lg text-[10.5px] font-bold text-slate-200 cursor-pointer touch-manipulation"
                    >
                      {b.emoji} {b.name.split("(")[0].trim()} ({b.unitWeightGrams}g)
                    </button>
                  ))}
                </div>
              </div>
            )}

            {cameraTargetField === "search" && continuousBeepMode && (
              <div className="p-2.5 bg-slate-950 rounded-2xl border border-emerald-500/40 text-left space-y-1.5 text-xs">
                {lastBeepHud ? (
                  <div className="text-emerald-300 font-black flex items-center justify-between gap-2">
                    <span className="truncate">
                      {lastBeepHud.emoji} +{lastBeepHud.addedQty} {lastBeepHud.bottleName}
                    </span>
                    <span className="font-mono text-amber-300 shrink-0">{lastBeepHud.unitGrams}g</span>
                  </div>
                ) : (
                  <div className="text-slate-400 text-[11px] font-bold">
                    Aponte para cada garrafa: cada bip soma +{continuousBatchQty} un direto no carrinho!
                  </div>
                )}
                <div className="flex items-center justify-between text-[11px] font-mono border-t border-white/10 pt-1.5">
                  <span className="text-slate-300">Carrinho: <strong className="text-white">{cartTotals.totalBottles} un</strong></span>
                  <span className="text-emerald-400 font-black">{formatWeightKgDetailed(cartTotals.totalWeightKg)} kg • R$ {cartTotals.totalBuyCost.toFixed(2)}</span>
                </div>
              </div>
            )}

            {cameraError && (
              <p className="text-[11px] text-amber-300 font-bold bg-amber-950/40 p-2 rounded-xl">
                {cameraError}
              </p>
            )}

            {cameraTargetField === "search" && continuousBeepMode && cart.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCameraTargetField("search");
                    setShowCameraModal(false);
                  }}
                  className="min-h-[48px] py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-black uppercase rounded-xl cursor-pointer touch-manipulation"
                >
                  Fechar Câmera
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCameraTargetField("search");
                    setShowCameraModal(false);
                    setShowCheckoutModal(true);
                  }}
                  className="min-h-[48px] py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black uppercase rounded-xl cursor-pointer touch-manipulation"
                >
                  Concluir ({cartTotals.totalBottles} un) ➔
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCameraTargetField("search");
                  setShowCameraModal(false);
                }}
                className="w-full min-h-[48px] py-2 bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 text-xs font-black uppercase rounded-xl transition-all cursor-pointer touch-manipulation select-none"
              >
                Fechar Câmera
              </button>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL INTELIGENTE: CÓDIGO NOVO -> VINCULAR OU CRIAR NOVO  */}
      {/* ========================================================= */}
      {unmatchedBarcodePrompt && (
        <div className="fixed inset-0 z-[78] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-slate-900 border-2 border-amber-400/60 rounded-3xl p-5 sm:p-6 max-w-lg w-full space-y-4 shadow-2xl text-left my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-white/10 pb-3 gap-2">
              <div>
                <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider block">
                  Código Novo Detectado pelo Leitor
                </span>
                <h3 className="text-lg font-black text-white font-mono mt-0.5 flex items-center gap-2">
                  <Barcode className="w-5 h-5 text-amber-400" />
                  <span>{unmatchedBarcodePrompt.code}</span>
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  Este código já é de algum grupo que você separou (ex: Longneck Verde Heineken / Stella / Império de 200g)? Vincule em 1 toque (até 5 códigos por grupo)!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUnmatchedBarcodePrompt(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 cursor-pointer touch-manipulation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <span className="text-[10.5px] font-black uppercase text-emerald-400 flex items-center gap-1.5">
                <Link2 className="w-4 h-4" />
                <span>Opção 1 (Rápida): Vincular este código a uma garrafa já cadastrada:</span>
              </span>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {catalog.map((b) => {
                  const usedCount = (b.barcode ? 1 : 0) + (b.additionalBarcodes?.filter(Boolean).length || 0);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => handleLinkBarcodeToBottle(b.id, unmatchedBarcodePrompt.code)}
                      className="w-full min-h-[54px] p-3 bg-slate-950 hover:bg-emerald-950/50 border border-white/10 hover:border-emerald-400 rounded-2xl flex items-center justify-between gap-2 text-left transition-all cursor-pointer touch-manipulation active:scale-[0.99]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-2xl shrink-0">{b.emoji}</span>
                        <div className="min-w-0">
                          <div className="text-white font-black text-xs sm:text-sm truncate">{b.name}</div>
                          <div className="text-[10.5px] text-slate-400 font-mono">
                            {b.unitWeightGrams}g • {b.volumeMl}ml •{" "}
                            <span className={usedCount === 0 ? "text-amber-300 font-bold" : "text-emerald-400 font-bold"}>
                              {usedCount}/5 códs
                            </span>
                          </div>
                        </div>
                      </div>
                      <span className="px-3 py-1.5 bg-emerald-500 text-slate-950 font-black text-[10.5px] uppercase rounded-xl shrink-0">
                        Vincular ✅
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => {
                  const codeToKeep = unmatchedBarcodePrompt.code;
                  setUnmatchedBarcodePrompt(null);
                  openEditBottleModal(
                    {
                      id: `bottle_${Date.now()}`,
                      name: "",
                      volumeMl: 330,
                      barcode: codeToKeep,
                      additionalBarcodes: ["", "", "", ""],
                      unitWeightGrams: 182,
                      unitWeightKg: 0.182,
                      category: "longneck",
                      buyPricePerUnit: 0.50 / 30,
                      emoji: "🍾",
                      stockUnits: 0,
                      quickPresets: [10, 20, 30, 50, 100]
                    },
                    true
                  );
                }}
                className="flex-1 min-h-[48px] px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 font-black text-xs uppercase rounded-xl border border-amber-500/30 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
              >
                <Plus className="w-4 h-4" />
                <span>Opção 2: Cadastrar Nova Garrafa na Balança</span>
              </button>
              <button
                type="button"
                onClick={() => setUnmatchedBarcodePrompt(null)}
                className="min-h-[48px] px-4 py-2.5 bg-slate-950 hover:bg-slate-800 text-slate-300 font-bold text-xs uppercase rounded-xl border border-white/10 cursor-pointer touch-manipulation"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: CONFIRMAÇÃO RÁPIDA APÓS BIPAR CÓDIGO (PDV INVERTIDO) */}
      {/* ========================================================= */}
      {scannedPrompt && (
        <div className="fixed inset-0 z-[75] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
          <div className="bg-slate-900 border-2 border-emerald-500/60 rounded-3xl p-5 sm:p-6 max-w-md w-full space-y-4 shadow-2xl text-left">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase text-emerald-400 tracking-wider block">
                  IDENTIFICAÇÃO COMPLETA • MODO COMPRA
                </span>
                <h3 className="text-lg font-black text-white mt-0.5 flex items-center gap-2">
                  <span>{scannedPrompt.bottle.emoji}</span>
                  <span>{scannedPrompt.bottle.name}</span>
                </h3>
                <div className="text-xs text-slate-400 font-mono mt-1">
                  Cód. Lido: <strong className="text-emerald-300">{scannedPrompt.matchedCode}</strong> •{" "}
                  <span>{scannedPrompt.bottle.unitWeightGrams}g/un</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScannedPrompt(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 cursor-pointer touch-manipulation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const qty = Math.max(0, parseInt(scannedPromptQtyStr || "0", 10) || 0);
              const totalKg = (qty * scannedPrompt.bottle.unitWeightGrams) / 1000;
              const cost = calculateGlassBuyCost(
                scannedPrompt.bottle.category,
                qty,
                scannedPrompt.bottle.buyPricePerUnit,
                sellPricePerKg,
                scannedPrompt.bottle.unitWeightGrams
              );
              return (
                <div className="space-y-4">
                  <div className="p-4 bg-slate-950 rounded-2xl border border-white/10 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-black uppercase text-amber-300">Quantidade a Lançar (un):</span>
                      <span className="font-mono text-emerald-400 font-black">
                        = {formatWeightKgDetailed(totalKg)} kg • R$ {cost.toFixed(2)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setScannedPromptQtyStr(String(Math.max(1, qty - 1)))}
                        className="w-12 h-12 min-w-[48px] min-h-[48px] rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-black text-xl border border-white/15 cursor-pointer touch-manipulation select-none"
                      >
                        -
                      </button>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoFocus
                        value={scannedPromptQtyStr}
                        onChange={(e) => setScannedPromptQtyStr(e.target.value.replace(/\D/g, ""))}
                        className="flex-1 min-h-[48px] bg-slate-900 border-2 border-emerald-500/60 focus:border-emerald-400 rounded-xl text-center text-2xl font-mono font-black text-white outline-none"
                        placeholder="Ex: 55"
                      />
                      <button
                        type="button"
                        onClick={() => setScannedPromptQtyStr(String(qty + 1))}
                        className="w-12 h-12 min-w-[48px] min-h-[48px] rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-black text-xl border border-white/15 cursor-pointer touch-manipulation select-none"
                      >
                        +
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {[1, 10, 30, 50, 55, 100].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setScannedPromptQtyStr(String(preset))}
                          className={`min-h-[44px] flex-1 min-w-[48px] rounded-xl font-mono font-black text-xs border cursor-pointer touch-manipulation select-none active:scale-95 ${
                            qty === preset
                              ? "bg-amber-400 text-slate-950 border-amber-300"
                              : "bg-slate-900 text-slate-200 border-white/10 hover:bg-slate-800"
                          }`}
                        >
                          {preset} un
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        const finalQty = Math.max(1, qty);
                        handleAddBottleToCart(scannedPrompt.bottle, finalQty);
                        if (showNotification) {
                          const addKg = formatWeightKgDetailed((finalQty * scannedPrompt.bottle.unitWeightGrams) / 1000);
                          showNotification(
                            `Adicionado: ${finalQty} un de ${scannedPrompt.bottle.name} (+${addKg} kg)! 🍾⚖️`,
                            "success"
                          );
                        }
                        setScannedPrompt(null);
                      }}
                      className="w-full min-h-[52px] px-4 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 active:scale-95 text-slate-950 font-black text-sm uppercase tracking-wider rounded-2xl shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 cursor-pointer touch-manipulation select-none"
                    >
                      <ShoppingCart className="w-5 h-5" />
                      <span>ADICIONAR AO CARRINHO ({Math.max(1, qty)} UN) • R$ {cost.toFixed(2)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const finalQty = Math.max(1, qty);
                        handleAddBottleToCart(scannedPrompt.bottle, finalQty);
                        setScannedPrompt(null);
                        setShowCheckoutModal(true);
                      }}
                      className="w-full min-h-[46px] px-4 py-2 bg-slate-950 hover:bg-slate-800 active:scale-95 text-emerald-300 font-black text-xs uppercase rounded-xl border border-emerald-500/40 flex items-center justify-center gap-2 cursor-pointer touch-manipulation select-none"
                    >
                      <Zap className="w-4 h-4" />
                      <span>Lançar &amp; Pagar / Somar no Pátio Agora ➔</span>
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: NOTINHA / COMPROVANTE TÉRMICO DE COMPRA NO PORTÃO  */}
      {/* ========================================================= */}
      {lastPurchaseReceipt && (
        <div className="fixed inset-0 z-[75] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-slate-900 border-2 border-emerald-500/50 rounded-3xl p-5 sm:p-6 max-w-md w-full space-y-4 shadow-2xl text-left my-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                <div>
                  <span className="text-[10px] font-black uppercase text-emerald-400 block">
                    Compra Registrada & Somada ao Pátio!
                  </span>
                  <h3 className="text-base font-black text-white">Notinha de Compra — Reciclagem</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLastPurchaseReceipt(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 cursor-pointer touch-manipulation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 bg-white text-slate-950 rounded-2xl font-mono text-sm space-y-2 shadow-inner">
              <div className="text-center border-2 border-slate-950 p-1.5">
                <div className="font-black text-xs uppercase">VIA ÚNICA</div>
                <div className="font-black text-base uppercase">{displayStoreName}</div>
                {(() => {
                  const pPaid = getTicketPaidNowAmount(lastPurchaseReceipt);
                  const pRem = lastPurchaseReceipt.isFounder
                    ? 0
                    : Math.max(0, roundCurrencyBrl((lastPurchaseReceipt.totalPaid || 0) - pPaid));
                  const isPartial = !lastPurchaseReceipt.isFounder && pPaid > 0 && pRem > 0;
                  const isPaidFull =
                    !lastPurchaseReceipt.isFounder &&
                    !isPartial &&
                    (lastPurchaseReceipt.paymentStatus === "pago_na_hora" || (pPaid > 0 && pRem === 0));
                  const pMethodTag = resolveCleanPaymentMethodTag(lastPurchaseReceipt.paidNowMethodLabel);
                  return (
                    <>
                      <div className="font-black text-xs uppercase">
                        {!lastPurchaseReceipt.isFounder && (isPaidFull || isPartial)
                          ? "COMPROVANTE / GARANTIA DE PAGAMENTO"
                          : lastPurchaseReceipt.isScrapPurchase
                          ? "FERRO VELHO / RECICLAGEM"
                          : "VIDROS E RECICLAGEM"}
                      </div>
                      <div className="hidden" data-method={pMethodTag} />
                    </>
                  );
                })()}
              </div>
              <div className="text-xs space-y-0.5 border-b border-dashed border-slate-400 pb-2 font-bold">
                <div>DATA: {String(lastPurchaseReceipt.timestamp || "").replace(/:\d{2}$/, "")}</div>
                <div>NOME: {lastPurchaseReceipt.collectorName}</div>
                {(() => {
                  const pPaid = getTicketPaidNowAmount(lastPurchaseReceipt);
                  const pRem = lastPurchaseReceipt.isFounder
                    ? 0
                    : Math.max(0, roundCurrencyBrl((lastPurchaseReceipt.totalPaid || 0) - pPaid));
                  const isPartial = !lastPurchaseReceipt.isFounder && pPaid > 0 && pRem > 0;
                  const isPaidFull =
                    !lastPurchaseReceipt.isFounder &&
                    !isPartial &&
                    (lastPurchaseReceipt.paymentStatus === "pago_na_hora" || (pPaid > 0 && pRem === 0));
                  const pMethodTag = resolveCleanPaymentMethodTag(lastPurchaseReceipt.paidNowMethodLabel);
                  return (
                    <>
                      <div>
                        PAGTO:{" "}
                        {String(lastPurchaseReceipt.paymentStatus || "").startsWith("coleta_propria")
                          ? "COLETA PRÓPRIA"
                          : isPartial
                          ? `ENTRADA + RESTANTE (${pMethodTag})`
                          : isPaidFull
                          ? `PAGO EM ${pMethodTag}`
                          : "CADERNINHO (FALTA PAGAR)"}
                      </div>
                      {(isPaidFull || isPartial) && (
                        <div className="px-2 py-1 border border-slate-950 bg-emerald-100 text-slate-950 font-black text-[11px] rounded">
                          GARANTIA: PAGO R$ {pPaid.toFixed(2).replace(".", ",")} EM {pMethodTag}
                        </div>
                      )}
                      {isPartial && lastPurchaseReceipt.remainingMethodLabel && (
                        <div>RESTANTE VIA: {lastPurchaseReceipt.remainingMethodLabel.toUpperCase()}</div>
                      )}
                      {!lastPurchaseReceipt.isFounder && lastPurchaseReceipt.paymentStatus === "pendente_caderninho" && (
                        <div className="mt-1 px-2 py-1 border border-slate-950 bg-amber-100 text-slate-950 font-black text-[11px] rounded">
                          DATA PREVISTA: {resolveTicketAgreedPaymentDate(lastPurchaseReceipt)}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
              <div className="text-center text-[11px] font-black border-b border-dashed border-slate-400 pb-1">
                MATERIAL | PESO | VALOR
              </div>
              <div className="space-y-2 border-b border-dashed border-slate-400 pb-2">
                {lastPurchaseReceipt.items.map((it, idx) => {
                  const isScrapIt = lastPurchaseReceipt.isScrapPurchase || it.volumeMl <= 0;
                  const cleanName = it.name.trim();
                  const itUnit = resolveScrapMaterialUnit(it);
                  const unitUpper = itUnit === "L" ? "L" : "KG";
                  const qtyStr = formatWeightKgDetailed(it.totalWeightKg);
                  const hasEmbeddedUnitRate = /\(\s*R\$\s*[\d.,]+/i.test(cleanName);
                  const unitRate = it.totalWeightKg > 0 ? it.costPaid / it.totalWeightKg : 0;
                  return (
                    <div key={idx} className="text-xs border-b border-dotted border-slate-300 pb-1 last:border-b-0 last:pb-0">
                      <div className="font-black">
                        {isScrapIt
                          ? hasEmbeddedUnitRate
                            ? `${qtyStr} ${unitUpper} ${cleanName.toUpperCase()}`
                            : `${qtyStr} ${unitUpper} ${cleanName.toUpperCase()} (R$ ${unitRate.toFixed(2).replace(".", ",")}/${unitUpper})`
                          : `${it.quantity} UN ${cleanName.toUpperCase()} (${qtyStr} KG)`}
                      </div>
                      <div className="font-black text-sm">
                        = R$ {it.costPaid.toFixed(2).replace(".", ",")}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="space-y-1 text-xs">
                {(() => {
                  const receiptBottlesCount = !lastPurchaseReceipt.isScrapPurchase
                    ? lastPurchaseReceipt.totalBottles > 0
                      ? lastPurchaseReceipt.totalBottles
                      : lastPurchaseReceipt.items.reduce(
                          (s, it) => s + Math.max(0, Math.round(it.quantity || 0)),
                          0
                        )
                    : 0;
                  if (lastPurchaseReceipt.isScrapPurchase || receiptBottlesCount <= 0) return null;
                  return (
                    <div className="flex justify-between font-black">
                      <span>QTD GARRAFAS:</span>
                      <span>{receiptBottlesCount} UN</span>
                    </div>
                  );
                })()}
                {(() => {
                  const { kgTotal, litersTotal } = splitTicketKgAndLiters(
                    lastPurchaseReceipt.items,
                    lastPurchaseReceipt.totalWeightKg
                  );
                  return (
                    <>
                      {(kgTotal > 0 || litersTotal === 0) && (
                        <div className="flex justify-between font-black">
                          <span>PESO TOTAL:</span>
                          <span>{formatWeightKgDetailed(kgTotal)} KG</span>
                        </div>
                      )}
                      {litersTotal > 0 && (
                        <div className="flex justify-between font-black">
                          <span>TOTAL ÓLEO (L):</span>
                          <span>{formatWeightKgDetailed(litersTotal)} L</span>
                        </div>
                      )}
                    </>
                  );
                })()}
                {(lastPurchaseReceipt.bonusAmount || 0) > 0 && (
                  <div className="flex justify-between text-xs font-bold text-emerald-700">
                    <span>+ ACRÉSCIMO:</span>
                    <span>+R$ {(lastPurchaseReceipt.bonusAmount || 0).toFixed(2).replace(".", ",")}</span>
                  </div>
                )}
                {(lastPurchaseReceipt.discountAmount || 0) > 0 && (
                  <div className="flex justify-between text-xs font-bold text-rose-700">
                    <span>- DESCONTO:</span>
                    <span>-R$ {(lastPurchaseReceipt.discountAmount || 0).toFixed(2).replace(".", ",")}</span>
                  </div>
                )}
                {(() => {
                  const pPaid = getTicketPaidNowAmount(lastPurchaseReceipt);
                  const pRem = lastPurchaseReceipt.isFounder
                    ? 0
                    : Math.max(0, roundCurrencyBrl((lastPurchaseReceipt.totalPaid || 0) - pPaid));
                  const isPartial = !lastPurchaseReceipt.isFounder && pPaid > 0 && pRem > 0;
                  const isPaidFull =
                    !lastPurchaseReceipt.isFounder &&
                    !isPartial &&
                    (lastPurchaseReceipt.paymentStatus === "pago_na_hora" || (pPaid > 0 && pRem === 0));
                  const pMethodTag = resolveCleanPaymentMethodTag(lastPurchaseReceipt.paidNowMethodLabel);
                  const snap = getTicketCollabSnapshot(lastPurchaseReceipt);
                  return (
                    <>
                      <div className="flex justify-between font-black text-base border-y-2 border-slate-950 py-1 my-1">
                        <span>
                          {lastPurchaseReceipt.isFounder
                            ? "COLETA PRÓPRIA (100%):"
                            : isPaidFull || isPartial
                            ? "TOTAL COMPRA:"
                            : "TOTAL A PAGAR:"}
                        </span>
                        <span>
                          R${" "}
                          {(lastPurchaseReceipt.isFounder
                            ? getTicketEffectiveMonetaryValue(lastPurchaseReceipt)
                            : lastPurchaseReceipt.totalPaid
                          )
                            .toFixed(2)
                            .replace(".", ",")}
                        </span>
                      </div>
                      {(isPaidFull || isPartial) && (
                        <div className="space-y-0.5 border-b border-slate-950 pb-1">
                          <div className="flex justify-between font-black text-sm text-emerald-800">
                            <span>PAGO ({pMethodTag}):</span>
                            <span>R$ {pPaid.toFixed(2).replace(".", ",")}</span>
                          </div>
                          <div className={`flex justify-between font-black text-sm ${pRem > 0 ? "text-rose-800" : "text-slate-950"}`}>
                            <span>FALTA PAGAR:</span>
                            <span>R$ {pRem.toFixed(2).replace(".", ",")}{pRem === 0 ? " (QUITADO)" : ""}</span>
                          </div>
                        </div>
                      )}
                      {!lastPurchaseReceipt.isFounder && !isPaidFull && !isPartial && (
                        <div className="flex justify-between font-black text-xs pt-0.5">
                          <span>PAGO NA HORA:</span>
                          <span>R$ 0,00 (CADERNINHO)</span>
                        </div>
                      )}
                      {snap && !snap.isFounder && snap.totalPaid > pPaid + 0.01 && (
                        <div className="flex justify-between font-black text-xs pt-0.5">
                          <span>TOTAL JÁ PAGO (PASTA):</span>
                          <span>R$ {snap.totalPaid.toFixed(2).replace(".", ",")}</span>
                        </div>
                      )}
                      {snap &&
                        !snap.isFounder &&
                        snap.balancePending > 0 &&
                        (!isPartial || snap.balancePending > pRem + 0.01) && (
                          <div className="flex justify-between font-black text-xs pt-0.5">
                            <span>SALDO CADERNINHO:</span>
                            <span>R$ {snap.balancePending.toFixed(2).replace(".", ",")}</span>
                          </div>
                        )}
                    </>
                  );
                })()}
                <div className="text-center text-[11px] font-bold pt-1 border-t border-dashed border-slate-400">
                  <div>OBRIGADO PELA PREFERÊNCIA!</div>
                  <div className="font-normal">
                    {lastPurchaseReceipt.isFounder
                      ? "Coleta própria salva na pasta!"
                      : "Comprovante salvo na pasta do colaborador!"}
                  </div>
                </div>
              </div>
            </div>

            {lastPurchaseReceipt.isCancelled && (
              <div className="p-3 bg-rose-950/60 border border-rose-500/50 rounded-2xl text-xs font-black text-rose-200 text-center space-y-2">
                <div>
                  🚫 COMPRA CANCELADA / ESTORNADA
                  {lastPurchaseReceipt.cancelReason ? ` (${lastPurchaseReceipt.cancelReason})` : ""} — Estoque, Caderninho &amp; PDV revertidos!
                </div>
                <button
                  type="button"
                  onClick={() => handleRestoreCancelledPurchaseTicket(lastPurchaseReceipt)}
                  className="w-full min-h-[42px] py-2 px-3 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs uppercase rounded-xl flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation select-none"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>↩️ Cancelou por engano? Voltar Atrás (Restaurar Compra)</span>
                </button>
              </div>
            )}

            {/* Pasta automática + Resumo Caderninho + Seletor 1 ou 2 Vias (MiniPrint 57mm) */}
            <div className="p-3 bg-slate-950 border border-cyan-500/30 rounded-2xl space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-black text-cyan-300 flex items-center gap-1.5">
                  <Folder className="w-4 h-4" />
                  Salvo na Pasta: {lastPurchaseReceipt.collectorName}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const matched = collaboratorFolders.find(
                      (f) =>
                        (lastPurchaseReceipt.collaboratorId && f.collaborator?.id === lastPurchaseReceipt.collaboratorId) ||
                        f.name.trim().toLowerCase() === lastPurchaseReceipt.collectorName.trim().toLowerCase()
                    );
                    if (matched) setSelectedFolderKey(matched.key);
                    setFolderSectorFilter(lastPurchaseReceipt.isScrapPurchase ? "ferro_velho" : "vidros");
                    setLastPurchaseReceipt(null);
                    setActiveTab("cargas");
                  }}
                  className="text-[11px] font-black text-emerald-400 hover:text-emerald-300 underline cursor-pointer"
                >
                  Abrir Pasta ({lastPurchaseReceipt.isScrapPurchase ? "♻️ Ferro Velho" : "🍾 Vidros"}) 📁
                </button>
              </div>

              {(() => {
                const snap = getTicketCollabSnapshot(lastPurchaseReceipt);
                if (!snap) return null;
                return (
                  <div className="space-y-1.5 pt-1.5 border-t border-white/10 text-[10.5px]">
                    <div className="grid grid-cols-2 gap-1.5">
                      {!lastPurchaseReceipt.isScrapPurchase && (
                        <div>
                          <span className="text-cyan-300 block">Garrafas Acum.</span>
                          <strong className="font-mono text-white">{snap.totalBottles} un</strong>
                        </div>
                      )}
                      <div className={!lastPurchaseReceipt.isScrapPurchase ? "text-right" : ""}>
                        <span className="text-cyan-300 block">Peso Acum. ({snap.totalDeliveries} ent.)</span>
                        <strong className="font-mono text-white">{formatWeightKgDetailed(snap.totalWeightKg)} kg</strong>
                      </div>
                    </div>
                    {snap.isFounder ? (
                      <div className="flex items-center justify-between pt-1 border-t border-white/10">
                        <span className="text-emerald-400 font-bold">Economia Acumulada</span>
                        <strong className="font-mono text-emerald-300">R$ {snap.totalEarned.toFixed(2).replace(".", ",")}</strong>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-white/10">
                        <div>
                          <span className="text-slate-400 block">Comprei (Total)</span>
                          <strong className="font-mono text-white">R$ {snap.totalEarned.toFixed(2).replace(".", ",")}</strong>
                        </div>
                        <div>
                          <span className="text-emerald-400 block">Já Pago</span>
                          <strong className="font-mono text-emerald-300">R$ {snap.totalPaid.toFixed(2).replace(".", ",")}</strong>
                        </div>
                        <div className="text-right">
                          <span className="text-rose-400 block">Devo Caderninho</span>
                          <strong className="font-mono text-rose-300">R$ {snap.balancePending.toFixed(2).replace(".", ",")}</strong>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleSetReceiptCopiesMode(1)}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl font-black text-[11px] border cursor-pointer ${
                    receiptCopiesMode === 1
                      ? "bg-emerald-500 text-slate-950 border-emerald-400"
                      : "bg-slate-900 text-slate-300 border-white/15"
                  }`}
                >
                  📄 1 Via (Só Empresa)
                </button>
                <button
                  type="button"
                  onClick={() => handleSetReceiptCopiesMode(2)}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl font-black text-[11px] border cursor-pointer ${
                    receiptCopiesMode === 2
                      ? "bg-amber-400 text-slate-950 border-amber-300"
                      : "bg-slate-900 text-slate-300 border-white/15"
                  }`}
                >
                  ✂️ 2 Vias (Empresa + Reciclador)
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleDownloadTicketPng(lastPurchaseReceipt, receiptCopiesMode)}
              disabled={isGeneratingFunPrint}
              className="w-full min-h-[50px] px-4 py-2.5 bg-cyan-400 hover:bg-cyan-300 active:scale-95 text-slate-950 font-black text-xs uppercase rounded-xl flex items-center justify-center gap-2 cursor-pointer touch-manipulation select-none shadow-lg"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Baixar Imagem Inteira PNG (iBleem / Fun Print • {receiptCopiesMode} {receiptCopiesMode === 1 ? "Via" : "Vias"})</span>
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handlePrintGlassTicket(lastPurchaseReceipt, receiptCopiesMode)}
                className="min-h-[48px] px-3 py-2.5 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs uppercase rounded-xl flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation select-none"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>Imprimir ({receiptCopiesMode} {receiptCopiesMode === 1 ? "Via" : "Vias"})</span>
              </button>
              <button
                type="button"
                onClick={() => handleShareTicketFunPrint(lastPurchaseReceipt, receiptCopiesMode)}
                disabled={isGeneratingFunPrint}
                className="min-h-[48px] px-3 py-2.5 bg-pink-500 hover:bg-pink-400 active:scale-95 text-slate-950 font-black text-xs uppercase rounded-xl flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation select-none"
              >
                <span>🐱 Fun Print 57mm</span>
              </button>
              <button
                type="button"
                onClick={() => handleShareGlassTicketWhatsApp(lastPurchaseReceipt)}
                className="min-h-[48px] px-3 py-2.5 bg-slate-950 hover:bg-slate-800 active:scale-95 text-emerald-300 font-black text-xs uppercase rounded-xl border border-emerald-500/40 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation select-none"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span>WhatsApp 💬</span>
              </button>
            </div>

            {!lastPurchaseReceipt.isCancelled && (
              cancellingTicketId === lastPurchaseReceipt.id ? (
                <div className="p-3 bg-rose-950/45 border border-rose-500/40 rounded-2xl space-y-2">
                  <span className="text-[11px] font-black text-rose-200 block">
                    Confirmar cancelamento desta compra (reverte Estoque, Caderninho &amp; Caixa do PDV)?
                  </span>
                  <input
                    type="text"
                    value={cancelTicketReasonDraft}
                    onChange={(e) => setCancelTicketReasonDraft(e.target.value)}
                    placeholder="Motivo opcional (ex: Imprevisto / erro de pesagem)"
                    className="w-full min-h-[40px] bg-slate-950 border border-rose-500/35 rounded-xl px-3 text-xs text-white outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleCancelPurchaseTicket(lastPurchaseReceipt, cancelTicketReasonDraft)}
                      className="min-h-[42px] bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase rounded-xl cursor-pointer"
                    >
                      ✓ Sim, Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancellingTicketId(null)}
                      className="min-h-[42px] bg-slate-800 text-slate-200 font-bold text-xs rounded-xl cursor-pointer"
                    >
                      Voltar
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setCancellingTicketId(lastPurchaseReceipt.id);
                    setCancelTicketReasonDraft("");
                  }}
                  className="w-full min-h-[44px] py-2 bg-rose-950/50 hover:bg-rose-600 text-rose-200 hover:text-white font-black text-xs uppercase rounded-xl border border-rose-500/35 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation select-none"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>🚫 Cancelar / Estornar esta Compra (Imprevisto)</span>
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => setLastPurchaseReceipt(null)}
              className="w-full min-h-[48px] py-2.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-white font-black text-xs uppercase rounded-xl cursor-pointer touch-manipulation select-none"
            >
              ✔️ Fechar & Fazer Nova Compra
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: ANÁLISE ESTRATÉGICA DOS 8 ITENS & VEREDITO DO VICTOR */}
      {/* ========================================================= */}
      {showStrategicGuideModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-slate-900 border border-amber-500/40 text-white w-full max-w-4xl rounded-3xl shadow-2xl p-4 sm:p-6 my-auto max-h-[92vh] overflow-y-auto space-y-5 text-left">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-amber-500/20 shrink-0">
                  <Scale className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base sm:text-lg font-black text-white">
                      Análise Estratégica dos 8 Itens & Veredito da Tabela
                    </h3>
                    <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[9px] font-black uppercase px-2 py-0.5 rounded-full">
                      {displayStoreName}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Compra no Portão conforme o Peso (R$ 0,50 a R$ 1,50) vs Venda na Usina Parceira (R$ {sellPricePerKg.toFixed(2)}/kg)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowStrategicGuideModal(false)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Grid dos 8 Itens com Cálculos Exatos */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              {/* 1. Garrafa 51 / Dreher */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🍾</span>
                    <div>
                      <h4 className="font-black text-white text-sm">1. Garrafa de 51 / Dreher</h4>
                      <span className="text-[10px] text-slate-400">Lote de 10 unidades ~ 5 kg</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    CORRETO ✅
                  </span>
                </div>
                <div className="bg-slate-900 p-2.5 rounded-xl border border-white/5 space-y-1 text-[11px]">
                  <div className="flex justify-between text-slate-300">
                    <span>Você paga ao colaborador:</span>
                    <strong className="text-amber-400 font-mono">R$ 0,50</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Você recebe da Usina (5 kg × R$ 0,15):</span>
                    <strong className="text-emerald-400 font-mono">R$ 0,75</strong>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-white/5 font-black text-emerald-300">
                    <span>Seu Lucro Líquido:</span>
                    <span>+R$ 0,25 por lote (33% margem)</span>
                  </div>
                </div>
                <p className="text-[10.5px] text-slate-400">
                  💡 <strong>Veredito:</strong> Bom lucro e ótimo peso para bater toneladas rápidas.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const b = catalog.find((c) => c.category === "900ml") || catalog[0];
                    if (b) handleAddBottleToCart(b, 10);
                    setShowStrategicGuideModal(false);
                  }}
                  className="w-full py-1.5 bg-slate-900 hover:bg-emerald-600 hover:text-slate-950 text-white font-bold text-[10px] rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Lançar 1 Lote (10 un / R$ 0,50) no Carrinho</span>
                </button>
              </div>

              {/* 2. Longneck */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🍺</span>
                    <div>
                      <h4 className="font-black text-white text-sm">2. Longneck (Heineken / Corona)</h4>
                      <span className="text-[10px] text-slate-400">Lote de 30 unidades ~ 5.5 kg</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    CORRETO ✅
                  </span>
                </div>
                <div className="bg-slate-900 p-2.5 rounded-xl border border-white/5 space-y-1 text-[11px]">
                  <div className="flex justify-between text-slate-300">
                    <span>Você paga ao colaborador:</span>
                    <strong className="text-amber-400 font-mono">R$ 0,50</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Você recebe da Usina (5.5 kg × R$ 0,15):</span>
                    <strong className="text-emerald-400 font-mono">R$ 0,82</strong>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-white/5 font-black text-emerald-300">
                    <span>Seu Lucro Líquido:</span>
                    <span>+R$ 0,32 por lote (39% margem)</span>
                  </div>
                </div>
                <p className="text-[10.5px] text-slate-400">
                  💡 <strong>Veredito:</strong> Dá um bom retorno proporcional. 60 garrafas = R$ 1,00.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const b = catalog.find((c) => c.category === "longneck") || catalog[0];
                    if (b) handleAddBottleToCart(b, 30);
                    setShowStrategicGuideModal(false);
                  }}
                  className="w-full py-1.5 bg-slate-900 hover:bg-emerald-600 hover:text-slate-950 text-white font-bold text-[10px] rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Lançar 1 Lote (30 un / R$ 0,50) no Carrinho</span>
                </button>
              </div>

              {/* 3. Cerveja 600ml Tradicional (Preço Normal por Peso) */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🍻</span>
                    <div>
                      <h4 className="font-black text-white text-sm">3. Cerveja 600ml Tradicional (450g)</h4>
                      <span className="text-[10px] text-slate-400">
                        Lote de {getVictorSafeLotUnits("cerveja600", sellPricePerKg, 450)} un ~ {formatWeightKgDetailed((getVictorSafeLotUnits("cerveja600", sellPricePerKg, 450) * 450) / 1000)} kg
                      </span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    POR PESO ✅
                  </span>
                </div>
                <div className="bg-slate-900 p-2.5 rounded-xl border border-white/5 space-y-1 text-[11px]">
                  <div className="flex justify-between text-slate-300">
                    <span>Você paga ao colaborador:</span>
                    <strong className="text-amber-400 font-mono">R$ 0,50 (lote)</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Você recebe da Usina (por kg):</span>
                    <strong className="text-emerald-400 font-mono">
                      R$ {(((getVictorSafeLotUnits("cerveja600", sellPricePerKg, 450) * 450) / 1000) * sellPricePerKg).toFixed(2)}
                    </strong>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-white/5 font-black text-emerald-300">
                    <span>Seu Lucro Líquido:</span>
                    <span>~38% protegido conforme o peso</span>
                  </div>
                </div>
                <p className="text-[10.5px] text-slate-400">
                  💡 <strong>Veredito:</strong> Calculada normalmente pelo peso (450g) igual qualquer garrafa de vidro.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const b = catalog.find((c) => c.category === "cerveja600") || catalog[0];
                    const lot = getVictorSafeLotUnits("cerveja600", sellPricePerKg, b?.unitWeightGrams || 450);
                    if (b) handleAddBottleToCart(b, lot);
                    setShowStrategicGuideModal(false);
                  }}
                  className="w-full py-1.5 bg-slate-900 hover:bg-emerald-600 hover:text-slate-950 text-white font-bold text-[10px] rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Lançar 1 Lote ({getVictorSafeLotUnits("cerveja600", sellPricePerKg, 450)} un / R$ 0,50) no Carrinho</span>
                </button>
              </div>

              {/* 4. Garrafão Litrão 1 Litro (Preço Normal por Peso) */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🍾</span>
                    <div>
                      <h4 className="font-black text-white text-sm">4. Garrafão Litrão 1 Litro (700g)</h4>
                      <span className="text-[10px] text-slate-400">
                        Lote de {getVictorSafeLotUnits("litrao", sellPricePerKg, 700)} un ~ {formatWeightKgDetailed((getVictorSafeLotUnits("litrao", sellPricePerKg, 700) * 700) / 1000)} kg
                      </span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    POR PESO ✅
                  </span>
                </div>
                <div className="bg-slate-900 p-2.5 rounded-xl border border-white/5 space-y-1 text-[11px]">
                  <div className="flex justify-between text-slate-300">
                    <span>Você paga ao colaborador:</span>
                    <strong className="text-amber-400 font-mono">R$ 0,50 (lote)</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Você recebe da Usina (por kg):</span>
                    <strong className="text-emerald-400 font-mono">
                      R$ {(((getVictorSafeLotUnits("litrao", sellPricePerKg, 700) * 700) / 1000) * sellPricePerKg).toFixed(2)}
                    </strong>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-white/5 font-black text-emerald-300">
                    <span>Seu Lucro Líquido:</span>
                    <span>~38% protegido conforme o peso</span>
                  </div>
                </div>
                <p className="text-[10.5px] text-slate-400">
                  💡 <strong>Veredito:</strong> Garrafa pesada (700g), paga proporcionalmente mais por unidade e bate a meta rápido!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const b = catalog.find((c) => c.category === "litrao") || catalog[0];
                    const lot = getVictorSafeLotUnits("litrao", sellPricePerKg, b?.unitWeightGrams || 700);
                    if (b) handleAddBottleToCart(b, lot);
                    setShowStrategicGuideModal(false);
                  }}
                  className="w-full py-1.5 bg-slate-900 hover:bg-emerald-600 hover:text-slate-950 text-white font-bold text-[10px] rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Lançar 1 Lote ({getVictorSafeLotUnits("litrao", sellPricePerKg, 700)} un / R$ 0,50) no Carrinho</span>
                </button>
              </div>

              {/* 5. Vinhos / Espumantes */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🍷</span>
                    <div>
                      <h4 className="font-black text-white text-sm">5. Garrafas de Vinho / Espumante</h4>
                      <span className="text-[10px] text-slate-400">Lote de 9 unidades ~ 5.4 kg</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    CORRETO ✅
                  </span>
                </div>
                <div className="bg-slate-900 p-2.5 rounded-xl border border-white/5 space-y-1 text-[11px]">
                  <div className="flex justify-between text-slate-300">
                    <span>Você paga ao colaborador:</span>
                    <strong className="text-amber-400 font-mono">R$ 0,50</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Você recebe da Usina (5.4 kg × R$ 0,15):</span>
                    <strong className="text-emerald-400 font-mono">R$ 0,81</strong>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-white/5 font-black text-emerald-300">
                    <span>Seu Lucro Líquido:</span>
                    <span>+R$ 0,31 por lote (38% margem)</span>
                  </div>
                </div>
                <p className="text-[10.5px] text-slate-400">
                  💡 <strong>Veredito:</strong> Vidro pesado, boa margem e agrega bastante peso à carga.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const b = catalog.find((c) => c.category === "vinho") || catalog[0];
                    if (b) handleAddBottleToCart(b, 9);
                    setShowStrategicGuideModal(false);
                  }}
                  className="w-full py-1.5 bg-slate-900 hover:bg-emerald-600 hover:text-slate-950 text-white font-bold text-[10px] rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Lançar 1 Lote (9 un / R$ 0,50) no Carrinho</span>
                </button>
              </div>

              {/* 6. Potes de Conserva */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🫙</span>
                    <div>
                      <h4 className="font-black text-white text-sm">6. Potes de Conserva</h4>
                      <span className="text-[10px] text-slate-400">Lote de 18 unidades ~ 5.0 kg</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    CORRETO ✅
                  </span>
                </div>
                <div className="bg-slate-900 p-2.5 rounded-xl border border-white/5 space-y-1 text-[11px]">
                  <div className="flex justify-between text-slate-300">
                    <span>Você paga ao colaborador:</span>
                    <strong className="text-amber-400 font-mono">R$ 0,50</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Você recebe da Usina (5.0 kg × R$ 0,15):</span>
                    <strong className="text-emerald-400 font-mono">R$ 0,75</strong>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-white/5 font-black text-emerald-300">
                    <span>Seu Lucro Líquido:</span>
                    <span>+R$ 0,25 por lote (33% margem)</span>
                  </div>
                </div>
                <p className="text-[10.5px] text-slate-400">
                  💡 <strong>Veredito:</strong> Margem segura. Potes de palmito e azeitona têm ótimo giro.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const b = catalog.find((c) => c.category === "pote") || catalog[0];
                    if (b) handleAddBottleToCart(b, 18);
                    setShowStrategicGuideModal(false);
                  }}
                  className="w-full py-1.5 bg-slate-900 hover:bg-emerald-600 hover:text-slate-950 text-white font-bold text-[10px] rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Lançar 1 Lote (18 un / R$ 0,50) no Carrinho</span>
                </button>
              </div>

              {/* 7. Cacos na Sacola Reforçada */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🛍️</span>
                    <div>
                      <h4 className="font-black text-white text-sm">7. Cacos de Vidro na Sacola Reforçada</h4>
                      <span className="text-[10px] text-slate-400">1 sacola cheia ~ 5.0 kg</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    CORRETO ✅
                  </span>
                </div>
                <div className="bg-slate-900 p-2.5 rounded-xl border border-white/5 space-y-1 text-[11px]">
                  <div className="flex justify-between text-slate-300">
                    <span>Você paga ao colaborador:</span>
                    <strong className="text-amber-400 font-mono">R$ 0,50</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Você recebe da Usina (5.0 kg × R$ 0,15):</span>
                    <strong className="text-emerald-400 font-mono">R$ 0,75</strong>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-white/5 font-black text-emerald-300">
                    <span>Seu Lucro Líquido:</span>
                    <span>+R$ 0,25 por sacola (33% margem)</span>
                  </div>
                </div>
                <p className="text-[10.5px] text-slate-400">
                  💡 <strong>Veredito:</strong> Rápido e prático, não perde tempo contando garrafa a garrafa.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const b = catalog.find((c) => c.category === "caco" && c.unitWeightKg <= 6) || catalog[0];
                    if (b) handleAddBottleToCart(b, 1);
                    setShowStrategicGuideModal(false);
                  }}
                  className="w-full py-1.5 bg-slate-900 hover:bg-emerald-600 hover:text-slate-950 text-white font-bold text-[10px] rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Lançar 1 Sacola (5 kg / R$ 0,50) no Carrinho</span>
                </button>
              </div>

              {/* 8. Cacos no Balde de 20L */}
              <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-500/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🪣</span>
                    <div>
                      <h4 className="font-black text-white text-sm">8. Cacos no Balde de 20L de Obra</h4>
                      <span className="text-[10px] text-slate-400">1 balde cheio ~ 16.0 kg</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    EXCELENTE 🏆
                  </span>
                </div>
                <div className="bg-slate-900 p-2.5 rounded-xl border border-white/5 space-y-1 text-[11px]">
                  <div className="flex justify-between text-slate-300">
                    <span>Você paga ao colaborador:</span>
                    <strong className="text-amber-400 font-mono">R$ 1,50 (3 moedas de R$ 0,50)</strong>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Você recebe da Usina (16.0 kg × R$ 0,15):</span>
                    <strong className="text-emerald-400 font-mono">R$ 2,40</strong>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-white/5 font-black text-emerald-300">
                    <span>Seu Lucro Líquido:</span>
                    <span>+R$ 0,90 por balde (38% margem)</span>
                  </div>
                </div>
                <p className="text-[10.5px] text-emerald-400 font-bold">
                  🏆 <strong>Veredito:</strong> EXCELENTE. É a melhor opção de margem e acúmulo de peso de toda a tabela!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const b = catalog.find((c) => c.category === "caco" && c.unitWeightKg > 10) || catalog[0];
                    if (b) handleAddBottleToCart(b, 1);
                    setShowStrategicGuideModal(false);
                  }}
                  className="w-full py-1.5 bg-slate-900 hover:bg-emerald-600 hover:text-slate-950 text-white font-bold text-[10px] rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Lançar 1 Balde (16 kg / R$ 1,50) no Carrinho</span>
                </button>
              </div>
            </div>

            {/* Resumo Estratégico do Veredito no Rodapé */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-950/40 via-slate-950 to-emerald-950/40 border border-amber-500/40 space-y-2">
              <span className="text-[11px] font-black uppercase text-amber-300 tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
                💡 Resumo do Veredito da Tabela:
              </span>
              <ul className="text-xs text-slate-200 space-y-1.5 list-disc list-inside">
                <li>
                  <strong className="text-emerald-300">Todas as Garrafas (600ml, Litrão, Longnecks, Potes, Vinhos, 51 / Dreher e Cacos):</strong> Os cálculos são feitos automaticamente conforme o peso real da garrafa na balança e a cotação ativa da Usina, garantindo ~38% de lucro com zero risco!
                </li>
              </ul>
            </div>

            {/* Footer */}
            <div className="pt-2 flex items-center justify-between border-t border-white/10 flex-wrap gap-2">
              <span className="text-[10px] text-slate-400">
                Base Usina Parceira: R$ 150,00/tonelada (R$ 0,15 por kg de vidro)
              </span>
              <button
                type="button"
                onClick={() => setShowStrategicGuideModal(false)}
                className="min-h-[44px] px-5 py-2.5 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-black text-xs uppercase rounded-xl transition-all cursor-pointer touch-manipulation select-none shadow-md"
              >
                Entendido, Fechar Guia 👍
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL INSTANTÂNEO: CARRINHO DE PAGAMENTO & SOMAR PÁTIO   */}
      {/* ========================================================= */}
      {showCheckoutModal && (
        <div className="fixed inset-0 z-[72] bg-slate-950/90 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
          <div className="bg-slate-900 border-t-2 sm:border-2 border-emerald-500/60 rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 max-w-xl w-full space-y-4 shadow-2xl text-left max-h-[92vh] overflow-y-auto my-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase text-emerald-400 tracking-wider block">
                  Conferência, Pagamento &amp; Contagem no Pátio
                </span>
                <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-emerald-400" />
                  <span>Fechar Compra ({cartTotals.totalBottles} un • {formatWeightKgDetailed(cartTotals.totalWeightKg)} kg)</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 cursor-pointer touch-manipulation select-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Seleção Rápida de Quem Trouxe (Coleta Própria vs Colaborador) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase text-amber-400">
                  Quem trouxe as garrafas?
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddCollabModal(true)}
                  className="text-[10px] font-black text-emerald-400 hover:text-emerald-300 underline cursor-pointer touch-manipulation py-1 px-2"
                >
                  + Novo Colaborador
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[...collaborators.filter((c) => !c.isFounder), ...collaborators.filter((c) => c.isFounder)].map((collab) => {
                  const isSel = selectedCollabId === collab.id;
                  return (
                    <button
                      key={collab.id}
                      type="button"
                      onClick={() => setSelectedCollabId(collab.id)}
                      className={`min-h-[42px] px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer touch-manipulation select-none active:scale-95 flex items-center gap-1.5 ${
                        isSel
                          ? collab.isFounder
                            ? "bg-amber-400 text-slate-950 border-amber-300 font-black"
                            : "bg-emerald-500 text-slate-950 border-emerald-400 font-black"
                          : collab.isFounder
                          ? "bg-amber-950/40 text-amber-200 border-amber-500/40 hover:border-amber-400"
                          : "bg-slate-950 text-slate-300 border-white/10 hover:border-white/25"
                      }`}
                    >
                      {collab.isFounder ? <Crown className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                      <span className="truncate max-w-[180px]">
                        {collab.isFounder ? "Minha Coleta Própria (100%)" : collab.name}
                      </span>
                    </button>
                  );
                })}
              </div>
              {activeCollab.isFounder && (
                <div className="p-2.5 bg-amber-950/50 border border-amber-400/60 rounded-xl flex items-center justify-between gap-2 text-[11px] text-amber-200">
                  <span>
                    ⚠️ <strong className="text-amber-300">Coleta Própria (100% Usina)</strong> — Não use se for compra de terceiro!
                  </span>
                  {firstNonFounderCollab && !firstNonFounderCollab.isFounder && (
                    <button
                      type="button"
                      onClick={() => setSelectedCollabId(firstNonFounderCollab.id)}
                      className="px-2.5 py-1 bg-slate-950 text-emerald-300 font-black rounded-lg border border-emerald-500/40 shrink-0 cursor-pointer"
                    >
                      Trocar
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Itens no Carrinho com Ajuste Rápido de Quantidade & Valor R$ */}
            {cart.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-xs bg-slate-950 rounded-2xl border border-white/10">
                O carrinho está vazio. Adicione garrafas para fechar a compra.
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 bg-slate-950 rounded-2xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-black text-white truncate">
                        {item.emoji} {item.name}
                      </div>
                      <div className="text-[11px] text-emerald-400 font-mono font-bold mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>{formatWeightKgDetailed(item.totalWeightKg)} kg •</span>
                        {activeCollab.isFounder ? (
                          <span className="text-amber-300">
                            100% Usina: R$ {item.totalRevenue.toFixed(2).replace(".", ",")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <span className="text-amber-300">R$</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={Number(item.totalBuyCost.toFixed(2))}
                              onChange={(e) => {
                                const v = parseFloat(e.target.value);
                                handleUpdateCartItemCustomCost(item.id, Number.isFinite(v) && v >= 0 ? v : 0);
                              }}
                              className="w-16 min-h-[28px] bg-slate-900 border border-amber-500/40 rounded-md px-1 text-right font-mono font-black text-[11px] text-amber-300 outline-none"
                              title="Editar valor R$ pago por este item"
                            />
                            {item.isCustomCost && (
                              <button
                                type="button"
                                onClick={() => handleUpdateCartItemCustomCost(item.id, null)}
                                className="px-1 py-0.5 text-[9px] bg-slate-800 text-slate-300 rounded cursor-pointer"
                                title="Voltar para 62%"
                              >
                                Auto
                              </button>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => handleUpdateCartQuantity(item.id, item.quantity - 1)}
                        className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-slate-900 text-white font-black text-base border border-white/10 cursor-pointer touch-manipulation active:scale-95"
                      >
                        -
                      </button>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={item.quantity === 0 ? "" : item.quantity}
                        onChange={(e) => {
                          const cleaned = e.target.value.replace(/\D/g, "");
                          handleUpdateCartQuantity(item.id, cleaned === "" ? 0 : parseInt(cleaned, 10));
                        }}
                        className="w-14 min-h-[40px] bg-slate-900 border border-emerald-500/40 rounded-xl text-center text-white font-mono font-black text-sm outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleUpdateCartQuantity(item.id, item.quantity + 1)}
                        className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-xl bg-slate-900 text-white font-black text-base border border-white/10 cursor-pointer touch-manipulation active:scale-95"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveCartItem(item.id)}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-rose-400 cursor-pointer touch-manipulation"
                        title="Remover item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Prévia do Pátio + Totais */}
            <div className="p-3.5 bg-slate-950 rounded-2xl border-2 border-emerald-500/35 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-bold uppercase text-[10px]">Pátio Atual ➔ Após Lançar:</span>
                <span className="font-mono font-black text-emerald-300">
                  {formatWeightKgDetailed(yardTotals.totalWeightKg)} kg + {formatWeightKgDetailed(cartTotals.totalWeightKg)} kg ={" "}
                  <strong className="text-white text-sm">
                    {formatWeightKgDetailed(yardTotals.totalWeightKg + cartTotals.totalWeightKg)} kg
                  </strong>
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-white/10 pt-2">
                <span className="text-amber-300 font-black uppercase text-[11px]">
                  {activeCollab.isFounder
                    ? "Total a Receber (100% Usina):"
                    : `Total a Pagar (${activeCollab.name}):`}
                </span>
                <strong className="text-xl font-mono font-black text-amber-400">
                  R$ {(activeCollab.isFounder ? cartTotals.totalRevenue : cartTotals.totalBuyCost).toFixed(2).replace(".", ",")}
                </strong>
              </div>
            </div>

            {/* Botões Grandes de Finalizar (Contabiliza no Pátio + Gera Notinha) */}
            {cart.length > 0 && (
              <div className="space-y-2.5 pt-1">
                {activeCollab.isFounder ? (
                  <button
                    type="button"
                    onClick={() => handleFinalizeTicket("coleta_propria_empresa" as any)}
                    className="w-full min-h-[54px] px-5 py-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 active:scale-95 text-slate-950 font-black text-sm uppercase tracking-wider rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-amber-400/30 touch-manipulation select-none"
                  >
                    <Crown className="w-5 h-5 shrink-0" />
                    <span>
                      CONFIRMAR COLETA 100% (R$ {cartTotals.totalRevenue.toFixed(2).replace(".", ",")} • +{formatWeightKgDetailed(cartTotals.totalWeightKg)} KG) 👑
                    </span>
                  </button>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap p-2 bg-slate-950 rounded-xl border border-white/10">
                      <span className="text-[10.5px] font-black uppercase text-slate-300">
                        Meio se Pagar Agora:
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(
                          [
                            { id: "dinheiro", label: "💵 Dinheiro" },
                            { id: "pix", label: "📱 Pix" }
                          ] as const
                        ).map((pm) => (
                          <button
                            key={pm.id}
                            type="button"
                            onClick={() => {
                              setGlassCheckoutPayMethod(pm.id);
                              setGlassPartialNowMethod(pm.id);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer ${
                              glassCheckoutPayMethod === pm.id
                                ? "bg-emerald-500 text-slate-950 border-emerald-400"
                                : "bg-slate-900 text-slate-300 border-white/10"
                            }`}
                          >
                            {pm.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setGlassPartialMode((v) => !v)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer ${
                            glassPartialMode
                              ? "bg-violet-400 text-slate-950 border-violet-300"
                              : "bg-slate-900 text-violet-200 border-violet-500/40"
                          }`}
                        >
                          💸 Parcial (Entrada + Restante)
                        </button>
                      </div>
                    </div>

                    {glassPartialMode && (() => {
                      const glassTotal = roundCurrencyBrl(cartTotals.totalBuyCost || 0);
                      const gPaidNow = Math.min(glassTotal, parseBrlDecimalInput(glassPartialPaidInput));
                      const gRemaining = Math.max(0, roundCurrencyBrl(glassTotal - gPaidNow));
                      return (
                        <div className="p-3 bg-violet-950/35 border border-violet-400/50 rounded-2xl space-y-2.5 text-xs">
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                            <div className="sm:col-span-6 space-y-1">
                              <label className="text-[10px] font-black uppercase text-emerald-300 block">
                                Pago Agora (R$):
                              </label>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={glassPartialPaidInput}
                                  onChange={(e) => setGlassPartialPaidInput(e.target.value)}
                                  placeholder="Ex: 6,00"
                                  className="flex-1 min-h-[42px] bg-slate-950 border border-emerald-500/50 rounded-xl px-2.5 text-center text-white font-mono font-black text-base outline-none"
                                />
                                {glassTotal > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setGlassPartialPaidInput(roundCurrencyBrl(glassTotal / 2).toFixed(2).replace(".", ","))
                                    }
                                    className="min-h-[42px] px-2.5 bg-slate-950 hover:bg-violet-400 hover:text-slate-950 text-violet-200 font-black text-[10px] rounded-xl border border-violet-400/40 cursor-pointer shrink-0"
                                  >
                                    50%
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="sm:col-span-6 p-2 bg-slate-950 rounded-xl border border-white/10 font-mono space-y-0.5">
                              <div className="flex justify-between text-[10px] text-slate-400">
                                <span>Total Compra:</span>
                                <span>R$ {glassTotal.toFixed(2).replace(".", ",")}</span>
                              </div>
                              <div className="flex justify-between text-[10px] text-emerald-300 font-bold">
                                <span>Pago Agora ({glassPartialNowMethod === "pix" ? "Pix" : "Dinheiro"}):</span>
                                <span>R$ {gPaidNow.toFixed(2).replace(".", ",")}</span>
                              </div>
                              <div className="flex justify-between text-xs text-amber-300 font-black border-t border-white/10 pt-0.5">
                                <span>Falta Pagar:</span>
                                <span>R$ {gRemaining.toFixed(2).replace(".", ",")}</span>
                              </div>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <span className="text-[10px] font-black uppercase text-cyan-300 block">
                              Restante será pago via:
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {(
                                [
                                  { id: "pix_ou_dinheiro", label: "📱/💵 Pix ou Dinheiro" },
                                  { id: "pix", label: "📱 Só Pix" },
                                  { id: "dinheiro", label: "💵 Só Dinheiro" },
                                  { id: "bolsa_familia", label: "📅 Bolsa Família" },
                                  { id: "caminhao_victor", label: "🚚 Usina" }
                                ] as const
                              ).map((rm) => (
                                <button
                                  key={rm.id}
                                  type="button"
                                  onClick={() => setGlassPartialRemainingPref(rm.id)}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-black border cursor-pointer ${
                                    glassPartialRemainingPref === rm.id
                                      ? "bg-cyan-400 text-slate-950 border-cyan-300"
                                      : "bg-slate-950 text-slate-300 border-white/10"
                                  }`}
                                >
                                  {rm.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <span className="text-[10px] font-black uppercase text-amber-300 block">
                              Data Prevista do Restante (Opcional):
                            </span>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={glassPartialDueDate}
                                onChange={(e) => setGlassPartialDueDate(e.target.value)}
                                placeholder="Ex: Amanhã ou 30/11/2026"
                                className="flex-1 min-h-[38px] bg-slate-950 border border-amber-500/40 rounded-lg px-2 text-xs text-white font-bold outline-none"
                              />
                              <input
                                type="date"
                                onChange={(e) => {
                                  if (e.target.value) setGlassPartialDueDate(formatDateIsoToBr(e.target.value));
                                }}
                                className="min-h-[38px] bg-slate-950 border border-white/15 rounded-lg px-1.5 text-[11px] text-amber-200 font-mono outline-none cursor-pointer"
                              />
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {[
                                { label: "Hoje", val: getRelativeBrDateLabel(0) },
                                { label: "Amanhã", val: getRelativeBrDateLabel(1) },
                                { label: "Próx. Semana", val: getRelativeBrDateLabel(7) },
                                { label: "Dia 30 / NIS 9", val: "Dia 30 / NIS 9 (Bolsa Família)" }
                              ].map((d) => (
                                <button
                                  key={d.label}
                                  type="button"
                                  onClick={() => setGlassPartialDueDate(d.val)}
                                  className="px-1.5 py-0.5 bg-slate-950 hover:bg-amber-400 hover:text-slate-950 text-slate-300 border border-white/10 rounded text-[9.5px] font-bold cursor-pointer"
                                >
                                  {d.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleFinalizeTicket("parcial")}
                            className="w-full min-h-[50px] px-4 py-2.5 bg-gradient-to-r from-violet-400 to-emerald-400 hover:from-violet-300 hover:to-emerald-300 active:scale-95 text-slate-950 font-black text-xs uppercase rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-lg touch-manipulation"
                          >
                            <Check className="w-5 h-5 shrink-0" />
                            <span>
                              ✓ Confirmar Entrada (R$ {gPaidNow.toFixed(2).replace(".", ",")}) + Restante (R$ {gRemaining.toFixed(2).replace(".", ",")})
                            </span>
                          </button>
                        </div>
                      );
                    })()}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleFinalizeTicket("pago_na_hora")}
                        className="min-h-[54px] px-4 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 active:scale-95 text-slate-950 font-black text-xs uppercase rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/30 touch-manipulation select-none"
                      >
                        <Check className="w-5 h-5 shrink-0" />
                        <div className="text-left leading-tight">
                          <span className="block font-black">
                            {glassCheckoutPayMethod === "pix" ? "📱" : "💵"} Pagar Tudo Agora (R$ {cartTotals.totalBuyCost.toFixed(2).replace(".", ",")})
                          </span>
                          <span className="block text-[10px] font-bold text-slate-900">
                            {glassCheckoutPayMethod === "pix" ? "Pix no portão" : "Dinheiro no portão"} + Soma no Pátio
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleFinalizeTicket("pendente_caderninho")}
                        className="min-h-[54px] px-4 py-3 bg-slate-950 hover:bg-slate-800 active:scale-95 text-amber-300 font-black text-xs uppercase rounded-2xl border-2 border-amber-500/50 transition-all flex items-center justify-center gap-2 cursor-pointer touch-manipulation select-none"
                      >
                        <Calendar className="w-5 h-5 text-amber-400 shrink-0" />
                        <div className="text-left leading-tight">
                          <span className="block font-black">📓 Lançar Tudo no Caderninho</span>
                          <span className="block text-[10px] font-normal text-amber-200/85">
                            Pagto: {getCollaboratorAgreedPaymentDate(activeCollab)}
                          </span>
                        </div>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowCheckoutModal(false)}
              className="w-full min-h-[44px] py-2 bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 font-bold text-xs uppercase rounded-xl cursor-pointer touch-manipulation select-none"
            >
              Continuar Adicionando Outras Garrafas
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* BARRA FIXA INFERIOR DO CARRINHO DE COMPRA (IGUAL AO PDV)   */}
      {/* ========================================================= */}
      {cart.length > 0 &&
        !showCheckoutModal &&
        !lastPurchaseReceipt &&
        !scannedPrompt &&
        !unmatchedBarcodePrompt &&
        !editingBottle &&
        !calibratingBottle &&
        !showCameraModal &&
        !showTruckDispatchModal &&
        !showZeroConfirmModal &&
        !showAddCollabModal &&
        !payingCollab && (
          <div className="fixed bottom-0 left-0 right-0 z-[65] bg-slate-900/95 backdrop-blur-md border-t-2 border-emerald-500/60 shadow-[0_-10px_35px_rgba(0,0,0,0.75)] py-3 px-3 sm:px-6 text-left">
            <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5">
              <div className="flex items-center justify-between sm:justify-start gap-3 w-full sm:w-auto">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2.5 bg-emerald-500/15 text-emerald-400 rounded-xl relative shrink-0 border border-emerald-500/30">
                    <ShoppingCart className="w-5 h-5" />
                    <span className="absolute -top-2 -right-2 min-w-[22px] h-[22px] px-1 bg-emerald-500 text-slate-950 text-[10px] font-black rounded-full flex items-center justify-center border-2 border-slate-900 shadow">
                      {cartTotals.totalBottles}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black uppercase text-white flex items-center gap-1.5 flex-wrap">
                      <span>Carrinho de Vidros</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                        +{formatWeightKgDetailed(cartTotals.totalWeightKg)} kg pro Pátio
                      </span>
                    </div>
                    <p className="text-[10.5px] text-slate-300 truncate max-w-[240px] sm:max-w-[340px]">
                      {activeCollab.isFounder ? "👑 Coleta Própria (100%)" : `👤 ${activeCollab.name}`} •{" "}
                      {cart.map((c) => `${c.quantity}× ${c.name}`).join(", ")}
                    </p>
                  </div>
                </div>

                <div className="text-right sm:hidden shrink-0">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">
                    {activeCollab.isFounder ? "100% Usina" : "Total"}
                  </span>
                  <strong className="text-base font-mono font-black text-amber-400">
                    R$ {(activeCollab.isFounder ? cartTotals.totalRevenue : cartTotals.totalBuyCost).toFixed(2).replace(".", ",")}
                  </strong>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
                <div className="hidden sm:block text-right mr-2">
                  <span className="text-[9px] uppercase font-black text-slate-400 block">
                    {activeCollab.isFounder ? "Recebo 100%" : "Total Pagar"}
                  </span>
                  <strong className="text-lg font-mono font-black text-amber-400 leading-none">
                    R$ {(activeCollab.isFounder ? cartTotals.totalRevenue : cartTotals.totalBuyCost).toFixed(2).replace(".", ",")}
                  </strong>
                </div>

                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="min-h-[46px] px-3 py-2 bg-slate-950 hover:bg-rose-950/60 active:scale-95 text-rose-300 text-xs font-black uppercase rounded-xl border border-rose-500/30 cursor-pointer touch-manipulation select-none"
                >
                  Limpar
                </button>

                <button
                  type="button"
                  onClick={() => setShowCheckoutModal(true)}
                  className="flex-1 sm:flex-initial min-h-[48px] px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 active:scale-95 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 cursor-pointer touch-manipulation select-none"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Pagar &amp; Somar no Pátio ➔</span>
                </button>
              </div>
            </div>
          </div>
        )}

      {/* ========================================================= */}
      {/* MODAL RÁPIDO: NOTAS & FOTOS DA GALERIA (SEM SAIR DA TELA) */}
      {/* ========================================================= */}
      {showRefNotesPhotosModal && (
        <div className="fixed inset-0 z-[90] bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-slate-900 border-2 border-indigo-400/50 rounded-3xl p-4 sm:p-6 max-w-2xl w-full space-y-4 shadow-2xl text-left my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center shrink-0">
                  <StickyNote className="w-5 h-5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-black text-white truncate">
                    📝 Notas &amp; Fotos (Sem Sair da Tela)
                  </h3>
                  <span className="text-[11px] text-emerald-300 font-bold block">
                    Consulte pesos, quantidades e fotos sem fechar seu Estoque ou Carrinho!
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRefNotesPhotosModal(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-white rounded-xl cursor-pointer touch-manipulation select-none active:scale-95 shrink-0"
                title="Voltar exatamente para a tela anterior"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sub-abas */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRefNotesSubTab("notas")}
                className={`min-h-[46px] px-3 py-2 rounded-xl font-black text-xs uppercase flex items-center justify-center gap-2 border cursor-pointer touch-manipulation transition-all ${
                  refNotesSubTab === "notas"
                    ? "bg-amber-400 text-slate-950 border-amber-300 shadow-md"
                    : "bg-slate-950 text-slate-300 border-white/10 hover:text-white"
                }`}
              >
                <StickyNote className="w-4 h-4" />
                <span>Minhas Notas</span>
              </button>
              <button
                type="button"
                onClick={() => setRefNotesSubTab("fotos")}
                className={`min-h-[46px] px-3 py-2 rounded-xl font-black text-xs uppercase flex items-center justify-center gap-2 border cursor-pointer touch-manipulation transition-all ${
                  refNotesSubTab === "fotos"
                    ? "bg-indigo-500 text-white border-indigo-400 shadow-md"
                    : "bg-slate-950 text-slate-300 border-white/10 hover:text-white"
                }`}
              >
                <ImageIcon className="w-4 h-4" />
                <span>Fotos da Galeria ({pinnedRefPhotos.length})</span>
              </button>
            </div>

            {refNotesSubTab === "notas" ? (
              <div className="space-y-3.5 text-xs">
                <div className="p-3.5 bg-slate-950 rounded-2xl border border-amber-400/35 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-black uppercase text-amber-300">
                      ✏️ Bloco Rápido de Pesos &amp; Quantidades (Salvo Automático):
                    </label>
                    {yardQuickNotes && (
                      <button
                        type="button"
                        onClick={() => setYardQuickNotes("")}
                        className="text-[10px] text-rose-300 hover:text-rose-200 font-bold cursor-pointer"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={5}
                    value={yardQuickNotes}
                    onChange={(e) => setYardQuickNotes(e.target.value)}
                    placeholder="Anote ou cole aqui pesos da balança, quantidades de garrafas ou códigos para consultar rápido enquanto cadastra e compra..."
                    className="w-full bg-slate-900 border border-white/15 focus:border-amber-400 rounded-xl p-3 text-sm text-white placeholder-slate-500 outline-none leading-relaxed"
                  />
                </div>

                {/* Leitura automática do Bloco de Notas do App */}
                <div className="p-3.5 bg-slate-950 rounded-2xl border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-[11px] font-black uppercase text-cyan-300">
                      📒 Anotações do Bloco de Notas do App:
                    </strong>
                    <button
                      type="button"
                      onClick={() => setAppNotepadSnap(readAppNotepadSnapshot(activeAuthUid || userId))}
                      className="min-h-[34px] px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-500/30 rounded-lg text-[10.5px] font-bold flex items-center gap-1 cursor-pointer touch-manipulation"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Atualizar</span>
                    </button>
                  </div>

                  {!appNotepadSnap.freeNotes.trim() &&
                  !appNotepadSnap.draftCalc.trim() &&
                  appNotepadSnap.savedNotes.length === 0 ? (
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Nenhuma nota encontrada no Bloco de Notas principal ainda. Você pode colar ou digitar suas medidas no quadro amarelo acima!
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {appNotepadSnap.freeNotes.trim() && (
                        <div className="p-2.5 bg-slate-900 rounded-xl border border-white/10 space-y-1">
                          <span className="text-[10px] font-black uppercase text-amber-300 block">Notas Livres:</span>
                          <pre className="text-xs text-slate-100 whitespace-pre-wrap font-sans leading-relaxed">
                            {appNotepadSnap.freeNotes}
                          </pre>
                        </div>
                      )}
                      {appNotepadSnap.draftCalc.trim() && (
                        <div className="p-2.5 bg-slate-900 rounded-xl border border-white/10 space-y-1">
                          <span className="text-[10px] font-black uppercase text-emerald-300 block">Rascunho de Cálculo:</span>
                          <pre className="text-xs text-slate-100 whitespace-pre-wrap font-mono leading-relaxed">
                            {appNotepadSnap.draftCalc}
                          </pre>
                        </div>
                      )}
                      {appNotepadSnap.savedNotes.map((note, idx) => (
                        <div key={note.id || idx} className="p-2.5 bg-slate-900 rounded-xl border border-white/10 space-y-1">
                          <div className="flex items-center justify-between text-[10px] text-slate-400">
                            <span className="font-bold text-indigo-300">{note.folder || "Pasta Salva"}</span>
                            {note.date && <span>{note.date}</span>}
                          </div>
                          <pre className="text-xs text-slate-100 whitespace-pre-wrap font-sans leading-relaxed">
                            {note.text}
                          </pre>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3.5 text-xs">
                <div className="p-3.5 bg-slate-950 rounded-2xl border border-indigo-400/35 space-y-2.5">
                  <p className="text-slate-200 leading-relaxed">
                    Fixe aqui até <strong>8 fotos da sua galeria</strong> (peso na balança, garrafas, anotações no caderno). Depois elas ficam guardadas aqui dentro para consultar com 1 toque sem sair do app!
                  </p>
                  <input
                    ref={refPhotoInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleAddGalleryRefPhotos}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isLoadingRefPhoto}
                    onClick={() => {
                      flushAllDraftsRef.current();
                      refPhotoInputRef.current?.click();
                    }}
                    className="w-full min-h-[48px] px-4 py-2.5 bg-indigo-500 hover:bg-indigo-400 disabled:opacity-60 text-white font-black text-xs uppercase rounded-xl flex items-center justify-center gap-2 cursor-pointer touch-manipulation shadow-lg"
                  >
                    <ImageIcon className="w-4 h-4" />
                    <span>{isLoadingRefPhoto ? "Preparando foto..." : "+ Importar Fotos da Galeria do Celular"}</span>
                  </button>
                  {refPhotoError && (
                    <div className="p-2.5 bg-rose-950/60 border border-rose-500/40 rounded-xl text-rose-200 text-[11px]">
                      {refPhotoError}
                    </div>
                  )}
                </div>

                {pinnedRefPhotos.length === 0 ? (
                  <div className="p-6 bg-slate-950/70 rounded-2xl border border-white/10 text-center text-slate-400">
                    Nenhuma foto fixada ainda. Toque no botão acima para trazer suas fotos de referência da galeria!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[360px] overflow-y-auto pr-1">
                    {pinnedRefPhotos.map((photo) => (
                      <div key={photo.id} className="p-2.5 bg-slate-950 rounded-2xl border border-white/10 space-y-2">
                        <div className="relative rounded-xl overflow-hidden bg-slate-900 border border-white/5 aspect-[4/3]">
                          <img
                            src={photo.dataUrl}
                            alt={photo.label}
                            onClick={() => setZoomedRefPhoto(photo)}
                            className="w-full h-full object-contain cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() => setZoomedRefPhoto(photo)}
                            className="absolute bottom-2 right-2 min-h-[34px] px-2.5 py-1 bg-slate-950/85 hover:bg-slate-900 text-white text-[10.5px] font-bold rounded-lg border border-white/20 flex items-center gap-1 cursor-pointer touch-manipulation"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                            <span>Ampliar</span>
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={photo.label}
                            onChange={(e) => handleUpdatePinnedRefPhotoLabel(photo.id, e.target.value)}
                            placeholder="Nome da foto (ex: Longneck 200g)"
                            className="flex-1 min-h-[38px] bg-slate-900 border border-white/10 focus:border-indigo-400 rounded-lg px-2.5 text-xs font-bold text-white outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemovePinnedRefPhoto(photo.id)}
                            className="min-w-[38px] min-h-[38px] flex items-center justify-center bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 rounded-lg border border-rose-500/30 cursor-pointer touch-manipulation"
                            title="Remover foto fixada"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="pt-2 border-t border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => setShowRefNotesPhotosModal(false)}
                className="min-h-[46px] px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase rounded-xl cursor-pointer touch-manipulation shadow-md"
              >
                Voltar para Onde Eu Estava ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VISUALIZAÇÃO AMPLIADA DE FOTO FIXADA */}
      {zoomedRefPhoto && (
        <div
          className="fixed inset-0 z-[100] bg-black/95 flex flex-col items-center justify-center p-3 sm:p-6"
          onClick={() => setZoomedRefPhoto(null)}
        >
          <div className="w-full max-w-3xl flex items-center justify-between gap-2 pb-3" onClick={(e) => e.stopPropagation()}>
            <strong className="text-sm font-black text-white truncate">{zoomedRefPhoto.label}</strong>
            <button
              type="button"
              onClick={() => setZoomedRefPhoto(null)}
              className="min-h-[44px] px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white font-black text-xs uppercase rounded-xl cursor-pointer touch-manipulation"
            >
              Fechar Zoom ✕
            </button>
          </div>
          <img
            src={zoomedRefPhoto.dataUrl}
            alt={zoomedRefPhoto.label}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-full object-contain rounded-2xl border border-white/15"
          />
        </div>
      )}

      {/* MODAL: IMAGEM PNG INTEIRA PARA IBLEEM / FUN PRINT */}
      {fullReceiptPngModal && (
        <div
          className="fixed inset-0 z-[110] bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={() => {
            if (fullReceiptPngModal.url) URL.revokeObjectURL(fullReceiptPngModal.url);
            setFullReceiptPngModal(null);
          }}
        >
          <div
            className="bg-slate-900 border-2 border-cyan-400/50 rounded-3xl p-4 sm:p-5 max-w-md w-full space-y-3 shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase text-cyan-300 block">
                  🖼️ Imagem Inteira 57mm — App iBleem &amp; Fun Print
                </span>
                <h3 className="text-sm sm:text-base font-black text-white truncate">
                  {fullReceiptPngModal.title}
                </h3>
                <span className="text-[11px] text-slate-400 block truncate">
                  {fullReceiptPngModal.subtitle}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (fullReceiptPngModal.url) URL.revokeObjectURL(fullReceiptPngModal.url);
                  setFullReceiptPngModal(null);
                }}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-slate-800 text-slate-200 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-2.5 bg-emerald-950/50 border border-emerald-500/40 rounded-xl text-[11px] text-emerald-200 leading-relaxed">
              ✅ <strong>Imagem inteira baixada!</strong> No aplicativo <strong>iBleem</strong> ou <strong>Fun Print</strong>, toque em <strong>Imprimir Imagem / Foto / Galeria</strong> e escolha este arquivo. (Você também pode segurar o dedo na imagem abaixo para salvar direto na Galeria.)
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  setIsGeneratingFunPrint(true);
                  try {
                    const { blob, filename } = await fullReceiptPngModal.buildForCopies(1);
                    const nextUrl = URL.createObjectURL(blob);
                    if (fullReceiptPngModal.url) URL.revokeObjectURL(fullReceiptPngModal.url);
                    setFullReceiptPngModal((prev) =>
                      prev ? { ...prev, url: nextUrl, blob, filename, copies: 1 } : null
                    );
                    handleSetReceiptCopiesMode(1);
                  } finally {
                    setIsGeneratingFunPrint(false);
                  }
                }}
                disabled={isGeneratingFunPrint}
                className={`min-h-[38px] px-2.5 py-1.5 rounded-xl font-black text-[11px] border cursor-pointer ${
                  fullReceiptPngModal.copies === 1
                    ? "bg-emerald-500 text-slate-950 border-emerald-400"
                    : "bg-slate-950 text-slate-300 border-white/15"
                }`}
              >
                📄 1 Via Inteira
              </button>
              <button
                type="button"
                onClick={async () => {
                  setIsGeneratingFunPrint(true);
                  try {
                    const { blob, filename } = await fullReceiptPngModal.buildForCopies(2);
                    const nextUrl = URL.createObjectURL(blob);
                    if (fullReceiptPngModal.url) URL.revokeObjectURL(fullReceiptPngModal.url);
                    setFullReceiptPngModal((prev) =>
                      prev ? { ...prev, url: nextUrl, blob, filename, copies: 2 } : null
                    );
                    handleSetReceiptCopiesMode(2);
                  } finally {
                    setIsGeneratingFunPrint(false);
                  }
                }}
                disabled={isGeneratingFunPrint}
                className={`min-h-[38px] px-2.5 py-1.5 rounded-xl font-black text-[11px] border cursor-pointer ${
                  fullReceiptPngModal.copies === 2
                    ? "bg-amber-400 text-slate-950 border-amber-300"
                    : "bg-slate-950 text-slate-300 border-white/15"
                }`}
              >
                ✂️ 2 Vias Inteiras
              </button>
            </div>

            <div className="max-h-[48vh] overflow-y-auto rounded-2xl bg-slate-950 border border-white/15 p-3 flex justify-center">
              <img
                src={fullReceiptPngModal.url}
                alt={fullReceiptPngModal.title}
                className="w-full max-w-[300px] h-auto rounded-lg bg-white border-2 border-white shadow-xl"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  const jpgBlob = await convertReceiptUrlToJpgBlob(fullReceiptPngModal.url, fullReceiptPngModal.blob);
                  const jpgName = fullReceiptPngModal.filename.replace(/\.(png|jpg|jpeg)$/i, "") + "_galeria.jpg";
                  downloadReceiptPngDirect(jpgBlob, jpgName);
                  if (showNotification) {
                    showNotification(`Foto (.JPG) salva para Galeria (${jpgName})! Abra no Fun Print -> Imprimir Imagem. 🖼️📥`, "success");
                  }
                }}
                className="min-h-[46px] px-3 py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs uppercase rounded-xl flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
              >
                <ImageIcon className="w-4 h-4 shrink-0" />
                <span>🖼️ Foto Galeria (.JPG)</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const jpgBlob = await convertReceiptUrlToJpgBlob(fullReceiptPngModal.url, fullReceiptPngModal.blob);
                  const jpgName = fullReceiptPngModal.filename.replace(/\.(png|jpg|jpeg)$/i, "") + ".jpg";
                  await shareOrDownloadReceiptPng(
                    jpgBlob,
                    jpgName,
                    fullReceiptPngModal.title
                  );
                }}
                className="min-h-[46px] px-3 py-2 bg-pink-500 hover:bg-pink-400 text-white font-black text-xs uppercase rounded-xl flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span>🐱 Enviar Direto (Fun Print)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadReceiptPngDirect(fullReceiptPngModal.blob, fullReceiptPngModal.filename);
                  if (showNotification) {
                    showNotification(`Arquivo baixado novamente (${fullReceiptPngModal.filename})! 📥`, "success");
                  }
                }}
                className="sm:col-span-2 min-h-[40px] px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px] uppercase rounded-xl border border-white/10 flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Baixar Arquivo Original ({fullReceiptPngModal.filename.toLowerCase().endsWith(".jpg") ? "JPG" : "PNG"})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Galeria na Nuvem dos Momentos da Reciclagem */}
      <CollaboratorRecyclingGallery
        isOpen={galleryModalState.isOpen}
        onClose={() => setGalleryModalState({ isOpen: false })}
        db={db}
        userId={userId}
        activeAuthUid={activeAuthUid}
        collaborators={collaborators}
        photos={galleryPhotos}
        initialCollaboratorId={galleryModalState.collaboratorId}
        initialOpenPhotoId={galleryModalState.openPhotoId}
        onPhotosChange={setGalleryPhotos}
        showNotification={showNotification}
      />
    </div>
  );
}
