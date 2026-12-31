import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import webpush from "web-push";
import { prisma } from "@/lib/prisma";

const VAPID_FILE = path.resolve(/* turbopackIgnore: true */ process.cwd(), "storage", "vapid.json");

type Notice = {
  clinicId: string;
  userId?: string | null;
  title: string;
  body: string;
  href?: string;
  email?: string | null;
  phone?: string | null;
};

async function vapidKeys() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  }
  try {
    const saved = JSON.parse(await readFile(VAPID_FILE, "utf8")) as { publicKey: string; privateKey: string };
    if (saved.publicKey && saved.privateKey) return saved;
  } catch {
    // Generate a local pair the first time push is used.
  }
  const generated = webpush.generateVAPIDKeys();
  await mkdir(path.dirname(VAPID_FILE), { recursive: true });
  await writeFile(VAPID_FILE, JSON.stringify(generated), { mode: 0o600 });
  return generated;
}

export async function pushPublicKey() {
  const keys = await vapidKeys();
  return keys.publicKey;
}

async function logDelivery(input: {
  clinicId: string;
  userId?: string | null;
  channel: "EMAIL" | "PUSH" | "SMS" | "WHATSAPP";
  status: "SENT" | "SKIPPED" | "FAILED";
  title: string;
  detail: string;
}) {
  await prisma.deliveryLog.create({ data: input });
}

async function sendEmail(clinicId: string, userId: string | null | undefined, to: string, title: string, body: string) {
  const host = process.env.SMTP_HOST;
  if (!host) {
    await logDelivery({
      clinicId,
      userId,
      channel: "EMAIL",
      status: "SKIPPED",
      title,
      detail: "Email pret konfigurimin e SMTP_HOST.",
    });
    return;
  }
  try {
    const transport = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD ?? "" }
        : undefined,
    });
    await transport.sendMail({
      from: process.env.SMTP_FROM ?? "LalVexa VetPet <noreply@lalvexa.al>",
      to,
      subject: title,
      text: body,
    });
    await logDelivery({ clinicId, userId, channel: "EMAIL", status: "SENT", title, detail: "Email u dërgua." });
  } catch {
    await logDelivery({ clinicId, userId, channel: "EMAIL", status: "FAILED", title, detail: "Email nuk u dërgua." });
  }
}

async function sendPush(clinicId: string, userId: string, title: string, body: string, href?: string) {
  const subscriptions = await prisma.pushSubscription.findMany({ where: { userId } });
  if (subscriptions.length === 0) {
    await logDelivery({
      clinicId,
      userId,
      channel: "PUSH",
      status: "SKIPPED",
      title,
      detail: "Pronari nuk ka aktivizuar njoftimet push.",
    });
    return;
  }
  const keys = await vapidKeys();
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:njoftime@lalvexa.al", keys.publicKey, keys.privateKey);
  for (const subscription of subscriptions) {
    try {
      await webpush.sendNotification(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        JSON.stringify({ title, body, href: href ?? "/portali" }),
      );
      await logDelivery({ clinicId, userId, channel: "PUSH", status: "SENT", title, detail: "Njoftimi push u dërgua." });
    } catch {
      await prisma.pushSubscription.delete({ where: { id: subscription.id } }).catch(() => undefined);
      await logDelivery({ clinicId, userId, channel: "PUSH", status: "FAILED", title, detail: "Abonimi push nuk është më i vlefshëm." });
    }
  }
}

async function sendOfficial(channel: "SMS" | "WHATSAPP", clinicId: string, userId: string | null | undefined, phone: string, title: string, body: string) {
  const provider = channel === "SMS" ? process.env.SMS_PROVIDER : process.env.WHATSAPP_PROVIDER;
  const url = channel === "SMS" ? process.env.SMS_API_URL : process.env.WHATSAPP_API_URL;
  const token = channel === "SMS" ? process.env.SMS_API_TOKEN : process.env.WHATSAPP_TOKEN;
  if (provider !== "official" || !url || !token) {
    await logDelivery({
      clinicId,
      userId,
      channel,
      status: "SKIPPED",
      title,
      detail: channel === "SMS"
        ? "SMS pret ofruesin zyrtar dhe kredencialet e tij."
        : "WhatsApp pret ofruesin zyrtar dhe kredencialet e tij.",
    });
    return;
  }
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ to: phone, text: `${title}\n${body}` }),
    });
    await logDelivery({
      clinicId,
      userId,
      channel,
      status: response.ok ? "SENT" : "FAILED",
      title,
      detail: response.ok ? `${channel} u dërgua.` : `${channel} u refuzua nga ofruesi.`,
    });
  } catch {
    await logDelivery({ clinicId, userId, channel, status: "FAILED", title, detail: `${channel} nuk u dërgua.` });
  }
}

export async function notifyOwner(input: Notice) {
  const clinic = await prisma.clinic.findUnique({ where: { id: input.clinicId } });
  if (!clinic) return;

  await prisma.notification.create({
    data: {
      clinicId: input.clinicId,
      userId: input.userId ?? null,
      title: input.title,
      body: input.body,
      href: input.href,
    },
  });

  if (clinic.notifyEmail && input.email) {
    await sendEmail(input.clinicId, input.userId, input.email, input.title, input.body);
  }
  if (clinic.notifyPush && input.userId) {
    await sendPush(input.clinicId, input.userId, input.title, input.body, input.href);
  }
  if (clinic.notifySms && input.phone) {
    await sendOfficial("SMS", input.clinicId, input.userId, input.phone, input.title, input.body);
  }
  if (clinic.whatsappEnabled && input.phone) {
    await sendOfficial("WHATSAPP", input.clinicId, input.userId, input.phone, input.title, input.body);
  }
}

export async function notifyClinicStaff(clinicId: string, title: string, body: string, href: string) {
  const staff = await prisma.user.findMany({
    where: { clinicId, active: true, role: { in: ["CLINIC_ADMIN", "CLINIC_DIRECTOR", "RECEPTION"] } },
    select: { id: true },
  });
  if (staff.length === 0) {
    await prisma.notification.create({ data: { clinicId, title, body, href } });
    return;
  }
  await prisma.notification.createMany({
    data: staff.map((user) => ({ clinicId, userId: user.id, title, body, href })),
  });
}
