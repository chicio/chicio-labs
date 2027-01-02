# Knowledge Browser

This local prototype maps seven Knowledge Note Owners to colored glass spheres.
Its temporary scene uses procedural geometry and a painted industrial skyline.
It does not load Knowledge Notes yet.

Run `npm run dev --workspace knowledge-browser` from the repository root and open
[the reactor](http://localhost:5173/). Select a sphere or choose its name from **Owners**.
Press Escape to restore the initial view. Reduced motion disables idle movement and camera easing.

## Benchmark

Build with `npm run build --workspace knowledge-browser`, then run
`npm run start --workspace knowledge-browser` and open [the benchmark](http://localhost:4173/?benchmark).
Keep the tab visible and use a 16:9 viewport. The camera follows the same path on each run
at a fixed 1920 × 1080 drawing buffer. After 60 warmup frames, the benchmark samples 300
animation frame intervals. Record browser version, hardware, reported backend, average FPS
and 95th percentile frame interval. These are display-paced timings, not GPU execution times.

Run `npm run test:run --workspace knowledge-browser` for the geometry and timing tests.
With the production build and Playwright Chromium installed,
`npm run test:e2e --workspace knowledge-browser` checks the legend and canvas picking.
