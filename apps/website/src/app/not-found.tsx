import { MatrixRain, MatrixTerminal } from "matrix-design-system";
import { BluePillLink, RedPillLink } from "@/components/features/design-system-next/pills-links";
import { NotFoundSoundtrack } from "@/components/features/not-found-soundtrack/not-found-soundtrack";

const terminalLines = [
    { text: "Scanning the Matrix...", delay: 600 },
    { text: "Accessing page...", delay: 700 },
    { text: "ERROR 404: Page not found", type: "error" as const, delay: 900 },
    { text: "This is your last chance...", type: "quote" as const, delay: 1200 },
];

export default function notFoundPage() {
    return (
        <div className="container-fullscreen text-accent-color relative min-h-screen overflow-hidden bg-black">
            <MatrixRain />
            <div className="relative z-10 flex flex-col items-center justify-center gap-2 p-2">
                <h1 className="heading animate-glitch text-accent text-[72px] font-bold sm:text-[100px]">404</h1>
                <MatrixTerminal lines={terminalLines} />
                <div className="mt-3 flex flex-row gap-4">
                    <BluePillLink to="/">Stay asleep</BluePillLink>
                    <RedPillLink to="/blog">Wake up!</RedPillLink>
                </div>
                <NotFoundSoundtrack />
            </div>
        </div>
    );
}
