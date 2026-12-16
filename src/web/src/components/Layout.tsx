import { Link, Outlet } from 'react-router-dom';

export default function Layout() {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
            {/* Shared Header & Navigation */}
            <header style={{ padding: '1rem', borderBottom: '1px solid #ccc' }}>
                <nav style={{ display: 'flex', gap: '1rem' }}>
                    <Link to="/">Home</Link>
                    <Link to="/about">About</Link>
                    <Link to="/contact">Contact</Link>
                </nav>
            </header>

            {/* Main Content: This changes depending on the URL */}
            <main style={{ flex: 1, padding: '1rem' }}>
                <Outlet/>
            </main>

            {/* Shared Footer */}
            <footer style={{ padding: '1rem', borderTop: '1px solid #ccc', textAlign: 'center' }}>
                <p>© {new Date().getFullYear()} My Vite App. All rights reserved.</p>
            </footer>
        </div>
    );
}