import { Link, Outlet } from 'react-router-dom';

export default function Layout() {
    return (
        <div className="flex flex-col min-h-screen">
            <header className="p-4 border-b border-[#ccc]">
                <nav className="flex gap-4">
                    <Link to="/">Home</Link>
                    <Link to="/map-v1">Map V1</Link>
                    <Link to="/map">Map</Link>
                </nav>
            </header>

            <main className="flex-1 flex flex-col">
                <Outlet/>
            </main>

            <footer className="p-4 border-t border-[#ccc] text-center">
                <p>MONOMOON COMPENDIUM</p>
            </footer>
        </div>
    );
}