"use client";

import { BarChart3, PieChart as PieChartIcon, TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/ui/feedback";
import { formatBDT, formatCompact } from "@/lib/utils";

/** Responsive Recharts wrappers shared by the dashboard and reports pages. */
const COLORS = [
  "#7a1f3d",
  "#c73d70",
  "#de6793",
  "#e6ce7a",
  "#b6b6c0",
  "#641931",
];
const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid #f5c6d8",
  boxShadow: "0 12px 36px -16px rgb(44 9 23 / 0.22)",
  fontSize: 12,
};
const axisTick = { fill: "#8d8d9b", fontSize: 11 };

export function RevenueAreaChart({ data = [], height = 280 }) {
  const hasRevenue =
    Array.isArray(data) && data.some((row) => Number(row?.revenue) > 0);
  if (!hasRevenue) {
    return (
      <div
        className="flex items-center justify-center"
        style={{ minHeight: height }}
      >
        <EmptyState
          className="py-8"
          icon={<TrendingUp className="size-6" />}
          title="No revenue data yet"
          description="Monthly revenue will populate here once orders are recorded."
        />
      </div>
    );
  }

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="beraRevenueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#800000" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#800000" stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="beraProfitFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#059669" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#059669" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="#ededf0"
            strokeDasharray="4 4"
          />
          <XAxis
            dataKey="month"
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            dy={8}
          />
          <YAxis
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            width={52}
            tickFormatter={(value) => formatCompact(Number(value))}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            cursor={{ stroke: "#ec9cba", strokeDasharray: "4 4" }}
            formatter={(value) => formatBDT(Number(value))}
          />
          <Legend
            iconType="circle"
            wrapperStyle={{ fontSize: 12, paddingTop: 6 }}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            name="Revenue (Sales)"
            stroke="#800000"
            strokeWidth={2.5}
            fill="url(#beraRevenueFill)"
            activeDot={{
              r: 5,
              fill: "#800000",
              stroke: "#fff",
              strokeWidth: 2,
            }}
          />
          <Area
            type="monotone"
            dataKey="profit"
            name="Net Profit"
            stroke="#059669"
            strokeWidth={2.5}
            fill="url(#beraProfitFill)"
            activeDot={{
              r: 5,
              fill: "#059669",
              stroke: "#fff",
              strokeWidth: 2,
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function OrdersBarChart({ data = [], height = 280 }) {
  const hasOrders =
    Array.isArray(data) && data.some((row) => Number(row?.orders) > 0);
  if (!hasOrders) {
    return (
      <div
        className="flex items-center justify-center"
        style={{ minHeight: height }}
      >
        <EmptyState
          className="py-8"
          icon={<BarChart3 className="size-6" />}
          title="No order volume yet"
          description="Monthly order counts will appear here once customers place orders."
        />
      </div>
    );
  }

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="#ededf0"
            strokeDasharray="4 4"
          />
          <XAxis
            dataKey="month"
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            dy={8}
          />
          <YAxis
            tick={axisTick}
            axisLine={false}
            tickLine={false}
            width={36}
            allowDecimals={false}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            cursor={{ fill: "#fdf2f6" }}
            formatter={(value) => `${Number(value)} orders`}
          />
          <Bar
            dataKey="orders"
            name="Orders"
            fill="#c73d70"
            radius={[6, 6, 0, 0]}
            maxBarSize={30}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function OrderStatusDonut({ data = [], height = 260 }) {
  const slices = (Array.isArray(data) ? data : []).filter(
    (slice) => Number(slice?.value) > 0,
  );
  if (!slices.length) {
    return (
      <div
        className="flex items-center justify-center"
        style={{ minHeight: height }}
      >
        <EmptyState
          className="py-8"
          icon={<PieChartIcon className="size-6" />}
          title="No order breakdown yet"
          description="Status breakdown will show once orders exist."
        />
      </div>
    );
  }

  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  return (
    <div className="relative w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={slices}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="45%"
            innerRadius={58}
            outerRadius={84}
            paddingAngle={3}
            stroke="none"
          >
            {slices.map((slice, index) => (
              <Cell key={slice.name} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value) => `${Number(value)} orders`}
          />
          <Legend
            verticalAlign="bottom"
            height={28}
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 11, color: "#6d6d7b" }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-x-0 bottom-8 top-0 flex flex-col items-center justify-center">
        <span className="font-display text-2xl font-bold text-ink-900 dark:text-white">
          {total}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">
          Orders
        </span>
      </div>
    </div>
  );
}
