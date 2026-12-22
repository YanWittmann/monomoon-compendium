type ClassValue = string | false | null | undefined | Record<string, boolean | null | undefined>;

export function cn(...inputs: ClassValue[]): string {
    const classes: string[] = [];
    for (const input of inputs) {
        if (!input) continue;
        if (typeof input === "string") {
            classes.push(input);
        } else {
            for (const [name, enabled] of Object.entries(input)) {
                if (enabled) classes.push(name);
            }
        }
    }
    return classes.join(" ");
}
