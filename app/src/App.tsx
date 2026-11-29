import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Notice } from "./components/ui";
import { Activity } from "./pages/Activity";
import { Admin } from "./pages/Admin";
import { CanaryPage } from "./pages/CanaryPage";
import { Home } from "./pages/Home";
import { Policies } from "./pages/Policies";
import { PoolPage } from "./pages/PoolPage";
import { Setup } from "./pages/Setup";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="setup" element={<Setup />} />
          <Route path="canary/:id" element={<CanaryPage />} />
          <Route path="pool/:id" element={<PoolPage />} />
          <Route path="policies" element={<Policies />} />
          <Route path="activity" element={<Activity />} />
          <Route path="admin" element={<Admin />} />
          <Route
            path="*"
            element={
              <Notice>
                Page not found. <Link className="underline" to="/">Go home</Link>.
              </Notice>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
