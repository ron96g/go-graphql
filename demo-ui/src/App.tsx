import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Layout } from "./components/Layout";
import { TeamsDashboard } from "./components/teams/TeamsDashboard";
import { TeamDashboard } from "./components/team/TeamDashboard";
import { ApplicationDetail } from "./components/application/ApplicationDetail";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/teams" replace />} />
          <Route path="teams" element={<TeamsDashboard />} />
          <Route path="teams/:teamId" element={<TeamDashboard />} />
          <Route path="applications/:applicationId" element={<ApplicationDetail />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
