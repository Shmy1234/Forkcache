export function Install(){return <><h1>Install and CLI</h1><p>Download the portable archive for your platform and follow README.txt to install the wheel and simulator. Or build from source with Python 3.11+, CMake and a C++20 compiler.</p><a className="primary" href="https://github.com/Shmy1234/Forkcache/releases/latest">Download Forkcache</a><h2>Replay from a checkout</h2><pre tabIndex={0}>{`git clone https://github.com/Shmy1234/Forkcache.git
cd Forkcache
cmake -S . -B build -DFORKCACHE_BUILD_TESTS=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
python -m pip install .
python -m forkcache replay --simulator build/forkcache_sim --trace examples/seed-1234.trace --config configs/demo-pressure.conf --json`}</pre><p>On Windows use <code>build/Release/forkcache_sim.exe</code>. Change <code>kv_budget_mib</code> in a copy of the config for a custom replay.</p></>}
