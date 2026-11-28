import { Routes, Route } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Overview from "./pages/Overview";
import { ToastContainer } from "react-toastify";
import Transactions from "./pages/Transactions";
import Budgets from "./pages/Budgets";
import Recurring from "./pages/Recurring";
import Groups from "./pages/Groups";
import AIInsights from "./pages/AIInsights";

const Page = ({ title }) => <h1 className="text-2xl font-bold">{title}</h1>;

const App = () => {
  return (
    
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route path="/" element={<Overview />} />
        <Route path="/transactions" element={<Transactions/>} />
        <Route path="/budgets" element={<Budgets/>} />
        <Route path="/recurring" element={<Recurring/>} />
        <Route path="/groups" element={<Groups/>} />
        <Route path="/summary" element={<AIInsights/>} />
      </Route>
    </Routes>
  );
};

export default App;