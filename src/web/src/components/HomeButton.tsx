import { Link } from "react-router-dom";

export default function HomeButton() {
    return <Link to="/" aria-label="Home" className="retro-btn">
        <svg viewBox="0 0 9 9" className="size-5" shapeRendering="crispEdges" fill="currentColor">
            <path d="M4 0h1v1h1v1h1v1h1v1h1v1H0V4h1V3h1V2h1V1h1zM1 5h7v4H5V6H4v3H1z"/>
        </svg>
    </Link>;
}
