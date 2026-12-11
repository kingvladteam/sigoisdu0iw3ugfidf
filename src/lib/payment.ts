export const BANK_DETAILS = {
  recipient: "ФОП Рудика Ірина Валентинівна",
  iban: "UA603220010000026008330102738",
  taxId: "3028918604",
  bank: "Акціонерне товариство УНІВЕРСАЛ БАНК",
  mfo: "322001",
  bankCode: "21133352",
} as const;

export type PaymentItem = { title: string; qty: number; priceValue: number };
export type PaymentSummary = { total: number; purpose: string; url: string };

export function paymentPurpose(items: readonly Pick<PaymentItem, "title" | "qty">[]) {
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  return `Оплата за ${count === 1 ? "книгу" : "книги"}: ${items.map((item) => `${item.title}${item.qty > 1 ? ` × ${item.qty}` : ""}`).join(", ")}`;
}

export function nbuPayload(total: number, purpose: string) {
  if (!Number.isFinite(total) || total <= 0) throw new Error("Некоректна сума оплати");
  // UTF-8, twelve LF-separated fields; the final reserved field is omitted.
  return ["BCD", "002", "1", "UCT", "", BANK_DETAILS.recipient, BANK_DETAILS.iban,
    `UAH${total.toFixed(2)}`, BANK_DETAILS.taxId, "", "", purpose.replace(/[\r\n]+/g, " ")].join("\n");
}

export function createPayment(total: number, purpose: string): PaymentSummary {
  const bytes = new TextEncoder().encode(nbuPayload(total, purpose));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  const encoded = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return { total, purpose, url: `https://bank.gov.ua/qr/${encoded}` };
}

export function bankDetailsText(purpose: string) {
  return `Отримувач: ${BANK_DETAILS.recipient}\nIBAN: ${BANK_DETAILS.iban}\nІПН/ЄДРПОУ: ${BANK_DETAILS.taxId}\nБанк: ${BANK_DETAILS.bank}\nМФО: ${BANK_DETAILS.mfo}\nЄДРПОУ Банку: ${BANK_DETAILS.bankCode}\nПризначення платежу: ${purpose}`;
}