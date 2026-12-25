export type ItemStatus = "matched" | "pending";
export type Item = {
  id: number;
  clientName: string;
  supplierName: string | null;
  supplierSku: string | null;
  quantity: number;
  unit: string;
  unitPriceKopecks: number | null;
  lineTotalKopecks: number | null;
  shippingEta: string | null;
  status: ItemStatus;
};
export type Order = {
  number: string;
  paymentStatus: "unpaid" | "paid";
  processingStage?: "accepted" | "matching" | "offered" | "confirmed";
  processedCount: number;
  totalCount: number;
  currency: "RUB";
  totalKopecks: number;
  payer: {name: string; inn: string; kpp: string; address: string; email: string; isFictional: boolean; note: string};
  invoice: {number: string; filename: string; url: string; isTraining: boolean; note: string};
  items: Item[];
  processingNote: string;
};
export type ScenarioId = "accepted" | "matching" | "offered" | "confirmed" | "paid";
export type DisplayStatus = "matched" | "pending" | "excluded";
export type DisplayItem = Omit<Item, "status"> & {status: DisplayStatus};

export const stages = ["Заявка принята", "Подбор товаров", "Предложение готово", "Согласовано"] as const;
export const scenarios: {id: ScenarioId; label: string}[] = [
  {id: "accepted", label: "Заявка принята"},
  {id: "matching", label: "Подбор · 9 из 10"},
  {id: "offered", label: "Предложение на 9 позиций"},
  {id: "confirmed", label: "Согласовано · не оплачено"},
  {id: "paid", label: "Согласовано · оплачено"},
];

export const defaultScenario: ScenarioId = "matching";

export function scenarioFromOrder(order: Order): ScenarioId {
  if (order.processingStage === "confirmed") return order.paymentStatus === "paid" ? "paid" : "confirmed";
  if (order.processingStage) return order.processingStage;
  if (order.processedCount === 0) return "accepted";
  return order.processedCount < order.totalCount ? "matching" : "offered";
}

const details: Record<ScenarioId, {
  stage: number;
  payment: "not-issued" | "unpaid" | "paid";
  title: string;
  description: string;
  next: string;
  action: "none" | "confirm" | "download";
}> = {
  accepted: {
    stage: 0, payment: "not-issued", title: "Заявка принята",
    description: "Мы получили список товаров и передали его специалисту. Цены и сроки будут видны после подбора.",
    next: "Специалист начнёт подбор товаров. От вас пока ничего не требуется.", action: "none",
  },
  matching: {
    stage: 1, payment: "unpaid", title: "Подбираем товары",
    description: "Девять позиций уже оценены. Для тройника DN160/110 ещё ищем предложение.",
    next: "Дождитесь подбора оставшейся позиции. Можно скачать предварительный учебный счёт на 9 позиций.", action: "none",
  },
  offered: {
    stage: 2, payment: "unpaid", title: "Предложение готово",
    description: "В этом сценарии одна неподобранная позиция исключена по согласованию. Предложение включает 9 товаров.",
    next: "Проверьте состав и подтвердите предложение. Это действие меняет только демонстрационный сценарий.", action: "confirm",
  },
  confirmed: {
    stage: 3, payment: "unpaid", title: "Предложение согласовано",
    description: "Состав из 9 позиций согласован. По условиям демонстрации подбор завершён, осталось получить оплату.",
    next: "Скачайте учебный счёт. В прототипе нет реальной оплаты.", action: "download",
  },
  paid: {
    stage: 3, payment: "paid", title: "Предложение согласовано",
    description: "В демонстрационном сценарии оплата получена. Товары готовятся к отгрузке в указанные сроки.",
    next: "Ожидайте отгрузку. Счёт остаётся доступен для скачивания.", action: "none",
  },
};

export function getOrderView(order: Order, scenario: ScenarioId) {
  const metadata = details[scenario];
  const items: DisplayItem[] = order.items.map((item) => {
    if (scenario === "accepted") {
      return {...item, status: "pending", supplierName: null, supplierSku: null,
        unitPriceKopecks: null, lineTotalKopecks: null, shippingEta: null};
    }
    if (item.status === "pending" && metadata.stage >= 2) {
      return {...item, status: "excluded"};
    }
    return {...item};
  });
  const matched = items.filter(item => item.status === "matched");
  const pendingCount = items.filter(item => item.status === "pending").length;
  const excludedCount = items.filter(item => item.status === "excluded").length;
  const totalKopecks = matched.reduce((sum, item) => sum + (item.lineTotalKopecks ?? 0), 0);
  return {...metadata, items, matchedCount: matched.length, pendingCount, excludedCount,
    totalCount: items.length, totalKopecks, invoiceAvailable: matched.length > 0 && scenario !== "accepted"};
}

const rubles = new Intl.NumberFormat("ru-RU", {style: "currency", currency: "RUB", minimumFractionDigits: 0, maximumFractionDigits: 2});
export function money(kopecks: number | null) {
  return kopecks === null ? "—" : rubles.format(kopecks / 100);
}

export function verifyOrder(order: Order) {
  if (!order.payer.isFictional || !order.invoice.isTraining) throw new Error("Expected training data");
  if (order.items.length !== order.totalCount) throw new Error("Incorrect item count");
  let sum = 0, count = 0;
  const ids = new Set<number>();
  for (const item of order.items) {
    if (ids.has(item.id) || !Number.isInteger(item.quantity) || item.quantity <= 0) throw new Error("Invalid item");
    ids.add(item.id);
    if (item.status === "matched") {
      if (!item.supplierName || item.unitPriceKopecks === null || !Number.isSafeInteger(item.unitPriceKopecks) ||
          item.unitPriceKopecks < 0 || item.lineTotalKopecks !== item.quantity * item.unitPriceKopecks) {
        throw new Error("Incorrect position " + item.id);
      }
      sum += item.lineTotalKopecks;
      count++;
    } else if (item.status === "pending") {
      if (item.supplierName !== null || item.unitPriceKopecks !== null || item.lineTotalKopecks !== null) {
        throw new Error("Pending position must not contain price");
      }
    } else throw new Error("Unrecognized position status");
  }
  if (sum !== order.totalKopecks || count !== order.processedCount) throw new Error("Incorrect order total");
  return true;
}
