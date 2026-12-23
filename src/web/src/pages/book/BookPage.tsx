import { useEffect, useState } from "react";
import "./BookPage.css";

export type BookLook = "normal" | "blue" | "crimson";

export interface BookPageSide {
    page: number | null;
    name: string;
}

export interface BookSpreadVersion {
    file: string;
    look: BookLook;
    state?: "solved" | "unsolved";
}

export interface BookSpread {
    left: BookPageSide | null;
    right: BookPageSide | null;
    versions: BookSpreadVersion[];
}

export default function BookPage() {
    const [bookSpreads, setBookSpreads] = useState<BookSpread[] | null>(null);
    const [spreadViewIndex, setSpreadViewIndex] = useState<number>(0);

    useEffect(() => {
        let ignore = false;
        fetch(`${import.meta.env.BASE_URL}book/pages.json`)
            .then((res) => res.json())
            .then((data: BookSpread[]) => {
                if (!ignore) setBookSpreads(data);
            });
        return () => {
            ignore = true;
        };
    }, []);

    if (!bookSpreads) {
        return <div>Loading content...</div>;
    }

    return <div className="flex-1 relative">
        <img src={`${import.meta.env.BASE_URL}book/${bookSpreads[spreadViewIndex].versions[0].file}`}
             className="absolute inset-0 w-full h-full object-contain [image-rendering:pixelated]"/>
    </div>;
}
