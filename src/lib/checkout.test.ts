import { describe, expect, it } from "vitest";
import { restoreCart } from "./cart-storage";
import { BANK_DETAILS, bankDetailsText, createPayment, nbuPayload, paymentPurpose } from "./payment";
import { orderSchema, telegramOrderText } from "./order-schema";

const item = { key: "abetka", slug: "abetka", title: "Смачненька абетка", qty: 1, price: "400 грн", priceValue: 400, cover: "/cover.png" };
const order = { firstName: "Тест", lastName: "Перевірка", patronymic: "Тестович", phone: "+380000000000",
  messenger: "Telegram" as const, telegram: "@test", address: "Київ, тестова адреса", branch: "12",
  delivery: "nova-poshta" as const, consent: true as const, comment: "Тест", items: [item] };

describe("cart persistence", () => {
  it("restores books, quantity and total after reload", () => {
    const items = restoreCart(JSON.stringify([{ ...item, qty: 2 }]));
    expect(items).toEqual([{ ...item, qty: 2 }]);
    expect(items.reduce((sum, entry) => sum + entry.priceValue * entry.qty, 0)).toBe(800);
  });
  it("retains separate cover variants", () => {
    const items = restoreCart(JSON.stringify([{ ...item, key: "kupala::М’яка", slug: "kupala", variant: "М’яка", priceValue: 300 }]));
    expect(items[0]?.key).toBe("kupala::М’яка");
    expect(items[0]?.priceValue).toBe(300);
  });
  it("rejects invalid storage safely", () => {
    expect(restoreCart("broken")).toEqual([]);
    expect(restoreCart(JSON.stringify([{ ...item, qty: -2 }]))).toEqual([]);
  });
});

describe("checkout fields", () => {
  it.each(["Telegram", "Viber", "WhatsApp"] as const)("accepts %s and still requires phone", (messenger) => {
    expect(orderSchema.safeParse({ ...order, messenger }).success).toBe(true);
    expect(orderSchema.safeParse({ ...order, messenger, phone: "" }).success).toBe(false);
  });
  it.each(["nova-poshta", "ukrposhta"] as const)("requires separate address and branch for %s", (delivery) => {
    expect(orderSchema.safeParse({ ...order, delivery }).success).toBe(true);
    expect(orderSchema.safeParse({ ...order, delivery, address: "" }).success).toBe(false);
    expect(orderSchema.safeParse({ ...order, delivery, branch: "" }).success).toBe(false);
  });
  it("allows pickup without address or branch", () => {
    expect(orderSchema.safeParse({ ...order, delivery: "pickup", address: "", branch: "" }).success).toBe(true);
  });
  it("requires consent", () => {
    expect(orderSchema.safeParse({ ...order, consent: false }).success).toBe(false);
  });
  it("includes messenger, separate delivery fields, total and purpose in Telegram spoilers", () => {
    const message = telegramOrderText(orderSchema.parse({ ...order, messenger: "WhatsApp" }), 400, paymentPurpose(order.items));
    expect(message).toContain("*Месенджер:* ||WhatsApp||");
    expect(message).toContain("*Адреса:* ||Київ, тестова адреса||");
    expect(message).toContain("*Номер відділення:* ||12||");
    expect(message).toContain("*Сума:* 400 грн");
    expect(message).toContain("*Призначення платежу:* ||Оплата за книгу: Смачненька абетка||");
    expect(message).toContain("Смачненька абетка × 1");
  });
});

describe("payment", () => {
  it("generates singular purpose for one book", () => {
    expect(paymentPurpose([item])).toBe("Оплата за книгу: Смачненька абетка");
  });
  it("lists multiple books with quantities", () => {
    expect(paymentPurpose([{ ...item, qty: 2 }, { title: "Уламки", qty: 1 }])).toBe("Оплата за книги: Смачненька абетка × 2, Уламки");
  });
  it("encodes exactly 12 lines, accurate amount and UTF-8 in unpadded Base64URL", () => {
    const purpose = paymentPurpose([item]);
    const payment = createPayment(400, purpose);
    const encoded = payment.url.replace("https://bank.gov.ua/qr/", "");
    const decoded = Buffer.from(encoded, "base64url").toString("utf8");
    expect(decoded).toBe(nbuPayload(400, purpose));
    expect(decoded.split("\n")).toHaveLength(12);
    expect(decoded.split("\n")[7]).toBe("UAH400.00");
    expect(decoded.split("\n")[11]).toBe("Оплата за книгу: Смачненька абетка");
    expect(encoded).not.toContain("=");
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
  });
  it("uses the supplied bank details", () => {
    expect(BANK_DETAILS).toEqual({ recipient: "ФОП Рудика Ірина Валентинівна", iban: "UA603220010000026008330102738", taxId: "3028918604", bank: "Акціонерне товариство УНІВЕРСАЛ БАНК", mfo: "322001", bankCode: "21133352" });
    expect(bankDetailsText("Оплата за книгу: Уламки")).toContain("Призначення платежу: Оплата за книгу: Уламки");
  });
  it("rejects nonpositive payment amount", () => {
    expect(() => createPayment(0, "Оплата")).toThrow();
  });
});