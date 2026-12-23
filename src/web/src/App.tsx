import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import HomePage from "./pages/home/HomePage.tsx";
import MapPage from "./pages/map/MapPage.tsx";
import BookPage from "./pages/book/BookPage.tsx";

export default function App() {
    return (
        <div className="jersey-10-regular">
            <BrowserRouter basename={import.meta.env.BASE_URL}>
                <Routes>
                    <Route path="/" element={<Layout/>}>
                        <Route index element={<HomePage/>}/>
                        <Route path="map" element={<MapPage/>}/>
                        <Route path="book" element={<BookPage/>}/>

                        <Route path="*" element={<h2>404 - Page Not Found</h2>}/>
                    </Route>
                </Routes>
            </BrowserRouter>
        </div>
    );
}
