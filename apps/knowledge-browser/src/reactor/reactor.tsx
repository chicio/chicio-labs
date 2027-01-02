import { owners } from "./owners";
import { useReactorStore } from "./use-reactor-store";
import "./reactor.css";
export function Reactor() {
    const { state, effects } = useReactorStore();
    return (
        <>
            <canvas ref={effects.canvas} aria-label="Memory reactor" />
            <header>
                <div>
                    <small>CHICIO LABS</small>
                    <h1>Knowledge Browser</h1>
                </div>
                <button onClick={effects.toggle} aria-expanded={state.open} aria-controls="owners">
                    ☰　Owners
                </button>
            </header>
            <nav hidden={!state.open} id="owners" aria-label="Knowledge Note Owners">
                {owners.map(({ name, color }, i) => (
                    <button
                        key={name}
                        value={name}
                        data-active={state.active === i}
                        aria-pressed={state.selected === i}
                        onMouseEnter={effects.preview}
                        onFocus={effects.preview}
                        onBlur={effects.leave}
                        onMouseLeave={effects.leave}
                        onClick={effects.select}
                    >
                        <i style={{ color }} />
                        {name}
                    </button>
                ))}
            </nav>
            <footer>
                <output>{state.message || owners[state.active]?.name || "Select a sphere"}</output>
                {state.selected >= 0 && <button onClick={effects.reset}>Back to reactor</button>}
            </footer>
        </>
    );
}
