import { Outlet } from 'react-router-dom';

// exactly screen height, so app pages like the map can fill it with flex-1; longer pages scroll inside main
export default function Layout() {
    return (
        <div className="flex flex-col h-dvh">
            <main className="flex-1 min-h-0 flex flex-col overflow-auto">
                <Outlet/>
            </main>
        </div>
    );
}
