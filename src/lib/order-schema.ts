import { z } from "zod";

export const orderSchema = z.object({
  firstName: z.string().trim().min(1, "Введіть ім'я").max(80),
  lastName: z.string().trim().min(1, "Введіть прізвище").max(80),
  patronymic: z.string().trim().min(1, "Введіть по батькові").max(80),
  phone: z.string().trim().min(9, "Введіть номер телефону").max(40),
  messenger: z.enum(["Telegram", "Viber", "WhatsApp"]),
  telegram: z.string().trim().max(80).default(""),
  address: z.string().trim().max(300).default(""),
  branch: z.string().trim().max(80).default(""),
  delivery: z.enum(["nova-poshta", "ukrposhta", "pickup"]),
  consent: z.literal(true, { errorMap: () => ({ message: "Потрібна згода на обробку персональних даних" }) }),
  comment: z.string().trim().max(1000).default(""),
  items: z.array(z.object({
    slug: z.string().trim().min(1).max(100),
    title: z.string().trim().min(1).max(200),
    variant: z.string().trim().max(80).optional(),
    qty: z.number().int().min(1).max(99),
    price: z.string().trim().max(50),
    priceValue: z.number().finite().positive().max(1000000),
  })).min(1, "Кошик порожній").max(20),
}).superRefine((data, ctx) => {
  if (data.delivery !== "pickup") {
    if (!data.address) ctx.addIssue({ code: "custom", path: ["address"], message: "Вкажіть адресу доставки" });
    if (!data.branch) ctx.addIssue({ code: "custom", path: ["branch"], message: "Вкажіть номер відділення" });
  }
});

export type OrderInput = z.input<typeof orderSchema>;
export type ValidatedOrder = z.output<typeof orderSchema>;

const deliveryLabels = { "nova-poshta": "Нова пошта", ukrposhta: "Укрпошта", pickup: "Самовивіз" };
const escape = (value: string) => value.replace(/[_*\[\]()~`>#+\-=|{}.!\\]/g, "\\$&");
const spoiler = (value: string) => `||${escape(value)}||`;

export function telegramOrderText(data: ValidatedOrder, total: number, purpose: string) {
  const lines = data.items.map((item, index) => `${index + 1}\\. ${spoiler(`${item.title} × ${item.qty} (${item.price})`)}`).join("\n");
  return `📚 *Нове замовлення книг*\n\n` +
    `*ПІБ:* ${spoiler(`${data.lastName} ${data.firstName} ${data.patronymic}`)}\n` +
    `*Телефон:* ${spoiler(data.phone)}\n*Месенджер:* ${spoiler(data.messenger)}\n` +
    `*Telegram контакт:* ${spoiler(data.messenger === "Telegram" ? data.telegram || "—" : "—")}\n` +
    `*Доставка:* ${escape(deliveryLabels[data.delivery])}\n` +
    `*Адреса:* ${spoiler(data.delivery === "pickup" ? "—" : data.address)}\n` +
    `*Номер відділення:* ${spoiler(data.delivery === "pickup" ? "—" : data.branch)}\n` +
    `*Коментар:* ${spoiler(data.comment || "—")}\n\n` +
    `*Книги:*\n${lines}\n\n*Сума:* ${escape(`${total} грн`)}\n` +
    `*Призначення платежу:* ${spoiler(purpose)}`;
}