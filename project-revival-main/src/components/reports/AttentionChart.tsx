// Line chart on Session Reports: class attention across the lecture, with the low-attention line
// and every dip under it marked in red. Hover a point to see its time and figure.
import { ClientOnly } from "@tanstack/react-router";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { SessionReport } from "@/data/types";
import { ATTENTION_RULES } from "@/lib/attention";
import { clockTime, findDips, formatElapsed } from "@/lib/session-report";

const chartConfig = {
  percent: { label: "Class attention", color: "var(--brand)" },
} satisfies ChartConfig;

const LOW = ATTENTION_RULES.lowAttentionBelowPercent;

export function AttentionChart({ session }: { session: SessionReport }) {
  const data = session.attention.map((percent, index) => {
    const offset = index * session.intervalSeconds;
    return {
      elapsed: formatElapsed(offset),
      clock: clockTime(session.startMinute, offset),
      percent: percent === null ? null : Math.round(percent),
    };
  });
  const dips = findDips(session);
  // Show about eight time labels however long the lecture was.
  const labelEvery = Math.max(1, Math.ceil(data.length / 8));

  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-brand" />
          Class attention
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2 rounded-full bg-destructive" />
          Dip below {LOW}%
        </li>
      </ul>

      {/* The chart measures the screen, so it is drawn in the browser only. */}
      <ClientOnly fallback={<div className="h-64" />}>
        <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
          <LineChart
            data={data}
            margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
            accessibilityLayer
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="elapsed"
              interval={labelEvery - 1}
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 20, 40, 60, 80, 100]}
              tickFormatter={(value: number) => `${value}%`}
              width={40}
              tickLine={false}
              axisLine={false}
            />
            {dips.map((dip) => (
              <ReferenceArea
                key={dip.fromSeconds}
                x1={formatElapsed(dip.fromSeconds)}
                x2={formatElapsed(dip.toSeconds)}
                fill="var(--destructive)"
                fillOpacity={0.08}
                stroke="none"
              />
            ))}
            <ReferenceLine y={LOW} stroke="var(--destructive)" strokeDasharray="4 3" />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  labelFormatter={(_, items) => {
                    const point = items[0]?.payload as (typeof data)[number] | undefined;
                    return point ? `${point.clock} · ${point.elapsed} in` : "";
                  }}
                  formatter={(value) => (
                    <div className="flex w-full items-center justify-between gap-6">
                      <span className="text-muted-foreground">Class attention</span>
                      <span className="font-medium tabular-nums">{String(value)}%</span>
                    </div>
                  )}
                />
              }
            />
            <Line
              dataKey="percent"
              type="linear"
              stroke="var(--color-percent)"
              strokeWidth={2}
              isAnimationActive={false}
              dot={(dot: { cx?: number; cy?: number; index?: number; value?: number | null }) => {
                if (dot.cx == null || dot.cy == null || dot.value == null) {
                  return <g key={dot.index} />;
                }
                const low = dot.value < LOW;
                return (
                  <circle
                    key={dot.index}
                    cx={dot.cx}
                    cy={dot.cy}
                    r={low ? 4 : 2}
                    fill={low ? "var(--destructive)" : "var(--color-percent)"}
                  />
                );
              }}
            />
          </LineChart>
        </ChartContainer>
      </ClientOnly>
    </div>
  );
}
