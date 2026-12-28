import React, { useEffect, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "react-toastify";
import api from "../utils/api";

const formatRupees = (n) =>
  `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const MonthlyCard = ({ className = "" }) => {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const getMonthlyReport = async () => {
    try {
      const now = new Date();
      const { data } = await api.get("/dashboard/monthly", {
        params: { month: now.getMonth() + 1, year: now.getFullYear() },
      });
      setReport(data.responses);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to fetch monthly report",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getMonthlyReport();
  }, []);

  let content;
  if (loading) {
    content = <p className="state-text">Loading…</p>;
  } else if (!report) {
    content = <p className="state-text">No monthly data found</p>;
  } else {
    content = (
      <>
        <p className="mt-6 text-3xl font-bold">{formatRupees(report.total)}</p>
        <p className="text-sm text-muted">
          {report.count} {report.count === 1 ? "expense" : "expenses"}
        </p>

        {report.count === 0 ? (
          <p className="mt-6 text-sm text-muted">No spending this month yet</p>
        ) : (
          <div className="mt-6 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={report.daily}>
                <CartesianGrid stroke="var(--color-line-soft)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(date) => Number(date.slice(8))}
                  stroke="var(--color-muted)"
                  fontSize={12}
                />
                <YAxis stroke="var(--color-muted)" fontSize={12} width={48} />
                <Tooltip
                  formatter={(value) => [formatRupees(value), "Spent"]}
                  contentStyle={{
                    background: "var(--color-card)",
                    border: "1px solid var(--color-line)",
                    borderRadius: 10,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="total"
                  stroke="var(--color-accent)"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </>
    );
  }

  return (
    <section className={`panel ${className}`}>
      <h2 className="panel-title font-bold">This month</h2>
      <p className="panel-subtitle text-xs">Daily spending</p>
      {content}
    </section>
  );
};

export default MonthlyCard;