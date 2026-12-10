export type UserRole =
  | "super_admin"
  | "manager"
  | "pcp"
  | "operator"
  /** Acompanhamento de prazos de venda (somente área Comercial) */
  | "comercial"
  /** Pedidos de compras e vínculos com itens (somente Compras) */
  | "compras"
  /** Logística + almoxarifado (linhas em `operator_lines`) */
  | "logistica"
  /** Só a aba Faturamento (listas de embarque / NF) */
  | "faturamento"
  /** Valor comum em `profiles.role` no Supabase; tratado como manager nas permissões */
  | "admin";
export type OrderStatus =
  | "imported"
  | "planning"
  | "in_production"
  | "ready"
  | "finished"
  | "delayed";
export type ItemStatus =
  | "waiting"
  | "scheduled"
  | "completed"
  | "delayed";

export interface Company {
  id: string;
  name: string;
  logo_url: string | null;
  import_path: string | null;
  orders_path: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  company_id: string | null;
  full_name: string;
  email: string;
  role: UserRole;
  /** Cargos extras além do `role` principal (ex.: Compras + Faturamento). */
  extra_roles?: UserRole[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductionLine {
  id: string;
  company_id: string;
  name: string;
  is_active: boolean;
  is_almoxarifado?: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: string;
  company_id: string;
  order_number: string;
  client_name: string;
  delivery_deadline: string | null;
  pcp_deadline: string | null;
  production_deadline: string | null;
  status: OrderStatus;
  pdf_path: string | null;
  folder_path: string | null;
  notes: string | null;
  /** Texto livre do Comercial para o PCP (`orders.comercial_pcp_observation`). Opcional até migrar o SQL. */
  comercial_pcp_observation?: string | null;
  comercial_pcp_observation_by?: string | null;
  comercial_pcp_observation_at?: string | null;
  /** Resposta do PCP ao recado do Comercial */
  pcp_reply_comercial_observation?: string | null;
  pcp_reply_comercial_observation_by?: string | null;
  pcp_reply_comercial_observation_at?: string | null;
  created_at: string;
  updated_at: string;
  finished_at: string | null;
  created_by: string | null;
}

export interface OrderItem {
  id: string;
  order_id: string;
  item_number: number;
  /** Código no PDF TOTVS (ex. HF-071); opcional até migrar SQL */
  product_code?: string | null;
  description: string;
  quantity: number;
  line_id: string | null;
  pcp_deadline: string | null;
  production_start: string | null;
  production_end: string | null;
  status: ItemStatus;
  completed_at: string | null;
  completed_by: string | null;
  /** Início REAL da produção (botão Iniciar na Linha). Fim real = completed_at. */
  production_started_at?: string | null;
  production_started_by?: string | null;
  notes: string | null;
  supplied_at: string | null;
  /** Abastecido/separado no painel Almoxarifado (timestamp). */
  almox_supplied_at?: string | null;
  /** Quem marcou como abastecido no Almox (auth.users ou profiles.id). */
  almox_supplied_by?: string | null;
  /** true quando almox_supplied_* foi gravado pela finalização da produção (`production_end`). */
  almox_supplied_auto?: boolean | null;
  /** Data em que a logística pretende abastecer o item na linha. */
  supply_planned_date?: string | null;
  /** partial = faltando peça; full = abastecido. */
  supply_status?: "partial" | "full" | null;
  supply_status_at?: string | null;
  supply_status_by?: string | null;
  /** Número do pedido de compras (matéria-prima) */
  pc_number: string | null;
  /** Data prevista de entrega do PC (matéria-prima) — início/fim de produção não podem ser antes */
  pc_delivery_date: string | null;
  /** Alerta de sync Omie: null | removido_no_omie | divergente_no_omie */
  omie_sync_flag?: string | null;
  /** Texto do alerta Omie para o operador (tela /pedidos) */
  omie_sync_detail?: string | null;
  /** Chave Omie do item (sync incremental) */
  omie_codigo_item?: number | null;
  /** Motor de vazão — sincroniza etiqueta ↔ certificado */
  motor_espessura_papel_mm?: number | null;
  motor_material?: string | null;
  motor_tem_coroa?: boolean | null;
  motor_num_elementos?: number | null;
  motor_vazao?: number | null;
  motor_dpi?: number | null;
  motor_dpf?: number | null;
  created_at: string;
  updated_at: string;
}

export interface Holiday {
  id: string;
  company_id: string;
  date: string;
  description: string;
  is_recurring: boolean;
  created_at: string;
}

/** Catálogo de caixas de papelão (etiqueta de embalagem). */
export interface PackagingBox {
  id: string;
  company_id: string;
  code: string;
  name: string;
  length_cm: number;
  width_cm: number;
  height_cm: number;
  empty_weight_kg: number | null;
  stock_quantity: number;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export type PackagingVolumeStatus =
  | "pending"
  | "generated"
  | "printed"
  | "scanned";

/** Peça(s) de um item de pedido dentro de um volume. */
export interface PackagingVolumeItem {
  volume_id: string;
  order_item_id: string;
  piece_quantity: number;
  product_code?: string | null;
  description?: string;
}

/** Uma linha = uma etiqueta de embalagem = uma caixa física. */
export interface PackagingVolume {
  id: string;
  company_id: string;
  order_id: string;
  order_item_id: string;
  box_id: string;
  piece_quantity: number;
  weight_kg: number | null;
  sequence: number;
  qr_token: string;
  status: PackagingVolumeStatus;
  scanned_at: string | null;
  scanned_by: string | null;
  created_at: string;
  updated_at: string;
  items?: PackagingVolumeItem[];
}

export type ShippingListStatus = "open" | "finalized" | "ready_to_invoice" | "invoiced" | "collected";

/** Uma lista de embarque por pedido. */
export interface ShippingList {
  id: string;
  company_id: string;
  order_id: string;
  status: ShippingListStatus;
  received_by_name: string | null;
  received_at: string | null;
  finalized_at: string | null;
  invoiced_at?: string | null;
  collected_at?: string | null;
  /** Número da NF-e no Omie (quando emitida). */
  nfe_number?: string | null;
  cargo_photo_url?: string | null;
  cargo_photo_path?: string | null;
  cargo_photo_taken_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderWithItems extends Order {
  items: OrderItem[];
}

/** Atualização parcial do fio Comercial ↔ PCP no pedido (API PATCH / estado local). */
export type OrderComercialThreadPatch = Partial<
  Pick<
    Order,
    | "comercial_pcp_observation"
    | "comercial_pcp_observation_by"
    | "comercial_pcp_observation_at"
    | "pcp_reply_comercial_observation"
    | "pcp_reply_comercial_observation_by"
    | "pcp_reply_comercial_observation_at"
  >
>;

export interface OrderItemWithLine extends OrderItem {
  production_line?: ProductionLine;
  order?: Order;
}

