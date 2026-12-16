import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import HomePage from "./pages/home/HomePage.tsx";
import AboutPage from "./pages/about/About.tsx";

export default function App() {
  return (
      <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="about" element={<AboutPage />} />

            <Route path="*" element={<h2>404 - Page Not Found</h2>} />
          </Route>
        </Routes>
      </BrowserRouter>
  );
}