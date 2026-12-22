import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import 'leaflet/dist/leaflet.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App/>
    </StrictMode>,
)

declare module "leaflet" {
    interface GridLayer {
        _getTiledPixelBounds(center: L.LatLng): L.Bounds;
    }
}
