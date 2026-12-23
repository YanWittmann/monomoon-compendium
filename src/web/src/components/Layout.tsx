import { Link, Outlet } from 'react-router-dom';

export default function Layout() {
    return (
        <div className="flex flex-col min-h-screen">
            <header className="p-4 border-b border-[#ccc]">
                <nav className="flex gap-4">
                    <Link to="/">MONOMOON COMPENDIUM&nbsp;&nbsp;|</Link>
                    <Link to="/map">Map</Link>
                    <Link to="/book">Book</Link>
                </nav>
            </header>

            <main className="flex-1 flex flex-col">
                <Outlet/>
            </main>
        </div>
    );
}