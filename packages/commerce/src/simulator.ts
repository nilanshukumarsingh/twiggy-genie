import { EventEmitter } from "node:events";
import { prisma, type OrderStatus } from "@twiggy/db";

const TRANSITION_ORDER: readonly OrderStatus[] = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

const TRANSITION_NOTES: Record<OrderStatus, string> = {
  PLACED: "Order received by Twiggy Genie.",
  ACCEPTED: "Restaurant accepted your simulated order.",
  PREPARING: "Kitchen is preparing your dishes.",
  OUT_FOR_DELIVERY: "Delivery partner picked up your order.",
  DELIVERED: "Order delivered (simulated). Enjoy your meal!",
  CANCELLED: "Order cancelled.",
};

export interface OrderUpdateEvent {
  orderId: string;
  userId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string;
  timestamp: string;
}

class OrderSimulatorService extends EventEmitter {
  private timer: NodeJS.Timeout | null = null;
  private stepMs = 15000;
  private running = false;

  getNextStatus(current: OrderStatus): OrderStatus | null {
    const idx = TRANSITION_ORDER.indexOf(current);
    if (idx === -1 || idx >= TRANSITION_ORDER.length - 1) return null;
    return TRANSITION_ORDER[idx + 1] ?? null;
  }

  start(stepMs = Number(process.env.ORDER_SIMULATOR_STEP_MS ?? "15000")) {
    if (this.running) return;
    if (process.env.ORDER_SIMULATOR_ENABLED === "false") return;
    this.stepMs = Math.max(2000, stepMs);
    this.running = true;
    this.timer = setInterval(() => {
      void this.tick();
    }, Math.max(2000, Math.floor(this.stepMs / 2)));
    this.timer.unref?.();
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.running = false;
  }

  emitOrderEvent(event: OrderUpdateEvent) {
    this.emit(`order:${event.orderId}`, event);
  }

  async tick() {
    try {
      const cutoff = new Date(Date.now() - this.stepMs);
      const activeOrders = await prisma.order.findMany({
        where: {
          status: { in: ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY"] },
          updatedAt: { lte: cutoff },
        },
        take: 25,
      });

      for (const order of activeOrders) {
        const nextStatus = this.getNextStatus(order.status);
        if (!nextStatus) continue;
        await this.advanceOrder(order.id, order.status, nextStatus);
      }
    } catch {
      // Simulator errors must never crash the API process
    }
  }

  async syncOrderIfDue(orderId: string, stepMs = Number(process.env.ORDER_SIMULATOR_STEP_MS ?? "15000")) {
    if (process.env.ORDER_SIMULATOR_ENABLED === "false") return false;
    const effectiveStep = Math.max(2000, stepMs);
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, updatedAt: true },
    });
    if (!order) return false;
    const nextStatus = this.getNextStatus(order.status);
    if (!nextStatus) return false;
    if (Date.now() - order.updatedAt.getTime() < effectiveStep) return false;
    return this.advanceOrder(order.id, order.status, nextStatus);
  }

  async advanceOrder(orderId: string, expectedFrom: OrderStatus, toStatus: OrderStatus) {
    const expectedNext = this.getNextStatus(expectedFrom);
    if (expectedNext !== toStatus) return false;

    const note = TRANSITION_NOTES[toStatus];
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.order.updateMany({
        where: { id: orderId, status: expectedFrom },
        data: { status: toStatus, updatedAt: now },
      });
      if (res.count !== 1) return null;

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: expectedFrom,
          toStatus,
          note,
          timestamp: now,
        },
      });
      return tx.order.findUnique({
        where: { id: orderId },
        select: { userId: true },
      });
    });

    if (updated) {
      this.emitOrderEvent({
        orderId,
        userId: updated.userId,
        fromStatus: expectedFrom,
        toStatus,
        note,
        timestamp: now.toISOString(),
      });
      return true;
    }
    return false;
  }
}

export const orderSimulator = new OrderSimulatorService();
