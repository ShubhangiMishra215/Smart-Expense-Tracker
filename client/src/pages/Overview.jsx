import React, { useContext, useState } from "react";
import { Plus } from "lucide-react";
import QuickAdd from "../components/QuickAdd";
import AddExpenseModal from "../components/AddExpenseModal";
import { AuthContext } from "../context/AuthContext";
import PageHeader from "../components/PageHeader";
import Category from "../components/Category";
import RecentExpenses from "../components/RecentExpenses";
import BudgetsCard from "../components/BudgetsCard";
import WeeklyCard from "../components/WeeklyCard";
import TopExpensesCard from "../components/TopExpensesCard";
import MonthlyCard from "../components/MonthlyCard";

const Overview = () => {
  const { user } = useContext(AuthContext);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => setRefreshKey((k) => k + 1);

  return (
    <>
      <PageHeader
        title={`Welcome${user?.name ? `, ${user.name.split(" ")[0]}` : ""}`}
      >
        <button onClick={() => setIsAddOpen(true)} className="btn-primary">
          <Plus size={16} strokeWidth={2.4} />
          Add manually
        </button>
      </PageHeader>

      <AddExpenseModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSaved={refresh}
      />
      <QuickAdd onChange={refresh} />

      <div
        key={refreshKey}
        className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(270px,1fr)] [&>section]:min-w-0"
      >
        <WeeklyCard />
        <TopExpensesCard />
        <MonthlyCard />
        <RecentExpenses />
        <BudgetsCard />
        <Category className="lg:col-span-2" />
      </div>
    </>
  );
};

export default Overview;
