import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  PackagePlus,
  Plus,
  Search,
  Trash2,
  Edit3,
  Barcode,
  Coins,
  TrendingUp,
  Box,
  AlertCircle,
  CheckCircle2,
  Calendar,
  X,
  Layers,
  HelpCircle,
  Tag,
  Info,
  ChevronDown,
  RefreshCw,
  Sparkles,
  DollarSign,
  Camera,
  FlipHorizontal,
  Upload,
  Image as ImageIcon,
  Check,
  Zap,
  Flashlight,
  Shirt,
  Copy,
  Palette,
  Ruler,
  MapPin,
  Grid,
  Filter,
  CheckSquare,
  Square,
  ShieldCheck,
  ShieldAlert,
  Download,
  Save,
  HardDrive,
  Focus,
  ZoomIn,
  Pin,
  StickyNote,
  Maximize2
} from "lucide-react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { getScopedItem, setScopedItem } from "../utils/userScopedStorage";
import {
  CameraTrackStatus,
  inspectCameraTrackStatus,
  applyCameraTorch,
  applyCameraZoom,
  triggerCameraRefocus,
  startTransparentBottleContrastLoop,
  scanBarcodeFromPhotoFile
} from "../utils/enhancedBarcodeScanner";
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
} from "../utils/workspaceDraftPersistence";

export interface CustomProduct {
  id: string;
  name: string;
  price: number;
  niche: string;
  category?: string;
  barcode?: string;
  quickCode?: string; // Código simples de até 4 dígitos (ex: "0102", "1213")
  unit?: string; // Unidade de medida (ex: "un", "kg", "g", "L", "ml", "cx", "pct")
  size?: string; // Tamanho / Volume / Peso (ex: "500ml", "2L", "1.5 kg", "G", "M", "42")
  color?: string;
  description?: string; // Detalhes e especificações complementares
  additionalBarcodes?: string[];
  validity?: string;
  imageUrl?: string;
  isService?: boolean;
  brand?: string;
  gender?: string; // Gênero: "unissex", "feminino", "masculino", "infantil_menino", "infantil_menina", "bebe"
  material?: string; // Tecido / Material: "Algodão", "Jeans", "Viscose", etc.
  location?: string; // Localização física na loja / estoque: "Arara 1", "Prateleira B", etc.
  section?: string; // Sessão / Departamento do Mercado (ex: "Café da Manhã", "Laticínios", "Açougue", "Limpeza", "Grãos & Cereais", "Higiênico", "Higiênico Infantil", "Molhos & Condimentos", "Adega & Bebidas", etc.)
  durationMinutes?: number; // Duração estimada do serviço / procedimento em minutos
}

export interface MercadoSectionDef {
  id: string;
  name: string;
  icon: string;
  badgeColor: string;
  description: string;
  suggestedCategory: string;
  quickProducts: Array<{
    name: string;
    unit: string;
    suggestedPrice?: string;
    suggestedCost?: string;
  }>;
}

export const MERCADO_SECTIONS: MercadoSectionDef[] = [
  {
    id: "cafe_manha",
    name: "Café da Manhã",
    icon: "☕",
    badgeColor: "text-amber-300 bg-amber-500/15 border-amber-500/30",
    description: "Cafés, achocolatados, chás, torradas, geleias, cereais e biscoitos matinais",
    suggestedCategory: "Café da Manhã & Matinais",
    quickProducts: [
      { name: "Café Torrado e Moído 500g", unit: "un", suggestedPrice: "21,90", suggestedCost: "16,50" },
      { name: "Café Solúvel Tradicional 100g", unit: "un", suggestedPrice: "14,50", suggestedCost: "10,20" },
      { name: "Achocolatado em Pó 400g", unit: "un", suggestedPrice: "9,90", suggestedCost: "6,80" },
      { name: "Cereal Matinal / Sucrilhos 300g", unit: "un", suggestedPrice: "12,90", suggestedCost: "8,90" },
      { name: "Torrada Tradicional 140g", unit: "un", suggestedPrice: "6,50", suggestedCost: "4,20" },
      { name: "Geleia de Frutas Vermelhas 230g", unit: "un", suggestedPrice: "13,90", suggestedCost: "9,50" },
      { name: "Pão de Forma Tradicional 500g", unit: "un", suggestedPrice: "8,90", suggestedCost: "5,80" },
      { name: "Biscoito Cream Cracker 400g", unit: "un", suggestedPrice: "5,90", suggestedCost: "3,80" },
      { name: "Biscoito Recheado Chocolate 130g", unit: "un", suggestedPrice: "3,50", suggestedCost: "2,20" },
      { name: "Chá de Camomila Caixa 15 sachês", unit: "un", suggestedPrice: "5,50", suggestedCost: "3,50" },
      { name: "Mel Puro Bisnaga 250g", unit: "un", suggestedPrice: "16,00", suggestedCost: "11,00" },
      { name: "Cappuccino Tradicional Pote 200g", unit: "un", suggestedPrice: "13,50", suggestedCost: "9,20" }
    ]
  },
  {
    id: "laticinios",
    name: "Laticínios",
    icon: "🧀",
    badgeColor: "text-yellow-300 bg-yellow-500/15 border-yellow-500/30",
    description: "Leites, queijos, manteigas, iogurtes, requeijão e cremes de leite",
    suggestedCategory: "Laticínios & Derivados",
    quickProducts: [
      { name: "Leite Integral UHT 1L", unit: "un", suggestedPrice: "5,89", suggestedCost: "4,30" },
      { name: "Leite Desnatado UHT 1L", unit: "un", suggestedPrice: "5,89", suggestedCost: "4,30" },
      { name: "Leite Zero Lactose 1L", unit: "un", suggestedPrice: "7,50", suggestedCost: "5,40" },
      { name: "Queijo Mussarela Fatiado 200g", unit: "un", suggestedPrice: "11,90", suggestedCost: "8,20" },
      { name: "Queijo Prato Fatiado 200g", unit: "un", suggestedPrice: "12,50", suggestedCost: "8,70" },
      { name: "Requeijão Cremoso Tradicional 200g", unit: "un", suggestedPrice: "8,90", suggestedCost: "6,00" },
      { name: "Manteiga com Sal Pote 200g", unit: "un", suggestedPrice: "13,90", suggestedCost: "9,80" },
      { name: "Margarina com Sal 500g", unit: "un", suggestedPrice: "7,50", suggestedCost: "5,00" },
      { name: "Iogurte Natural Integral 170g", unit: "un", suggestedPrice: "4,20", suggestedCost: "2,80" },
      { name: "Iogurte de Morango Garrafa 850g", unit: "un", suggestedPrice: "9,90", suggestedCost: "6,90" },
      { name: "Creme de Leite TP 200g", unit: "un", suggestedPrice: "3,99", suggestedCost: "2,70" },
      { name: "Leite Condensado TP 395g", unit: "un", suggestedPrice: "6,80", suggestedCost: "4,60" }
    ]
  },
  {
    id: "acougue",
    name: "Açougue",
    icon: "🥩",
    badgeColor: "text-red-300 bg-red-500/15 border-red-500/30",
    description: "Carnes bovinas nobres e moídas, frango, suínos e linguiças frescas",
    suggestedCategory: "Açougue & Carnes",
    quickProducts: [
      { name: "Picanha Bovina Resfriada (kg)", unit: "kg", suggestedPrice: "79,90", suggestedCost: "58,00" },
      { name: "Alcatra Bovina com Maminha (kg)", unit: "kg", suggestedPrice: "48,90", suggestedCost: "36,00" },
      { name: "Contrafilé Bovino (kg)", unit: "kg", suggestedPrice: "52,90", suggestedCost: "39,00" },
      { name: "Patinho Bovino Moído (kg)", unit: "kg", suggestedPrice: "42,90", suggestedCost: "31,00" },
      { name: "Acém Bovino em Cubos (kg)", unit: "kg", suggestedPrice: "34,90", suggestedCost: "25,00" },
      { name: "Peito de Frango Filé (kg)", unit: "kg", suggestedPrice: "24,90", suggestedCost: "17,50" },
      { name: "Coxa e Sobrecoxa Frango (kg)", unit: "kg", suggestedPrice: "16,90", suggestedCost: "11,80" },
      { name: "Bisteca Suína (kg)", unit: "kg", suggestedPrice: "23,90", suggestedCost: "16,00" },
      { name: "Linguiça Toscana para Churrasco (kg)", unit: "kg", suggestedPrice: "25,90", suggestedCost: "17,80" },
      { name: "Costelinha Suína Fresca (kg)", unit: "kg", suggestedPrice: "31,90", suggestedCost: "22,00" },
      { name: "Coração de Frango (kg)", unit: "kg", suggestedPrice: "34,90", suggestedCost: "24,00" },
      { name: "Carvão Vegetal Saco 2.5kg", unit: "un", suggestedPrice: "18,90", suggestedCost: "12,00" }
    ]
  },
  {
    id: "graos",
    name: "Grãos & Cereais",
    icon: "🌾",
    badgeColor: "text-emerald-300 bg-emerald-500/15 border-emerald-500/30",
    description: "Arroz, feijão, açúcar, sal, farinha de trigo, macarrão, óleos e básicos",
    suggestedCategory: "Grãos, Cereais & Básicos",
    quickProducts: [
      { name: "Arroz Agulhinha Tipo 1 Pacote 5kg", unit: "un", suggestedPrice: "29,90", suggestedCost: "22,50" },
      { name: "Feijão Carioca Tipo 1 1kg", unit: "un", suggestedPrice: "8,90", suggestedCost: "6,20" },
      { name: "Feijão Preto Tipo 1 1kg", unit: "un", suggestedPrice: "9,50", suggestedCost: "6,70" },
      { name: "Açúcar Refinado Pacote 1kg", unit: "un", suggestedPrice: "4,90", suggestedCost: "3,30" },
      { name: "Açúcar Cristal Pacote 1kg", unit: "un", suggestedPrice: "4,50", suggestedCost: "3,00" },
      { name: "Sal Refinado Iodado Pacote 1kg", unit: "un", suggestedPrice: "2,50", suggestedCost: "1,40" },
      { name: "Farinha de Trigo Tradicional 1kg", unit: "un", suggestedPrice: "5,80", suggestedCost: "3,90" },
      { name: "Macarrão Espaguete com Ovos 500g", unit: "un", suggestedPrice: "4,60", suggestedCost: "3,10" },
      { name: "Macarrão Parafuso com Ovos 500g", unit: "un", suggestedPrice: "4,60", suggestedCost: "3,10" },
      { name: "Óleo de Soja Refinado Pet 900ml", unit: "un", suggestedPrice: "7,80", suggestedCost: "5,70" },
      { name: "Farinha de Mandioca Torrada 500g", unit: "un", suggestedPrice: "5,20", suggestedCost: "3,40" },
      { name: "Farofa Temperada Tradicional 500g", unit: "un", suggestedPrice: "6,90", suggestedCost: "4,50" },
      { name: "Fubá Mimoso 500g", unit: "un", suggestedPrice: "3,90", suggestedCost: "2,50" },
      { name: "Aveia em Flocos Finos 200g", unit: "un", suggestedPrice: "4,90", suggestedCost: "3,20" }
    ]
  },
  {
    id: "molhos",
    name: "Molhos & Condimentos",
    icon: "🥫",
    badgeColor: "text-orange-300 bg-orange-500/15 border-orange-500/30",
    description: "Molho de tomate, ketchup, mostardas, maionese, azeites, vinagres e temperos",
    suggestedCategory: "Molhos & Condimentos",
    quickProducts: [
      { name: "Molho de Tomate Tradicional Sachê 300g", unit: "un", suggestedPrice: "2,49", suggestedCost: "1,60" },
      { name: "Extrato de Tomate Concentrado Lata 140g", unit: "un", suggestedPrice: "3,80", suggestedCost: "2,50" },
      { name: "Ketchup Tradicional Frasco 400g", unit: "un", suggestedPrice: "8,90", suggestedCost: "5,80" },
      { name: "Mostarda Amarela Frasco 200g", unit: "un", suggestedPrice: "6,50", suggestedCost: "4,10" },
      { name: "Maionese Tradicional Pote 500g", unit: "un", suggestedPrice: "9,90", suggestedCost: "6,70" },
      { name: "Molho Shoyu Tradicional 150ml", unit: "un", suggestedPrice: "5,90", suggestedCost: "3,80" },
      { name: "Azeite de Oliva Extra Virgem 500ml", unit: "un", suggestedPrice: "38,90", suggestedCost: "28,50" },
      { name: "Vinagre de Álcool Tradicional 750ml", unit: "un", suggestedPrice: "2,99", suggestedCost: "1,90" },
      { name: "Vinagre de Maçã 750ml", unit: "un", suggestedPrice: "4,50", suggestedCost: "2,90" },
      { name: "Caldo de Galinha em Cubos 6 tabletes", unit: "un", suggestedPrice: "3,20", suggestedCost: "2,00" },
      { name: "Molho de Pimenta Vermelha 60ml", unit: "un", suggestedPrice: "4,50", suggestedCost: "2,80" },
      { name: "Tempero Completo Alho e Sal 300g", unit: "un", suggestedPrice: "4,80", suggestedCost: "3,10" }
    ]
  },
  {
    id: "limpeza",
    name: "Limpeza",
    icon: "🧹",
    badgeColor: "text-cyan-300 bg-cyan-500/15 border-cyan-500/30",
    description: "Detergentes, desinfetantes, sabão em pó, amaciante, água sanitária e esponjas",
    suggestedCategory: "Limpeza & Lavanderia",
    quickProducts: [
      { name: "Detergente Líquido Lava Louças 500ml", unit: "un", suggestedPrice: "2,89", suggestedCost: "1,85" },
      { name: "Sabão em Pó Lava Roupas 1kg", unit: "un", suggestedPrice: "14,90", suggestedCost: "10,20" },
      { name: "Sabão Líquido Lava Roupas 1L", unit: "un", suggestedPrice: "16,90", suggestedCost: "11,50" },
      { name: "Amaciante de Roupas Tradicional 2L", unit: "un", suggestedPrice: "12,90", suggestedCost: "8,50" },
      { name: "Amaciante Concentrado 500ml", unit: "un", suggestedPrice: "15,50", suggestedCost: "10,80" },
      { name: "Água Sanitária Cloro Ativo 1L", unit: "un", suggestedPrice: "3,99", suggestedCost: "2,60" },
      { name: "Desinfetante Perfumado Lavanda 500ml", unit: "un", suggestedPrice: "4,80", suggestedCost: "3,10" },
      { name: "Limpador Multiuso Tradicional 500ml", unit: "un", suggestedPrice: "5,50", suggestedCost: "3,60" },
      { name: "Esponja Multiuso Dupla Face (pct 3 un)", unit: "pct", suggestedPrice: "4,90", suggestedCost: "2,90" },
      { name: "Lã de Aço Bombril Pacote 8 un", unit: "pct", suggestedPrice: "3,50", suggestedCost: "2,10" },
      { name: "Saco de Lixo Reforçado 50L (10 un)", unit: "pct", suggestedPrice: "6,90", suggestedCost: "4,30" },
      { name: "Álcool 70% Líquido Frasco 1L", unit: "un", suggestedPrice: "7,50", suggestedCost: "4,90" }
    ]
  },
  {
    id: "higienico",
    name: "Higiênico (Pessoal)",
    icon: "🧴",
    badgeColor: "text-purple-300 bg-purple-500/15 border-purple-500/30",
    description: "Sabonetes, shampoos, desodorantes, creme dental, papel higiênico e banho",
    suggestedCategory: "Higiene Pessoal & Banho",
    quickProducts: [
      { name: "Sabonete em Barra 90g", unit: "un", suggestedPrice: "2,99", suggestedCost: "1,90" },
      { name: "Sabonete Líquido Refil 200ml", unit: "un", suggestedPrice: "7,50", suggestedCost: "4,80" },
      { name: "Shampoo Revitalizante 350ml", unit: "un", suggestedPrice: "15,90", suggestedCost: "10,50" },
      { name: "Condicionador Revitalizante 350ml", unit: "un", suggestedPrice: "16,90", suggestedCost: "11,20" },
      { name: "Desodorante Antitranspirante Aerosol 150ml", unit: "un", suggestedPrice: "14,90", suggestedCost: "9,80" },
      { name: "Desodorante Roll-on 50ml", unit: "un", suggestedPrice: "8,90", suggestedCost: "5,80" },
      { name: "Creme Dental Proteção Anticárie 90g", unit: "un", suggestedPrice: "4,90", suggestedCost: "3,10" },
      { name: "Escova Dental Cerdas Macias", unit: "un", suggestedPrice: "7,50", suggestedCost: "4,50" },
      { name: "Papel Higiênico Folha Dupla (pct 4 rolos)", unit: "pct", suggestedPrice: "7,90", suggestedCost: "5,20" },
      { name: "Papel Higiênico Folha Dupla (pct 12 rolos)", unit: "pct", suggestedPrice: "21,90", suggestedCost: "15,00" },
      { name: "Fio Dental 50 metros", unit: "un", suggestedPrice: "6,90", suggestedCost: "4,20" },
      { name: "Absorvente com Abas Pacote 8 un", unit: "pct", suggestedPrice: "5,50", suggestedCost: "3,50" }
    ]
  },
  {
    id: "higienico_infantil",
    name: "Higiênico Infantil",
    icon: "👶",
    badgeColor: "text-pink-300 bg-pink-500/15 border-pink-500/30",
    description: "Fraldas descartáveis, lenços umedecidos, pomadas, shampoo bebê e cuidados infantis",
    suggestedCategory: "Higiênico Infantil & Bebê",
    quickProducts: [
      { name: "Fralda Descartável Tam P (pct 24 un)", unit: "pct", suggestedPrice: "27,90", suggestedCost: "19,50" },
      { name: "Fralda Descartável Tam M (pct 22 un)", unit: "pct", suggestedPrice: "27,90", suggestedCost: "19,50" },
      { name: "Fralda Descartável Tam G (pct 20 un)", unit: "pct", suggestedPrice: "27,90", suggestedCost: "19,50" },
      { name: "Fralda Descartável Tam XG (pct 18 un)", unit: "pct", suggestedPrice: "27,90", suggestedCost: "19,50" },
      { name: "Lenços Umedecidos Bebê (pct 48 un)", unit: "pct", suggestedPrice: "8,90", suggestedCost: "5,60" },
      { name: "Lenços Umedecidos Bebê Leve 96 Pague 48", unit: "pct", suggestedPrice: "14,90", suggestedCost: "9,80" },
      { name: "Pomada para Assaduras Infantil 45g", unit: "un", suggestedPrice: "16,90", suggestedCost: "11,20" },
      { name: "Shampoo Infantil Suave Bebê 200ml", unit: "un", suggestedPrice: "12,90", suggestedCost: "8,50" },
      { name: "Sabonete Líquido Bebê Cabeça aos Pés 200ml", unit: "un", suggestedPrice: "14,50", suggestedCost: "9,60" },
      { name: "Talco Suave Infantil 100g", unit: "un", suggestedPrice: "9,50", suggestedCost: "6,20" },
      { name: "Colônia Suave Bebê 100ml", unit: "un", suggestedPrice: "19,90", suggestedCost: "13,50" },
      { name: "Hastes Flexíveis / Cotonetes (pct 75 un)", unit: "pct", suggestedPrice: "3,80", suggestedCost: "2,30" }
    ]
  },
  {
    id: "adega",
    name: "Adega & Bebidas",
    icon: "🍷",
    badgeColor: "text-rose-300 bg-rose-500/15 border-rose-500/30",
    description: "Vinhos, espumantes, cervejas, destilados, refrigerantes, sucos e águas",
    suggestedCategory: "Adega & Bebidas",
    quickProducts: [
      { name: "Vinho Tinto Fino Seco Cabernet 750ml", unit: "un", suggestedPrice: "36,90", suggestedCost: "24,50" },
      { name: "Vinho Tinto Suave de Mesa 750ml", unit: "un", suggestedPrice: "19,90", suggestedCost: "13,20" },
      { name: "Vinho Branco Seco Sauvignon 750ml", unit: "un", suggestedPrice: "34,90", suggestedCost: "23,00" },
      { name: "Espumante Brut 750ml", unit: "un", suggestedPrice: "39,90", suggestedCost: "26,50" },
      { name: "Cerveja Pilsen Lata 350ml", unit: "un", suggestedPrice: "3,99", suggestedCost: "2,75" },
      { name: "Cerveja Puro Malte Long Neck 330ml", unit: "un", suggestedPrice: "6,50", suggestedCost: "4,40" },
      { name: "Cerveja Puro Malte Garrafa 600ml", unit: "un", suggestedPrice: "9,90", suggestedCost: "6,80" },
      { name: "Refrigerante Cola Pet 2L", unit: "un", suggestedPrice: "9,50", suggestedCost: "6,80" },
      { name: "Refrigerante Guaraná Pet 2L", unit: "un", suggestedPrice: "8,90", suggestedCost: "6,20" },
      { name: "Suco de Uva 100% Integral 1.5L", unit: "un", suggestedPrice: "15,90", suggestedCost: "10,80" },
      { name: "Água Mineral Sem Gás Pet 500ml", unit: "un", suggestedPrice: "2,50", suggestedCost: "1,20" },
      { name: "Água Mineral Com Gás Pet 500ml", unit: "un", suggestedPrice: "2,80", suggestedCost: "1,40" },
      { name: "Whisky 8 Anos Garrafa 1L", unit: "un", suggestedPrice: "98,00", suggestedCost: "72,00" },
      { name: "Vodka Tradicional 900ml", unit: "un", suggestedPrice: "38,00", suggestedCost: "26,00" }
    ]
  },
  {
    id: "hortifruti",
    name: "Hortifruti & Feira",
    icon: "🍎",
    badgeColor: "text-lime-300 bg-lime-500/15 border-lime-500/30",
    description: "Frutas frescas, legumes, verduras, temperos frescos e ovos",
    suggestedCategory: "Hortifruti & Feira Fresca",
    quickProducts: [
      { name: "Banana Prata (kg)", unit: "kg", suggestedPrice: "6,99", suggestedCost: "4,50" },
      { name: "Maçã Nacional Fuji / Gala (kg)", unit: "kg", suggestedPrice: "8,90", suggestedCost: "5,80" },
      { name: "Laranja Pera para Suco (kg)", unit: "kg", suggestedPrice: "4,90", suggestedCost: "3,00" },
      { name: "Batata Inglesa Lavada (kg)", unit: "kg", suggestedPrice: "5,90", suggestedCost: "3,80" },
      { name: "Cebola Nacional (kg)", unit: "kg", suggestedPrice: "6,50", suggestedCost: "4,20" },
      { name: "Alho Roxo Cartela / kg", unit: "kg", suggestedPrice: "34,90", suggestedCost: "24,00" },
      { name: "Tomate Longa Vida (kg)", unit: "kg", suggestedPrice: "7,90", suggestedCost: "5,10" },
      { name: "Cenoura Selecionada (kg)", unit: "kg", suggestedPrice: "5,50", suggestedCost: "3,50" },
      { name: "Alface Crespa Hidropônica (un)", unit: "un", suggestedPrice: "3,50", suggestedCost: "2,00" },
      { name: "Ovos Brancos Cartela com 30 un", unit: "cx", suggestedPrice: "21,90", suggestedCost: "15,80" }
    ]
  },
  {
    id: "padaria",
    name: "Padaria & Confeitaria",
    icon: "🥖",
    badgeColor: "text-amber-300 bg-amber-500/15 border-amber-500/30",
    description: "Pães franceses, bolos, tortas, salgados e biscoitos artesanais",
    suggestedCategory: "Padaria & Confeitaria",
    quickProducts: [
      { name: "Pão Francês Quentinho (kg)", unit: "kg", suggestedPrice: "16,90", suggestedCost: "9,50" },
      { name: "Pão de Queijo Assado 100g", unit: "un", suggestedPrice: "4,50", suggestedCost: "2,20" },
      { name: "Bolo de Cenoura com Chocolate Fatia", unit: "un", suggestedPrice: "6,50", suggestedCost: "3,00" },
      { name: "Bolo Caseiro de Fubá Inteiro", unit: "un", suggestedPrice: "15,00", suggestedCost: "8,00" },
      { name: "Croissant Misto Presunto e Queijo", unit: "un", suggestedPrice: "8,50", suggestedCost: "4,50" }
    ]
  },
  {
    id: "frios",
    name: "Frios & Embutidos",
    icon: "🥓",
    badgeColor: "text-red-300 bg-red-500/15 border-red-500/30",
    description: "Presuntos, salames, mortadelas, peito de peru e bacon",
    suggestedCategory: "Frios & Embutidos",
    quickProducts: [
      { name: "Presunto Cozido Fatiado 200g", unit: "un", suggestedPrice: "7,90", suggestedCost: "5,20" },
      { name: "Apresuntado Fatiado 200g", unit: "un", suggestedPrice: "5,90", suggestedCost: "3,90" },
      { name: "Mortadela Tradicional Fatiada 200g", unit: "un", suggestedPrice: "4,90", suggestedCost: "3,10" },
      { name: "Salame Italiano Fatiado 100g", unit: "un", suggestedPrice: "9,90", suggestedCost: "6,50" },
      { name: "Peito de Peru Defumado Fatiado 200g", unit: "un", suggestedPrice: "12,90", suggestedCost: "8,80" },
      { name: "Bacon em Pedaço / Fatiado (kg)", unit: "kg", suggestedPrice: "34,90", suggestedCost: "24,00" }
    ]
  },
  {
    id: "congelados",
    name: "Congelados & Prontos",
    icon: "❄️",
    badgeColor: "text-sky-300 bg-sky-500/15 border-sky-500/30",
    description: "Pizzas congeladas, lasanhas, hambúrgueres e sorvetes",
    suggestedCategory: "Congelados & Prontos",
    quickProducts: [
      { name: "Pizza Congelada Calabresa 460g", unit: "un", suggestedPrice: "14,90", suggestedCost: "10,20" },
      { name: "Pizza Congelada Mussarela 460g", unit: "un", suggestedPrice: "14,90", suggestedCost: "10,20" },
      { name: "Lasanha à Bolonhesa 600g", unit: "un", suggestedPrice: "13,90", suggestedCost: "9,50" },
      { name: "Hambúrguer Bovino Caixa 12 un (672g)", unit: "cx", suggestedPrice: "21,90", suggestedCost: "15,00" },
      { name: "Empanados de Frango / Nuggets 300g", unit: "un", suggestedPrice: "11,90", suggestedCost: "7,90" },
      { name: "Batata Pré-frita Congelada Pacote 2kg", unit: "un", suggestedPrice: "26,90", suggestedCost: "18,50" },
      { name: "Sorvete Pote 1.5L Tradicional", unit: "un", suggestedPrice: "24,90", suggestedCost: "16,80" }
    ]
  },
  {
    id: "petshop",
    name: "Pet Shop",
    icon: "🐾",
    badgeColor: "text-emerald-300 bg-emerald-500/15 border-emerald-500/30",
    description: "Rações cães e gatos, petiscos, sachês e areia sanitária",
    suggestedCategory: "Pet Shop & Animais",
    quickProducts: [
      { name: "Ração para Cães Adultos Frango & Carne (kg)", unit: "kg", suggestedPrice: "14,90", suggestedCost: "9,80" },
      { name: "Ração para Gatos Castrados Salmão (kg)", unit: "kg", suggestedPrice: "22,90", suggestedCost: "15,50" },
      { name: "Sachê de Carne para Cães 85g", unit: "un", suggestedPrice: "3,50", suggestedCost: "2,20" },
      { name: "Sachê de Salmão para Gatos 85g", unit: "un", suggestedPrice: "3,50", suggestedCost: "2,20" },
      { name: "Areia Higiênica para Gatos Pacote 4kg", unit: "un", suggestedPrice: "12,90", suggestedCost: "8,00" },
      { name: "Petisco / Bifinho para Cães 65g", unit: "un", suggestedPrice: "4,50", suggestedCost: "2,80" }
    ]
  },
  {
    id: "doces",
    name: "Doces & Bomboniere",
    icon: "🍫",
    badgeColor: "text-pink-300 bg-pink-500/15 border-pink-500/30",
    description: "Chocolates, balas, pirulitos, chicletes, salgadinhos e guloseimas",
    suggestedCategory: "Doces, Chocolates & Snacks",
    quickProducts: [
      { name: "Barra de Chocolate ao Leite 80g", unit: "un", suggestedPrice: "6,90", suggestedCost: "4,50" },
      { name: "Caixa de Bombons Sortidos 250g", unit: "un", suggestedPrice: "14,90", suggestedCost: "10,50" },
      { name: "Salgadinho de Batata Crocante 100g", unit: "un", suggestedPrice: "7,90", suggestedCost: "5,00" },
      { name: "Pipoca de Micro-ondas com Manteiga 100g", unit: "un", suggestedPrice: "4,50", suggestedCost: "2,80" },
      { name: "Bala de Gelatina / Goma Pacote 100g", unit: "un", suggestedPrice: "4,90", suggestedCost: "3,10" },
      { name: "Goma de Mascar / Chiclete Display", unit: "un", suggestedPrice: "2,00", suggestedCost: "1,10" },
      { name: "Paçoca de Amendoim Rolha Pote", unit: "un", suggestedPrice: "1,50", suggestedCost: "0,80" }
    ]
  }
];

interface CadastroProdutosModuleProps {
  customProducts: CustomProduct[];
  productStockData: Record<string, { costPrice?: number; stockQty: number; minStockAlert?: number; salesCount?: number }>;
  onSaveCatalog: (
    nextProds: CustomProduct[],
    nextStock: Record<string, any>
  ) => void;
  selectedNiche: string;
  customNiches: { id: string; name: string; label: string }[];
  formatCurrency: (value: number) => string;
  showNotification: (message: string, type: "success" | "error" | "info" | "warning") => void;
  userId?: string;
  userEmail?: string;
  storeName?: string;
  onPurgeForeignProducts?: () => void;
  foreignProductsCount?: number;
  foreignProductsSampleNames?: string[];
}

const DEFAULT_EMOJIS = [
  "🛍️", "🏷️", "📦", "🍔", "🍕", "🥤", "☕", "🍺", "🍦", "🍎",
  "💅", "✂️", "💄", "🧴", "🧼", "👕", "👗", "👟", "🧢", "🕶️",
  "🔧", "🔨", "🚗", "🚲", "📱", "💻", "📚", "🎨", "🎸", "🔋",
  "🧹", "🪵", "🧱", "🥩", "🍞", "🥚", "💊", "🧸", "🎟️", "💎"
];

const PREDEFINED_CATEGORIES_BY_NICHE: Record<string, string[]> = {
  salao_beleza: ["Serviços de Cabelo", "Manicure & Unhas", "Maquiagem", "Tratamentos", "Produtos de Venda"],
  barbearia: ["Corte & Barba", "Combo e Pacotes", "Cervejas & Bebidas", "Pomadas & Ceras", "Tratamentos"],
  manicure: ["Alongamento", "Manicure Simples", "Pedicure", "Esmaltes", "Acessórios"],
  mercadinho: [
    "Café da Manhã & Matinais",
    "Laticínios & Derivados",
    "Açougue & Carnes",
    "Grãos, Cereais & Básicos",
    "Molhos & Condimentos",
    "Limpeza & Lavanderia",
    "Higiene Pessoal & Banho",
    "Higiênico Infantil & Bebê",
    "Adega & Bebidas",
    "Hortifruti & Feira Fresca",
    "Padaria & Confeitaria",
    "Frios & Embutidos",
    "Congelados & Prontos",
    "Pet Shop & Animais",
    "Doces, Chocolates & Snacks",
    "Bazar & Utilidades"
  ],
  sushi: ["Entradas", "Temakis", "Combinados", "Bebidas", "Sobremesas"],
  lojas: [
    "Vestuário & Roupas",
    "Camisetas & Tops",
    "Camisas & Polos",
    "Calças Jeans & Sarja",
    "Bermudas & Shorts",
    "Vestidos & Macacões",
    "Saias",
    "Casacos, Jaquetas & Moletons",
    "Moda Íntima & Lingerie",
    "Pijamas & Sleepwear",
    "Moda Praia & Biquínis",
    "Roupas Fitness & Academia",
    "Infantil & Bebê",
    "Calçados & Tênis",
    "Sandálias & Chinelos",
    "Bolsas & Mochilas",
    "Cintos, Bonés & Acessórios",
    "Bijuterias & Semijoias",
    "Plus Size",
    "Moda Evangélica",
    "Uniformes & Linha Trabalho",
    "Promoção & Liquidação"
  ],
  bar: ["Cervejas", "Destilados", "Porções", "Refrigerantes & Águas", "Cigarros"],
  serralheiro: ["Portões", "Grades", "Estruturas", "Ferragens", "Reparos / Mão de Obra"],
  estofador: ["Reforma Sofá", "Poltronas", "Almofadas", "Tecidos", "Higienização"],
  marceneiro: ["Armários", "Mesas & Cadeiras", "Puxadores & Ferragens", "Sob Medida", "Mão de Obra"],
  doces: ["Bolos Inteiros", "Docinhos", "Tortas", "Sobremesas", "Bebidas"],
  salgados: ["Salgados Fritos", "Salgados Assados", "Mini Salgados", "Bebidas", "Congelados"],
  pensao: ["Marmita P", "Marmita M", "Marmita G", "Bebidas", "Adicionais"],
  restaurante: ["Pratos Executivos", "Bebidas", "Porções", "Sobremesas", "Entradas"],
  padaria: ["Pães", "Salgados", "Doces & Bolos", "Laticínios", "Bebidas", "Mercearia"],
  academia: ["Mensalidades", "Diárias", "Suplementos", "Acessórios Fitness", "Bebidas energéticas"],
  lava_jato: ["Lavagem Simples", "Lavagem Completa", "Higienização", "Polimento", "Acessórios"],
  auto_pecas: ["Motor", "Suspensão", "Elétrica", "Óleos & Lubrificantes", "Acessórios"],
  mecanico: ["Mão de Obra", "Peças Reposição", "Revisão Geral", "Suspensão", "Freios"],
  assistencia_celular: [
    "Telas & Displays Frontais",
    "Baterias & Carregamento",
    "Conectores de Carga & Placas Sub",
    "Películas 3D, Cerâmica & Vidro",
    "Capinhas & Cases Protetoras",
    "Cabos, Carregadores & Fontes",
    "Fones, Caixas de Som & Áudio",
    "Câmeras & Lentes",
    "Reparo de Placa & Microssolda",
    "Mão de Obra Técnica & Troca",
    "Acessórios & Outros"
  ],
  informatica: [
    "Formatação & Instalação de Sistema",
    "SSDs, HDs & Armazenamento",
    "Memórias RAM & Upgrades",
    "Fontes & Nobreaks",
    "Placas-Mãe, Processadores & Placas de Vídeo",
    "Limpeza Preventiva & Pasta Térmica",
    "Teclados, Mouses & Periféricos",
    "Cabos, Adaptadores & Redes",
    "Telas de Notebook & Carcaças",
    "Mão de Obra Técnica Especializada"
  ],
  eletronicos_eletro: [
    "Conserto de TV & Smart TV",
    "Barras de LED & Placas de TV",
    "Micro-ondas & Air Fryers",
    "Máquinas de Lavar & Tanquinhos",
    "Ventiladores & Climatizadores",
    "Motores, Bombas & Válvulas",
    "Placas Eletrônicas & Capacitores",
    "Cabos de Força & Termostatos",
    "Mão de Obra Técnica & Reforma",
    "Acessórios & Peças Gerais"
  ],
  acougue: ["Bovinos", "Suínos", "Aves", "Embutidos", "Carvão & Acessórios"],
  sacolao: ["Frutas Frescas", "Legumes & Raízes", "Verduras & Folhagens", "Temperos & Ervas", "Ovos & Granja", "Bebidas & Polpas", "Outros"],
  loja_racao: ["Rações a Granel (kg)", "Rações Pacote Fechado", "Petiscos & Sachês", "Medicamentos & Higiene", "Acessórios & Coleiras"],
  aviario: ["Rações para Aves & Postura", "Grãos & Sementes a Granel", "Gaiolas & Bebedouros", "Medicamentos & Vitaminas", "Rações Cães & Gatos"],
  ferro_velho_vidros: [
    "Vidros & Garrafas (Peso / Caco)",
    "Plásticos (PET / Duro / Alto Impacto)",
    "Alumínio & Latinhas",
    "Ferro & Sucata Pesada",
    "Cobre & Metais Nobres",
    "Eletrônicos, TVs & Eletrodomésticos",
    "Papéis, CDs, DVDs, Livros & Papelão"
  ],
  ferro_velho: [
    "Vidros & Garrafas (Peso / Caco)",
    "Plásticos (PET / Duro / Alto Impacto)",
    "Alumínio & Latinhas",
    "Ferro & Sucata Pesada",
    "Cobre & Metais Nobres",
    "Eletrônicos, TVs & Eletrodomésticos",
    "Papéis, CDs, DVDs, Livros & Papelão"
  ],
  comercio_geral: [
    "Vestuário & Moda",
    "Camisetas & Blusas",
    "Calças & Bermudas",
    "Vestidos & Saias",
    "Calçados & Tênis",
    "Bolsas & Acessórios",
    "Alimentos & Mercearia",
    "Bebidas & Sucos",
    "Limpeza & Utilidades",
    "Beleza & Cosméticos",
    "Eletrônicos & Celular",
    "Brinquedos & Presentes",
    "Serviços",
    "Outros"
  ]
};

export function CadastroProdutosModule({
  customProducts,
  productStockData,
  onSaveCatalog,
  selectedNiche,
  customNiches,
  formatCurrency,
  showNotification,
  userId,
  userEmail,
  storeName,
  onPurgeForeignProducts,
  foreignProductsCount = 0,
  foreignProductsSampleNames = []
}: CadastroProdutosModuleProps) {
  // Navigation tabs within Cadastro (persistida ao alternar apps no celular)
  const [activeTab, setActiveTab] = useState<"lista" | "novo" | "categorias" | "seguranca_backup">(() => {
    const saved = loadPersistedString("pdv_reg_active_tab_v1", "");
    if (saved === "lista" || saved === "novo" || saved === "categorias" || saved === "seguranca_backup") {
      return saved;
    }
    return "lista";
  });

  useEffect(() => {
    savePersistedString("pdv_reg_active_tab_v1", activeTab);
  }, [activeTab]);

  const [dismissedIsolationNiches, setDismissedIsolationNiches] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem("pdv_dismiss_isolation_banners_v1");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const handleDismissIsolationBanner = () => {
    setDismissedIsolationNiches((prev) => {
      const next = { ...prev, [selectedNiche]: true };
      try {
        localStorage.setItem("pdv_dismiss_isolation_banners_v1", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Bulk delete & in-app confirmation modal (never blocked by iframe window.confirm)
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIdsToDelete, setSelectedIdsToDelete] = useState<string[]>([]);
  const [pendingConfirmAction, setPendingConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  // --- Backup & Stock Protection Helpers ---
  const handleExportStockBackup = () => {
    try {
      const backupData = {
        app: "PDV Multi-Segmentos",
        version: "2.0",
        exportedAt: new Date().toISOString(),
        businessSegment: selectedNiche,
        userId: userId || "guest",
        totalProducts: customProducts.length,
        products: customProducts,
        stockData: productStockData,
        categories: customCategories
      };
      const jsonStr = JSON.stringify(backupData, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const dateTag = new Date().toISOString().split("T")[0];
      link.href = url;
      link.download = `backup_estoque_${selectedNiche}_${dateTag}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showNotification("Backup do estoque baixado com sucesso! Arquivo seguro salvo no seu aparelho. 📥✅", "success");
    } catch (err) {
      console.error(err);
      showNotification("Erro ao gerar arquivo de backup.", "error");
    }
  };

  const handleRestoreFromInternalBackup = () => {
    try {
      const backupProdsRaw = localStorage.getItem(`pdv_products_backup_${userId || "guest"}`) || localStorage.getItem("pdv_products_master_backup");
      const backupStockRaw = localStorage.getItem(`pdv_stock_backup_${userId || "guest"}`) || localStorage.getItem("pdv_stock_master_backup");

      let restoredProds: CustomProduct[] = [];
      let restoredStock: Record<string, any> = {};

      if (backupProdsRaw) {
        restoredProds = JSON.parse(backupProdsRaw);
      }
      if (backupStockRaw) {
        restoredStock = JSON.parse(backupStockRaw);
      }

      if (restoredProds.length === 0 && Object.keys(restoredStock).length === 0) {
        showNotification("Nenhuma cópia anterior de backup encontrada neste aparelho.", "info");
        return;
      }

      const mergedMap = new Map<string, CustomProduct>();
      restoredProds.forEach(p => { if (p && p.id) mergedMap.set(p.id, p); });
      customProducts.forEach(p => { if (p && p.id) mergedMap.set(p.id, p); });
      const finalProds = Array.from(mergedMap.values());
      const finalStock = { ...restoredStock, ...productStockData };

      onSaveCatalog(finalProds, finalStock);
      setScopedItem("pdv_custom_products", JSON.stringify(finalProds), userId);
      setScopedItem("pdv_product_stock_data", JSON.stringify(finalStock), userId);

      showNotification(`Sucesso! ${finalProds.length} produtos e estoque restaurados da cópia de segurança! 🛡️✨`, "success");
    } catch (err) {
      console.error(err);
      showNotification("Erro ao restaurar cópia de segurança.", "error");
    }
  };

  const handleImportBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);
        const importedProds: CustomProduct[] = Array.isArray(parsed.products) ? parsed.products : [];
        const importedStock = parsed.stockData && typeof parsed.stockData === "object" ? parsed.stockData : {};

        if (importedProds.length === 0 && Object.keys(importedStock).length === 0) {
          showNotification("O arquivo selecionado não contém produtos ou estoque válidos.", "error");
          return;
        }

        const mergedMap = new Map<string, CustomProduct>();
        importedProds.forEach(p => { if (p && p.id) mergedMap.set(p.id, p); });
        customProducts.forEach(p => { if (p && p.id) mergedMap.set(p.id, p); });
        const finalProds = Array.from(mergedMap.values());
        const finalStock = { ...importedStock, ...productStockData };

        onSaveCatalog(finalProds, finalStock);
        setScopedItem("pdv_custom_products", JSON.stringify(finalProds), userId);
        setScopedItem("pdv_product_stock_data", JSON.stringify(finalStock), userId);
        localStorage.setItem(`pdv_products_backup_${userId || "guest"}`, JSON.stringify(finalProds));
        localStorage.setItem(`pdv_stock_backup_${userId || "guest"}`, JSON.stringify(finalStock));
        localStorage.setItem("pdv_products_master_backup", JSON.stringify(finalProds));
        localStorage.setItem("pdv_stock_master_backup", JSON.stringify(finalStock));

        showNotification(`Arquivo importado com sucesso! ${importedProds.length} produtos adicionados ao estoque. 📂✅`, "success");
      } catch (err) {
        console.error(err);
        showNotification("Erro ao processar o arquivo de backup. Verifique se é um arquivo JSON válido.", "error");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // Custom categories list state
  const [customCategories, setCustomCategories] = useState<string[]>(() => {
    const local = getScopedItem(`pdv_custom_categories_${selectedNiche}`, userId);
    if (local) {
      try {
        return JSON.parse(local);
      } catch (e) {
        // ignore
      }
    }
    return PREDEFINED_CATEGORIES_BY_NICHE[selectedNiche] || PREDEFINED_CATEGORIES_BY_NICHE["comercio_geral"];
  });

  // Save custom categories to local storage
  useEffect(() => {
    setScopedItem(`pdv_custom_categories_${selectedNiche}`, JSON.stringify(customCategories), userId);
  }, [customCategories, selectedNiche, userId]);

  // Category management states
  const [newCategoryInput, setNewCategoryInput] = useState("");
  const [editingCategoryName, setEditingCategoryName] = useState<string | null>(null);
  const [editingCategoryNewVal, setEditingCategoryNewVal] = useState("");

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newCategoryInput.trim();
    if (!cleanName) {
      showNotification("Por favor, digite o nome da categoria!", "error");
      return;
    }
    if (customCategories.some(cat => cat.toLowerCase() === cleanName.toLowerCase())) {
      showNotification("Essa categoria já existe!", "warning");
      return;
    }

    setCustomCategories([...customCategories, cleanName]);
    setNewCategoryInput("");
    showNotification(`Categoria "${cleanName}" adicionada com sucesso! 🏷️`, "success");
  };

  const handleStartEditCategory = (cat: string) => {
    setEditingCategoryName(cat);
    setEditingCategoryNewVal(cat);
  };

  const handleSaveCategoryEdit = (oldName: string) => {
    const cleanNewName = editingCategoryNewVal.trim();
    if (!cleanNewName) {
      showNotification("O nome da categoria não pode ser vazio!", "error");
      return;
    }
    if (cleanNewName.toLowerCase() === oldName.toLowerCase()) {
      setEditingCategoryName(null);
      return;
    }
    if (customCategories.some(cat => cat.toLowerCase() === cleanNewName.toLowerCase() && cat !== oldName)) {
      showNotification("Já existe uma categoria com esse nome!", "error");
      return;
    }

    // 1. Update custom categories list
    const updatedCategories = customCategories.map(cat => cat === oldName ? cleanNewName : cat);
    setCustomCategories(updatedCategories);

    // 2. Update products belonging to this category
    const updatedProds = customProducts.map(p => {
      if (p.category === oldName) {
        return { ...p, category: cleanNewName };
      }
      return p;
    });

    onSaveCatalog(updatedProds, productStockData);
    setEditingCategoryName(null);
    showNotification(`Categoria "${oldName}" renomeada para "${cleanNewName}" e atualizada em todos os itens vinculados! 🏷️`, "success");
  };

  const handleDeleteCategory = (catToDelete: string) => {
    const count = customProducts.filter(p => p.category === catToDelete).length;
    const confirmMsg = count > 0
      ? `A categoria "${catToDelete}" possui ${count} produtos cadastrados. Eles serão movidos para "Outros". Tem certeza que deseja excluir?`
      : `Deseja realmente excluir a categoria "${catToDelete}"?`;

    setPendingConfirmAction({
      title: "Excluir Categoria",
      message: confirmMsg,
      confirmLabel: "Excluir Categoria",
      onConfirm: () => {
        const updatedCategories = customCategories.filter(cat => cat !== catToDelete);
        setCustomCategories(updatedCategories);
        const updatedProds = customProducts.map(p => (p.category === catToDelete ? { ...p, category: "Outros" } : p));
        onSaveCatalog(updatedProds, productStockData);
        showNotification(`Categoria "${catToDelete}" excluída. ${count} itens movidos para "Outros". 🏷️`, "info");
      }
    });
  };

  // Rascunho persistido do formulário de cadastro/edição de produtos
  const savedProductDraftRef = useRef<any>(undefined);
  if (savedProductDraftRef.current === undefined) {
    savedProductDraftRef.current = loadPersistedJson<any>("pdv_reg_product_draft_v1", null);
  }
  const initialProdDraft = savedProductDraftRef.current || {};

  // Form States
  const [isService, setIsService] = useState<boolean>(() => Boolean(initialProdDraft.isService));
  const [prodName, setProdName] = useState(() => (typeof initialProdDraft.prodName === "string" ? initialProdDraft.prodName : ""));
  const [prodCategory, setProdCategory] = useState(() => (typeof initialProdDraft.prodCategory === "string" ? initialProdDraft.prodCategory : ""));
  const [prodBarcode, setProdBarcode] = useState(() => (typeof initialProdDraft.prodBarcode === "string" ? initialProdDraft.prodBarcode : ""));
  const [prodQuickCode, setProdQuickCode] = useState(() => (typeof initialProdDraft.prodQuickCode === "string" ? initialProdDraft.prodQuickCode : ""));
  const [prodUnit, setProdUnit] = useState(() => (typeof initialProdDraft.prodUnit === "string" && initialProdDraft.prodUnit ? initialProdDraft.prodUnit : "un"));
  const [prodDescription, setProdDescription] = useState(() => (typeof initialProdDraft.prodDescription === "string" ? initialProdDraft.prodDescription : ""));
  const [prodPrice, setProdPrice] = useState(() => (typeof initialProdDraft.prodPrice === "string" ? initialProdDraft.prodPrice : ""));
  const [prodCostPrice, setProdCostPrice] = useState(() => (typeof initialProdDraft.prodCostPrice === "string" ? initialProdDraft.prodCostPrice : ""));
  const [prodInitialStock, setProdInitialStock] = useState(() => (typeof initialProdDraft.prodInitialStock === "string" ? initialProdDraft.prodInitialStock : ""));
  const [prodMinStock, setProdMinStock] = useState(() => (typeof initialProdDraft.prodMinStock === "string" ? initialProdDraft.prodMinStock : ""));
  const [prodSize, setProdSize] = useState(() => (typeof initialProdDraft.prodSize === "string" ? initialProdDraft.prodSize : ""));
  const [prodColor, setProdColor] = useState(() => (typeof initialProdDraft.prodColor === "string" ? initialProdDraft.prodColor : ""));
  const [prodBrand, setProdBrand] = useState(() => (typeof initialProdDraft.prodBrand === "string" ? initialProdDraft.prodBrand : ""));
  const [prodValidity, setProdValidity] = useState(() => (typeof initialProdDraft.prodValidity === "string" ? initialProdDraft.prodValidity : ""));
  const [prodGender, setProdGender] = useState(() => (typeof initialProdDraft.prodGender === "string" ? initialProdDraft.prodGender : ""));
  const [prodMaterial, setProdMaterial] = useState(() => (typeof initialProdDraft.prodMaterial === "string" ? initialProdDraft.prodMaterial : ""));
  const [prodLocation, setProdLocation] = useState(() => (typeof initialProdDraft.prodLocation === "string" ? initialProdDraft.prodLocation : ""));
  const [prodSection, setProdSection] = useState(() => (typeof initialProdDraft.prodSection === "string" ? initialProdDraft.prodSection : ""));
  const [prodImageUrl, setProdImageUrl] = useState(() => (typeof initialProdDraft.prodImageUrl === "string" ? initialProdDraft.prodImageUrl : ""));
  const [selectedEmoji, setSelectedEmoji] = useState(() => (typeof initialProdDraft.selectedEmoji === "string" && initialProdDraft.selectedEmoji ? initialProdDraft.selectedEmoji : "🛍️"));
  const [prodDurationMinutes, setProdDurationMinutes] = useState<string>(() => (typeof initialProdDraft.prodDurationMinutes === "string" && initialProdDraft.prodDurationMinutes ? initialProdDraft.prodDurationMinutes : "60"));
  const [scannerCameraError, setScannerCameraError] = useState<string | null>(null);

  // Clothing Size Category Tab and Multi-size Grid Generator
  const [sizeCategoryTab, setSizeCategoryTab] = useState<"adulto" | "calcas" | "calcados" | "infantil" | "lingerie" | "volumes" | "pesos">(() => {
    const t = initialProdDraft.sizeCategoryTab;
    return t === "adulto" || t === "calcas" || t === "calcados" || t === "infantil" || t === "lingerie" || t === "volumes" || t === "pesos" ? t : "adulto";
  });
  const [isGridMode, setIsGridMode] = useState(() => Boolean(initialProdDraft.isGridMode));
  const [gridSelectedSizes, setGridSelectedSizes] = useState<string[]>(() => (Array.isArray(initialProdDraft.gridSelectedSizes) ? initialProdDraft.gridSelectedSizes : []));

  // Inline Quick Category Modal / Popover
  const [inlineCategoryModalOpen, setInlineCategoryModalOpen] = useState(false);
  const [inlineCategoryName, setInlineCategoryName] = useState("");
  
  // Search & Filters for List Tab
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [filterSection, setFilterSection] = useState("all");
  const [filterSize, setFilterSize] = useState("all");
  const [filterColor, setFilterColor] = useState("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "product" | "service">("all");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out">("all");

  // Edit States
  const [editingProductId, setEditingProductId] = useState<string | null>(() => (typeof initialProdDraft.editingProductId === "string" ? initialProdDraft.editingProductId : null));

  // Notas Rápidas & Fotos de Referência da Galeria (Sem Sair do Estoque)
  const [showRefNotesPhotosModal, setShowRefNotesPhotosModal] = useState<boolean>(false);
  const [refNotesSubTab, setRefNotesSubTab] = useState<"notas" | "fotos">("notas");
  const [regQuickNotes, setRegQuickNotes] = useState<string>(
    () => loadPersistedString("pdv_dw_yard_quick_notes_v1", "")
  );
  const [appNotepadSnap, setAppNotepadSnap] = useState<AppNotepadSnapshot>(() =>
    readAppNotepadSnapshot(userId)
  );
  const [pinnedRefPhotos, setPinnedRefPhotos] = useState<PinnedReferencePhoto[]>(() =>
    loadPinnedReferencePhotos()
  );
  const [isLoadingRefPhoto, setIsLoadingRefPhoto] = useState<boolean>(false);
  const [refPhotoError, setRefPhotoError] = useState<string | null>(null);
  const [zoomedRefPhoto, setZoomedRefPhoto] = useState<PinnedReferencePhoto | null>(null);
  const refPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const hasProdDraftContent = Boolean(
    editingProductId ||
      prodName.trim() ||
      prodBarcode.trim() ||
      prodQuickCode.trim() ||
      prodPrice.trim() ||
      prodCostPrice.trim() ||
      prodInitialStock.trim() ||
      prodDescription.trim() ||
      prodBrand.trim() ||
      prodImageUrl.trim() ||
      gridSelectedSizes.length > 0
  );

  useEffect(() => {
    if (hasProdDraftContent) {
      savePersistedJson("pdv_reg_product_draft_v1", {
        editingProductId,
        isService,
        prodName,
        prodCategory,
        prodBarcode,
        prodQuickCode,
        prodUnit,
        prodDescription,
        prodPrice,
        prodCostPrice,
        prodInitialStock,
        prodMinStock,
        prodSize,
        prodColor,
        prodBrand,
        prodValidity,
        prodGender,
        prodMaterial,
        prodLocation,
        prodSection,
        prodImageUrl,
        selectedEmoji,
        prodDurationMinutes,
        sizeCategoryTab,
        isGridMode,
        gridSelectedSizes
      });
    } else {
      removePersistedKey("pdv_reg_product_draft_v1");
    }
  }, [
    hasProdDraftContent,
    editingProductId,
    isService,
    prodName,
    prodCategory,
    prodBarcode,
    prodQuickCode,
    prodUnit,
    prodDescription,
    prodPrice,
    prodCostPrice,
    prodInitialStock,
    prodMinStock,
    prodSize,
    prodColor,
    prodBrand,
    prodValidity,
    prodGender,
    prodMaterial,
    prodLocation,
    prodSection,
    prodImageUrl,
    selectedEmoji,
    prodDurationMinutes,
    sizeCategoryTab,
    isGridMode,
    gridSelectedSizes
  ]);

  useEffect(() => {
    savePersistedString("pdv_dw_yard_quick_notes_v1", regQuickNotes);
  }, [regQuickNotes]);

  const flushProdDraftRef = useRef<() => void>(() => {});
  flushProdDraftRef.current = () => {
    savePersistedString("pdv_reg_active_tab_v1", activeTab);
    savePersistedString("pdv_dw_yard_quick_notes_v1", regQuickNotes);
    if (hasProdDraftContent) {
      savePersistedJson("pdv_reg_product_draft_v1", {
        editingProductId,
        isService,
        prodName,
        prodCategory,
        prodBarcode,
        prodQuickCode,
        prodUnit,
        prodDescription,
        prodPrice,
        prodCostPrice,
        prodInitialStock,
        prodMinStock,
        prodSize,
        prodColor,
        prodBrand,
        prodValidity,
        prodGender,
        prodMaterial,
        prodLocation,
        prodSection,
        prodImageUrl,
        selectedEmoji,
        prodDurationMinutes,
        sizeCategoryTab,
        isGridMode,
        gridSelectedSizes
      });
    }
  };

  useEffect(() => {
    const handleVisibility = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        flushProdDraftRef.current();
      }
    };
    const handleImmediate = () => flushProdDraftRef.current();
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handleImmediate);
    window.addEventListener("beforeunload", handleImmediate);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handleImmediate);
      window.removeEventListener("beforeunload", handleImmediate);
    };
  }, []);

  const handleOpenRefNotesModal = () => {
    flushProdDraftRef.current();
    setAppNotepadSnap(readAppNotepadSnapshot(userId));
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
      if (savePinnedReferencePhotos(next)) {
        setPinnedRefPhotos(next);
        showNotification(`${created.length} foto(s) fixada(s) para consultar sem sair! 🖼️📌`, "success");
      } else {
        setRefPhotoError("Espaço do aparelho cheio. Remova alguma foto antiga para fixar novas imagens.");
      }
    } catch {
      setRefPhotoError("Não foi possível carregar uma das fotos selecionadas.");
    } finally {
      setIsLoadingRefPhoto(false);
    }
  };

  const handleRemovePinnedRefPhoto = (photoId: string) => {
    const next = pinnedRefPhotos.filter((p) => p.id !== photoId);
    setPinnedRefPhotos(next);
    savePinnedReferencePhotos(next);
    if (zoomedRefPhoto?.id === photoId) setZoomedRefPhoto(null);
  };

  // Check if current barcode belongs to another registered product
  const existingProductWithBarcode = useMemo(() => {
    const clean = prodBarcode.trim();
    if (!clean || clean.length < 2) return null;
    return customProducts.find(p => 
      p.id !== editingProductId && (
        p.barcode?.trim() === clean ||
        p.additionalBarcodes?.some(b => b.trim() === clean) ||
        (p.quickCode && p.quickCode.trim() === clean)
      )
    ) || null;
  }, [prodBarcode, editingProductId, customProducts]);

  // Photo Camera States for product photo capture
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [cameraFacingMode, setCameraFacingMode] = useState<"environment" | "user">("environment");
  const [cameraLoading, setCameraLoading] = useState(false);
  const [capturedPhotoPreview, setCapturedPhotoPreview] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Helper: compress image from Image or Video to lightweight JPEG base64 (max 500x500)
  const compressImageSource = (
    imageSource: HTMLImageElement | HTMLVideoElement,
    maxWidth = 500,
    maxHeight = 500,
    quality = 0.82
  ): string => {
    try {
      const canvas = document.createElement("canvas");
      let width = imageSource instanceof HTMLVideoElement ? imageSource.videoWidth : (imageSource.naturalWidth || imageSource.width);
      let height = imageSource instanceof HTMLVideoElement ? imageSource.videoHeight : (imageSource.naturalHeight || imageSource.height);

      if (!width || !height) return "";

      if (width > height) {
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(imageSource, 0, 0, width, height);
        return canvas.toDataURL("image/jpeg", quality);
      }
    } catch (err) {
      console.error("Erro ao comprimir foto:", err);
    }
    return "";
  };

  // Start live camera stream
  const startCameraStream = async (facing: "environment" | "user" = cameraFacingMode) => {
    setCameraLoading(true);
    setCapturedPhotoPreview(null);
    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach(track => track.stop());
      activeStreamRef.current = null;
    }

    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: facing,
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      activeStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(console.error);
      }
    } catch (err) {
      console.error("Erro ao acessar câmera ao vivo:", err);
      // Fallback without exact constraints
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        activeStreamRef.current = fallbackStream;
        if (videoRef.current) {
          videoRef.current.srcObject = fallbackStream;
          videoRef.current.play().catch(console.error);
        }
      } catch (err2) {
        console.error("Falha ao abrir qualquer câmera:", err2);
        showNotification("Não foi possível acessar a câmera ao vivo. Use a opção 'Tirar Foto pelo Celular / Galeria'.", "error");
        setIsCameraModalOpen(false);
      }
    } finally {
      setCameraLoading(false);
    }
  };

  // Stop camera stream cleanly
  const stopCameraStream = () => {
    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach(track => track.stop());
      activeStreamRef.current = null;
    }
    setIsCameraModalOpen(false);
    setCapturedPhotoPreview(null);
  };

  // Toggle front/back camera
  const handleToggleCameraFacing = () => {
    const nextFacing = cameraFacingMode === "environment" ? "user" : "environment";
    setCameraFacingMode(nextFacing);
    startCameraStream(nextFacing);
  };

  // Capture photo snapshot from live video element
  const handleTakeSnapshot = () => {
    if (!videoRef.current) return;
    const compressed = compressImageSource(videoRef.current, 500, 500, 0.85);
    if (compressed) {
      setCapturedPhotoPreview(compressed);
    } else {
      showNotification("Erro ao capturar foto. Tente novamente.", "error");
    }
  };

  // Confirm and set captured photo
  const handleConfirmSnapshot = () => {
    if (capturedPhotoPreview) {
      setProdImageUrl(capturedPhotoPreview);
      showNotification("Foto do produto vinculada ao cadastro! 📸✅", "success");
      stopCameraStream();
    }
  };

  // Retake photo
  const handleRetakeSnapshot = () => {
    setCapturedPhotoPreview(null);
  };

  // Process file upload from phone gallery or file picker
  const handleProcessPhotoFile = (file: File) => {
    if (!file) return;

    const processImageElement = (img: HTMLImageElement, fallbackDataUrl?: string) => {
      const compressed = compressImageSource(img, 500, 500, 0.82);
      if (compressed) {
        setProdImageUrl(compressed);
        showNotification("Foto da galeria carregada com sucesso! 📸✅", "success");
      } else if (fallbackDataUrl) {
        setProdImageUrl(fallbackDataUrl);
        showNotification("Foto carregada com sucesso! 📸✅", "success");
      } else {
        showNotification("Não foi possível processar esta foto. Tente outra imagem (JPG/PNG/WEBP).", "error");
      }
    };

    const readViaFileReader = () => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = typeof e.target?.result === "string" ? e.target.result : "";
        if (!dataUrl) {
          showNotification("Arquivo de foto vazio ou inválido.", "error");
          return;
        }
        const img = new Image();
        img.onload = () => processImageElement(img, file.size < 450 * 1024 ? dataUrl : undefined);
        img.onerror = () => {
          showNotification("Formato de imagem não suportado pelo navegador. Tente JPG ou PNG.", "error");
        };
        img.src = dataUrl;
      };
      reader.onerror = () => {
        showNotification("Não foi possível ler o arquivo da galeria. Verifique as permissões do aparelho.", "error");
      };
      reader.readAsDataURL(file);
    };

    try {
      if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          try {
            processImageElement(img);
          } finally {
            URL.revokeObjectURL(objectUrl);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          readViaFileReader();
        };
        img.src = objectUrl;
        return;
      }
    } catch {}

    readViaFileReader();
  };

  // Cleanup active camera on unmount
  useEffect(() => {
    return () => {
      if (activeStreamRef.current) {
        activeStreamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Barcode scanner states for product registration
  const [showScanner, setShowScanner] = useState(false);
  const [scannerDevices, setScannerDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedScannerDeviceId, setSelectedScannerDeviceId] = useState<string>("");
  const [scannerRetryKey, setScannerRetryKey] = useState(0);
  const [scannerTorchOn, setScannerTorchOn] = useState(false);
  const [scannerZoom, setScannerZoom] = useState(1.5);
  const [regTrackStatus, setRegTrackStatus] = useState<CameraTrackStatus | null>(null);
  const [regTransparentBoost, setRegTransparentBoost] = useState(true);
  const regTransparentBoostRef = useRef(true);
  regTransparentBoostRef.current = regTransparentBoost;
  const [regRefocusFeedback, setRegRefocusFeedback] = useState<string | null>(null);
  const [isRegScanningPhoto, setIsRegScanningPhoto] = useState(false);
  const regContrastLoopStopRef = useRef<(() => void) | null>(null);
  const regPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const html5QrcodeRef = useRef<Html5Qrcode | null>(null);

  // Sound beep & haptic feedback for barcode scanner
  const playScannerBeep = (freq = 1800, duration = 0.08) => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        const ctx = new AudioContextClass();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.35, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
      }
    } catch (_) {}
    try {
      if (navigator.vibrate) navigator.vibrate([60]);
    } catch (_) {}
  };

  // Toggle Camera Flashlight (Torch)
  const handleToggleScannerTorch = async () => {
    const next = !scannerTorchOn;
    const ok = await applyCameraTorch("reg-barcode-scanner-viewport", next);
    if (ok) {
      setScannerTorchOn(next);
      setRegTrackStatus((prev) => (prev ? { ...prev, torchOn: next } : prev));
      showNotification(next ? "Lanterna ligada 🔦" : "Lanterna desligada", "info");
    } else {
      showNotification("Este navegador/câmera não liberou o controle direto da lanterna.", "warning");
    }
  };

  // Select Camera Zoom (1x / 1.5x / 2x / 2.5x)
  const handleSelectRegScannerZoom = async (targetZoom: number) => {
    const applied = await applyCameraZoom("reg-barcode-scanner-viewport", targetZoom);
    if (applied !== null) {
      setScannerZoom(applied);
      setRegTrackStatus((prev) => (prev ? { ...prev, currentZoom: applied } : prev));
    }
  };

  const handleTriggerRegRefocus = async () => {
    setRegRefocusFeedback("🎯 Focando câmera...");
    await triggerCameraRefocus("reg-barcode-scanner-viewport");
    setTimeout(() => setRegRefocusFeedback(null), 1100);
  };

  const handleRegPhotoFallback = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setIsRegScanningPhoto(true);
    setScannerCameraError(null);
    try {
      const code = await scanBarcodeFromPhotoFile(file, html5QrcodeRef.current, { include2D: true });
      if (code) {
        playScannerBeep(2050, 0.09);
        setProdBarcode(code);
        if (code.length <= 4 && /^\d+$/.test(code)) {
          setProdQuickCode(code);
        }
        showNotification(`Código lido da foto: ${code} 🏷️⚡`, "success");
        setShowScanner(false);
      } else {
        setScannerCameraError("Não foi possível ler as barras na foto. Aproxime mais ou ligue o flash na foto.");
      }
    } catch {
      setScannerCameraError("Erro ao analisar a foto do código. Tente novamente.");
    } finally {
      setIsRegScanningPhoto(false);
    }
  };

  // Global listener for physical USB / Wireless Barcode Scanner Guns in Cadastro
  const regScannerBufferRef = useRef<string>("");
  const regLastKeyTimeRef = useRef<number>(0);

  useEffect(() => {
    const handleGlobalBarcodeKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      // If user is inside an unrelated textarea or description, don't hijack unless it's a fast gun burst
      const isTextArea = activeEl && activeEl.tagName === "TEXTAREA";
      if (isTextArea) return;

      const now = Date.now();
      const isAlphanumericBarcodeKey = (e.key.length === 1 && /[0-9a-zA-Z\-_.]/.test(e.key));

      if (isAlphanumericBarcodeKey) {
        // Barcode guns type at extreme speeds (< 90ms per key)
        if (now - regLastKeyTimeRef.current > 90) {
          regScannerBufferRef.current = "";
        }
        regScannerBufferRef.current += e.key;
        regLastKeyTimeRef.current = now;
      } else if (e.key === "Enter") {
        if (regScannerBufferRef.current.length >= 2 && now - regLastKeyTimeRef.current < 160) {
          e.preventDefault();
          e.stopPropagation();
          const scannedCode = regScannerBufferRef.current.trim();
          regScannerBufferRef.current = "";

          // Se outro campo de input estava focado, limpar o código de barras dele
          if (activeEl && activeEl.id !== "prodBarcodeField" && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA")) {
            const inputEl = activeEl as HTMLInputElement;
            if (inputEl.value && (inputEl.value.endsWith(scannedCode) || inputEl.value === scannedCode)) {
              inputEl.value = inputEl.value === scannedCode ? "" : inputEl.value.slice(0, -scannedCode.length).trim();
            }
          }

          playScannerBeep(1800, 0.09);
          setProdBarcode(scannedCode);
          if (scannedCode.length <= 4 && /^\d+$/.test(scannedCode) && !prodQuickCode) {
            setProdQuickCode(scannedCode);
          }
          showNotification(`Código capturado pelo leitor: ${scannedCode} 🏷️⚡`, "success");

          // Focus the barcode field to show it visually
          const inputEl = document.getElementById("prodBarcodeField");
          if (inputEl) inputEl.focus();
          return;
        }
        regScannerBufferRef.current = "";
      } else if (e.key !== "Shift" && e.key !== "Control" && e.key !== "Alt") {
        regScannerBufferRef.current = "";
      }
    };

    window.addEventListener("keydown", handleGlobalBarcodeKeyDown);
    return () => {
      window.removeEventListener("keydown", handleGlobalBarcodeKeyDown);
    };
  }, [prodQuickCode]);

  // Helper: Request camera permissions directly on user tap
  const handleRequestScannerPermission = async () => {
    setScannerCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" }
      });
      stream.getTracks().forEach(t => t.stop());
      if (navigator.mediaDevices && typeof navigator.mediaDevices.enumerateDevices === "function") {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(d => d.kind === "videoinput");
        if (videoDevices.length > 0) {
          setScannerDevices(videoDevices as any);
        }
      }
      setScannerRetryKey(prev => prev + 1);
      showNotification("Câmera liberada com sucesso! 📸✅", "success");
    } catch (err) {
      console.error("Erro ao solicitar permissão de câmera:", err);
      setScannerCameraError("Acesso à câmera bloqueado. No celular, toque no cadeado 🔒 na barra de endereço (topo do navegador) e selecione 'Permitir'.");
    }
  };

  // Generate automatic 4-digit quick shortcut code (e.g. 0101, 0102...)
  const handleGenerateQuickCode = () => {
    const existing = new Set(customProducts.map(p => p.quickCode).filter(Boolean));
    for (let i = 101; i <= 9999; i++) {
      const candidate = i.toString().padStart(4, "0");
      if (!existing.has(candidate)) {
        setProdQuickCode(candidate);
        showNotification(`Código rápido gerado: ${candidate} ⚡`, "success");
        return;
      }
    }
    const fallback = Math.floor(1000 + Math.random() * 9000).toString();
    setProdQuickCode(fallback);
  };

  // Stop all active MediaStream tracks inside the registration scanner viewport to release hardware lock
  const stopRegScannerMediaTracks = () => {
    if (regContrastLoopStopRef.current) {
      try {
        regContrastLoopStopRef.current();
      } catch {}
      regContrastLoopStopRef.current = null;
    }
    try {
      applyCameraTorch("reg-barcode-scanner-viewport", false);
    } catch {}
    setScannerTorchOn(false);
    setRegTrackStatus(null);
    try {
      const container = document.getElementById("reg-barcode-scanner-viewport");
      if (container) {
        const videos = container.querySelectorAll("video");
        videos.forEach(video => {
          if (video.srcObject) {
            const stream = video.srcObject as MediaStream;
            if (stream && typeof stream.getTracks === "function") {
              stream.getTracks().forEach(t => {
                try { t.stop(); } catch (_) {}
              });
            }
            video.srcObject = null;
          }
        });
      }
    } catch (_) {}
  };

  // Helper: safely stop and clear an Html5Qrcode instance without transition race condition errors
  const safeStopHtml5Qrcode = async (scanner: any) => {
    if (!scanner) {
      stopRegScannerMediaTracks();
      return;
    }
    try {
      const state = typeof scanner.getState === "function" ? scanner.getState() : 0;
      // Html5QrcodeScannerState: 2 = SCANNING, 3 = PAUSED
      if (state === 2 || state === 3) {
        await scanner.stop();
      }
    } catch (err: any) {
      console.warn("safeStopHtml5Qrcode stop aviso:", err);
    } finally {
      try {
        scanner.clear();
      } catch (err: any) {
        console.warn("safeStopHtml5Qrcode clear aviso:", err);
      }
      stopRegScannerMediaTracks();
    }
  };

  // Handle active scanner instance start
  useEffect(() => {
    let isCancelled = false;
    let currentScanner: any = null;
    let startPromise: Promise<any> | null = null;
    let detectedOnce = false;

    const handleDecodedRegBarcode = (decodedText: string) => {
      if (isCancelled || detectedOnce) return;
      const clean = decodedText.trim();
      if (!clean) return;
      detectedOnce = true;
      playScannerBeep(2000, 0.09);
      setProdBarcode(clean);
      if (clean.length <= 4 && /^\d+$/.test(clean)) {
        setProdQuickCode(clean);
      }
      showNotification(`Código escaneado: ${clean} 🏷️⚡`, "success");
      setShowScanner(false);
    };

    if (showScanner) {
      setScannerCameraError(null);
      setScannerTorchOn(false);
      setRegRefocusFeedback(null);
      // Clean up any lingering hardware tracks before creating a new instance
      stopRegScannerMediaTracks();

      const timer = setTimeout(() => {
        if (isCancelled) return;
        const viewportElement = document.getElementById("reg-barcode-scanner-viewport");
        if (!viewportElement) return;

        try {
          const scanner = new Html5Qrcode("reg-barcode-scanner-viewport", {
            formatsToSupport: [
              Html5QrcodeSupportedFormats.EAN_13,
              Html5QrcodeSupportedFormats.EAN_8,
              Html5QrcodeSupportedFormats.UPC_A,
              Html5QrcodeSupportedFormats.UPC_E,
              Html5QrcodeSupportedFormats.CODE_128,
              Html5QrcodeSupportedFormats.CODE_39,
              Html5QrcodeSupportedFormats.CODE_93,
              Html5QrcodeSupportedFormats.ITF,
              Html5QrcodeSupportedFormats.CODABAR,
              Html5QrcodeSupportedFormats.QR_CODE,
              Html5QrcodeSupportedFormats.DATA_MATRIX,
              Html5QrcodeSupportedFormats.PDF_417,
              Html5QrcodeSupportedFormats.AZTEC
            ],
            experimentalFeatures: {
              useBarCodeDetectorIfSupported: true
            },
            verbose: false
          });
          html5QrcodeRef.current = scanner;
          currentScanner = scanner;

          const cameraTarget = selectedScannerDeviceId
            ? selectedScannerDeviceId
            : { facingMode: "environment" };

          startPromise = scanner.start(
            cameraTarget,
            {
              fps: 24,
              qrbox: (viewWidth, viewHeight) => {
                // html5-qrcode strictly requires both width and height to be >= 50px
                const minDimension = 60;
                const vw = Math.max(minDimension, viewWidth || 290);
                const vh = Math.max(minDimension, viewHeight || 200);
                const width = Math.max(minDimension, Math.min(Math.floor(vw * 0.92), 380));
                const height = Math.max(minDimension, Math.min(Math.floor(vh * 0.72), 230));
                return { width, height };
              },
              videoConstraints: selectedScannerDeviceId
                ? {
                    deviceId: { exact: selectedScannerDeviceId },
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                  }
                : {
                    facingMode: { ideal: "environment" },
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                  },
              aspectRatio: 1.333333
            },
            (decodedText) => handleDecodedRegBarcode(decodedText),
            () => {}
          );

          startPromise
            .then(() => {
              if (isCancelled) {
                safeStopHtml5Qrcode(scanner);
                return;
              }
              setTimeout(async () => {
                if (isCancelled) return;
                const status = inspectCameraTrackStatus("reg-barcode-scanner-viewport", false);
                if (status.hasZoom) {
                  const targetZoom = Math.min(status.maxZoom, Math.max(status.minZoom, 1.5));
                  const applied = await applyCameraZoom("reg-barcode-scanner-viewport", targetZoom);
                  if (applied !== null) {
                    status.currentZoom = applied;
                    setScannerZoom(applied);
                  }
                }
                setRegTrackStatus(status);
                triggerCameraRefocus("reg-barcode-scanner-viewport");

                regContrastLoopStopRef.current = startTransparentBottleContrastLoop({
                  viewportId: "reg-barcode-scanner-viewport",
                  isEnhancedEnabled: () => regTransparentBoostRef.current,
                  include2D: true,
                  onDetected: (code) => handleDecodedRegBarcode(code),
                  intervalMs: 210
                });
              }, 350);

              // Safely enumerate devices now that camera is actively streaming
              if (navigator.mediaDevices && typeof navigator.mediaDevices.enumerateDevices === "function") {
                navigator.mediaDevices.enumerateDevices().then(devices => {
                  if (isCancelled) return;
                  const videoDevices = devices.filter(d => d.kind === "videoinput");
                  if (videoDevices.length > 0) {
                    setScannerDevices(videoDevices as any);
                  }
                }).catch(() => {});
              }
            })
            .catch(err => {
              console.warn("Erro ao iniciar câmera html5Qrcode:", err);
              if (!isCancelled) {
                const errStr = String(err?.message || err || "");
                if (errStr.includes("NotReadableError") || errStr.includes("Could not start video source")) {
                  setScannerCameraError("A câmera está ocupada por outro aplicativo ou processo do aparelho. Feche outros apps com câmera aberta e tente novamente.");
                } else if (errStr.includes("NotAllowedError") || errStr.includes("Permission denied")) {
                  setScannerCameraError("Acesso à câmera não concedido. No celular, toque no cadeado 🔒 na barra do navegador para autorizar ou toque em 'Liberar Câmera'.");
                } else {
                  setScannerCameraError("Não foi possível iniciar a câmera ao vivo. Use 'Ler por Foto' abaixo ou digite o código.");
                }
              }
              stopRegScannerMediaTracks();
            });
        } catch (e) {
          console.error("Exceção ao criar scanner:", e);
        }
      }, 150);

      return () => {
        isCancelled = true;
        clearTimeout(timer);
        const scannerToStop = currentScanner || html5QrcodeRef.current;
        html5QrcodeRef.current = null;
        if (scannerToStop) {
          if (startPromise) {
            startPromise.finally(() => {
              safeStopHtml5Qrcode(scannerToStop);
            });
          } else {
            safeStopHtml5Qrcode(scannerToStop);
          }
        } else {
          stopRegScannerMediaTracks();
        }
      };
    } else {
      const scannerToStop = html5QrcodeRef.current;
      html5QrcodeRef.current = null;
      if (scannerToStop) {
        safeStopHtml5Qrcode(scannerToStop);
      } else {
        stopRegScannerMediaTracks();
      }
    }
  }, [showScanner, selectedScannerDeviceId, scannerRetryKey]);

  // Categories suggestions for the selected niche (including custom ones)
  const suggestedCategories = useMemo(() => {
    return customCategories;
  }, [customCategories]);

  // Set default category when loading suggested list
  React.useEffect(() => {
    if (suggestedCategories && suggestedCategories.length > 0 && !prodCategory) {
      setProdCategory(suggestedCategories[0]);
    }
  }, [suggestedCategories]);

  // Parse Portuguese format input numbers
  const parsePortugueseNumber = (valStr: string): number => {
    let clean = valStr.trim();
    if (clean.includes(".") && clean.includes(",")) {
      clean = clean.replace(/\./g, "").replace(",", ".");
    } else if (clean.includes(",")) {
      clean = clean.replace(",", ".");
    }
    const parsed = parseFloat(clean);
    return isNaN(parsed) ? 0 : parsed;
  };

  // Helper: Profit Margin and Markup Calculations
  const pricingCalculations = useMemo(() => {
    const sale = parsePortugueseNumber(prodPrice);
    const cost = parsePortugueseNumber(prodCostPrice);
    
    if (sale <= 0) return { profit: 0, margin: 0, markup: 0, health: "invalid" as const };
    
    const profit = sale - cost;
    const margin = (profit / sale) * 100;
    const markup = cost > 0 ? (profit / cost) * 100 : 100;
    
    let health: "low" | "good" | "excellent" | "warning" = "good";
    if (margin < 15) {
      health = "warning";
    } else if (margin >= 15 && margin < 35) {
      health = "low";
    } else if (margin >= 35 && margin < 60) {
      health = "good";
    } else {
      health = "excellent";
    }

    return { profit, margin, markup, health };
  }, [prodPrice, prodCostPrice]);

  // Pricing Advisor Message based on current Niche and calculations
  const pricingAdvisor = useMemo(() => {
    const { margin, health } = pricingCalculations;
    if (margin === 0 && parsePortugueseNumber(prodPrice) === 0) {
      return {
        badge: "Aguardando Valores",
        color: "bg-slate-800 text-slate-400 border-slate-700",
        message: "Digite o preço de custo e de venda para receber conselhos inteligentes de precificação."
      };
    }

    const isBeauty = ["salao_beleza", "barbearia", "manicure"].includes(selectedNiche);
    const isFood = ["sushi", "doces", "salgados", "pensao", "restaurante", "padaria"].includes(selectedNiche);
    
    if (isService) {
      if (margin >= 70) {
        return {
          badge: "Margem Fantástica 💎",
          color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
          message: "Excelente precificação! Serviços costumam carregar baixíssimo custo de matéria-prima direta, garantindo ótima rentabilidade."
        };
      } else {
        return {
          badge: "Margem Melhorável ⚠️",
          color: "bg-amber-500/10 text-amber-400 border-amber-500/30",
          message: "Considere elevar um pouco o valor do serviço ou otimizar seu tempo. O ideal para serviços é manter margens acima de 65%."
        };
      }
    }

    if (health === "warning") {
      return {
        badge: "Alerta Vermelho: Prejuízo ou Margem Extrema 🚨",
        color: "bg-red-500/10 text-red-400 border-red-500/30",
        message: "Cuidado! Sua margem está abaixo de 15%. Você corre risco de pagar para trabalhar após custos invisíveis (taxas de cartão, frete, luz)."
      };
    } else if (health === "low") {
      return {
        badge: "Margem Apertada ⚠️",
        color: "bg-amber-500/10 text-amber-400 border-amber-500/30",
        message: `Sua margem (${margin.toFixed(0)}%) está um pouco abaixo da média para o nicho de ${selectedNiche.replace("_", " ")}. Tente negociar com fornecedores.`
      };
    } else if (health === "good") {
      return {
        badge: "Preço Saudável e Justo! ✅",
        color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
        message: `Parabéns! Sua margem está na faixa ideal (${margin.toFixed(0)}%) para comércio varejista, protegendo seu lucro e mantendo você competitivo.`
      };
    } else {
      return {
        badge: "Excelente Lucratividade 🚀",
        color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
        message: `Excelente margem de ${margin.toFixed(0)}%! Muito acima do padrão mínimo do mercado. Ideal para reinvestir no crescimento do seu negócio.`
      };
    }
  }, [pricingCalculations, selectedNiche, isService, prodPrice]);

  // Generate random unique barcode
  const handleGenerateBarcode = () => {
    const randomCode = "789" + Math.floor(1000000000 + Math.random() * 9000000000).toString();
    setProdBarcode(randomCode);
    showNotification("Código de barras EAN gerado com sucesso! 🏷️", "success");
  };

  // Generate Clothing SKU (ex: ROUP-AZU-M-819)
  const handleGenerateClothingSKU = () => {
    const cleanCat = (prodCategory || "ROUP").substring(0, 4).toUpperCase().replace(/[^A-Z]/g, "R");
    const cleanColor = (prodColor || "COR").substring(0, 3).toUpperCase().replace(/[^A-Z]/g, "C");
    const cleanSize = (prodSize || "U").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const randNum = Math.floor(100 + Math.random() * 900);
    const generatedSKU = `${cleanCat}-${cleanColor}-${cleanSize}-${randNum}`;
    setProdBarcode(generatedSKU);
    showNotification(`SKU de vestuário gerado: ${generatedSKU} 🏷️👗`, "success");
  };

  // Quick Markup pricing calculation
  const handleApplyMarkup = (markupPercent: number) => {
    const cost = parsePortugueseNumber(prodCostPrice);
    if (cost <= 0) {
      showNotification("Preencha o Preço de Custo primeiro para calcular o markup!", "warning");
      return;
    }
    const calculatedSale = cost * (1 + markupPercent / 100);
    setProdPrice(calculatedSale.toFixed(2).replace(".", ","));
    showNotification(`Preço de venda ajustado com +${markupPercent}% de markup: R$ ${calculatedSale.toFixed(2).replace(".", ",")} 💰`, "success");
  };

  // Toggle size in multi-size grid mode
  const handleToggleGridSize = (sz: string) => {
    if (gridSelectedSizes.includes(sz)) {
      setGridSelectedSizes(gridSelectedSizes.filter(s => s !== sz));
    } else {
      setGridSelectedSizes([...gridSelectedSizes, sz]);
    }
  };

  // Fast inline category creation
  const handleCreateInlineCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inlineCategoryName.trim();
    if (!clean) {
      showNotification("Digite o nome da categoria!", "warning");
      return;
    }
    if (!customCategories.some(c => c.toLowerCase() === clean.toLowerCase())) {
      setCustomCategories([...customCategories, clean]);
    }
    setProdCategory(clean);
    setInlineCategoryName("");
    setInlineCategoryModalOpen(false);
    showNotification(`Categoria "${clean}" criada e selecionada! 🏷️✨`, "success");
  };

  // Quick Product Autofill from Mercado Section (Café da Manhã, Laticínios, Açougue, Grãos, etc.)
  const handleSelectQuickProduct = (
    item: { name: string; unit: string; suggestedPrice?: string; suggestedCost?: string },
    section: MercadoSectionDef
  ) => {
    setProdName(item.name);
    setProdUnit(item.unit || "un");
    setProdSection(section.name);
    setProdCategory(section.suggestedCategory || "Alimentos & Mercearia");
    if (item.suggestedPrice) {
      setProdPrice(item.suggestedPrice);
    }
    if (item.suggestedCost) {
      setProdCostPrice(item.suggestedCost);
    }
    if (!prodBarcode) {
      const randomCode = "789" + Math.floor(1000000000 + Math.random() * 9000000000).toString();
      setProdBarcode(randomCode);
    }
    showNotification(`Item "${item.name}" carregado da sessão ${section.name}! 🛒 Altere valores se desejar e salve.`, "success");
  };

  // Submit Product/Service registration
  const handleRegisterProduct = (e: React.FormEvent) => {
    e.preventDefault();

    if (!prodName.trim()) {
      showNotification("Por favor, digite o nome do produto ou serviço!", "error");
      return;
    }

    const priceParsed = parsePortugueseNumber(prodPrice);
    if (priceParsed < 0) {
      showNotification("O preço de venda não pode ser negativo!", "error");
      return;
    }

    const costParsed = prodCostPrice ? parsePortugueseNumber(prodCostPrice) : 0;
    const stockParsed = isService ? 999999 : (prodInitialStock ? parseInt(prodInitialStock, 10) : 0);
    const minParsed = prodMinStock ? parseInt(prodMinStock, 10) : undefined;

    // MULTI-SIZE GRID GENERATOR MODE (Cadastrar Grade de Vários Tamanhos)
    if (!editingProductId && isGridMode && gridSelectedSizes.length > 0) {
      const baseName = prodName.trim();
      const nextStock = { ...productStockData };
      const createdProds: CustomProduct[] = [];

      gridSelectedSizes.forEach((sz, idx) => {
        const itemProdId = "cp_" + Date.now() + "_" + Math.floor(Math.random() * 1000) + "_" + idx;
        const itemBarcode = prodBarcode.trim()
          ? `${prodBarcode.trim()}-${sz}`
          : ("789" + Math.floor(1000000000 + Math.random() * 9000000000).toString());

        const itemProduct: CustomProduct = {
          id: itemProdId,
          name: `${baseName} - Tam ${sz}`,
          price: priceParsed,
          niche: selectedNiche,
          category: prodCategory || "Vestuário & Roupas",
          barcode: itemBarcode,
          quickCode: undefined,
          unit: prodUnit.trim() || "un",
          size: sz,
          color: prodColor.trim() || undefined,
          description: prodDescription.trim() || undefined,
          validity: prodValidity.trim() || undefined,
          imageUrl: prodImageUrl.trim() || selectedEmoji,
          isService: isService,
          brand: prodBrand.trim() || undefined,
          gender: prodGender || undefined,
          material: prodMaterial.trim() || undefined,
          location: prodLocation.trim() || undefined,
          section: prodSection.trim() || undefined
        };

        createdProds.push(itemProduct);
        nextStock[itemProdId] = {
          costPrice: costParsed,
          stockQty: isNaN(stockParsed) ? 0 : stockParsed,
          minStockAlert: minParsed,
          salesCount: 0
        };
      });

      const nextProds = [...customProducts, ...createdProds];
      onSaveCatalog(nextProds, nextStock);
      try {
        setScopedItem("pdv_custom_products", JSON.stringify(nextProds), userId);
        setScopedItem("pdv_product_stock_data", JSON.stringify(nextStock), userId);
      } catch (err) {
        console.warn("Erro ao salvar grade de produtos:", err);
      }

      showNotification(`Grade de roupas criada com sucesso! ${gridSelectedSizes.length} variações cadastradas (${gridSelectedSizes.join(", ")}) 👕✨`, "success");
      handleResetForm();
      setActiveTab("lista");
      return;
    }

    // SINGLE PRODUCT REGISTRATION
    // If user filled barcode with 1 to 4 digits and left quickCode empty, use it as quickCode
    let finalQuickCode = prodQuickCode.trim();
    let finalBarcode = prodBarcode.trim();
    if (!finalQuickCode && finalBarcode && finalBarcode.length <= 4 && /^\d+$/.test(finalBarcode)) {
      finalQuickCode = finalBarcode;
    }

    // Create the product
    const newProdId = editingProductId || "cp_" + Date.now() + "_" + Math.floor(Math.random() * 100);
    
    const newProd: CustomProduct = {
      id: newProdId,
      name: prodName.trim(),
      price: priceParsed,
      niche: selectedNiche,
      category: prodCategory || "Outros",
      barcode: finalBarcode || undefined,
      quickCode: finalQuickCode || undefined,
      unit: prodUnit.trim() || undefined,
      size: prodSize.trim() || undefined,
      color: prodColor.trim() || undefined,
      description: prodDescription.trim() || undefined,
      validity: prodValidity.trim() || undefined,
      imageUrl: prodImageUrl.trim() || selectedEmoji,
      isService: isService,
      durationMinutes: isService ? (parseInt(prodDurationMinutes, 10) || 60) : undefined,
      brand: prodBrand.trim() || undefined,
      gender: prodGender || undefined,
      material: prodMaterial.trim() || undefined,
      location: prodLocation.trim() || undefined,
      section: prodSection.trim() || undefined
    };

    let nextProds: CustomProduct[];
    if (editingProductId) {
      nextProds = customProducts.map(p => p.id === editingProductId ? newProd : p);
    } else {
      nextProds = [...customProducts, newProd];
    }

    const nextStock = {
      ...productStockData,
      [newProdId]: {
        costPrice: costParsed,
        stockQty: isNaN(stockParsed) ? 0 : stockParsed,
        minStockAlert: minParsed,
        salesCount: productStockData[newProdId]?.salesCount || 0
      }
    };

    onSaveCatalog(nextProds, nextStock);
    try {
      setScopedItem("pdv_custom_products", JSON.stringify(nextProds), userId);
      setScopedItem("pdv_product_stock_data", JSON.stringify(nextStock), userId);
    } catch (err) {
      console.warn("Erro ao salvar produto no localStorage:", err);
    }
    
    showNotification(
      `"${newProd.name.toUpperCase()}" ${editingProductId ? "atualizado" : "cadastrado"} com sucesso! 🛍️`,
      "success"
    );

    // Reset Form
    handleResetForm();
    setActiveTab("lista");
  };

  const handleResetForm = () => {
    removePersistedKey("pdv_reg_product_draft_v1");
    setProdName("");
    setProdPrice("");
    setProdCostPrice("");
    setProdInitialStock("");
    setProdMinStock("");
    setProdBarcode("");
    setProdQuickCode("");
    setProdUnit("un");
    setProdSize("");
    setProdColor("");
    setProdDescription("");
    setProdBrand("");
    setProdValidity("");
    setProdGender("");
    setProdMaterial("");
    setProdLocation("");
    setProdSection("");
    setProdImageUrl("");
    setSelectedEmoji("🛍️");
    setIsService(false);
    setProdDurationMinutes("60");
    setIsGridMode(false);
    setGridSelectedSizes([]);
    setEditingProductId(null);
    if (suggestedCategories.length > 0) {
      setProdCategory(suggestedCategories[0]);
    }
  };

  // Delete single product (uses in-app modal instead of blocked window.confirm)
  const handleDelete = (id: string, name: string) => {
    setPendingConfirmAction({
      title: "Excluir Produto do Catálogo",
      message: `Tem certeza que deseja excluir "${name}" do seu estoque e catálogo?`,
      confirmLabel: "Sim, Excluir",
      onConfirm: () => {
        const nextProds = customProducts.filter(p => p.id !== id);
        const nextStock = { ...productStockData };
        delete nextStock[id];

        onSaveCatalog(nextProds, nextStock);
        try {
          setScopedItem("pdv_custom_products", JSON.stringify(nextProds), userId);
          setScopedItem("pdv_product_stock_data", JSON.stringify(nextStock), userId);
        } catch (err) {
          console.warn("Erro ao salvar após exclusão:", err);
        }
        setSelectedIdsToDelete(prev => prev.filter(x => x !== id));
        showNotification(`"${name}" foi removido do catálogo e estoque. 🗑️`, "info");
      }
    });
  };

  const handleBulkDeleteSelected = () => {
    if (selectedIdsToDelete.length === 0) return;
    const idSet = new Set(selectedIdsToDelete);
    setPendingConfirmAction({
      title: `Excluir ${selectedIdsToDelete.length} Item(ns)`,
      message: `Confirma a exclusão definitiva de ${selectedIdsToDelete.length} produto(s) selecionado(s) deste estoque?`,
      confirmLabel: `Excluir ${selectedIdsToDelete.length} Itens`,
      onConfirm: () => {
        const nextProds = customProducts.filter(p => !idSet.has(p.id));
        const nextStock = { ...productStockData };
        selectedIdsToDelete.forEach(id => delete nextStock[id]);
        onSaveCatalog(nextProds, nextStock);
        try {
          setScopedItem("pdv_custom_products", JSON.stringify(nextProds), userId);
          setScopedItem("pdv_product_stock_data", JSON.stringify(nextStock), userId);
        } catch {}
        showNotification(`${selectedIdsToDelete.length} produto(s) excluído(s) com sucesso! 🗑️✅`, "success");
        setSelectedIdsToDelete([]);
        setSelectionMode(false);
      }
    });
  };

  const handleClearAllNicheProducts = () => {
    const nicheProds = customProducts.filter(p => p.niche === selectedNiche);
    if (nicheProds.length === 0) return;
    const nicheIdSet = new Set(nicheProds.map(p => p.id));
    setPendingConfirmAction({
      title: "Zerar Lista de Produtos Deste Segmento",
      message: `Isso vai excluir todos os ${nicheProds.length} produto(s) cadastrados em "${selectedNiche.replace("_", " ").toUpperCase()}" para você começar o estoque do zero. Deseja continuar?`,
      confirmLabel: `Excluir Todos (${nicheProds.length})`,
      onConfirm: () => {
        const nextProds = customProducts.filter(p => !nicheIdSet.has(p.id));
        const nextStock = { ...productStockData };
        nicheProds.forEach(p => delete nextStock[p.id]);
        onSaveCatalog(nextProds, nextStock);
        try {
          setScopedItem("pdv_custom_products", JSON.stringify(nextProds), userId);
          setScopedItem("pdv_product_stock_data", JSON.stringify(nextStock), userId);
        } catch {}
        setSelectedIdsToDelete([]);
        setSelectionMode(false);
        showNotification(`Catálogo zerado! Todos os ${nicheProds.length} itens foram removidos. 🧹✅`, "success");
      }
    });
  };

  // Click on Edit item
  const handleStartEdit = (product: CustomProduct) => {
    setEditingProductId(product.id);
    setProdName(product.name);
    setProdCategory(product.category || "");
    setProdPrice(product.price.toString().replace(".", ","));
    setProdBarcode(product.barcode || "");
    setProdQuickCode(product.quickCode || "");
    setProdUnit(product.unit || "un");
    setProdSize(product.size || "");
    setProdColor(product.color || "");
    setProdDescription(product.description || "");
    setProdBrand(product.brand || "");
    setProdValidity(product.validity || "");
    setProdGender(product.gender || "");
    setProdMaterial(product.material || "");
    setProdLocation(product.location || "");
    setProdSection(product.section || "");
    setProdImageUrl(product.imageUrl || "");
    setIsService(!!product.isService);
    setProdDurationMinutes(product.durationMinutes ? String(product.durationMinutes) : "60");
    setIsGridMode(false);
    setGridSelectedSizes([]);
    
    if (DEFAULT_EMOJIS.includes(product.imageUrl || "")) {
      setSelectedEmoji(product.imageUrl || "🛍️");
    }

    const stock = productStockData[product.id];
    if (stock) {
      setProdCostPrice(stock.costPrice !== undefined ? stock.costPrice.toString().replace(".", ",") : "");
      setProdInitialStock(stock.stockQty.toString());
      setProdMinStock(stock.minStockAlert !== undefined ? stock.minStockAlert.toString() : "");
    } else {
      setProdCostPrice("");
      setProdInitialStock("");
      setProdMinStock("");
    }

    setActiveTab("novo");
  };

  // Duplicate product (especially useful for clothing variations)
  const handleDuplicateProduct = (product: CustomProduct) => {
    setEditingProductId(null);
    setProdName(`${product.name} (Cópia)`);
    setProdCategory(product.category || "");
    setProdPrice(product.price.toString().replace(".", ","));
    setProdBarcode(""); // Leave empty so operator can scan or generate a new code
    setProdQuickCode("");
    setProdUnit(product.unit || "un");
    setProdSize(product.size || "");
    setProdColor(product.color || "");
    setProdDescription(product.description || "");
    setProdBrand(product.brand || "");
    setProdValidity(product.validity || "");
    setProdGender(product.gender || "");
    setProdMaterial(product.material || "");
    setProdLocation(product.location || "");
    setProdSection(product.section || "");
    setProdImageUrl(product.imageUrl || "");
    setIsService(!!product.isService);
    setIsGridMode(false);
    setGridSelectedSizes([]);

    const stock = productStockData[product.id];
    if (stock) {
      setProdCostPrice(stock.costPrice !== undefined ? stock.costPrice.toString().replace(".", ",") : "");
      setProdInitialStock(stock.stockQty.toString());
      setProdMinStock(stock.minStockAlert !== undefined ? stock.minStockAlert.toString() : "");
    } else {
      setProdCostPrice("");
      setProdInitialStock("");
      setProdMinStock("");
    }

    setActiveTab("novo");
    showNotification(`Produto copiado para o formulário! Altere tamanho, cor ou código e salve. 📋✨`, "info");
  };

  // Quick Stock adjustments
  const handleQuickStockAdjustment = (productId: string, amount: number) => {
    const currentStock = productStockData[productId]?.stockQty || 0;
    const nextQty = Math.max(0, currentStock + amount);
    
    const nextStock = {
      ...productStockData,
      [productId]: {
        ...productStockData[productId],
        stockQty: nextQty
      }
    };
    
    onSaveCatalog(customProducts, nextStock);
    showNotification("Estoque atualizado com sucesso! 📦", "success");
  };

  // Distinct categories from existing customProducts
  const existingCategories = useMemo(() => {
    const cats = new Set<string>();
    customProducts.forEach(p => {
      if (p.category) cats.add(p.category);
    });
    return Array.from(cats);
  }, [customProducts]);

  // Distinct sizes from existing customProducts
  const existingSizes = useMemo(() => {
    const sizes = new Set<string>();
    customProducts.forEach(p => {
      if (p.size) sizes.add(p.size);
    });
    return Array.from(sizes).sort();
  }, [customProducts]);

  // Distinct colors from existing customProducts
  const existingColors = useMemo(() => {
    const colors = new Set<string>();
    customProducts.forEach(p => {
      if (p.color) colors.add(p.color);
    });
    return Array.from(colors).sort();
  }, [customProducts]);

  // Distinct market sections from existing customProducts
  const existingSections = useMemo(() => {
    const sects = new Set<string>();
    customProducts.forEach(p => {
      if (p.section) sects.add(p.section);
    });
    return Array.from(sects).sort();
  }, [customProducts]);

  // Filtered list of products
  const filteredProducts = useMemo(() => {
    return customProducts.filter(product => {
      // 1. Search term match
      const query = searchTerm.toLowerCase().trim();
      const nameMatch = product.name.toLowerCase().includes(query);
      const barcodeMatch = product.barcode?.toLowerCase().includes(query);
      const quickCodeMatch = product.quickCode?.toLowerCase().includes(query) || (product.quickCode && product.quickCode.padStart(4, "0") === query.padStart(4, "0"));
      const categoryMatch = product.category?.toLowerCase().includes(query);
      const brandMatch = product.brand?.toLowerCase().includes(query);
      const colorMatch = product.color?.toLowerCase().includes(query);
      const sizeMatch = product.size?.toLowerCase().includes(query);
      const sectionMatch = product.section?.toLowerCase().includes(query);
      const searchOk = !query || nameMatch || barcodeMatch || quickCodeMatch || categoryMatch || brandMatch || colorMatch || sizeMatch || sectionMatch;

      // 2. Niche match
      const nicheOk = product.niche === selectedNiche;

      // 3. Category Filter
      const categoryOk = categoryFilter === "all" || product.category === categoryFilter;

      // 3B. Section / Departamento Filter
      const sectionOk = filterSection === "all" || product.section === filterSection;

      // 3C. Size Filter
      const sizeOk = filterSize === "all" || product.size === filterSize;

      // 3D. Color Filter
      const colOk = filterColor === "all" || product.color?.toLowerCase().includes(filterColor.toLowerCase());

      // 4. Product / Service Filter
      const typeOk =
        typeFilter === "all" ||
        (typeFilter === "service" && product.isService) ||
        (typeFilter === "product" && !product.isService);

      // 5. Stock warning filter
      const stockInfo = productStockData[product.id];
      let stockOk = true;
      if (stockFilter === "low") {
        stockOk = !product.isService && stockInfo && stockInfo.minStockAlert !== undefined && stockInfo.stockQty <= stockInfo.minStockAlert && stockInfo.stockQty > 0;
      } else if (stockFilter === "out") {
        stockOk = !product.isService && stockInfo && stockInfo.stockQty <= 0;
      }

      return searchOk && nicheOk && categoryOk && sectionOk && sizeOk && colOk && typeOk && stockOk;
    });
  }, [customProducts, searchTerm, selectedNiche, categoryFilter, filterSection, filterSize, filterColor, typeFilter, stockFilter, productStockData]);

  // Dynamic statistics
  const stats = useMemo(() => {
    const nicheProds = customProducts.filter(p => p.niche === selectedNiche);
    const totalItems = nicheProds.length;
    const productsCount = nicheProds.filter(p => !p.isService).length;
    const servicesCount = nicheProds.filter(p => p.isService).length;
    
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let totalStockValue = 0;

    nicheProds.forEach(p => {
      const stock = productStockData[p.id];
      if (stock && !p.isService) {
        if (stock.stockQty <= 0) {
          outOfStockCount++;
        } else if (stock.minStockAlert !== undefined && stock.stockQty <= stock.minStockAlert) {
          lowStockCount++;
        }
        totalStockValue += (stock.stockQty * p.price);
      }
    });

    return { totalItems, productsCount, servicesCount, lowStockCount, outOfStockCount, totalStockValue };
  }, [customProducts, selectedNiche, productStockData]);

  // Active selected Mercado section object
  const activeMercadoSection = useMemo(() => {
    if (!prodSection) return null;
    return MERCADO_SECTIONS.find(s => s.name.toLowerCase() === prodSection.toLowerCase() || s.id === prodSection) || null;
  }, [prodSection]);

  return (
    <div className="bg-slate-900 border border-white/5 rounded-3xl p-5 sm:p-6 space-y-6">
      
      {/* HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div>
          <span className="text-[10px] font-black text-sky-400 uppercase tracking-widest flex items-center gap-1.5">
            <PackagePlus className="w-4 h-4 text-sky-400 animate-pulse" />
            Catálogo Comercial do Estabelecimento
          </span>
          <h3 className="text-lg font-black text-white uppercase mt-1 tracking-tight">
            Cadastro de Produtos e Serviços 🛍️
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Gerencie o cardápio, produtos físicos ou serviços oferecidos na sua Frente de Caixa (PDV). Defina preços de custo, de venda e controle de estoque inteligente.
          </p>

          {/* TENANT & COMPANY ISOLATION BADGE */}
          <div className="flex flex-wrap items-center gap-2 mt-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg text-[10.5px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Empresa: <strong>{userEmail || storeName || "Minha Empresa"}</strong></span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-300 rounded-lg text-[10.5px] font-bold">
              <span>Segmento: <strong>{selectedNiche.toUpperCase().replace("_", " ")}</strong></span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-purple-500/10 border border-purple-500/20 text-purple-300 rounded-lg text-[10px] font-medium">
              <span>🔒 Banco de dados 100% exclusivo e isolado (LGPD)</span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-sky-500/15 border border-sky-400/30 text-sky-300 rounded-lg text-[10px] font-black">
              <Pin className="w-3 h-3" />
              <span>Tela &amp; Rascunho Fixados</span>
            </div>
            <button
              type="button"
              onClick={handleOpenRefNotesModal}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/40 text-indigo-200 rounded-lg text-[10.5px] font-black cursor-pointer touch-manipulation"
            >
              <StickyNote className="w-3.5 h-3.5 text-amber-300" />
              <span>Notas &amp; Fotos ({pinnedRefPhotos.length})</span>
            </button>
          </div>
        </div>

        {/* TAB CONTROLLERS */}
        <div className="flex gap-1.5 bg-slate-950 p-1 rounded-xl border border-white/5 shrink-0 self-start">
          <button
            onClick={() => {
              setActiveTab("lista");
              handleResetForm();
            }}
            className={`px-4 py-2 rounded-lg font-bold text-[10px] uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === "lista"
                ? "bg-sky-600 text-white shadow-lg shadow-sky-500/15"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            📋 Todos os Cadastros ({stats.totalItems})
          </button>
          <button
            onClick={() => setActiveTab("novo")}
            className={`px-4 py-2 rounded-lg font-bold text-[10px] uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === "novo"
                ? "bg-sky-600 text-white shadow-lg shadow-sky-500/15"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            ➕ {editingProductId ? "📝 Editar Item" : "✨ Novo Cadastro"}
          </button>
          <button
            onClick={() => {
              setActiveTab("categorias");
              setEditingCategoryName(null);
            }}
            className={`px-4 py-2 rounded-lg font-bold text-[10px] uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === "categorias"
                ? "bg-sky-600 text-white shadow-lg shadow-sky-500/15"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            🏷️ Categorias ({customCategories.length})
          </button>
          <button
            onClick={() => {
              setActiveTab("seguranca_backup");
              setEditingCategoryName(null);
            }}
            className={`px-4 py-2 rounded-lg font-bold text-[10px] uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === "seguranca_backup"
                ? "bg-emerald-600 text-white shadow-lg shadow-emerald-500/20"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            🛡️ Blindagem & Backup
          </button>
        </div>
      </div>

      {/* PURGE FOREIGN PRODUCTS BANNER IF LEAK DETECTED */}
      {foreignProductsCount > 0 && onPurgeForeignProducts && !dismissedIsolationNiches[selectedNiche] && (
        <div className="bg-amber-950/40 border border-amber-500/40 rounded-2xl p-4 text-amber-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xl relative">
          <div className="flex items-start gap-3 pr-8 md:pr-0">
            <div className="p-2.5 bg-amber-500/20 border border-amber-500/30 rounded-xl text-amber-400 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                  Aviso de Isolamento de Empresa ({foreignProductsCount} itens de outro segmento detectados)
                </span>
                <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-bold">
                  Segurança LGPD
                </span>
              </div>
              <p className="text-xs text-amber-200/90 mt-1 leading-relaxed">
                Foram identificados {foreignProductsCount} produtos pertencentes a outro segmento ({foreignProductsSampleNames?.join(", ") || "outros ramos"}) no estoque desta empresa ({selectedNiche.replace("_", " ").toUpperCase()}). Se quiser mantê-los, clique em Manter e Fechar.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDismissIsolationBanner}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-amber-100 border border-amber-500/30 font-black text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center gap-2"
            >
              <X className="w-4 h-4" />
              Manter e Fechar
            </button>
            <button
              type="button"
              onClick={onPurgeForeignProducts}
              className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-lg cursor-pointer flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Remover e Isolar Estoque
            </button>
          </div>
          <button
            type="button"
            onClick={handleDismissIsolationBanner}
            aria-label="Fechar aviso de isolamento"
            title="Fechar aviso"
            className="md:hidden absolute top-3 right-3 p-1.5 rounded-lg bg-slate-900/80 text-amber-200 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* QUICK BENTO STATS */}
      {activeTab === "lista" && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-slate-950 border border-white/5 p-4 rounded-2xl flex flex-col justify-between">
            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Total Cadastrados</span>
            <p className="text-2xl font-black text-white mt-1.5">{stats.totalItems}</p>
            <span className="text-[9px] text-slate-400 mt-1">📦 {stats.productsCount} Produtos | ⚡ {stats.servicesCount} Serviços</span>
          </div>

          <div className="bg-slate-950 border border-white/5 p-4 rounded-2xl flex flex-col justify-between">
            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Estoque Crítico / Baixo</span>
            <p className="text-2xl font-black text-amber-400 mt-1.5">{stats.lowStockCount}</p>
            <span className="text-[9px] text-amber-500/80 mt-1">⚠️ Abaixo do limite de segurança</span>
          </div>

          <div className="bg-slate-950 border border-white/5 p-4 rounded-2xl flex flex-col justify-between">
            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Estoque Esgotado</span>
            <p className="text-2xl font-black text-red-400 mt-1.5">{stats.outOfStockCount}</p>
            <span className="text-[9px] text-red-500/80 mt-1">🚨 Necessita reposição imediata</span>
          </div>

          <div className="bg-slate-950 border border-white/5 p-4 rounded-2xl flex flex-col justify-between">
            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Valor Total Estocado</span>
            <p className="text-2xl font-black text-emerald-400 mt-1.5">{formatCurrency(stats.totalStockValue)}</p>
            <span className="text-[9px] text-emerald-500/80 mt-1">💰 Preço de venda acumulado</span>
          </div>
        </div>
      )}

      {/* VIEW A: LIST & FILTER TAB */}
      {activeTab === "lista" && (
        <div className="space-y-4">
          
          {/* SEARCH & FILTERS CONTROLLERS BAR */}
          <div className="bg-slate-950 border border-white/5 p-4 rounded-2xl flex flex-col lg:flex-row gap-3.5">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="text"
                placeholder="Buscar por nome do item, código de barras ou categoria..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-900 border border-white/10 hover:border-white/20 focus:border-sky-500/50 rounded-xl pl-9 pr-4 py-2.5 text-xs text-white placeholder-slate-500 transition-all outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {/* Type selector */}
              <div className="flex bg-slate-900 border border-white/10 rounded-xl p-0.5">
                <button
                  type="button"
                  onClick={() => setTypeFilter("all")}
                  className={`px-3 py-1.5 rounded-lg font-bold text-[10px] uppercase transition-all cursor-pointer ${
                    typeFilter === "all" ? "bg-sky-600 text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter("product")}
                  className={`px-3 py-1.5 rounded-lg font-bold text-[10px] uppercase transition-all cursor-pointer ${
                    typeFilter === "product" ? "bg-sky-600 text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Produtos
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter("service")}
                  className={`px-3 py-1.5 rounded-lg font-bold text-[10px] uppercase transition-all cursor-pointer ${
                    typeFilter === "service" ? "bg-sky-600 text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Serviços
                </button>
              </div>

              {/* Section / Departamento Dropdown Filter */}
              <select
                value={filterSection}
                onChange={(e) => setFilterSection(e.target.value)}
                className="bg-slate-900 border border-white/10 hover:border-white/20 text-xs text-white rounded-xl px-3 py-2 cursor-pointer outline-none focus:border-amber-500/50"
              >
                <option value="all">🏛️ Todas as Sessões</option>
                {MERCADO_SECTIONS.map(s => (
                  <option key={s.id} value={s.name}>{s.icon} {s.name}</option>
                ))}
                {existingSections.filter(s => !MERCADO_SECTIONS.some(ms => ms.name === s)).map(s => (
                  <option key={s} value={s}>🏷️ {s}</option>
                ))}
              </select>

              {/* Category Dropdown Filter */}
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-slate-900 border border-white/10 hover:border-white/20 text-xs text-white rounded-xl px-3 py-2 cursor-pointer outline-none focus:border-sky-500/50"
              >
                <option value="all">📁 Todas Categorias</option>
                {suggestedCategories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
                {existingCategories.filter(cat => !suggestedCategories.includes(cat)).map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>

              {/* Size Filter Dropdown */}
              {existingSizes.length > 0 && (
                <select
                  value={filterSize}
                  onChange={(e) => setFilterSize(e.target.value)}
                  className="bg-slate-900 border border-white/10 hover:border-white/20 text-xs text-white rounded-xl px-3 py-2 cursor-pointer outline-none focus:border-sky-500/50"
                >
                  <option value="all">👕 Todos os Tamanhos</option>
                  {existingSizes.map(sz => (
                    <option key={sz} value={sz}>Tam: {sz}</option>
                  ))}
                </select>
              )}

              {/* Color Filter Dropdown */}
              {existingColors.length > 0 && (
                <select
                  value={filterColor}
                  onChange={(e) => setFilterColor(e.target.value)}
                  className="bg-slate-900 border border-white/10 hover:border-white/20 text-xs text-white rounded-xl px-3 py-2 cursor-pointer outline-none focus:border-sky-500/50"
                >
                  <option value="all">🎨 Todas as Cores</option>
                  {existingColors.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              )}

              {/* Stock dropdown warning selector */}
              <select
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value)}
                className="bg-slate-900 border border-white/10 hover:border-white/20 text-xs text-white rounded-xl px-3 py-2 cursor-pointer outline-none focus:border-sky-500/50"
              >
                <option value="all">📦 Todos os Estoques</option>
                <option value="low">⚠️ Estoque Baixo / Crítico</option>
                <option value="out">🚨 Esgotado / Sem Estoque</option>
              </select>
            </div>
          </div>

          {/* BULK DELETE & CLEAR BAR (VISIBLE ON ALL SCREENS) */}
          {stats.totalItems > 0 && (
            <div className="bg-slate-950 border border-white/10 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectionMode(prev => !prev);
                    setSelectedIdsToDelete([]);
                  }}
                  className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all flex items-center gap-1.5 ${
                    selectionMode
                      ? "bg-sky-600 text-white"
                      : "bg-slate-900 hover:bg-slate-800 text-slate-200 border border-white/10"
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>{selectionMode ? "Cancelar Seleção" : "Selecionar Vários para Excluir"}</span>
                </button>
                {selectionMode && filteredProducts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedIdsToDelete.length === filteredProducts.length) {
                        setSelectedIdsToDelete([]);
                      } else {
                        setSelectedIdsToDelete(filteredProducts.map(p => p.id));
                      }
                    }}
                    className="px-3 py-2 rounded-xl text-[10px] font-bold uppercase bg-slate-900 hover:bg-slate-800 text-sky-300 border border-sky-500/30 cursor-pointer"
                  >
                    {selectedIdsToDelete.length === filteredProducts.length ? "Desmarcar Todos" : `Marcar Todos (${filteredProducts.length})`}
                  </button>
                )}
                {selectionMode && selectedIdsToDelete.length > 0 && (
                  <button
                    type="button"
                    onClick={handleBulkDeleteSelected}
                    className="px-3.5 py-2 rounded-xl text-[10px] font-black uppercase bg-rose-600 hover:bg-rose-500 text-white cursor-pointer flex items-center gap-1.5 shadow-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Excluir Marcados ({selectedIdsToDelete.length})</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={handleClearAllNicheProducts}
                className="px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider bg-rose-500/15 hover:bg-rose-500 hover:text-white text-rose-300 border border-rose-500/30 cursor-pointer transition-all flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Zerar Toda a Lista ({stats.totalItems})</span>
              </button>
            </div>
          )}

          {/* DATATABLE / MOBILE CARDS OF CADASTROS */}
          <div className="bg-slate-950 border border-white/5 rounded-2xl overflow-hidden shadow-2xl">
            {filteredProducts.length === 0 ? (
              <div className="p-12 text-center space-y-4">
                <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">
                  Nenhum produto ou serviço localizado com os filtros selecionados.
                </p>
                <button
                  onClick={() => {
                    setSearchTerm("");
                    setCategoryFilter("all");
                    setFilterSection("all");
                    setFilterSize("all");
                    setFilterColor("all");
                    setTypeFilter("all");
                    setStockFilter("all");
                  }}
                  className="px-4 py-2 bg-slate-900 border border-white/10 hover:border-white/20 text-sky-400 hover:text-sky-300 font-extrabold text-[10px] uppercase tracking-wider rounded-xl transition-all cursor-pointer"
                >
                  Zerar Filtros e Mostrar Tudo
                </button>
              </div>
            ) : (
              <>
              {/* MOBILE CARDS VIEW (Actions & Delete 100% visible without horizontal scroll) */}
              <div className="md:hidden divide-y divide-white/10">
                {filteredProducts.map((product) => {
                  const stockInfo = productStockData[product.id];
                  const isChecked = selectedIdsToDelete.includes(product.id);
                  return (
                    <div key={`mob_${product.id}`} className="p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {selectionMode && (
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                setSelectedIdsToDelete(prev =>
                                  prev.includes(product.id) ? prev.filter(x => x !== product.id) : [...prev, product.id]
                                )
                              }
                              className="w-5 h-5 accent-rose-500 shrink-0"
                            />
                          )}
                          {product.imageUrl && (product.imageUrl.startsWith("data:image") || product.imageUrl.startsWith("http")) ? (
                            <img src={product.imageUrl} alt={product.name} className="w-11 h-11 rounded-xl object-cover border border-white/10 shrink-0" />
                          ) : (
                            <div className="w-11 h-11 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center text-xl shrink-0">
                              {product.imageUrl || "🛍️"}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-black text-white text-xs uppercase truncate">{product.name}</p>
                            <p className="text-[10px] text-slate-400">
                              {product.category || "Outros"} {product.size ? `• Tam ${product.size}` : ""}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="font-mono font-black text-emerald-400 text-xs">{formatCurrency(product.price)}</span>
                              {!product.isService && (
                                <span className="text-[10px] font-mono text-slate-300 bg-slate-900 px-1.5 py-0.5 rounded">
                                  Estoque: {stockInfo?.stockQty ?? 0} un
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(product.id, product.name)}
                          className="p-2.5 bg-rose-500/15 hover:bg-rose-500 text-rose-300 hover:text-white rounded-xl cursor-pointer shrink-0 active:scale-95"
                          title="Excluir Cadastro"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(product)}
                          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-sky-400 rounded-lg text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateProduct(product)}
                          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-emerald-400 rounded-lg text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" /> Duplicar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* DESKTOP TABLE VIEW */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/5 bg-slate-900/60 text-[9.5px] font-black uppercase text-slate-400 tracking-wider">
                      {selectionMode && <th className="py-3.5 px-3 w-8">Sel.</th>}
                      <th className="py-3.5 px-4 w-12">Ícone</th>
                      <th className="py-3.5 px-4">Nome do Cadastro</th>
                      <th className="py-3.5 px-4">Sessão / Categoria</th>
                      <th className="py-3.5 px-4 text-right">Preço de Custo</th>
                      <th className="py-3.5 px-4 text-right">Preço de Venda</th>
                      <th className="py-3.5 px-4 text-right">Margem %</th>
                      <th className="py-3.5 px-4 text-center">Controle de Estoque</th>
                      <th className="py-3.5 px-4 text-right w-28">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-xs">
                    {filteredProducts.map((product) => {
                      const stockInfo = productStockData[product.id];
                      const cost = stockInfo?.costPrice || 0;
                      const sale = product.price;
                      const profit = sale - cost;
                      const margin = sale > 0 ? (profit / sale) * 100 : 0;
                      
                      // Stock alert state
                      const isLowStock = !product.isService && stockInfo && stockInfo.minStockAlert !== undefined && stockInfo.stockQty <= stockInfo.minStockAlert && stockInfo.stockQty > 0;
                      const isOutOfStock = !product.isService && stockInfo && stockInfo.stockQty <= 0;

                      // Matching section definition for badge icon and styling
                      const matchedSec = product.section ? MERCADO_SECTIONS.find(ms => ms.name.toLowerCase() === product.section?.toLowerCase()) : null;

                      return (
                        <tr key={product.id} className="hover:bg-white/[0.02] transition-colors group">
                          {selectionMode && (
                            <td className="py-3 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={selectedIdsToDelete.includes(product.id)}
                                onChange={() =>
                                  setSelectedIdsToDelete(prev =>
                                    prev.includes(product.id) ? prev.filter(x => x !== product.id) : [...prev, product.id]
                                  )
                                }
                                className="w-4 h-4 accent-rose-500 cursor-pointer"
                              />
                            </td>
                          )}
                          <td className="py-3 px-4 text-center">
                            {product.imageUrl && (product.imageUrl.startsWith("data:image") || product.imageUrl.startsWith("http")) ? (
                              <div className="w-10 h-10 rounded-xl overflow-hidden border border-white/10 mx-auto shadow-sm bg-slate-900 shrink-0">
                                <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
                              </div>
                            ) : (
                              <span className="text-xl">{product.imageUrl || "🛍️"}</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-extrabold text-white group-hover:text-sky-400 transition-colors uppercase">
                                {product.name}
                              </p>
                              {product.quickCode && (
                                <span className="px-1.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/35 rounded font-mono font-bold text-[9px] inline-flex items-center gap-0.5" title="Código rápido de atalho">
                                  ⚡ {product.quickCode}
                                </span>
                              )}
                              {product.size && (
                                <span className="px-2 py-0.5 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 rounded text-[9px] font-black tracking-wide" title="Tamanho">
                                  👕 Tam: {product.size}
                                </span>
                              )}
                              {product.color && (
                                <span className="px-1.5 py-0.5 bg-pink-500/15 text-pink-300 border border-pink-500/25 rounded text-[8.5px] font-bold" title="Cor / Especificação">
                                  🎨 {product.color}
                                </span>
                              )}
                              {product.brand && (
                                <span className="px-1.5 py-0.5 bg-sky-500/15 text-sky-300 border border-sky-500/25 rounded text-[8.5px] font-bold" title="Marca / Fabricante">
                                  🏷️ {product.brand}
                                </span>
                              )}
                              {product.unit && product.unit !== "un" && (
                                <span className="px-1.5 py-0.2 bg-slate-800 text-slate-300 border border-white/10 rounded text-[8.5px] font-bold">
                                  {product.unit}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              {product.barcode && (
                                <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                                  <Barcode className="w-3 h-3 text-slate-500" />
                                  {product.barcode}
                                </span>
                              )}
                              {product.gender && (
                                <span className="text-[9px] text-indigo-300 bg-indigo-500/10 px-1.5 py-0.2 rounded font-semibold">
                                  {product.gender.toUpperCase()}
                                </span>
                              )}
                              {product.material && (
                                <span className="text-[9px] text-amber-300 bg-amber-500/10 px-1.5 py-0.2 rounded font-semibold">
                                  🧵 {product.material}
                                </span>
                              )}
                              {product.location && (
                                <span className="text-[9px] text-teal-300 bg-teal-500/10 px-1.5 py-0.2 rounded font-semibold flex items-center gap-0.5">
                                  <MapPin className="w-2.5 h-2.5" /> {product.location}
                                </span>
                              )}
                              {product.description && (
                                <span className="text-[9.5px] text-slate-400 italic">
                                  • {product.description}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-col gap-1 items-start">
                              {product.section && (
                                <span className={`px-2 py-0.5 rounded text-[9px] font-black tracking-wide inline-flex items-center gap-1 border ${
                                  matchedSec ? matchedSec.badgeColor : "text-amber-300 bg-amber-500/15 border-amber-500/30"
                                }`} title="Sessão / Departamento">
                                  {matchedSec?.icon || "🏛️"} {product.section}
                                </span>
                              )}
                              <div className="flex flex-wrap items-center gap-1">
                                <span className="px-2.5 py-0.5 bg-slate-900 border border-white/5 rounded-lg text-[9px] font-bold text-slate-300 uppercase">
                                  {product.category || "Outros"}
                                </span>
                                <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${
                                  product.isService 
                                    ? "bg-purple-500/10 text-purple-400 border border-purple-500/20" 
                                    : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                }`}>
                                  {product.isService ? "Serviço" : "Produto"}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-400">
                            {cost > 0 ? formatCurrency(cost) : "-"}
                          </td>
                          <td className="py-3 px-4 text-right font-black font-mono text-white text-sm">
                            {formatCurrency(sale)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span className={`font-mono font-bold text-xs ${
                              margin < 15 ? "text-red-400" : margin >= 50 ? "text-emerald-400" : "text-emerald-400"
                            }`}>
                              {margin > 0 ? `${margin.toFixed(0)}%` : "0%"}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {product.isService ? (
                              <div className="text-center">
                                <span className="px-2.5 py-1 bg-purple-500/10 text-purple-400 rounded-lg text-[10px] font-bold uppercase">
                                  ⚡ Execuções Ilimitadas
                                </span>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleQuickStockAdjustment(product.id, -1)}
                                  className="w-6 h-6 bg-slate-900 hover:bg-slate-800 text-white rounded flex items-center justify-center font-black cursor-pointer transition-all active:scale-90"
                                >
                                  -
                                </button>
                                
                                <span className={`font-mono font-extrabold px-3 py-1 rounded-lg text-xs min-w-[3rem] text-center ${
                                  isOutOfStock 
                                    ? "bg-red-500/20 text-red-400 border border-red-500/30" 
                                    : isLowStock 
                                      ? "bg-amber-500/20 text-amber-400 border border-amber-500/30 animate-pulse" 
                                      : "bg-slate-900 text-slate-200"
                                }`}>
                                  {stockInfo?.stockQty ?? 0} un
                                </span>

                                <button
                                  type="button"
                                  onClick={() => handleQuickStockAdjustment(product.id, 1)}
                                  className="w-6 h-6 bg-slate-900 hover:bg-slate-800 text-white rounded flex items-center justify-center font-black cursor-pointer transition-all active:scale-90"
                                >
                                  +
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex gap-1.5 justify-end">
                              <button
                                type="button"
                                onClick={() => handleDuplicateProduct(product)}
                                className="p-1.5 bg-slate-900 hover:bg-emerald-950/60 text-emerald-400 hover:text-emerald-300 rounded-lg cursor-pointer transition-all"
                                title="Duplicar Item (Ideal para criar outros tamanhos ou cores da mesma peça)"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStartEdit(product)}
                                className="p-1.5 bg-slate-900 hover:bg-slate-800 text-sky-400 rounded-lg cursor-pointer transition-all"
                                title="Editar Cadastro"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(product.id, product.name)}
                                className="p-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg cursor-pointer transition-all"
                                title="Remover Cadastro"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* VIEW B: NEW / EDIT FORM TAB */}
      {activeTab === "novo" && (
        <form onSubmit={handleRegisterProduct} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* COLUMN LEFT: FORM INPUTS (8/12) */}
            <div className="lg:col-span-8 bg-slate-950 border border-white/5 rounded-2xl p-5 space-y-4">
              
              <div className="flex justify-between items-center border-b border-white/5 pb-3">
                <h4 className="text-xs font-black uppercase text-white flex items-center gap-1.5">
                  <PackagePlus className="w-4 h-4 text-sky-400" />
                  {editingProductId ? "Editar Item Existente" : "Cadastrar Novo Item no PDV"}
                </h4>
                
                {/* Product / Service Switch */}
                <div className="flex bg-slate-900 border border-white/10 rounded-xl p-0.5">
                  <button
                    type="button"
                    onClick={() => setIsService(false)}
                    className={`px-4 py-1.5 rounded-lg font-bold text-[9.5px] uppercase tracking-wide transition-all cursor-pointer ${
                      !isService ? "bg-sky-600 text-white" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    📦 Produto Físico
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsService(true)}
                    className={`px-4 py-1.5 rounded-lg font-bold text-[9.5px] uppercase tracking-wide transition-all cursor-pointer ${
                      isService ? "bg-purple-600 text-white" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    ⚡ Serviço / Hora
                  </button>
                </div>
              </div>

              {/* Grid Fields */}
              <div className="grid grid-cols-12 gap-3 text-xs">
                {/* 0. SE FOR SERVIÇO: CONFIGURAÇÃO DE TEMPO, GASTO DE QUÍMICA & INSUMOS */}
                {isService ? (
                  <div className="col-span-12 bg-gradient-to-r from-purple-950/40 via-slate-900 to-indigo-950/40 border border-purple-500/30 rounded-2xl p-4 space-y-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
                      <div className="flex items-center gap-2">
                        <div className="p-2 bg-purple-500/10 text-purple-400 rounded-xl">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <h5 className="text-xs font-black uppercase text-white flex items-center gap-2">
                            ✂️ Configuração de Procedimento / Tratamento
                            <span className="text-[9px] font-black text-cyan-300 bg-cyan-500/20 border border-cyan-500/30 px-2 py-0.5 rounded-full">
                              Tempo: {parseInt(prodDurationMinutes || "60", 10) >= 60 
                                ? `${Math.floor(parseInt(prodDurationMinutes || "60", 10) / 60)}h${parseInt(prodDurationMinutes || "60", 10) % 60 ? (parseInt(prodDurationMinutes || "60", 10) % 60) + "m" : ""}`
                                : `${prodDurationMinutes || "60"}m`}
                            </span>
                          </h5>
                          <p className="text-[9.5px] text-slate-400 font-semibold">
                            Defina a duração do atendimento e os gastos com insumos (química, descartáveis, anestésicos) para calcular o lucro líquido real e o ganho por hora!
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Presets de Duração do Serviço */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[8.5px] font-black text-cyan-300 uppercase block tracking-wider">
                          Duração / Tempo Estimado de Cadeira / Consultório:
                        </label>
                        <span className="text-[9px] font-mono font-bold text-slate-400">
                          {prodDurationMinutes} minutos
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { min: 15, label: "15 min" },
                          { min: 30, label: "30 min" },
                          { min: 45, label: "45 min" },
                          { min: 60, label: "1h (60m)" },
                          { min: 75, label: "1h15 (75m)" },
                          { min: 90, label: "1h30 (90m)" },
                          { min: 120, label: "2h (120m)" },
                          { min: 150, label: "2h30 (150m)" },
                          { min: 180, label: "3h [Mechas / Platinado]" },
                          { min: 210, label: "3h30 (210m)" },
                          { min: 240, label: "4h [Progressiva]" },
                          { min: 300, label: "5h (300m)" },
                          { min: 360, label: "6h (360m)" },
                          { min: 480, label: "8h [Dia Inteiro / Noivas]" }
                        ].map(t => (
                          <button
                            key={t.min}
                            type="button"
                            onClick={() => setProdDurationMinutes(String(t.min))}
                            className={`px-2.5 py-1 rounded-xl text-[9.5px] font-black transition-all cursor-pointer border ${
                              String(prodDurationMinutes) === String(t.min)
                                ? "bg-cyan-500 text-slate-950 border-cyan-400 shadow-md shadow-cyan-500/20 scale-105"
                                : "bg-slate-950 text-slate-300 border-white/5 hover:text-white hover:bg-slate-800"
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <span className="text-[8.5px] font-bold text-slate-500 uppercase">Ou digite o tempo personalizado em minutos:</span>
                        <input
                          type="number"
                          min="5"
                          max="720"
                          value={prodDurationMinutes}
                          onChange={(e) => setProdDurationMinutes(e.target.value)}
                          className="w-24 bg-slate-950 border border-white/10 px-2 py-1 rounded-lg text-xs text-white font-mono font-bold outline-none focus:border-cyan-400"
                        />
                      </div>
                    </div>

                    {/* Simulação em Tempo Real do Lucro Líquido do Procedimento */}
                    {parsePortugueseNumber(prodPrice) > 0 && (() => {
                      const pVenda = parsePortugueseNumber(prodPrice);
                      const cInsumo = parsePortugueseNumber(prodCostPrice || "0");
                      const lucroLiq = pVenda - cInsumo;
                      const margem = pVenda > 0 ? (lucroLiq / pVenda) * 100 : 0;
                      const durMin = parseInt(prodDurationMinutes || "60", 10) || 60;
                      const durHoras = durMin / 60;
                      const lucroPorHora = durHoras > 0 ? (lucroLiq / durHoras) : lucroLiq;

                      return (
                        <div className="bg-slate-950/80 border border-emerald-500/30 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono">
                          <div className="space-y-0.5">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block font-sans">
                              Demonstrativo de Lucratividade Real do Procedimento:
                            </span>
                            <div className="flex flex-wrap items-center gap-2 text-slate-300 text-[11px]">
                              <span>Preço Cobrado: <strong className="text-white font-black">{formatCurrency(pVenda)}</strong></span>
                              <span className="text-slate-500">|</span>
                              <span>Gastos Insumos: <strong className="text-rose-400 font-bold">-{formatCurrency(cInsumo)}</strong></span>
                            </div>
                          </div>
                          <div className="text-left sm:text-right">
                            <span className="text-emerald-400 font-black text-sm block">
                              Lucro Líquido Real: {formatCurrency(lucroLiq)} ({margem.toFixed(0)}%)
                            </span>
                            <span className="text-cyan-400 font-bold text-[10px]">
                              💰 Retorno: {formatCurrency(lucroPorHora)} / hora dedicada
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  /* 0. SE FOR PRODUTO FÍSICO: SESSÕES & DEPARTAMENTOS DO MERCADO (Café da Manhã, Laticínios, Açougue, Limpeza, Grãos, etc.) */
                  <div className="col-span-12 bg-slate-900/60 border border-white/5 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-amber-500/10 text-amber-400 rounded-lg text-base">
                          🏛️
                        </div>
                        <div>
                          <h5 className="text-xs font-black uppercase text-white flex items-center gap-2">
                            Sessões & Departamentos do Mercado
                            {prodSection && (
                              <span className="text-[9.5px] font-black text-amber-300 bg-amber-500/20 border border-amber-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                                {activeMercadoSection?.icon || "🏷️"} {prodSection}
                              </span>
                            )}
                          </h5>
                          <p className="text-[9.5px] text-slate-400 font-semibold">
                            Café da manhã, Laticínios, Açougue, Limpeza, Grãos (arroz, feijão, açúcar, sal...), Higiênico, Infantil, Molhos, Adega e outros
                          </p>
                        </div>
                      </div>

                      {prodSection && (
                        <button
                          type="button"
                          onClick={() => setProdSection("")}
                          className="text-[9px] font-bold text-slate-400 hover:text-rose-400 px-2 py-1 bg-slate-950 rounded-lg border border-white/5 cursor-pointer self-start sm:self-auto transition-colors"
                        >
                          Limpar Sessão ✕
                        </button>
                      )}
                    </div>

                    {/* Grid of Mercado Section Buttons */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5">
                      {MERCADO_SECTIONS.map((sec) => {
                        const isSelected = prodSection === sec.name;
                        return (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() => {
                              if (isSelected) {
                                setProdSection("");
                              } else {
                                setProdSection(sec.name);
                                if (!prodCategory || suggestedCategories.includes(prodCategory) || MERCADO_SECTIONS.some(ms => ms.suggestedCategory === prodCategory)) {
                                  setProdCategory(sec.suggestedCategory);
                                }
                              }
                            }}
                            className={`p-2 rounded-xl text-left transition-all cursor-pointer border flex flex-col gap-0.5 ${
                              isSelected
                                ? "bg-amber-500/20 text-white border-amber-400 shadow-md shadow-amber-500/10 scale-[1.02]"
                                : "bg-slate-950 text-slate-300 border-white/5 hover:border-amber-500/30 hover:bg-slate-800"
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="text-base">{sec.icon}</span>
                              <span className="text-[10px] font-black truncate">{sec.name}</span>
                            </div>
                            <span className="text-[8px] text-slate-400 line-clamp-1">
                              {sec.description}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Quick Product Presets when a section is selected */}
                    {activeMercadoSection && activeMercadoSection.quickProducts.length > 0 && (
                      <div className="bg-slate-950/90 border border-amber-500/30 rounded-xl p-3 space-y-2 animate-fadeIn">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                          <span className="text-[10px] font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                            <span>{activeMercadoSection.icon}</span>
                            Itens Rápidos & Sugestões da Sessão "{activeMercadoSection.name}":
                          </span>
                          <span className="text-[8.5px] text-slate-400 font-semibold">
                            (Clique no item para preencher nome, categoria, preço e código EAN na hora!)
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
                          {activeMercadoSection.quickProducts.map((item, idx) => (
                            <button
                              key={item.name + "_" + idx}
                              type="button"
                              onClick={() => handleSelectQuickProduct(item, activeMercadoSection)}
                              className="px-2.5 py-1 bg-slate-900 hover:bg-amber-400 hover:text-slate-950 text-slate-300 border border-white/10 hover:border-amber-300 rounded-lg text-[9.5px] font-bold transition-all cursor-pointer flex items-center gap-1.5 group active:scale-95 shadow-sm"
                              title={`Preencher "${item.name}" (Preço sugerido: R$ ${item.suggestedPrice || "-"})`}
                            >
                              <span className="group-hover:scale-110 transition-transform">➕</span>
                              <span>{item.name}</span>
                              {item.suggestedPrice && (
                                <span className="text-[8px] font-mono text-emerald-400 group-hover:text-slate-950 font-black">
                                  R$ {item.suggestedPrice}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Custom manual session name input */}
                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider shrink-0">
                        Ou digite outra sessão:
                      </span>
                      <input
                        type="text"
                        placeholder="Ex: Bazar & Utilidades, Bebê, Congelados Especiais, Padaria Gourmet..."
                        value={prodSection}
                        onChange={(e) => setProdSection(e.target.value)}
                        className="flex-1 bg-slate-950 border border-white/10 focus:border-amber-500/50 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 transition-all outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* 1. Name */}
                <div className="col-span-12 md:col-span-8">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">
                    Nome do {isService ? "Serviço" : "Produto"} *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={isService ? "Ex: Corte de Cabelo Fade, Consultoria Financeira" : "Ex: Coca-cola Lata 350ml, Camiseta Slim G"}
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 focus:border-sky-500/50 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 transition-all outline-none"
                  />
                </div>

                {/* 2. Category selection */}
                <div className="col-span-12 md:col-span-4">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">
                      Categoria *
                    </label>
                    <button
                      type="button"
                      onClick={() => setInlineCategoryModalOpen(true)}
                      className="text-[9px] font-black uppercase text-sky-400 hover:text-sky-300 flex items-center gap-0.5 cursor-pointer hover:underline"
                      title="Adicionar uma nova categoria rapidamente"
                    >
                      <Plus className="w-3 h-3" /> Nova Categoria
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Ex: Roupas & Moda, Calçados, Bebidas..."
                      value={prodCategory}
                      onChange={(e) => setProdCategory(e.target.value)}
                      className="w-full bg-slate-900 border border-white/10 focus:border-sky-500/50 rounded-xl px-3.5 py-2.5 pr-8 text-xs text-white placeholder-slate-600 transition-all outline-none"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 group">
                      <ChevronDown className="w-4 h-4 text-slate-500 cursor-pointer" />
                      {/* Floating suggestions dropdown */}
                      <div className="hidden group-hover:block hover:block absolute right-0 top-4 bg-slate-900 border border-white/10 rounded-xl p-1.5 shadow-2xl z-50 min-w-[14rem] max-h-52 overflow-y-auto">
                        <p className="text-[8px] font-black uppercase text-slate-500 px-2 py-1 border-b border-white/5 mb-1">Sugestões do Nicho</p>
                        {suggestedCategories.map(cat => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setProdCategory(cat)}
                            className="w-full text-left px-2 py-1 rounded text-[10px] text-slate-300 hover:bg-sky-600 hover:text-white transition-colors flex items-center justify-between"
                          >
                            <span>{cat}</span>
                            {prodCategory === cat && <Check className="w-3 h-3 text-emerald-400" />}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  {/* Quick Category Chips for 1-click select */}
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {suggestedCategories.slice(0, 6).map(cat => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setProdCategory(cat)}
                        className={`px-2 py-0.5 rounded-lg text-[9px] font-bold transition-all cursor-pointer border ${
                          prodCategory === cat
                            ? "bg-sky-500 text-white border-sky-400 font-black shadow-sm"
                            : "bg-slate-950 text-slate-400 border-white/5 hover:text-white hover:bg-slate-800"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Preço de Custo */}
                <div className="col-span-6 md:col-span-4">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                    Preço de Custo (R$)
                    <Info className="w-3 h-3 text-slate-500" title="Quanto você pagou por esse item ao fornecedor, ou custo direto de execução" />
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 25,00"
                    value={prodCostPrice}
                    onChange={(e) => setProdCostPrice(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 focus:border-sky-500/50 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 transition-all outline-none font-mono"
                  />
                  {/* Markup Quick Shortcuts */}
                  <div className="flex flex-wrap items-center gap-1 mt-1.5">
                    <span className="text-[8.5px] font-bold text-slate-500 uppercase tracking-wider">Margem:</span>
                    {[30, 50, 70, 100, 150].map((mk) => (
                      <button
                        key={mk}
                        type="button"
                        onClick={() => handleApplyMarkup(mk)}
                        className={`px-1.5 py-0.5 rounded text-[8.5px] font-black transition-all cursor-pointer border ${
                          mk === 100
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25"
                            : "bg-slate-900 text-slate-300 border-white/5 hover:border-sky-500/40 hover:text-white"
                        }`}
                        title={`Calcular preço com +${mk}% de lucro sobre o custo`}
                      >
                        +{mk}%{mk === 100 ? " (2x)" : ""}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4. Preço de Venda */}
                <div className="col-span-6 md:col-span-4">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 text-sky-400 flex items-center gap-1">
                    Preço de Venda (R$) *
                    <Info className="w-3 h-3 text-sky-500" title="Preço final cobrado do cliente no balcão de vendas" />
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: 50,00"
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    className="w-full bg-slate-900 border border-sky-500/40 focus:border-sky-500 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 transition-all outline-none font-mono font-bold text-sky-350"
                  />
                  {/* Profit preview badge */}
                  {parsePortugueseNumber(prodPrice) > 0 && (
                    <div className="flex items-center gap-2 mt-1.5 text-[9px] font-mono">
                      <span className="text-slate-400 font-semibold">
                        Lucro Bruto: <strong className="text-emerald-400">R$ {pricingCalculations.profit.toFixed(2)}</strong>
                      </span>
                      <span className={`px-1.5 py-0.2 rounded font-black ${
                        pricingCalculations.health === "warning" ? "bg-red-500/20 text-red-400" : "bg-emerald-500/20 text-emerald-300"
                      }`}>
                        {pricingCalculations.margin.toFixed(0)}% margem
                      </span>
                    </div>
                  )}
                </div>

                {/* 5. Barcode & Quick Shortcut Code */}
                <div className="col-span-12 md:col-span-6 space-y-1">
                  <label className="block text-xs font-black text-slate-300 uppercase tracking-wider mb-1 flex items-center justify-between">
                    <span>Código de Barras / SKU</span>
                    {!isService && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setShowScanner(!showScanner)}
                          className={`text-xs font-black uppercase hover:underline cursor-pointer flex items-center gap-1 ${
                            showScanner ? "text-rose-400" : "text-sky-400"
                          }`}
                        >
                          <Camera className="w-3.5 h-3.5" />
                          {showScanner ? "Fechar Câmera" : "📷 Escanear"}
                        </button>
                        <button
                          type="button"
                          onClick={handleGenerateBarcode}
                          className="text-xs font-black uppercase text-sky-400 hover:underline cursor-pointer flex items-center gap-0.5"
                        >
                          ⚡ EAN-13
                        </button>
                        <button
                          type="button"
                          onClick={handleGenerateClothingSKU}
                          className="text-xs font-black uppercase text-pink-400 hover:underline cursor-pointer flex items-center gap-0.5"
                          title="Gerar código SKU para vestuário e calçados (ex: ROUP-AZU-M-819)"
                        >
                          👗 SKU Moda
                        </button>
                      </div>
                    )}
                  </label>
                  
                  {/* Camera view if active */}
                  {showScanner && !isService && (
                    <div className="bg-slate-900 border border-sky-500/40 rounded-2xl p-3.5 space-y-2.5 shadow-2xl">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
                          <Camera className="w-4 h-4 animate-pulse shrink-0" />
                          <span>Aponte para o código de barras</span>
                        </span>

                        <button
                          type="button"
                          onClick={() => setShowScanner(false)}
                          className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/5 cursor-pointer"
                          title="Fechar Câmera"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Controles Reais de Hardware para Câmeras Simples & Embalagens Transparentes */}
                      <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                        <button
                          type="button"
                          onClick={handleToggleScannerTorch}
                          disabled={regTrackStatus ? !regTrackStatus.hasTorch : false}
                          className={`min-h-[36px] px-2 py-1 rounded-xl font-black uppercase transition-all flex items-center justify-center gap-1 border cursor-pointer touch-manipulation disabled:opacity-40 ${
                            scannerTorchOn
                              ? "bg-amber-400 text-slate-950 border-amber-300 shadow-md shadow-amber-400/20"
                              : "bg-slate-950 text-amber-200 border-amber-500/30 hover:bg-slate-800"
                          }`}
                          title="Ligar ou desligar lanterna"
                        >
                          <Flashlight className="w-3.5 h-3.5 shrink-0" />
                          <span>{scannerTorchOn ? "Lanterna ON" : "Lanterna"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleTriggerRegRefocus}
                          className="min-h-[36px] px-2 py-1 rounded-xl font-black uppercase flex items-center justify-center gap-1 bg-slate-950 text-cyan-200 border border-cyan-500/35 hover:bg-slate-800 cursor-pointer touch-manipulation active:scale-95"
                          title="Forçar câmera a refocar agora"
                        >
                          <Focus className="w-3.5 h-3.5 shrink-0" />
                          <span>Refocar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setRegTransparentBoost((v) => !v)}
                          className={`min-h-[36px] px-2 py-1 rounded-xl font-black uppercase flex items-center justify-center gap-1 border cursor-pointer touch-manipulation active:scale-95 ${
                            regTransparentBoost
                              ? "bg-sky-400 text-slate-950 border-sky-300"
                              : "bg-slate-950 text-slate-300 border-white/15"
                          }`}
                          title="Estica contraste e inverte cores para códigos brancos, transparentes ou brilhantes"
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>{regTransparentBoost ? "Vidro/Clara ON" : "Contraste"}</span>
                        </button>
                      </div>

                      {regTrackStatus?.hasZoom && (
                        <div className="flex items-center justify-between gap-1.5 bg-slate-950 px-2.5 py-1.5 rounded-xl border border-white/10 text-[10px]">
                          <span className="text-slate-300 font-bold flex items-center gap-1 shrink-0">
                            <ZoomIn className="w-3.5 h-3.5 text-sky-400" />
                            <span>Zoom (afaste ~20cm):</span>
                          </span>
                          <div className="flex items-center gap-1">
                            {[1, 1.5, 2, 2.5]
                              .filter((z) => z >= regTrackStatus.minZoom && z <= regTrackStatus.maxZoom + 0.05)
                              .map((z) => (
                                <button
                                  key={z}
                                  type="button"
                                  onClick={() => handleSelectRegScannerZoom(z)}
                                  className={`min-h-[28px] px-2 rounded-lg font-mono font-black border cursor-pointer touch-manipulation ${
                                    Math.abs(scannerZoom - z) < 0.2
                                      ? "bg-sky-400 text-slate-950 border-sky-300"
                                      : "bg-slate-900 text-slate-300 border-white/10"
                                  }`}
                                >
                                  {z.toFixed(1).replace(".0", "")}x
                                </button>
                              ))}
                          </div>
                        </div>
                      )}

                      {/* Active viewport */}
                      <div
                        onClick={handleTriggerRegRefocus}
                        className="w-full min-h-[200px] bg-black rounded-xl overflow-hidden border-2 border-sky-500/30 aspect-video flex items-center justify-center relative shadow-inner cursor-pointer"
                        title="Toque na tela para refocar a câmera"
                      >
                        <div id="reg-barcode-scanner-viewport" className="w-full h-full" />

                        {regRefocusFeedback && (
                          <div className="absolute top-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-950/85 border border-cyan-400 text-cyan-200 text-[11px] font-black pointer-events-none z-30">
                            {regRefocusFeedback}
                          </div>
                        )}

                        {/* Four Corner Reticle Targets */}
                        <div className="absolute top-2.5 left-2.5 w-6 h-6 border-t-2 border-l-2 border-sky-400 pointer-events-none z-20" />
                        <div className="absolute top-2.5 right-2.5 w-6 h-6 border-t-2 border-r-2 border-sky-400 pointer-events-none z-20" />
                        <div className="absolute bottom-2.5 left-2.5 w-6 h-6 border-b-2 border-l-2 border-sky-400 pointer-events-none z-20" />
                        <div className="absolute bottom-2.5 right-2.5 w-6 h-6 border-b-2 border-r-2 border-sky-400 pointer-events-none z-20" />

                        {/* Pulsing Blue Laser Line */}
                        <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 h-[2px] bg-sky-400 shadow-[0_0_12px_#38bdf8] animate-pulse z-20 pointer-events-none" />
                      </div>

                      <p className="text-[10px] text-slate-300 leading-snug bg-slate-950/90 px-2.5 py-1.5 rounded-xl border border-white/10 text-left">
                        💡 <strong className="text-sky-300">Embalagem transparente/branca ou foco difícil:</strong> afaste ~20cm com <strong>Zoom 1.5x</strong>, coloque fundo escuro atrás do vidro/plástico ou toque na imagem para <strong>Refocar</strong>.
                      </p>

                      <input
                        ref={regPhotoInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleRegPhotoFallback}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => regPhotoInputRef.current?.click()}
                        disabled={isRegScanningPhoto}
                        className="w-full min-h-[38px] px-3 py-1.5 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 font-black text-[11px] rounded-xl flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation active:scale-95 disabled:opacity-50"
                      >
                        <Camera className="w-4 h-4 shrink-0" />
                        <span>{isRegScanningPhoto ? "⏳ Analisando foto em alto contraste..." : "📸 Ler por Foto (Câmera Nítida p/ Foco Difícil)"}</span>
                      </button>

                      {scannerCameraError && (
                        <div className="bg-rose-500/10 border border-rose-500/30 p-2.5 rounded-xl text-center space-y-2">
                          <p className="text-[10px] text-rose-300 font-bold leading-tight">{scannerCameraError}</p>
                          <button
                            type="button"
                            onClick={handleRequestScannerPermission}
                            className="px-3 py-1.5 bg-rose-500 hover:bg-rose-400 text-slate-950 font-black rounded-lg text-[10px] uppercase cursor-pointer transition-all"
                          >
                            📷 Tentar Liberar Câmera Novamente
                          </button>
                        </div>
                      )}

                      {/* Select input devices if multiple */}
                      {scannerDevices.length > 1 && (
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Trocar de Câmera</label>
                          <select
                            value={selectedScannerDeviceId}
                            onChange={(e) => setSelectedScannerDeviceId(e.target.value)}
                            className="w-full bg-slate-950 border border-white/10 text-xs text-white rounded-lg px-2.5 py-1.5 outline-none cursor-pointer"
                          >
                            <option value="">Câmera Traseira Padrão (Recomendada)</option>
                            {scannerDevices.map(device => (
                              <option key={device.id} value={device.id}>
                                {device.label || `Câmera ${device.id.substring(0, 5)}`}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}

                  <input
                    id="prodBarcodeField"
                    type="text"
                    disabled={isService}
                    placeholder={isService ? "Não aplicável a Serviços" : "Ex: 789100034455 (ou use leitor físico USB)"}
                    value={isService ? "" : prodBarcode}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProdBarcode(val);
                      // Se o usuário digitou até 4 números, sincronizar com código rápido
                      if (val.length <= 4 && /^\d*$/.test(val) && !prodQuickCode) {
                        setProdQuickCode(val);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (prodBarcode.trim()) {
                          showNotification(`Código registrado: ${prodBarcode.trim()} 🏷️`, "success");
                        }
                      }
                    }}
                    className={`w-full bg-slate-900 border border-white/10 focus:border-sky-500/50 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 transition-all outline-none font-mono ${
                      isService ? "opacity-40 cursor-not-allowed" : ""
                    }`}
                  />

                  {/* Warning if code is already registered in another product */}
                  {existingProductWithBarcode && (
                    <div className="bg-amber-500/10 border border-amber-500/30 p-2.5 rounded-xl flex items-center justify-between gap-2 mt-1.5 animate-fadeIn">
                      <div className="flex items-center gap-2 min-w-0">
                        <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                        <div className="text-xs text-amber-200 truncate">
                          <span>Atenção: Já cadastrado em <strong>{existingProductWithBarcode.name}</strong> (Estoque: {existingProductWithBarcode.stock} un • R$ {existingProductWithBarcode.price.toFixed(2)})</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(existingProductWithBarcode)}
                        className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl uppercase tracking-wider shrink-0 cursor-pointer shadow"
                      >
                        Carregar Produto 📝
                      </button>
                    </div>
                  )}

                  {/* Barcode format classification badge */}
                  {prodBarcode.trim() && (
                    <div className="flex items-center justify-between text-xs text-slate-300 font-mono mt-1 px-1">
                      <span>
                        {prodBarcode.trim().length === 13 && (prodBarcode.startsWith("789") || prodBarcode.startsWith("790"))
                          ? "🇧🇷 Código EAN-13 Brasil (Válido)"
                          : prodBarcode.trim().length === 13
                          ? "🌐 Código EAN-13 Internacional"
                          : prodBarcode.trim().length === 8
                          ? "🏷️ EAN-8 Reduzido"
                          : prodBarcode.trim().length === 12
                          ? "🇺🇸 UPC-A"
                          : prodBarcode.trim().length <= 4 && /^\d+$/.test(prodBarcode.trim())
                          ? "⚡ Código Rápido / Balança / PLU"
                          : "📦 Código Alfanumérico / SKU / Custom"}
                      </span>
                      <span className="text-emerald-400 font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> {prodBarcode.trim().length} dígitos
                      </span>
                    </div>
                  )}
                </div>

                {/* 5B. Quick Shortcut Code (Até 4 dígitos - Ex: 0102, 1213) */}
                <div className="col-span-12 md:col-span-6 space-y-1">
                  <label className="block text-[10px] font-black text-amber-400 uppercase tracking-wider mb-1 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                      Código Rápido / Atalho (Até 4 Dígitos)
                    </span>
                    {!isService && (
                      <button
                        type="button"
                        onClick={handleGenerateQuickCode}
                        className="text-[8.5px] font-black uppercase text-amber-400 hover:underline cursor-pointer flex items-center gap-0.5"
                      >
                        ⚡ Gerar (Ex: 0102)
                      </button>
                    )}
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    disabled={isService}
                    placeholder="Ex: 0102 (Pão), 1213 (Cigarro) para gravar fácil"
                    value={isService ? "" : prodQuickCode}
                    onChange={(e) => setProdQuickCode(e.target.value)}
                    className={`w-full bg-slate-900 border border-amber-500/30 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 transition-all outline-none font-mono font-bold ${
                      isService ? "opacity-40 cursor-not-allowed" : ""
                    }`}
                  />
                  <span className="text-[9px] text-slate-500 block">
                    Permite ao operador digitar apenas 4 números no caixa para lançar a venda instantaneamente.
                  </span>
                </div>

                {/* 6. Stock quantities (Only for products) */}
                {!isService && (
                  <>
                    <div className="col-span-6 md:col-span-4">
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">
                        Estoque Inicial (unidades)
                      </label>
                      <input
                        id="prodInitialStockField"
                        type="number"
                        placeholder="Ex: 50"
                        value={prodInitialStock}
                        onChange={(e) => setProdInitialStock(e.target.value)}
                        className="w-full bg-slate-900 border border-white/10 focus:border-sky-500/50 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 transition-all outline-none font-mono"
                      />
                    </div>

                    <div className="col-span-6 md:col-span-4">
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 text-amber-400">
                        Alerta Estoque Mínimo
                      </label>
                      <input
                        id="prodMinStockField"
                        type="number"
                        placeholder="Ex: 5"
                        value={prodMinStock}
                        onChange={(e) => setProdMinStock(e.target.value)}
                        className="w-full bg-slate-900 border border-white/10 focus:border-amber-500/40 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 transition-all outline-none font-mono"
                      />
                    </div>
                  </>
                )}

                {/* 7. Unidade de Medida, Tamanho/Volume/Peso, Cor, Marca e Descrição (Notinha) */}
                <div className="col-span-6 md:col-span-4">
                  <label className="block text-[10px] font-black text-emerald-400 uppercase tracking-wider mb-1">
                    Unidade de Medida (Sai na Notinha)
                  </label>
                  <select
                    value={prodUnit}
                    onChange={(e) => setProdUnit(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 focus:border-emerald-500/50 rounded-xl px-3.5 py-2.5 text-xs text-white transition-all outline-none cursor-pointer"
                  >
                    <option value="un">un (Unidade)</option>
                    <option value="kg">kg (Quilo / Balança)</option>
                    <option value="g">g (Gramas)</option>
                    <option value="L">L (Litros)</option>
                    <option value="ml">ml (Mililitros)</option>
                    <option value="cx">cx (Caixa)</option>
                    <option value="pct">pct (Pacote)</option>
                    <option value="m">m (Metros)</option>
                    <option value="par">par (Par)</option>
                  </select>
                </div>

                {/* 7. SEÇÃO DE TAMANHOS, ROUPAS & GRADE MULTI-TAMANHO */}
                <div className="col-span-12 bg-slate-900/60 border border-white/5 rounded-2xl p-4 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2.5">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 bg-emerald-500/10 text-emerald-400 rounded-lg">
                        <Shirt className="w-4 h-4" />
                      </div>
                      <div>
                        <h5 className="text-xs font-black uppercase text-white flex items-center gap-2">
                          Tamanhos & Grade de Moda / Varejo
                          {prodSize && !isGridMode && (
                            <span className="text-[9.5px] font-black text-emerald-300 bg-emerald-500/20 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                              Tam: {prodSize}
                            </span>
                          )}
                          {isGridMode && (
                            <span className="text-[9.5px] font-black text-amber-300 bg-amber-500/20 border border-amber-500/30 px-2 py-0.5 rounded-full">
                              Grade: {gridSelectedSizes.length} selecionados
                            </span>
                          )}
                        </h5>
                        <p className="text-[9.5px] text-slate-400 font-semibold">
                          Selecione o tamanho unitário ou ative a Grade Rápida para cadastrar P, M, G, GG de uma vez só!
                        </p>
                      </div>
                    </div>

                    {/* Single vs Multi-Size Grid Toggle */}
                    {!editingProductId && (
                      <div className="flex bg-slate-950 border border-white/10 rounded-xl p-0.5 self-start sm:self-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setIsGridMode(false);
                            setGridSelectedSizes([]);
                          }}
                          className={`px-3 py-1 rounded-lg text-[9.5px] font-black uppercase transition-all cursor-pointer ${
                            !isGridMode ? "bg-emerald-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
                          }`}
                        >
                          Tamanho Único
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsGridMode(true);
                            if (gridSelectedSizes.length === 0) {
                              setGridSelectedSizes(["P", "M", "G", "GG"]);
                            }
                          }}
                          className={`px-3 py-1 rounded-lg text-[9.5px] font-black uppercase transition-all cursor-pointer flex items-center gap-1 ${
                            isGridMode ? "bg-amber-500 text-slate-950 shadow-sm" : "text-slate-400 hover:text-white"
                          }`}
                        >
                          <Zap className="w-3 h-3 fill-current" />
                          Grade Rápida (Multi)
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Size Categories Sub-tabs */}
                  <div className="flex flex-wrap gap-1 border-b border-white/5 pb-2">
                    {[
                      { id: "adulto", label: "👕 Adulto (P, M, G...)" },
                      { id: "calcas", label: "👖 Calças / Numérico (34 a 56)" },
                      { id: "calcados", label: "👟 Calçados (33 a 46)" },
                      { id: "infantil", label: "👶 Infantil & Bebê" },
                      { id: "lingerie", label: "👙 Moda Íntima" },
                      { id: "volumes", label: "🥤 Volumes / Frascos" },
                      { id: "pesos", label: "⚖️ Balança / Peso" }
                    ].map(tab => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSizeCategoryTab(tab.id as any)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer border ${
                          sizeCategoryTab === tab.id
                            ? "bg-sky-600 text-white border-sky-400 shadow-sm"
                            : "bg-slate-950 text-slate-400 border-white/5 hover:text-white hover:bg-slate-800"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Multi-Size Grid Controls */}
                  {isGridMode && (
                    <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[10px] text-amber-200 font-bold flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        <span>
                          {gridSelectedSizes.length === 0
                            ? "Clique nos tamanhos abaixo para montar a grade de variações."
                            : `Grade ativa com ${gridSelectedSizes.length} variações: [${gridSelectedSizes.join(", ")}].`}
                        </span>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setGridSelectedSizes(["P", "M", "G", "GG"])}
                          className="px-2 py-0.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[9px] uppercase rounded-lg cursor-pointer"
                        >
                          Grade P, M, G, GG
                        </button>
                        <button
                          type="button"
                          onClick={() => setGridSelectedSizes(["PP", "P", "M", "G", "GG", "XG"])}
                          className="px-2 py-0.5 bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-400/30 font-black text-[9px] uppercase rounded-lg cursor-pointer"
                        >
                          Grade Completa (PP ao XG)
                        </button>
                        <button
                          type="button"
                          onClick={() => setGridSelectedSizes([])}
                          className="px-2 py-0.5 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white font-bold text-[9px] uppercase rounded-lg cursor-pointer"
                        >
                          Limpar
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Size Options Grid */}
                  <div>
                    {sizeCategoryTab === "adulto" && (
                      <div className="flex flex-wrap gap-1.5">
                        {["PP", "P", "M", "G", "GG", "XG", "EXG", "G1", "G2", "G3", "G4", "ÚNICO"].map(sz => {
                          const isSelected = isGridMode ? gridSelectedSizes.includes(sz) : prodSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => {
                                if (isGridMode) {
                                  handleToggleGridSize(sz);
                                } else {
                                  setProdSize(sz);
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border flex items-center gap-1.5 ${
                                isSelected
                                  ? isGridMode
                                    ? "bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black scale-105"
                                    : "bg-emerald-400 text-slate-950 border-emerald-300 shadow-md font-black scale-105"
                                  : "bg-slate-950 text-slate-300 border-white/10 hover:border-sky-400/50 hover:bg-slate-800"
                              }`}
                            >
                              {isGridMode && (
                                isSelected ? <CheckSquare className="w-3.5 h-3.5 text-slate-950" /> : <Square className="w-3.5 h-3.5 text-slate-600" />
                              )}
                              <span>{sz}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {sizeCategoryTab === "calcas" && (
                      <div className="flex flex-wrap gap-1.5">
                        {["34", "36", "38", "40", "42", "44", "46", "48", "50", "52", "54", "56"].map(sz => {
                          const isSelected = isGridMode ? gridSelectedSizes.includes(sz) : prodSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => {
                                if (isGridMode) {
                                  handleToggleGridSize(sz);
                                } else {
                                  setProdSize(sz);
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border flex items-center gap-1.5 ${
                                isSelected
                                  ? isGridMode
                                    ? "bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black scale-105"
                                    : "bg-indigo-400 text-white border-indigo-300 shadow-md font-black scale-105"
                                  : "bg-slate-950 text-slate-300 border-white/10 hover:border-indigo-400/50 hover:bg-slate-800"
                              }`}
                            >
                              {isGridMode && (
                                isSelected ? <CheckSquare className="w-3.5 h-3.5 text-slate-950" /> : <Square className="w-3.5 h-3.5 text-slate-600" />
                              )}
                              <span>{sz}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {sizeCategoryTab === "calcados" && (
                      <div className="flex flex-wrap gap-1.5">
                        {["33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46"].map(sz => {
                          const isSelected = isGridMode ? gridSelectedSizes.includes(sz) : prodSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => {
                                if (isGridMode) {
                                  handleToggleGridSize(sz);
                                } else {
                                  setProdSize(sz);
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border flex items-center gap-1.5 ${
                                isSelected
                                  ? isGridMode
                                    ? "bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black scale-105"
                                    : "bg-teal-400 text-slate-950 border-teal-300 shadow-md font-black scale-105"
                                  : "bg-slate-950 text-slate-300 border-white/10 hover:border-teal-400/50 hover:bg-slate-800"
                              }`}
                            >
                              {isGridMode && (
                                isSelected ? <CheckSquare className="w-3.5 h-3.5 text-slate-950" /> : <Square className="w-3.5 h-3.5 text-slate-600" />
                              )}
                              <span>{sz}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {sizeCategoryTab === "infantil" && (
                      <div className="flex flex-wrap gap-1.5">
                        {["RN", "0-3M", "3-6M", "6-9M", "9-12M", "1 ano", "2 anos", "3 anos", "4 anos", "6 anos", "8 anos", "10 anos", "12 anos", "14 anos", "16 anos"].map(sz => {
                          const isSelected = isGridMode ? gridSelectedSizes.includes(sz) : prodSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => {
                                if (isGridMode) {
                                  handleToggleGridSize(sz);
                                } else {
                                  setProdSize(sz);
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border flex items-center gap-1.5 ${
                                isSelected
                                  ? isGridMode
                                    ? "bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black scale-105"
                                    : "bg-pink-400 text-slate-950 border-pink-300 shadow-md font-black scale-105"
                                  : "bg-slate-950 text-slate-300 border-white/10 hover:border-pink-400/50 hover:bg-slate-800"
                              }`}
                            >
                              {isGridMode && (
                                isSelected ? <CheckSquare className="w-3.5 h-3.5 text-slate-950" /> : <Square className="w-3.5 h-3.5 text-slate-600" />
                              )}
                              <span>{sz}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {sizeCategoryTab === "lingerie" && (
                      <div className="flex flex-wrap gap-1.5">
                        {["38 (PP)", "40 (P)", "42 (M)", "44 (G)", "46 (GG)", "48 (XG)"].map(sz => {
                          const isSelected = isGridMode ? gridSelectedSizes.includes(sz) : prodSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => {
                                if (isGridMode) {
                                  handleToggleGridSize(sz);
                                } else {
                                  setProdSize(sz);
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border flex items-center gap-1.5 ${
                                isSelected
                                  ? isGridMode
                                    ? "bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black scale-105"
                                    : "bg-rose-400 text-slate-950 border-rose-300 shadow-md font-black scale-105"
                                  : "bg-slate-950 text-slate-300 border-white/10 hover:border-rose-400/50 hover:bg-slate-800"
                              }`}
                            >
                              {isGridMode && (
                                isSelected ? <CheckSquare className="w-3.5 h-3.5 text-slate-950" /> : <Square className="w-3.5 h-3.5 text-slate-600" />
                              )}
                              <span>{sz}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {sizeCategoryTab === "volumes" && (
                      <div className="flex flex-wrap gap-1.5">
                        {["150ml", "200ml", "250ml", "300ml", "350ml", "473ml", "500ml", "600ml", "1L", "1.5L", "2L", "5L"].map(sz => {
                          const isSelected = isGridMode ? gridSelectedSizes.includes(sz) : prodSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => {
                                if (isGridMode) {
                                  handleToggleGridSize(sz);
                                } else {
                                  setProdSize(sz);
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border flex items-center gap-1.5 ${
                                isSelected
                                  ? isGridMode
                                    ? "bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black scale-105"
                                    : "bg-sky-400 text-slate-950 border-sky-300 shadow-md font-black scale-105"
                                  : "bg-slate-950 text-slate-300 border-white/10 hover:border-sky-400/50 hover:bg-slate-800"
                              }`}
                            >
                              {isGridMode && (
                                isSelected ? <CheckSquare className="w-3.5 h-3.5 text-slate-950" /> : <Square className="w-3.5 h-3.5 text-slate-600" />
                              )}
                              <span>{sz}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {sizeCategoryTab === "pesos" && (
                      <div className="flex flex-wrap gap-1.5">
                        {["50g", "100g", "200g", "250g", "500g", "1kg", "2kg", "5kg"].map(sz => {
                          const isSelected = isGridMode ? gridSelectedSizes.includes(sz) : prodSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => {
                                if (isGridMode) {
                                  handleToggleGridSize(sz);
                                } else {
                                  setProdSize(sz);
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border flex items-center gap-1.5 ${
                                isSelected
                                  ? isGridMode
                                    ? "bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black scale-105"
                                    : "bg-emerald-400 text-slate-950 border-emerald-300 shadow-md font-black scale-105"
                                  : "bg-slate-950 text-slate-300 border-white/10 hover:border-emerald-400/50 hover:bg-slate-800"
                              }`}
                            >
                              {isGridMode && (
                                isSelected ? <CheckSquare className="w-3.5 h-3.5 text-slate-950" /> : <Square className="w-3.5 h-3.5 text-slate-600" />
                              )}
                              <span>{sz}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Custom Size manual input (when in single mode) */}
                  {!isGridMode && (
                    <div className="pt-1 flex items-center gap-2">
                      <span className="text-[9.5px] font-bold text-slate-500 uppercase tracking-wider shrink-0">
                        Ou digite um tamanho livre:
                      </span>
                      <input
                        type="text"
                        placeholder="Ex: GG Especial, 48 Plus, 1.8 Litros..."
                        value={prodSize}
                        onChange={(e) => setProdSize(e.target.value)}
                        className="flex-1 bg-slate-950 border border-white/10 focus:border-sky-500/50 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 transition-all outline-none"
                      />
                    </div>
                  )}
                </div>

                {/* 8. CORES & ESTAMPAS COM PALETA REAL */}
                <div className="col-span-12 md:col-span-6 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1">
                      <Palette className="w-3.5 h-3.5 text-pink-400" />
                      Cor / Estampa da Peça
                    </label>
                    {prodColor && (
                      <span className="text-[9px] font-black text-pink-300 bg-pink-500/15 border border-pink-500/25 px-2 py-0.5 rounded-full">
                        Selecionada: {prodColor}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="Ex: Preto, Azul Marinho, Estampa Floral..."
                    value={prodColor}
                    onChange={(e) => setProdColor(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 focus:border-pink-500/50 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-600 transition-all outline-none"
                  />
                  {/* Swatches de Cores Reais */}
                  <div className="flex flex-wrap gap-1 pt-1 max-h-24 overflow-y-auto pr-1">
                    {[
                      { name: "Preto", bg: "#0f172a" },
                      { name: "Branco", bg: "#ffffff" },
                      { name: "Cinza Mescla", bg: "#94a3b8" },
                      { name: "Grafite", bg: "#334155" },
                      { name: "Azul Marinho", bg: "#1e3a8a" },
                      { name: "Azul Royal", bg: "#2563eb" },
                      { name: "Azul Céu", bg: "#38bdf8" },
                      { name: "Vermelho", bg: "#dc2626" },
                      { name: "Vinho", bg: "#881337" },
                      { name: "Rosa Bebê", bg: "#fbcfe8" },
                      { name: "Pink", bg: "#ec4899" },
                      { name: "Verde Militar", bg: "#4d7c0f" },
                      { name: "Verde Bandeira", bg: "#15803d" },
                      { name: "Verde Água", bg: "#2dd4bf" },
                      { name: "Amarelo", bg: "#eab308" },
                      { name: "Mostarda", bg: "#ca8a04" },
                      { name: "Laranja", bg: "#ea580c" },
                      { name: "Bege / Nude", bg: "#e7e5e4" },
                      { name: "Marrom", bg: "#78350f" },
                      { name: "Roxo", bg: "#9333ea" },
                      { name: "Dourado", bg: "#d97706" },
                      { name: "Prateado", bg: "#cbd5e1" },
                      { name: "Estampado", icon: "🎨" },
                      { name: "Listrado", icon: "💈" },
                      { name: "Floral", icon: "🌸" },
                      { name: "Xadrez", icon: "🏁" },
                      { name: "Jeans Claro", icon: "👖" },
                      { name: "Jeans Escuro", icon: "👖" }
                    ].map(c => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => setProdColor(c.name)}
                        className={`px-2 py-0.5 rounded-lg text-[9px] font-bold transition-all flex items-center gap-1 cursor-pointer border ${
                          prodColor === c.name
                            ? "bg-pink-500 text-white border-pink-400 font-black shadow-sm scale-105"
                            : "bg-slate-950 text-slate-300 border-white/10 hover:border-pink-400/50 hover:bg-slate-800"
                        }`}
                      >
                        {c.bg ? (
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/40 inline-block shrink-0"
                            style={{ backgroundColor: c.bg }}
                          />
                        ) : (
                          <span className="text-[10px]">{c.icon}</span>
                        )}
                        <span>{c.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 9. GÊNERO / PÚBLICO E TECIDO / MATERIAL */}
                <div className="col-span-12 md:col-span-6 space-y-1.5">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">
                    Gênero / Linha & Tecido
                  </label>
                  {/* Gênero Chips */}
                  <div className="flex flex-wrap gap-1">
                    {[
                      { id: "unissex", label: "Unissex" },
                      { id: "feminino", label: "Feminino" },
                      { id: "masculino", label: "Masculino" },
                      { id: "infantil_menino", label: "Menino" },
                      { id: "infantil_menina", label: "Menina" },
                      { id: "bebe", label: "Bebê" }
                    ].map(g => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setProdGender(prodGender === g.id ? "" : g.id)}
                        className={`px-2 py-1 rounded-lg text-[9.5px] font-black uppercase transition-all cursor-pointer border ${
                          prodGender === g.id
                            ? "bg-indigo-600 text-white border-indigo-400 shadow-sm"
                            : "bg-slate-950 text-slate-400 border-white/5 hover:text-white hover:bg-slate-800"
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>

                  {/* Tecido / Material Input com Chips rápidos */}
                  <div className="pt-1 space-y-1">
                    <input
                      type="text"
                      placeholder="Tecido: Algodão, Jeans, Viscose, Linho, Dry Fit..."
                      value={prodMaterial}
                      onChange={(e) => setProdMaterial(e.target.value)}
                      className="w-full bg-slate-900 border border-white/10 focus:border-indigo-500/50 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 transition-all outline-none"
                    />
                    <div className="flex flex-wrap gap-1">
                      {["100% Algodão", "Jeans / Denim", "Linho", "Viscose", "Poliéster", "Moletom", "Dry Fit", "Suplex", "Seda", "Couro Sintético"].map(mat => (
                        <button
                          key={mat}
                          type="button"
                          onClick={() => setProdMaterial(mat)}
                          className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold transition-all cursor-pointer border ${
                            prodMaterial === mat
                              ? "bg-indigo-500/20 text-indigo-300 border-indigo-400"
                              : "bg-slate-950 text-slate-400 border-white/5 hover:text-white"
                          }`}
                        >
                          {mat}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 10. MARCA & LOCALIZAÇÃO NO ESTOQUE / LOJA */}
                <div className="col-span-6 md:col-span-3 space-y-1">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">
                    Marca / Fabricante
                  </label>
                  <input
                    type="text"
                    disabled={isService}
                    placeholder="Ex: Nike, Zara, Artesanal"
                    value={isService ? "" : prodBrand}
                    onChange={(e) => setProdBrand(e.target.value)}
                    className={`w-full bg-slate-900 border border-white/10 focus:border-sky-500/50 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 transition-all outline-none ${
                      isService ? "opacity-45 cursor-not-allowed" : ""
                    }`}
                  />
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {["Própria", "Artesanal", "Importada", "Nacional"].map(b => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setProdBrand(b)}
                        className="px-1.5 py-0.5 bg-slate-950 hover:bg-slate-800 text-[8.5px] font-bold text-slate-400 hover:text-white rounded border border-white/5"
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Localização no Estoque / Loja */}
                <div className="col-span-6 md:col-span-3 space-y-1">
                  <label className="block text-[10px] font-black text-teal-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-teal-400" />
                    Localização (Loja / Arara / Gaveta)
                  </label>
                  <input
                    type="text"
                    disabled={isService}
                    placeholder="Ex: Arara 1, Gaveta B, Prateleira 3"
                    value={isService ? "" : prodLocation}
                    onChange={(e) => setProdLocation(e.target.value)}
                    className={`w-full bg-slate-900 border border-white/10 focus:border-teal-500/50 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 transition-all outline-none ${
                      isService ? "opacity-45 cursor-not-allowed" : ""
                    }`}
                  />
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {["Arara 1", "Arara 2", "Gaveta 1", "Prateleira A", "Vitrine", "Depósito"].map(loc => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setProdLocation(loc)}
                        className="px-1.5 py-0.5 bg-slate-950 hover:bg-slate-800 text-[8.5px] font-bold text-teal-300 rounded border border-teal-500/20"
                      >
                        {loc}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Descrição Complementar para o Cupom / Notinha */}
                <div className="col-span-12 md:col-span-8">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">
                    Descrição Detalhada / Especificação (Aparece no Cupom Fiscal e Notinha)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Picanha maturada fatiada 1.5kg, Cerveja IPA puro malte 500ml..."
                    value={prodDescription}
                    onChange={(e) => setProdDescription(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 focus:border-sky-500/50 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 transition-all outline-none"
                  />
                </div>

                {/* 8. Expiration Date */}
                <div className="col-span-6 md:col-span-4">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1 text-rose-350">
                    <Calendar className="w-3.5 h-3.5 text-rose-450" />
                    Data de Validade
                  </label>
                  <input
                    type="text"
                    disabled={isService}
                    placeholder="Ex: DD/MM/AAAA"
                    value={isService ? "" : prodValidity}
                    onChange={(e) => setProdValidity(e.target.value)}
                    className={`w-full bg-slate-900 border border-white/10 focus:border-sky-500/50 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 transition-all outline-none ${
                      isService ? "opacity-45 cursor-not-allowed" : ""
                    }`}
                  />
                </div>
              </div>

              {/* Photo & Image Capture Section */}
              <div className="pt-3 border-t border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-black text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-emerald-400" />
                    Foto Real do Produto ou Imagem de Venda 📸
                  </label>
                  {prodImageUrl && (prodImageUrl.startsWith("data:image") || prodImageUrl.startsWith("http")) && (
                    <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Check className="w-3 h-3" /> Foto Ativa Vinculada
                    </span>
                  )}
                </div>

                {/* Photo Preview and Action Buttons */}
                <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4">
                  {/* Thumbnail / Avatar Preview */}
                  <div className="relative group shrink-0">
                    {prodImageUrl && (prodImageUrl.startsWith("data:image") || prodImageUrl.startsWith("http")) ? (
                      <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-emerald-500/50 shadow-lg bg-slate-950 relative">
                        <img
                          src={prodImageUrl}
                          alt="Foto do Produto"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setProdImageUrl("");
                            setSelectedEmoji("🛍️");
                            showNotification("Foto removida. O produto usará o ícone padrão.", "info");
                          }}
                          className="absolute inset-0 bg-slate-950/75 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-rose-400 font-bold text-[9px] uppercase cursor-pointer"
                          title="Remover Foto"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Remover</span>
                        </button>
                      </div>
                    ) : (
                      <div className="w-24 h-24 rounded-2xl border-2 border-dashed border-white/15 bg-slate-950 flex flex-col items-center justify-center text-slate-500 group-hover:border-emerald-500/40 transition-colors">
                        {selectedEmoji ? (
                          <span className="text-4xl">{selectedEmoji}</span>
                        ) : (
                          <>
                            <Camera className="w-8 h-8 text-slate-600 mb-1" />
                            <span className="text-[8px] font-bold uppercase text-slate-500">Sem Foto</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex-1 w-full space-y-2 text-left">
                    <p className="text-[10px] text-slate-400 leading-relaxed font-sans">
                      Tire uma foto nítida do produto usando a câmera do aparelho ou anexe direto da galeria. A foto aparecerá nos cards da comanda do PDV e no catálogo de estoque!
                    </p>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {/* Button 1: Live Camera Viewfinder */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsCameraModalOpen(true);
                          startCameraStream();
                        }}
                        className="px-3.5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-[10.5px] font-black uppercase tracking-wider shadow-md shadow-emerald-500/20 flex items-center gap-2 cursor-pointer transition-all active:scale-95"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Tirar Foto com a Câmera 📸</span>
                      </button>

                      {/* Button 2: Gallery / Photo Picker (without capture attribute so Android opens Gallery) */}
                      <input
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleProcessPhotoFile(file);
                          e.target.value = "";
                        }}
                        className="sr-only"
                        id="reg-prod-gallery-input"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-200 border border-white/10 hover:border-sky-400/40 rounded-xl text-[10.5px] font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-all active:scale-95 shadow-sm"
                      >
                        <Upload className="w-4 h-4 text-sky-400" />
                        <span>Enviar da Galeria 🖼️</span>
                      </button>

                      {/* Button 3: Toggle Emoji Picker */}
                      <button
                        type="button"
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                        className="px-3 py-2.5 bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-white/5 rounded-xl text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-all"
                      >
                        <Tag className="w-3.5 h-3.5" />
                        <span>{showEmojiPicker ? "Ocultar Emojis" : "Escolher Emoji 🏷️"}</span>
                      </button>

                      {/* Button 4: Clear photo (if photo exists) */}
                      {prodImageUrl && (prodImageUrl.startsWith("data:image") || prodImageUrl.startsWith("http")) && (
                        <button
                          type="button"
                          onClick={() => {
                            setProdImageUrl("");
                            setSelectedEmoji("🛍️");
                            showNotification("Foto removida.", "info");
                          }}
                          className="px-3 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-xl text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Limpar Foto</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Optional Collapsible Emoji avatar selector */}
                {showEmojiPicker && (
                  <div className="p-3 bg-slate-900 border border-white/10 rounded-2xl space-y-2 animate-fadeIn">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Ou selecione um ícone temático:</span>
                      <button
                        type="button"
                        onClick={() => setShowEmojiPicker(false)}
                        className="text-[9px] text-slate-500 hover:text-white uppercase font-bold"
                      >
                        Fechar ✕
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto pr-1">
                      {DEFAULT_EMOJIS.map(emoji => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            setSelectedEmoji(emoji);
                            setProdImageUrl(emoji);
                          }}
                          className={`w-8 h-8 text-lg rounded-lg flex items-center justify-center cursor-pointer transition-all ${
                            selectedEmoji === emoji && !prodImageUrl.startsWith("data:image")
                              ? "bg-sky-600 scale-110 shadow-md shadow-sky-500/20"
                              : "hover:bg-white/5"
                          }`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Submit Buttons */}
              <div className="pt-4 border-t border-white/5 flex gap-3.5 justify-end">
                <button
                  type="button"
                  onClick={() => {
                    handleResetForm();
                    setActiveTab("lista");
                  }}
                  className="px-5 py-3 bg-slate-900 border border-white/10 hover:bg-slate-800 text-slate-300 font-extrabold text-[10px] uppercase tracking-wider rounded-xl cursor-pointer transition-all"
                >
                  Cancelar / Voltar
                </button>
                <button
                  type="submit"
                  className="px-6 py-3 bg-gradient-to-r from-sky-500 to-indigo-600 hover:opacity-95 text-white font-black text-[10px] uppercase tracking-wider rounded-xl shadow-lg shadow-sky-500/10 cursor-pointer transition-all active:scale-95 flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {editingProductId ? "Confirmar Edição" : "Cadastrar Item no PDV"}
                </button>
              </div>
            </div>

            {/* COLUMN RIGHT: INTELLIGENT PRICING ASSISTANT (4/12) */}
            <div className="lg:col-span-4 flex flex-col gap-4">
              
              {/* Dynamic Advisor Card */}
              <div className="bg-slate-950 border border-white/5 p-5 rounded-2xl space-y-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-sky-500/10 rounded-xl text-sky-400">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[8px] font-black uppercase text-sky-400 tracking-wider">Assistente Inteligente</span>
                    <h5 className="text-xs font-black uppercase text-white mt-0.5">Simulador de Lucro & Markup</h5>
                  </div>
                </div>

                <div className="p-3 bg-slate-900/60 rounded-xl border border-white/5 space-y-3 font-mono">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-slate-500">Custo Unitário:</span>
                    <span className="text-slate-300">{formatCurrency(parsePortugueseNumber(prodCostPrice))}</span>
                  </div>
                  <div className="flex justify-between text-xs font-bold border-b border-dashed border-white/5 pb-2">
                    <span className="text-slate-500">Venda Unitária:</span>
                    <span className="text-sky-350 font-extrabold">{formatCurrency(parsePortugueseNumber(prodPrice))}</span>
                  </div>

                  <div className="flex justify-between text-xs font-bold pt-1">
                    <span className="text-slate-500 flex items-center gap-0.5">
                      Lucro Líquido:
                      <Info className="w-3 h-3 text-slate-600" title="Preço de venda menos o preço de custo" />
                    </span>
                    <span className="text-white font-extrabold">{formatCurrency(pricingCalculations.profit)}</span>
                  </div>
                  
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-slate-500 flex items-center gap-0.5">
                      Margem de Lucro:
                      <Info className="w-3 h-3 text-slate-600" title="Porcentagem de cada venda que se torna lucro direto (Lucro / Venda)" />
                    </span>
                    <span className={`font-black ${pricingCalculations.margin < 15 ? "text-red-400" : pricingCalculations.margin >= 50 ? "text-emerald-400" : "text-emerald-400"}`}>
                      {pricingCalculations.margin.toFixed(1)}%
                    </span>
                  </div>

                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-slate-500 flex items-center gap-0.5">
                      Markup Aplicado:
                      <Info className="w-3 h-3 text-slate-600" title="Porcentagem adicionada sobre o custo para formar o preço de venda (Lucro / Custo)" />
                    </span>
                    <span className="text-slate-300 font-extrabold">{pricingCalculations.markup.toFixed(1)}%</span>
                  </div>
                </div>

                {/* PRICING ADVICE BADGE & REASONING */}
                <div className="p-3 bg-slate-900 border border-white/5 rounded-xl space-y-2 text-xs">
                  <span className={`px-2 py-0.5 rounded border text-[8px] font-black uppercase tracking-wider block w-fit ${pricingAdvisor.color}`}>
                    {pricingAdvisor.badge}
                  </span>
                  <p className="text-[10.5px] text-slate-350 leading-relaxed font-semibold">
                    {pricingAdvisor.message}
                  </p>
                </div>
              </div>

              {/* Informative advice on niches */}
              <div className="bg-slate-950 border border-white/5 p-4 rounded-2xl space-y-3 text-xs leading-relaxed">
                <span className="text-[8.5px] font-black text-slate-500 uppercase tracking-wider block">📐 Dicas Gerais de Precificação</span>
                <p className="text-[10px] text-slate-400">
                  ⚡ <strong>Serviços:</strong> Não possuem estoque. Como a maior parte do custo é sua mão de obra e energia, as margens ideais giram em torno de <strong>70% a 90%</strong>.
                </p>
                <p className="text-[10px] text-slate-400">
                  📦 <strong>Mercadorias / Comércio:</strong> O recomendado pelo SEBRAE é girar em torno de <strong>30% a 50%</strong> de margem bruta para sustentar custos operacionais da loja e impostos.
                </p>
              </div>

            </div>

          </div>
        </form>
      )}

      {activeTab === "categorias" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* COLUMN LEFT: ADD NEW CATEGORY (4/12) */}
          <div className="lg:col-span-4 bg-slate-950 border border-white/5 rounded-2xl p-5 space-y-4 h-fit">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-sky-500/10 rounded-xl text-sky-400">
                <Tag className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[8px] font-black uppercase text-sky-400 tracking-wider">Categorias</span>
                <h5 className="text-xs font-black uppercase text-white mt-0.5">Criar Nova Categoria</h5>
              </div>
            </div>

            <p className="text-[10.5px] text-slate-400 leading-relaxed">
              Crie categorias personalizadas para organizar melhor os seus produtos e serviços no catálogo e na frente de caixa.
            </p>

            <form onSubmit={handleAddCategory} className="space-y-3.5 pt-2">
              <div className="space-y-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-wider">
                  Nome da Categoria
                </label>
                <input
                  type="text"
                  placeholder="Ex: Bebidas Quentes, Eletrônicos"
                  value={newCategoryInput}
                  onChange={(e) => setNewCategoryInput(e.target.value)}
                  className="w-full bg-slate-900 border border-white/10 focus:border-sky-500/50 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 transition-all outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-extrabold text-[10px] uppercase tracking-wider rounded-xl shadow-lg shadow-sky-500/10 cursor-pointer transition-all active:scale-95 flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Criar Categoria
              </button>
            </form>

            {/* Quick Import Market Categories */}
            <div className="pt-3 border-t border-white/5 space-y-2">
              <span className="text-[9px] font-black uppercase text-amber-400 tracking-wider block">
                Pacote de Mercado & Mercearia
              </span>
              <p className="text-[10px] text-slate-400 leading-relaxed font-sans">
                Adicione em 1 clique todas as categorias padrão de mercado (Café da Manhã, Laticínios, Açougue, Limpeza, Grãos, Molhos, Higiene, Adega...):
              </p>
              <button
                type="button"
                onClick={() => {
                  const mercadoCats = PREDEFINED_CATEGORIES_BY_NICHE["mercadinho"];
                  const toAdd = mercadoCats.filter(c => !customCategories.some(cc => cc.toLowerCase() === c.toLowerCase()));
                  if (toAdd.length === 0) {
                    showNotification("Todas as categorias de mercado já estão presentes na sua lista!", "info");
                    return;
                  }
                  setCustomCategories([...customCategories, ...toAdd]);
                  showNotification(`${toAdd.length} categorias de mercado adicionadas com sucesso! 🛒`, "success");
                }}
                className="w-full py-2.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-xl text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all flex items-center justify-center gap-1.5 active:scale-95 shadow-sm"
              >
                <span>🛒 Importar Categorias de Mercado</span>
              </button>
            </div>
          </div>

          {/* COLUMN RIGHT: MANAGE LIST OF CATEGORIES (8/12) */}
          <div className="lg:col-span-8 bg-slate-950 border border-white/5 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <div>
                <h5 className="text-xs font-black uppercase text-white">Categorias Ativas ({customCategories.length})</h5>
                <p className="text-[10px] text-slate-400 mt-0.5 font-semibold">Clique no ícone de lápis para renomear, ou no ícone de lixeira para excluir.</p>
              </div>
              <span className="text-[8.5px] font-black bg-slate-900 text-slate-400 border border-white/5 px-2.5 py-1 rounded-full uppercase tracking-wider">
                {selectedNiche.toUpperCase().replace("_", " ")}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto pr-1">
              {customCategories.length === 0 ? (
                <div className="col-span-2 text-center py-12 text-slate-500 font-medium">
                  Nenhuma categoria cadastrada. Crie uma ao lado!
                </div>
              ) : (
                customCategories.map((cat, idx) => {
                  const productCount = customProducts.filter(p => p.category === cat).length;
                  const isEditing = editingCategoryName === cat;

                  return (
                    <div 
                      key={cat + "_" + idx}
                      className="bg-slate-900/40 border border-white/5 rounded-xl p-3 flex flex-col justify-between hover:border-white/10 transition-colors"
                    >
                      {isEditing ? (
                        <div className="space-y-2.5 w-full">
                          <input
                            type="text"
                            value={editingCategoryNewVal}
                            onChange={(e) => setEditingCategoryNewVal(e.target.value)}
                            className="w-full bg-slate-950 border border-sky-500/50 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSaveCategoryEdit(cat);
                              if (e.key === "Escape") setEditingCategoryName(null);
                            }}
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingCategoryName(null)}
                              className="px-2 py-1 bg-slate-800 text-slate-300 rounded text-[9px] font-black uppercase hover:bg-slate-700"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveCategoryEdit(cat)}
                              className="px-2 py-1 bg-sky-600 text-white rounded text-[9px] font-black uppercase hover:bg-sky-500"
                            >
                              Salvar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2 w-full">
                          <div className="space-y-0.5">
                            <span className="text-xs font-black text-white block">{cat}</span>
                            <span className="text-[9px] font-bold text-slate-500 block">
                              🏷️ {productCount} {productCount === 1 ? "produto vinculado" : "produtos vinculados"}
                            </span>
                          </div>
                          
                          <div className="flex gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartEditCategory(cat)}
                              title="Editar Categoria"
                              className="p-1.5 bg-slate-800/60 hover:bg-slate-700/60 text-sky-400 rounded-lg transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(cat)}
                              title="Excluir Categoria"
                              className="p-1.5 bg-slate-800/60 hover:bg-red-950/60 text-red-400 hover:text-red-300 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Informative footer tip */}
            <div className="p-3 bg-slate-900/60 border border-white/5 rounded-xl text-[10px] text-slate-450 flex items-start gap-2 leading-relaxed font-semibold">
              <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <span>
                💡 <strong>Dica de Integração:</strong> Ao renomear uma categoria, o sistema varre automaticamente todos os produtos e serviços cadastrados que usavam o nome antigo e atualiza para o novo nome de forma instantânea e segura, sem perder o histórico do item!
              </span>
            </div>
          </div>

        </div>
      )}

      {/* VIEW D: BACKUP & STOCK PROTECTION TAB */}
      {activeTab === "seguranca_backup" && (
        <div className="space-y-6 text-left animate-fadeIn">
          {/* HERO BANNER */}
          <div className="bg-gradient-to-r from-emerald-950/60 via-slate-900 to-slate-950 border border-emerald-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
              <div className="flex items-start gap-4">
                <div className="p-3.5 bg-emerald-500/20 border border-emerald-500/30 rounded-2xl text-emerald-400 shrink-0">
                  <ShieldCheck className="w-8 h-8" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-500/20 text-emerald-300 rounded-full text-[10px] font-black uppercase tracking-wider mb-2">
                    🛡️ Blindagem de Estoque Ativa
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-white">
                    Proteção Anti-Perda de Cadastros e Estoque
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed font-sans">
                    Sabemos o enorme trabalho e dedicação que leva para cadastrar seus produtos, códigos de barras, preços e estoque. O seu catálogo conta com <strong>3 camadas independentes de segurança</strong> para garantir que nada se perca jamais!
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto shrink-0">
                <button
                  type="button"
                  onClick={handleExportStockBackup}
                  className="px-5 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-xl shadow-emerald-500/20 cursor-pointer flex items-center justify-center gap-2.5 active:scale-95"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar Backup Completo (JSON)</span>
                </button>
              </div>
            </div>
          </div>

          {/* 3 SECURITY LAYERS BENTO GRID */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-950 border border-emerald-500/20 p-5 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <HardDrive className="w-4 h-4" /> 1ª Camada: Armazenamento Local
                </span>
                <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-md text-[9px] font-bold">
                  Ativo ✅
                </span>
              </div>
              <p className="text-2xl font-black text-white">{customProducts.length} itens</p>
              <p className="text-xs text-slate-400 leading-relaxed font-sans">
                Gravado instantaneamente na memória segura do seu navegador/celular. Funciona mesmo sem internet e não apaga ao recarregar a página.
              </p>
            </div>

            <div className="bg-slate-950 border border-emerald-500/20 p-5 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <Save className="w-4 h-4" /> 2ª Camada: Cópia Espelhada (Backup)
                </span>
                <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-md text-[9px] font-bold">
                  Automático 🔄
                </span>
              </div>
              <p className="text-2xl font-black text-white">{Object.keys(productStockData).length} estoques</p>
              <p className="text-xs text-slate-400 leading-relaxed font-sans">
                A cada produto criado ou estoque alterado, uma cópia espelhada é mantida isolada para restauração imediata caso ocorra qualquer imprevisto.
              </p>
            </div>

            <div className="bg-slate-950 border border-emerald-500/20 p-5 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> 3ª Camada: Nuvem Firestore
                </span>
                <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-md text-[9px] font-bold">
                  Sincronizado ☁️
                </span>
              </div>
              <p className="text-2xl font-black text-white">Conta Vinculada</p>
              <p className="text-xs text-slate-400 leading-relaxed font-sans">
                Quando conectado à sua conta, os dados são sincronizados no banco de dados na nuvem para que você acerte vendas de qualquer dispositivo.
              </p>
            </div>
          </div>

          {/* BACKUP ACTIONS & RESTORE SECTION */}
          <div className="bg-slate-950 border border-white/5 rounded-3xl p-6 sm:p-7 space-y-6">
            <div>
              <h4 className="text-base font-black text-white uppercase tracking-wider flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-emerald-400" />
                Ações de Recuperação e Restauração de Segurança
              </h4>
              <p className="text-xs text-slate-400 mt-1">
                Utilize as ferramentas abaixo sempre que desejar restaurar uma cópia anterior ou importar um arquivo de catálogo salvo.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* RESTORE FROM INTERNAL AUTO-BACKUP */}
              <div className="bg-slate-900/60 border border-white/5 p-5 rounded-2xl space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <span className="text-xs font-black text-white uppercase flex items-center gap-2">
                    🔄 Restaurar da Cópia Interna do Aparelho
                  </span>
                  <p className="text-xs text-slate-400 leading-relaxed font-sans">
                    Carrega a última versão automática gravada pelo sistema. Ideal se algum produto foi editado ou apagado por engano por algum operador.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRestoreFromInternalBackup}
                  className="w-full py-3 bg-slate-800 hover:bg-emerald-600 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <RefreshCw className="w-4 h-4" />
                  Restaurar Cópia de Segurança Agora
                </button>
              </div>

              {/* IMPORT BACKUP JSON FILE */}
              <div className="bg-slate-900/60 border border-white/5 p-5 rounded-2xl space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <span className="text-xs font-black text-white uppercase flex items-center gap-2">
                    📂 Importar Arquivo de Backup do Catálogo
                  </span>
                  <p className="text-xs text-slate-400 leading-relaxed font-sans">
                    Selecione um arquivo de backup (.json) previamente baixado para restaurar todos os produtos e estoques instantaneamente.
                  </p>
                </div>
                <label className="w-full py-3 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md">
                  <Upload className="w-4 h-4" />
                  <span>Selecionar Arquivo de Backup (.json)</span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportBackupFile}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* PEACE OF MIND ACCORDION / GUARANTEE */}
            <div className="p-4 bg-emerald-950/30 border border-emerald-500/20 rounded-2xl text-xs text-emerald-200/90 leading-relaxed space-y-2">
              <div className="flex items-center gap-2 text-emerald-300 font-black uppercase text-[11px]">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                Garantia de Permanência dos Dados:
              </div>
              <ul className="list-disc list-inside space-y-1 text-slate-300 text-[11px] font-sans">
                <li>Ao adicionar novos produtos, a gravação é executada em milissegundos sem travar o aplicativo.</li>
                <li>Ao efetuar login com CPF ou e-mail, os produtos cadastrados são automaticamente vinculados à sua conta.</li>
                <li>O sistema nunca descarta produtos sem que você clique e confirme expressamente a exclusão do item.</li>
                <li>Você pode baixar uma cópia do seu estoque a qualquer momento e guardá-la no seu celular, computador ou WhatsApp.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* LIVE CAMERA PHOTO CAPTURE MODAL */}
      {isCameraModalOpen && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-3 sm:p-4 bg-slate-950/90 backdrop-blur-md animate-fadeIn">
          <div className="bg-slate-900 border-2 border-emerald-500/50 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col text-left">
            {/* Modal Header */}
            <div className="p-4 bg-slate-950 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider">
                    Fotografar Produto 📸
                  </h3>
                  <p className="text-[10px] text-slate-400 font-sans">
                    Enquadre o produto e clique no botão para capturar
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Flip camera button */}
                <button
                  type="button"
                  onClick={handleToggleCameraFacing}
                  className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                  title="Alternar Câmera Frontal / Traseira"
                >
                  <FlipHorizontal className="w-4 h-4 text-emerald-400" />
                  <span className="hidden sm:inline">Virar Câmera</span>
                </button>
                {/* Close button */}
                <button
                  type="button"
                  onClick={stopCameraStream}
                  className="p-2 bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded-xl transition-colors cursor-pointer"
                  title="Fechar Câmera"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Viewfinder / Preview Body */}
            <div className="p-4 space-y-4">
              <div className="relative w-full aspect-square max-h-[380px] bg-black rounded-2xl overflow-hidden border border-white/10 flex items-center justify-center shadow-inner">
                {cameraLoading && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/70 gap-2">
                    <RefreshCw className="w-7 h-7 text-emerald-400 animate-spin" />
                    <span className="text-xs font-bold text-slate-300 uppercase">Iniciando câmera...</span>
                  </div>
                )}

                {!capturedPhotoPreview ? (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    {/* Viewfinder crosshair overlay */}
                    <div className="absolute inset-6 border-2 border-white/30 rounded-2xl pointer-events-none flex items-center justify-center">
                      <div className="w-12 h-12 border border-emerald-400/60 rounded-full" />
                    </div>
                  </>
                ) : (
                  <img
                    src={capturedPhotoPreview}
                    alt="Foto Capturada"
                    className="w-full h-full object-cover animate-fadeIn"
                  />
                )}
              </div>

              {/* Shutter / Confirmation Controls */}
              {!capturedPhotoPreview ? (
                <div className="flex flex-col items-center justify-center py-2">
                  <button
                    type="button"
                    onClick={handleTakeSnapshot}
                    className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-400 border-4 border-white shadow-2xl flex items-center justify-center transition-transform active:scale-90 cursor-pointer shadow-emerald-500/30"
                    title="Tirar Foto"
                  >
                    <Camera className="w-8 h-8 text-slate-950" />
                  </button>
                  <span className="text-[11px] font-black text-slate-300 uppercase tracking-wider mt-2 font-mono">
                    Toque no botão para fotografar 📸
                  </span>
                </div>
              ) : (
                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleRetakeSnapshot}
                    className="flex-1 py-3 bg-slate-800 hover:bg-slate-750 text-slate-200 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Tirar Outra 🔄</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSnapshot}
                    className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
                  >
                    <Check className="w-4 h-4" />
                    <span>Usar esta Foto ✅</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* QUICK INLINE NEW CATEGORY MODAL */}
      {inlineCategoryModalOpen && (
        <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-slate-900 border border-sky-500/40 rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-2xl text-left">
            <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
              <h4 className="text-xs font-black uppercase text-white flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-sky-400" />
                Criar Nova Categoria 🏷️
              </h4>
              <button
                type="button"
                onClick={() => setInlineCategoryModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[10px] text-slate-400 font-sans leading-relaxed">
              Adicione a categoria agora sem perder o preenchimento do produto. Ela será selecionada automaticamente!
            </p>
            <form onSubmit={handleCreateInlineCategory} className="space-y-3">
              <input
                type="text"
                placeholder="Ex: Vestidos & Macacões, Moda Praia, Acessórios..."
                value={inlineCategoryName}
                onChange={(e) => setInlineCategoryName(e.target.value)}
                className="w-full bg-slate-950 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-600 outline-none focus:border-sky-500"
                autoFocus
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setInlineCategoryModalOpen(false)}
                  className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-xl text-xs font-bold uppercase cursor-pointer hover:bg-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-black uppercase cursor-pointer shadow-md shadow-sky-500/20"
                >
                  Criar e Selecionar ✅
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL RÁPIDO: NOTAS & FOTOS DA GALERIA (SEM SAIR DO CADASTRO) */}
      {showRefNotesPhotosModal && (
        <div className="fixed inset-0 z-[620] bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-slate-900 border-2 border-indigo-400/50 rounded-3xl p-4 sm:p-6 max-w-2xl w-full space-y-4 shadow-2xl text-left my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <StickyNote className="w-5 h-5 text-amber-300 shrink-0" />
                <div className="min-w-0">
                  <h4 className="text-base font-black text-white truncate">📝 Notas &amp; Fotos (Sem Sair)</h4>
                  <span className="text-[11px] text-emerald-300 font-bold block">
                    Consulte medidas, preços e fotos da galeria sem perder seu cadastro!
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRefNotesPhotosModal(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-white rounded-xl cursor-pointer touch-manipulation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRefNotesSubTab("notas")}
                className={`min-h-[44px] px-3 py-2 rounded-xl font-black text-xs uppercase flex items-center justify-center gap-2 border cursor-pointer ${
                  refNotesSubTab === "notas"
                    ? "bg-amber-400 text-slate-950 border-amber-300"
                    : "bg-slate-950 text-slate-300 border-white/10"
                }`}
              >
                <StickyNote className="w-4 h-4" />
                <span>Minhas Notas</span>
              </button>
              <button
                type="button"
                onClick={() => setRefNotesSubTab("fotos")}
                className={`min-h-[44px] px-3 py-2 rounded-xl font-black text-xs uppercase flex items-center justify-center gap-2 border cursor-pointer ${
                  refNotesSubTab === "fotos"
                    ? "bg-indigo-500 text-white border-indigo-400"
                    : "bg-slate-950 text-slate-300 border-white/10"
                }`}
              >
                <ImageIcon className="w-4 h-4" />
                <span>Fotos ({pinnedRefPhotos.length})</span>
              </button>
            </div>

            {refNotesSubTab === "notas" ? (
              <div className="space-y-3 text-xs">
                <textarea
                  rows={5}
                  value={regQuickNotes}
                  onChange={(e) => setRegQuickNotes(e.target.value)}
                  placeholder="Anote ou cole aqui preços, códigos, pesos e quantidades..."
                  className="w-full bg-slate-950 border border-amber-400/40 focus:border-amber-400 rounded-xl p-3 text-sm text-white placeholder-slate-500 outline-none"
                />
                {(appNotepadSnap.freeNotes.trim() || appNotepadSnap.draftCalc.trim() || appNotepadSnap.savedNotes.length > 0) && (
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                    {appNotepadSnap.freeNotes.trim() && (
                      <div className="p-2.5 bg-slate-950 rounded-xl border border-white/10">
                        <span className="text-[10px] font-black uppercase text-amber-300 block mb-1">Bloco de Notas:</span>
                        <pre className="text-xs text-slate-100 whitespace-pre-wrap font-sans">{appNotepadSnap.freeNotes}</pre>
                      </div>
                    )}
                    {appNotepadSnap.savedNotes.map((n, idx) => (
                      <div key={n.id || idx} className="p-2.5 bg-slate-950 rounded-xl border border-white/10">
                        <span className="text-[10px] font-bold text-indigo-300 block mb-1">{n.folder || "Nota Salva"}</span>
                        <pre className="text-xs text-slate-100 whitespace-pre-wrap font-sans">{n.text}</pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3 text-xs">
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
                    flushProdDraftRef.current();
                    refPhotoInputRef.current?.click();
                  }}
                  className="w-full min-h-[46px] px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-white font-black text-xs uppercase rounded-xl flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>{isLoadingRefPhoto ? "Carregando foto..." : "+ Importar Fotos da Galeria"}</span>
                </button>
                {refPhotoError && (
                  <div className="p-2 bg-rose-950/60 border border-rose-500/40 rounded-xl text-rose-200">{refPhotoError}</div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[340px] overflow-y-auto">
                  {pinnedRefPhotos.map((photo) => (
                    <div key={photo.id} className="p-2 bg-slate-950 rounded-2xl border border-white/10 space-y-2">
                      <div className="relative rounded-xl overflow-hidden bg-slate-900 aspect-[4/3]">
                        <img
                          src={photo.dataUrl}
                          alt={photo.label}
                          onClick={() => setZoomedRefPhoto(photo)}
                          className="w-full h-full object-contain cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() => setZoomedRefPhoto(photo)}
                          className="absolute bottom-2 right-2 px-2 py-1 bg-slate-950/85 text-white text-[10px] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                        >
                          <Maximize2 className="w-3 h-3" />
                          <span>Ampliar</span>
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-200 truncate">{photo.label}</span>
                        <button
                          type="button"
                          onClick={() => handleRemovePinnedRefPhoto(photo.id)}
                          className="p-1.5 bg-rose-500/15 text-rose-300 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => setShowRefNotesPhotosModal(false)}
                className="min-h-[44px] px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase rounded-xl cursor-pointer"
              >
                Voltar para o Cadastro ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {zoomedRefPhoto && (
        <div
          className="fixed inset-0 z-[630] bg-black/95 flex flex-col items-center justify-center p-4"
          onClick={() => setZoomedRefPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setZoomedRefPhoto(null)}
            className="mb-3 px-4 py-2 bg-slate-800 text-white font-black text-xs uppercase rounded-xl cursor-pointer"
          >
            Fechar Zoom ✕
          </button>
          <img
            src={zoomedRefPhoto.dataUrl}
            alt={zoomedRefPhoto.label}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-full object-contain rounded-2xl"
          />
        </div>
      )}

      {pendingConfirmAction && (
        <div
          className="fixed inset-0 z-[700] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPendingConfirmAction(null)}
        >
          <div
            className="bg-slate-900 border border-rose-500/35 rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-2xl bg-rose-500/20 text-rose-400 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-black uppercase text-white">{pendingConfirmAction.title}</h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">{pendingConfirmAction.message}</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingConfirmAction(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs uppercase cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = pendingConfirmAction.onConfirm;
                  setPendingConfirmAction(null);
                  fn();
                }}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase cursor-pointer"
              >
                {pendingConfirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
