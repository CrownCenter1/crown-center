import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

export interface PointsConfig {
  enabled: boolean;
  earnPerIqd: number;
  earnPoints: number;
  redeemPoints: number;
  redeemIqd: number;
  minOrderToRedeem: number;
  maxDiscountPercent: number;
}

export interface PointsInfo {
  balance: number;
  config: PointsConfig;
}

/** قراءة رصيد النقاط + الإعدادات الحالية للنظام */
export function usePoints() {
  return useQuery<PointsInfo>({
    queryKey: ["points-info"],
    queryFn: async () => {
      const token = localStorage.getItem("auth_token") ?? "";
      const r = await apiFetch("/api/points", { headers: { Authorization: token } });
      return r.json();
    },
    staleTime: 30_000,
  });
}

/**
 * عميل بسيط لحساب النقاط على الواجهة فقط للعرض (السيرفر هو مصدر الحقيقة).
 */
export function calcDisplayPoints(amountIqd: number, cfg?: PointsConfig | null, multiplier = 1): number {
  if (!cfg || !cfg.enabled || amountIqd <= 0) return 0;
  return Math.floor((amountIqd / cfg.earnPerIqd) * cfg.earnPoints * multiplier);
}
