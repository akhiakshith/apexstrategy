# F1 Race Strategy Analyzer & Pit Stop Optimizer

A data science pipeline and interactive telemetry dashboard that models Formula 1 race strategies. It extracts historical lap-by-lap telemetry, models tire degradation rates, and computes the theoretical undercut/overcut windows for specific race conditions.

---

## 🏎️ Why This Project Hits Differently on a Resume
Formula 1 teams like Red Bull Racing, Mercedes-AMG, and McLaren rely on entire departments of Strategy Engineers and Data Scientists to optimize pit stop windows in real-time. This project replicates core operations of a junior race analyst:
1. **Tire Degradation Modeling**: Cleaning data (removing Safety Cars/VSC/In-Out laps) and fitting linear regressions to find pace loss per compound (seconds/lap).
2. **Undercut Optimization**: Simulating if pitting first yields a track position gain by analyzing tire warmup times, compound pace deltas, and pit lane loss times.
3. **Constructor Strategy Analysis**: Comparing team strategies across stints and compounds.
4. **Interactive Race Replays**: Animating position changes and tire stints lap-by-lap.

---

## 🛠️ Tech Stack & Architecture
- **Data Source**: FastF1 (Official F1 telemetry & timing database API)
- **Data Engineering**: Python, Pandas, NumPy, JSON Serialization
- **Visual Frontend**: HTML5, Vanilla CSS3 (High-Tech Telemetry theme), JavaScript, Chart.js (Interactive Plots)

```
f1_strategy_analyzer/
├── requirements.txt         # Python dependencies
├── README.md                # Project documentation
├── index.html               # Main dashboard layout
├── styles.css               # Glassmorphic carbon-neon styling
├── app.js                   # Reactive charts & simulator logic
├── logo.png                 # Monoline minimal branding logo
├── favicon.svg              # Neon glowing red circle favicon
├── pipeline/
│   ├── __init__.py
│   └── fetch_data.py        # CLI data downloader & modeling engine
└── data/
    └── (Cached JSON files per Grand Prix)
```

---

## 🚀 Getting Started

### 1. Install Dependencies
Make sure you have Python 3.10+ installed. Install the required libraries:
```bash
pip install -r requirements.txt
```

### 2. Download and Model Race Data
Run the pipeline script to download, analyze, and cache data for a specific Grand Prix.
```bash
# Fetch Monaco GP 2024
python pipeline/fetch_data.py --year 2024 --gp Monaco

# Fetch Silverstone GP 2024
python pipeline/fetch_data.py --year 2024 --gp Silverstone

# Fetch Abu Dhabi GP 2024
python pipeline/fetch_data.py --year 2024 --gp "Abu Dhabi"
```
*Note: FastF1 downloads raw telemetry files (~15-50MB per session) and caches them in the `cache/` directory so subsequent runs are instant.*

### 3. Launch the Dashboard
Run a local web server inside the project root and open it in your browser:
```bash
# Start a simple HTTP server from the project root
python -m http.server 8000
```
Open `http://localhost:8000` in your web browser.

---

## 📊 The Math Behind the Strategy

### 1. Tire Degradation Curves
We filter the lap timing data to isolate green-flag laps, excluding outliers, safety cars, in-laps, and out-laps. For each compound (Soft, Medium, Hard), we model the relationship between **Tire Age** (laps run on that tire) and **Lap Time** (pace in seconds) using a first-order linear regression:
$$\text{LapTime} = \beta_0 + \beta_1 \times \text{TireAge}$$
- $\beta_0$: Represents the baseline pace on a fresh tire (y-intercept).
- $\beta_1$: Represents the degradation rate in **seconds added per lap** (slope).

### 2. Undercut Simulation Logic
If Driver B (Chaser) pits first on Lap $L$ to attempt an undercut:
- Driver B spends time in the pit lane, losing $t_{\text{pit\_loss}}$ seconds.
- Driver B returns to the track and runs Lap $L+1$ on fresh tires. Their pace is estimated using the target tire compound's regression model, plus an out-lap tire warmup penalty:
  $$P_B(L+1) = \text{ModelPace}_{\text{fresh}} + t_{\text{warmup}}$$
- Meanwhile, Driver A (Leader) stays out on old tires, suffering further degradation:
  $$P_A(L) = \text{ModelPace}_{\text{old}}$$
- Driver A pits on Lap $L+1$, losing $t_{\text{pit\_loss}}$ seconds.
- The net undercut time gain for Driver B at the end of Lap $L+1$ is:
  $$\Delta_{\text{undercut}} = P_A(L) - P_B(L+1) - t_{\text{warmup}}$$
- If $\Delta_{\text{undercut}} > \text{Gap}_{\text{initial}}$, the undercut succeeds, and Driver B gains the position.
