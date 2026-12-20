import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import HomePage from "./pages/home/HomePage.tsx";
import MapV1Page from "./pages/map-v1/MapV1Page.tsx";
import MapPage from "./pages/map/MapPage.tsx";

export default function App() {
    return (
        <div className="jersey-10-regular">
            <BrowserRouter basename={import.meta.env.BASE_URL}>
                <Routes>
                    <Route path="/" element={<Layout/>}>
                        <Route index element={<HomePage/>}/>
                        <Route path="map-v1" element={<MapV1Page/>}/>
                        <Route path="map" element={<MapPage/>}/>

                        <Route path="*" element={<h2>404 - Page Not Found</h2>}/>
                    </Route>
                </Routes>
            </BrowserRouter>
        </div>
    );
}
