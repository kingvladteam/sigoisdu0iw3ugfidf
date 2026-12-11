import { z } from "zod";
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

import { orderSchema, telegramOrderText } from "./order-schema";
import { createPayment, paymentPurpose } from "./payment";

const CHAT_IDS = ["1012973976", "547097325"];

export const sendOrder = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => orderSchema.parse(data))
  .handler(async ({ data }) => {
    const url = process.env['SUPABASE_URL'] || import.meta.env.VITE_SUPABASE_URL || "https://etnvnggxctkputfablwn.supabase.co";
    const key = process.env['SUPABASE_PUBLISHABLE_KEY'] || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_yL8Gm6WJmK3Capsy01KOAQ_vye4Ew_m";
    const baseSlug = (s: string) => s.split("::")[0];
    if (!url || !key) throw new Error("Не вдалося перевірити доступність книг. Спробуйте пізніше.");
    const catalog = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      } },
    });
    const { data: rows, error } = await catalog.from("books")
      .select("slug, title, order_enabled, hidden, price_value, variants")
      .in("slug", data.items.map((item) => baseSlug(item.slug)));
    if (error) console.error("Catalog check failed", error);
    if (error) throw new Error("Не вдалося перевірити доступність книг. Спробуйте пізніше.");
    const verifiedItems = data.items.map((item) => {
      const book = rows?.find((row) => row.slug === baseSlug(item.slug));
      if (!book || book.hidden || !book.order_enabled || !book.price_value || book.price_value <= 0) {
        throw new Error("Одна з книг ще недоступна для замовлення. Оновіть кошик.");
      }
      const variants = z.array(z.object({ label: z.string(), priceValue: z.number().positive().optional(), price_value: z.number().positive().optional() })
        .transform((entry) => ({ label: entry.label, priceValue: entry.price_value ?? entry.priceValue ?? 0 }))).safeParse(book.variants);
      const variantLabel = item.variant ?? item.slug.split("::")[1];
      const variant = variants.success ? variants.data.find((entry) => entry.label === variantLabel) : undefined;
      if (variants.success && variants.data.length > 0 && !variant) {
        throw new Error("Оберіть доступний варіант обкладинки та оновіть кошик.");
      }
      const priceValue = variant?.priceValue ?? book.price_value;
      if (priceValue !== item.priceValue) throw new Error("Ціна книги змінилася. Видаліть її з кошика та додайте знову.");
      const title = book.title || item.title;
      return { ...item, title: variant ? `${title} (${variant.label})` : title, priceValue, price: `${priceValue} грн` };
    });
    const token = process.env['TELEGRAM_BOT_TOKEN'];
    if (!token) throw new Error("Відправка замовлень тимчасово недоступна. Спробуйте пізніше.");
    const totalSum = verifiedItems.reduce((sum, item) => sum + item.qty * item.priceValue, 0);
    const purpose = paymentPurpose(verifiedItems);
    const payment = createPayment(totalSum, purpose);
    const text = telegramOrderText({ ...data, items: verifiedItems }, totalSum, purpose);

    let delivered = 0;

    for (const chatId of CHAT_IDS) {
      try {
        const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: "MarkdownV2",
          disable_web_page_preview: true,
        }),
      });

        if (res.ok) {
          const result = await res.json() as { ok?: boolean };
          if (result.ok) delivered += 1;
        } else {
          console.error("Telegram delivery failed", res.status);
        }
      } catch {
        console.error("Telegram delivery failed: network error");
      }
    }

    if (delivered === 0) {
      throw new Error("Не вдалося надіслати замовлення. Спробуйте ще раз.");
    }

    return { ok: true, payment };
  });
